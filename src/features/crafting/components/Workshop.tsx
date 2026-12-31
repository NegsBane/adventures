/**
 * Weapons, armour and the materials they are made of, on the Crafting tab.
 *
 * The kitchen's layout (`Kitchen.tsx`) for the smithy's recipes: every recipe listed by tier,
 * what can be made standing out, and the chosen one in full — what it uses up, which tools it
 * needs and who has them, and the chance of getting it right. Two things are added because
 * there are two hundred recipes here rather than a hundred: a search box, and the recipes are
 * grouped by tier and then by name.
 *
 * Materials, weapons and armour come from the same table (`smithyFor`) and are shown by
 * discipline, chosen with the tab's *Craft* selector. Who rolls is whoever's sheet is open.
 */

import { withArticle } from '../../../shared/utils/Words';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import { ItemIcon } from '../../items/components/ItemIcon';
import { readItem } from '../utils/ItemReading';
import { conveyanceById } from '../../party/types/Conveyance';
import { variantId } from '../../items/utils/Tiers';
import { usesLeft } from '../../items/utils/Wear';
import { Button } from '../../../shared';
import { Blueprint, Discipline, TOOL_ROLES, smithyFor, Workplaces } from '../data/Smithy';
import {
    stockOf, countOf, toolFor, blueprintTier, craftDifficulty, craftChance, canMake,
    shortfallFor, describeShortfall, make, toolOptions
} from '../utils/Workshop';
import { PREPARE_MS } from '../utils/Kitchen';
import { FocusToggle, IngredientSource, RecipeNav } from './RecipeNav';
import { useWorkInHand } from '../hooks/useWorkInHand';
import './Kitchen.css';

interface WorkshopProps {
    discipline: Discipline;
    crafter: Character;
    party: Character[];
    items: Item[];
    onCharacterChange: (character: Character) => void;
    inCombat?: boolean;
    /** Says how it went where it can be read after the sheet is closed: the log. */
    onSay?: (text: string, succeeded: boolean) => void;
    roll?: () => number;
    selector?: React.ReactNode;
    /** What the party owns that is not in a pack — carts are made into this. */
    conveyances?: string[];
    /** A cart has been built: the party owns it now. Absent, carts cannot be built here. */
    onConveyance?: (id: string) => void;
    /** Which recipe is open, the links between recipes, and the focused one — `CraftingTab`. */
    nav: RecipeNav;
}

const LABELS: Record<Discipline, string> = {
    weapons: 'Weapons', armour: 'Armor', gear: 'Tools & Gear', medicine: 'Potions & Medicine', materials: 'Materials'
};

const percent = (chance: number): string => `${Math.round(chance * 100)}%`;

export const Workshop: React.FC<WorkshopProps> = ({
    discipline, crafter, party, items, onCharacterChange, inCombat = false, onSay, roll, selector,
    conveyances = [], onConveyance, nav
}) => {
    const [onlyReady, setOnlyReady] = useState(false);
    const [search, setSearch] = useState('');
    const chosen = nav.chosen;
    const { inHand: working, begin } = useWorkInHand<Blueprint>(PREPARE_MS);
    const [result, setResult] = useState<{ text: string; succeeded: boolean } | null>(null);

    /* Read when the timer fires, so the packs cooked from are the packs as they are then. */
    const latest = useRef({ crafter, party, items, onCharacterChange, onSay, roll, onConveyance });
    latest.current = { crafter, party, items, onCharacterChange, onSay, roll, onConveyance };

    /* A new discipline is a new list; the last one's result means nothing here. */
    useEffect(() => {
        setResult(null);
    }, [discipline]);

    const everyone = useMemo(
        () => (party.some(one => one.id === crafter.id)
            ? party.map(one => (one.id === crafter.id ? crafter : one))
            : [crafter, ...party]),
        [crafter, party]
    );

    const recipes = useMemo(
        () => smithyFor(items).filter(one => one.discipline === discipline),
        [items, discipline]
    );

    const ready = useMemo(
        () => new Set(recipes
            .filter(one => !(one.conveyance && conveyances.includes(one.conveyance)))
            .filter(one => canMake(one, everyone, items)).map(one => one.name)),
        [recipes, everyone, items, conveyances]
    );

    const stock = useMemo(() => stockOf(everyone, items), [everyone, items]);

    const byName = useMemo(
        () => new Map(items.filter(item => !item.id.includes('~')).map(item => [item.name, item])),
        [items]
    );

    const shown = recipes.filter(one =>
        (!onlyReady || ready.has(one.name))
        && (search.trim() === '' || one.name.toLowerCase().includes(search.trim().toLowerCase())));

    /*
     * A recipe opened from a link or the focus bar may be one the search or the filter hides.
     * Clear them, so the list shows what the detail is about.
     */
    useEffect(() => {
        if (!chosen) return;
        setSearch(current => (chosen.toLowerCase().includes(current.trim().toLowerCase()) ? current : ''));
        setOnlyReady(current => current && ready.has(chosen));
    }, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps

    const tiers = [...new Set(shown.map(blueprintTier))].sort((a, b) => a - b)
        .map(tier => [tier, shown.filter(one => blueprintTier(one) === tier)
            .sort((a, b) => a.name.localeCompare(b.name))] as const);

    /* The Uncommon version a very good roll makes, where the catalogue has one — see `make`. */
    const finerOf = (plain: Item): Item | undefined =>
        items.find(item => item.id === variantId(plain.id, 'uncommon'));

    /* The numbers that make a finer one finer: its damage, or its armour. */
    const statsOf = (item: Item): string =>
        [item.damage ? `${item.damage} damage` : '', item.armorValue ? `${item.armorValue} armor` : '']
            .filter(Boolean).join(', ');

    const blueprint = chosen ? recipes.find(one => one.name === chosen) ?? null : null;

    const refusal = (one: Blueprint): string | null => {
        if (inCombat) return 'Not in the middle of a fight.';
        if (working) return 'Something is already on the anvil.';
        if (one.conveyance && conveyances.includes(one.conveyance)) return `The party already has ${withArticle(one.name.toLowerCase())}.`;
        if (one.conveyance && !onConveyance) return 'This is built on the road, for a party to own.';
        const short = shortfallFor(one, everyone, items);
        return short.materials.length > 0 || short.tools.length > 0
            ? `Still needed: ${describeShortfall(short)}.`
            : null;
    };

    const start = (one: Blueprint): void => {
        if (refusal(one)) return;
        setResult(null);

        begin(one, seen => {
            const now = latest.current;
            const done = make({
                crafter: now.crafter, party: now.party, blueprint: one, items: now.items, roll: now.roll
            });
            /* The crafter last, so the open sheet lands on their record — see `Kitchen`. */
            done.changed.forEach(character => now.onCharacterChange(character));
            if (done.conveyance) now.onConveyance?.(done.conveyance);
            const text = [done.entry, ...done.progress].join(' ');
            now.onSay?.(text, done.succeeded);
            if (seen) setResult({ text, succeeded: done.succeeded });
        });
    };

    const label = LABELS[discipline];
    const skills = [...new Set(recipes.map(one => one.skill))];

    return (
        <div className="kitchen">
            <div className="kitchen-head">
                {selector}
                <span className="kitchen-cook">
                    {crafter.name} works · {skills
                        .map(id => `${SKILLS[id]?.name ?? id} ${crafter.skills?.[id]?.level ?? 0}`)
                        .join(', ')}
                </span>
                <span className="kitchen-ready">{ready.size} of {recipes.length} can be made</span>
                <input
                    type="search"
                    className="kitchen-search"
                    placeholder="Find…"
                    aria-label={`Find in ${label.toLowerCase()}`}
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                />
                <label className="kitchen-filter">
                    <input
                        type="checkbox"
                        checked={onlyReady}
                        onChange={event => setOnlyReady(event.target.checked)}
                    />
                    Only what we can make
                </label>
            </div>

            <div className="sheet-columns">
                <div className="sheet-column kitchen-book">
                    <section aria-label={label}>
                        <h4>{label}</h4>
                        {tiers.length === 0 && (
                            <p className="panel-empty">Nothing here the party can make yet.</p>
                        )}
                        {tiers.map(([tier, list]) => (
                            <div key={tier} className="kitchen-tier">
                                <h5>Tier {tier}</h5>
                                <ul>
                                    {list.map(one => {
                                        const can = ready.has(one.name);
                                        return (
                                            <li key={one.name}>
                                                <button
                                                    type="button"
                                                    className={[
                                                        'kitchen-recipe',
                                                        can ? 'ready' : '',
                                                        chosen === one.name ? 'chosen' : ''
                                                    ].join(' ').trim()}
                                                    aria-pressed={chosen === one.name}
                                                    aria-label={`${one.name}${can ? ', can be made' : ''}`}
                                                    title={one.name}
                                                    onClick={() => {
                                                        nav.choose(one.name);
                                                        setResult(null);
                                                    }}
                                                >
                                                    <span className="shop-name">{one.name}</span>
                                                    {can && <span className="kitchen-mark" aria-hidden="true">✓</span>}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        ))}
                    </section>
                </div>

                <div className="sheet-column kitchen-detail">
                    {!blueprint ? (
                        <p className="panel-note">
                            Choose a recipe to see what goes into it. A tick means the party has
                            everything it needs, tools included.
                        </p>
                    ) : (
                        <>
                            <div className="kitchen-dish">
                                {byName.get(blueprint.name) && (
                                    <ItemIcon item={byName.get(blueprint.name) as Item} size={40} />
                                )}
                                <div>
                                    <h4>{blueprint.name} <FocusToggle name={blueprint.name} nav={nav} /></h4>
                                    <span className="panel-note">
                                        Tier {blueprintTier(blueprint)} · {SKILLS[blueprint.skill]?.name ?? blueprint.skill}
                                    </span>
                                </div>
                            </div>

                            {/*
                              * What it is, before what it costs: the same reading the pack gives
                              * the finished thing — its damage or armour, its weight, and whatever
                              * it does in a slot. And what a very good roll would make instead,
                              * where the catalogue has a finer one, so the chance of it is a
                              * number the player can weigh.
                              */}
                            {byName.get(blueprint.name) && (
                                <>
                                    <h4>Makes</h4>
                                    <p className="kitchen-makes">{readItem(byName.get(blueprint.name) as Item)}</p>
                                    {finerOf(byName.get(blueprint.name) as Item) && (
                                        <p className="panel-note">
                                            A very good roll makes the {finerOf(byName.get(blueprint.name) as Item)?.name}
                                            {statsOf(finerOf(byName.get(blueprint.name) as Item) as Item)
                                                ? ` — ${statsOf(finerOf(byName.get(blueprint.name) as Item) as Item)}`
                                                : ''}.
                                        </p>
                                    )}
                                </>
                            )}

                            {/* A boat: what it is, and what it does at sea. */}
                            {blueprint.conveyance && conveyanceById(blueprint.conveyance)?.kind === 'boat' && (
                                <>
                                    <h4>Makes</h4>
                                    <p className="kitchen-makes">
                                        {conveyanceById(blueprint.conveyance)?.description}
                                        {' '}The party’s, not anybody’s pack: it carries {conveyanceById(blueprint.conveyance)?.seats
                                            ? `a party of up to ${conveyanceById(blueprint.conveyance)?.seats}` : 'everybody'}
                                        {' '}across water, a day at sea taking
                                        {' '}{Math.round((conveyanceById(blueprint.conveyance)?.pace ?? 1) * 100)}% of the time.
                                    </p>
                                </>
                            )}

                            {/* A cart: what it carries, and what it needs to move. */}
                            {blueprint.conveyance && conveyanceById(blueprint.conveyance)?.kind === 'cart' && (
                                <>
                                    <h4>Makes</h4>
                                    <p className="kitchen-makes">
                                        {conveyanceById(blueprint.conveyance)?.description}
                                        {' '}The party’s, not anybody’s pack: room for
                                        {' '}{conveyanceById(blueprint.conveyance)?.hold ?? 0} more loads of trade goods
                                        {conveyanceById(blueprint.conveyance)?.pulledBy === 'mount'
                                            ? ', while the party owns horses or mules to pull it.'
                                            : '.'}
                                    </p>
                                </>
                            )}

                            <h4>Used up</h4>
                            <ul className="kitchen-ingredients">
                                {blueprint.consumes.map(one => {
                                    const have = countOf(stock, one.item);
                                    const enough = have >= one.count;
                                    return (
                                        <li key={one.item} className={enough ? 'have' : 'missing'}>
                                            <span className="kitchen-tick" aria-hidden="true">{enough ? '✓' : '✗'}</span>
                                            <span className="shop-name">{one.count} × {one.item}</span>
                                            <IngredientSource name={one.item} nav={nav} />
                                            <span className="shop-meta">
                                                {have > 0
                                                    ? (stock.get(one.item) ?? [])
                                                        .map(holding => `${holding.holder.name} ×${holding.quantity}`).join(', ')
                                                    : 'Nobody has any'}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>

                            {blueprint.tools.length > 0 && (
                                <>
                                    <h4>Tools, kept</h4>
                                    <ul className="kitchen-ingredients">
                                        {blueprint.tools.map(role => {
                                            const found = toolFor(role, everyone, items);
                                            const { proper, crude } = toolOptions(role, items);
                                            /* A crude tool's uses left on the one in use (`items/utils/Wear.ts`). */
                                            const crudeUses = (tool: { name: string; holder: Character }) => {
                                                const item = items.find(one => one.name === tool.name);
                                                return item ? usesLeft(tool.holder, item) : null;
                                            };
                                            return (
                                                <React.Fragment key={role}>
                                                    <li className={found ? 'have' : 'missing'}>
                                                        <span className="kitchen-tick" aria-hidden="true">{found ? '✓' : '✗'}</span>
                                                        <span className="shop-name">{TOOL_ROLES[role].label}</span>
                                                        <IngredientSource
                                                            name={proper[0] ?? TOOL_ROLES[role].items[0]}
                                                            nav={nav}
                                                            maker={proper.find(nav.makes)}
                                                        />
                                                        <span className="shop-meta" title={TOOL_ROLES[role].items.join(' or ')}>
                                                            {found
                                                                ? `${found.name}, ${(found.holder as Workplaces).stations?.[role] ? 'here at the base' : found.holder.name}${crudeUses(found) !== null ? ` (${crudeUses(found)} uses left)` : ''}`
                                                                : proper[0] ?? TOOL_ROLES[role].items[0]}
                                                        </span>
                                                    </li>
                                                    {/*
                                                      * Nobody has one: the crude stand-in, made from gathered things with
                                                      * no tools, is offered as well, with its own way to its recipe.
                                                      */}
                                                    {!found && crude && (
                                                        <li className="missing tool-alternative">
                                                            <span className="kitchen-tick">or</span>
                                                            <span className="shop-name">{crude.name}</span>
                                                            <IngredientSource name={crude.name} nav={nav} />
                                                            <span className="shop-meta">
                                                                Makeshift: breaks after {crude.wearsOut} uses
                                                            </span>
                                                        </li>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                    </ul>
                                </>
                            )}

                            <p className="panel-note">
                                {crafter.name}’s chance: <strong>{percent(craftChance(crafter, blueprint, items))}</strong>
                                {' '}against a difficulty of {craftDifficulty(blueprintTier(blueprint))}.
                                {' '}Success uses the materials up and puts it in {crafter.name}’s pack;
                                a very good roll makes a finer one. A failure ruins one material.
                                Tools are never used up, but a crude one wears with each attempt and breaks when its uses run out.
                            </p>

                            <Button
                                variant="primary"
                                size="small"
                                disabled={refusal(blueprint) !== null}
                                title={refusal(blueprint) ?? `Make the ${blueprint.name}`}
                                onClick={() => start(blueprint)}
                            >
                                Make
                            </Button>
                        </>
                    )}

                    {working && (
                        <div className="kitchen-cooking" role="status" aria-live="polite">
                            <div className="workshop-anvil" aria-hidden="true">
                                <span className="workshop-spark" />
                                <span className="workshop-spark" />
                                <span className="workshop-spark" />
                                <span className="workshop-hammer" />
                                <div className="workshop-piece">
                                    {byName.get(working.name) && (
                                        <ItemIcon item={byName.get(working.name) as Item} size={26} />
                                    )}
                                </div>
                                <span className="workshop-block" />
                            </div>
                            <p>{crafter.name} is making the {working.name}…</p>
                        </div>
                    )}

                    {result && (
                        <p className={`kitchen-result ${result.succeeded ? 'succeeded' : 'failed'}`} role="status">
                            {result.text}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};
