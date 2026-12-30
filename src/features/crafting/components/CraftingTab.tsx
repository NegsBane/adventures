/**
 * The Crafting tab on a character's sheet: one selector, and the bench it chooses.
 *
 * *Food* is the kitchen (`Kitchen.tsx`); the rest are the smithy (`Workshop.tsx`), one list per
 * discipline. The selector is handed down into whichever is showing so it sits at the start of
 * that bench's own header rather than on a line of its own.
 *
 * The open recipe lives here rather than in the bench, with the **focused** one: an ingredient's
 * *Recipe ›* link can lead to another bench, and the bar that brings the player back to the
 * recipe they are working towards has to work from every bench. See `RecipeNav.tsx`.
 */

import React, { useMemo, useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { Button, useRemembered } from '../../../shared';
import { Craft, RecipeRef, benchesFor } from '../utils/Sources';
import { Kitchen } from './Kitchen';
import { Workshop } from './Workshop';
import { RecipeNav } from './RecipeNav';
import { Tracked, trackItem } from '../../gathering/utils/Tracking';

const CRAFTS: Array<[Craft, string]> = [
    ['food', 'Food'], ['weapons', 'Weapons'], ['armour', 'Armour'], ['gear', 'Tools & Gear'],
    ['medicine', 'Potions & Medicine'], ['materials', 'Materials']
];

interface CraftingTabProps {
    crafter: Character;
    party: Character[];
    items: Item[];
    onCharacterChange: (character: Character) => void;
    inCombat?: boolean;
    /** Says how it went where it can be read after the sheet is closed: the log. */
    onSay?: (text: string, succeeded: boolean) => void;
    roll?: () => number;
    /** What the party owns that is not in a pack, and how a built cart joins it — see `Workshop`. */
    conveyances?: string[];
    onConveyance?: (id: string) => void;
    /** The resource marked on the overworld minimap, and how to mark one — on the road only. */
    trackedResource?: Tracked | null;
    onTrackResource?: (tracked: Tracked | null) => void;
}

export const CraftingTab: React.FC<CraftingTabProps> = props => {
    /* Remembered: a player smithing all evening should not be sent back to the kitchen each time. */
    const [remembered, setCraft] = useRemembered<Craft>('adventures.crafting.bench', 'food');
    /* Whatever was remembered, if it is still a bench there is. */
    const craft: Craft = CRAFTS.some(([id]) => id === remembered) ? remembered : 'food';

    /* Which bench makes what, for the links. */
    const benches = useMemo(() => benchesFor(props.items), [props.items]);

    /* The open recipe, with its bench: going back to a bench shows what was open there. */
    const [chosen, setChosen] = useState<RecipeRef | null>(null);

    /*
     * The recipe being worked towards. Remembered, like the bench: it is a plan that outlasts
     * closing the sheet. Dropped quietly if the recipe is no longer on its bench.
     */
    const [rememberedFocus, setFocused] = useRemembered<RecipeRef | null>('adventures.crafting.focus', null);
    const focused = rememberedFocus && benches.get(rememberedFocus.name) === rememberedFocus.craft
        ? rememberedFocus : null;

    const open = (ref: RecipeRef): void => {
        setCraft(ref.craft);
        setChosen(ref);
    };

    const isFocused = (name: string): boolean => focused?.craft === craft && focused.name === name;

    const nav: RecipeNav = {
        chosen: chosen?.craft === craft ? chosen.name : null,
        choose: name => setChosen(name ? { craft, name } : null),
        makes: name => benches.has(name),
        goTo: name => {
            const bench = benches.get(name);
            if (bench) open({ craft: bench, name });
        },
        isFocused,
        toggleFocus: name => setFocused(isFocused(name) ? null : { craft, name }),
        isTracked: name => props.trackedResource === trackItem(name),
        track: props.onTrackResource
            ? name => props.onTrackResource?.(props.trackedResource === trackItem(name) ? null : trackItem(name))
            : undefined
    };

    const onFocused = focused !== null && focused.craft === craft && nav.chosen === focused.name;

    /* The way back to the focused recipe, from anywhere on the tab. */
    const focusBar = focused && (
        <div className="crafting-focus" role="region" aria-label="Focused recipe">
            <span className="crafting-focus-star" aria-hidden="true">★</span>
            <span>Focus: <strong>{focused.name}</strong></span>
            {onFocused ? (
                <span className="panel-note">Open below</span>
            ) : (
                <Button variant="primary" size="small" onClick={() => open(focused)}>
                    Back to it
                </Button>
            )}
            <button
                type="button"
                className="crafting-focus-clear"
                aria-label={`Clear the focus on ${focused.name}`}
                title="Stop focusing on it"
                onClick={() => setFocused(null)}
            >
                ✕
            </button>
        </div>
    );

    const selector = (
        <label className="kitchen-craft">
            <span>Craft</span>
            <select
                value={craft}
                aria-label="What to craft"
                onChange={event => setCraft(event.target.value as Craft)}
            >
                {CRAFTS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
        </label>
    );

    const bench = craft === 'food' ? (
        <Kitchen
            cook={props.crafter}
            party={props.party}
            items={props.items}
            onCharacterChange={props.onCharacterChange}
            inCombat={props.inCombat}
            onSay={props.onSay}
            roll={props.roll}
            selector={selector}
            nav={nav}
        />
    ) : (
        <Workshop
            discipline={craft}
            crafter={props.crafter}
            party={props.party}
            items={props.items}
            onCharacterChange={props.onCharacterChange}
            inCombat={props.inCombat}
            onSay={props.onSay}
            roll={props.roll}
            selector={selector}
            conveyances={props.conveyances}
            onConveyance={props.onConveyance}
            nav={nav}
        />
    );

    return (
        <>
            {focusBar}
            {bench}
        </>
    );
};
