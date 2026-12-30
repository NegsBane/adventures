/**
 * The Crafting tab: what a character can cook, and cooking it.
 *
 * On the character's own sheet rather than at a forge or in a town, because a meal is made
 * where the party is — on the road, in a dungeon's quiet corner — and the question it answers,
 * *what can we make with what we are carrying*, is asked of the whole party at once. So the
 * larder is everybody's pack, and the cook is whoever's sheet is open: their Cooking skill
 * rolls, and the dish goes in their pack.
 *
 * ## Everything is shown, and what can be made stands out
 *
 * Every recipe is listed, always. A list that showed only what the party can make would hide
 * what is worth looking for, and the recipes are the only place a player learns that a sack of
 * flour is the start of a dozen things. *Only what we can make* narrows it when the list is in
 * the way.
 *
 * ## Two seconds at the stove
 *
 * Asked for, and it does a job beyond decoration: the roll is made when the pot comes off, so
 * the result arrives after a beat rather than in the same instant as the click. The props are
 * read when the timer ends, not when it started, so a pack that changed in those two seconds
 * is the pack that is cooked from. Whoever goes away before that has the dish at once, and the log
 * says how it went (`hooks/useWorkInHand.ts`).
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import { ItemIcon } from '../../items/components/ItemIcon';
import { Button } from '../../../shared';
import { RECIPES, Recipe, RecipeKind } from '../data/Recipes';
import {
    larderOf, countIn, canPrepare, missingFor, recipeTier, bonusOf, cookingChance,
    cookingDifficulty, prepare, COOKING_SKILL, PREPARE_MS
} from '../utils/Kitchen';
import { describeBonuses } from '../utils/Fed';
import { FocusToggle, IngredientSource, RecipeNav } from './RecipeNav';
import { useWorkInHand } from '../hooks/useWorkInHand';
import './Kitchen.css';

interface KitchenProps {
    cook: Character;
    /** Everyone whose pack counts as the larder. */
    party: Character[];
    items: Item[];
    onCharacterChange: (character: Character) => void;
    /** A fight is on: there is no time to cook. */
    inCombat?: boolean;
    /** Says how it went where it can be read after the sheet is closed: the log. */
    onSay?: (text: string, succeeded: boolean) => void;
    /** The dice, for tests. */
    roll?: () => number;
    /** The *Craft* selector, from `CraftingTab`, drawn at the start of the header. */
    selector?: React.ReactNode;
    /** Which recipe is open, the links between recipes, and the focused one — `CraftingTab`. */
    nav: RecipeNav;
}

const KINDS: Array<[RecipeKind, string]> = [['meal', 'Meals'], ['drink', 'Drinks']];

const percent = (chance: number): string => `${Math.round(chance * 100)}%`;

export const Kitchen: React.FC<KitchenProps> = ({
    cook, party, items, onCharacterChange, inCombat = false, onSay, roll, selector, nav
}) => {
    const [onlyReady, setOnlyReady] = useState(false);
    const chosen = nav.chosen;
    const { inHand: cooking, begin } = useWorkInHand<Recipe>(PREPARE_MS);
    const [result, setResult] = useState<{ text: string; succeeded: boolean } | null>(null);

    /* What the timer reads when it fires — see the note at the top. */
    const latest = useRef({ cook, party, items, onCharacterChange, onSay, roll });
    latest.current = { cook, party, items, onCharacterChange, onSay, roll };

    const everyone = useMemo(
        () => (party.some(member => member.id === cook.id)
            ? party.map(member => (member.id === cook.id ? cook : member))
            : [cook, ...party]),
        [cook, party]
    );
    const larder = useMemo(() => larderOf(everyone, items), [everyone, items]);

    const ready = useMemo(
        () => new Set(RECIPES.filter(recipe => canPrepare(recipe, larder)).map(recipe => recipe.name)),
        [larder]
    );

    const byItemName = useMemo(
        () => new Map(items.filter(item => item.category === 'Food').map(item => [item.name, item])),
        [items]
    );

    /* A recipe opened from a link or the focus bar is shown in the list, whatever the filter. */
    useEffect(() => {
        if (chosen) setOnlyReady(current => current && ready.has(chosen));
    }, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Recipes of one kind, by tier, lowest first. */
    const tiersOf = (kind: RecipeKind): Array<[number, Recipe[]]> => {
        const tiers = new Map<number, Recipe[]>();
        for (const recipe of RECIPES) {
            if (recipe.kind !== kind) continue;
            if (onlyReady && !ready.has(recipe.name)) continue;
            const tier = recipeTier(recipe);
            tiers.set(tier, [...(tiers.get(tier) ?? []), recipe]);
        }
        return [...tiers.entries()].sort((a, b) => a[0] - b[0]);
    };

    const recipe = chosen ? RECIPES.find(one => one.name === chosen) ?? null : null;
    const skill = cook.skills?.[COOKING_SKILL]?.level ?? 0;

    const refusal = (one: Recipe): string | null => {
        if (inCombat) return 'Not in the middle of a fight.';
        if (cooking) return 'Something is already on the fire.';
        const missing = missingFor(one, larder);
        return missing.length > 0 ? `Still needed: ${missing.join(', ')}.` : null;
    };

    const start = (one: Recipe): void => {
        if (refusal(one)) return;
        setResult(null);

        begin(one, seen => {
            const now = latest.current;
            const done = prepare({
                cook: now.cook, party: now.party, recipe: one, items: now.items, roll: now.roll
            });

            /*
             * The cook last. Every other changed pack is saved first, so the record that lands
             * last — and so the one the open sheet shows — is the cook's, with the dish in it.
             * The same order `MemberSheet` hands things over in.
             */
            done.changed.forEach(character => now.onCharacterChange(character));
            const text = [done.entry, ...done.progress].join(' ');
            now.onSay?.(text, done.succeeded);
            if (seen) setResult({ text, succeeded: done.succeeded });
        });
    };

    return (
        <div className="kitchen">
            <div className="kitchen-head">
                {selector}
                <span className="kitchen-cook">
                    {cook.name} cooks · {SKILLS[COOKING_SKILL].name} {skill}
                </span>
                <span className="kitchen-ready">{ready.size} of {RECIPES.length} can be made</span>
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
                    {KINDS.map(([kind, label]) => {
                        const tiers = tiersOf(kind);
                        return (
                            <section key={kind} aria-label={label}>
                                <h4>{label}</h4>
                                {tiers.length === 0 && (
                                    <p className="panel-empty">Nothing the party can make yet.</p>
                                )}
                                {tiers.map(([tier, recipes]) => (
                                    <div key={tier} className="kitchen-tier">
                                        <h5>Tier {tier}</h5>
                                        <ul>
                                            {recipes.map(one => {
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
                        );
                    })}
                </div>

                <div className="sheet-column kitchen-detail">
                    {!recipe ? (
                        <p className="panel-note">
                            Choose a recipe to see what goes into it. A tick means the party is
                            carrying everything it needs.
                        </p>
                    ) : (
                        <>
                            <div className="kitchen-dish">
                                {byItemName.get(recipe.name) && (
                                    <ItemIcon item={byItemName.get(recipe.name) as Item} size={40} />
                                )}
                                <div>
                                    <h4>{recipe.name} <FocusToggle name={recipe.name} nav={nav} /></h4>
                                    <span className="panel-note">
                                        {recipe.kind === 'meal' ? 'Meal' : 'Drink'} · Tier {recipeTier(recipe)}
                                        {' '}· {describeBonuses(bonusOf(recipe))} until the next {recipe.kind}
                                    </span>
                                </div>
                            </div>

                            <h4>Ingredients</h4>
                            <ul className="kitchen-ingredients">
                                {recipe.ingredients.map(name => {
                                    const stocks = larder.get(name) ?? [];
                                    const have = countIn(larder, name) > 0;
                                    return (
                                        <li key={name} className={have ? 'have' : 'missing'}>
                                            <span className="kitchen-tick" aria-hidden="true">{have ? '✓' : '✗'}</span>
                                            <span className="shop-name">{name}</span>
                                            <IngredientSource name={name} nav={nav} />
                                            <span className="shop-meta">
                                                {have
                                                    ? stocks.map(stock => `${stock.holder.name} ×${stock.quantity}`).join(', ')
                                                    : 'Nobody has any'}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>

                            <p className="panel-note">
                                {cook.name}’s chance: <strong>{percent(cookingChance(cook, recipe, items))}</strong>
                                {' '}against a difficulty of {cookingDifficulty(recipeTier(recipe))}.
                                {' '}Success uses the ingredients up and puts the dish in {cook.name}’s
                                pack. A failure spoils one of them.
                            </p>

                            <Button
                                variant="primary"
                                size="small"
                                disabled={refusal(recipe) !== null}
                                title={refusal(recipe) ?? `Prepare the ${recipe.name}`}
                                onClick={() => start(recipe)}
                            >
                                Prepare
                            </Button>
                        </>
                    )}

                    {cooking && (
                        <div className="kitchen-cooking" role="status" aria-live="polite">
                            <div className="kitchen-stove" aria-hidden="true">
                                <span className="kitchen-steam" />
                                <span className="kitchen-steam" />
                                <span className="kitchen-steam" />
                                <div className="kitchen-pot">
                                    {byItemName.get(cooking.name) && (
                                        <ItemIcon item={byItemName.get(cooking.name) as Item} size={28} />
                                    )}
                                </div>
                                <span className="kitchen-flame" />
                            </div>
                            <p>{cook.name} is preparing the {cooking.name}…</p>
                        </div>
                    )}

                    {result && (
                        <p
                            className={`kitchen-result ${result.succeeded ? 'succeeded' : 'failed'}`}
                            role="status"
                        >
                            {result.text}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};
