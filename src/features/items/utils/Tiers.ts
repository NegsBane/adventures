/**
 * Item tiers: Common, Uncommon, Rare, Masterwork, Legendary, Mythical.
 *
 * ## One ladder, +0 to +5
 *
 * A tier's rank is its bonus. A weapon adds it to its damage (a Common shortsword 1d6, an
 * Uncommon one 1d6+1); armour and shields add it to their armour (Leather 2; Rare Leather 4,
 * Masterwork 5); a magic item casts its spell at that **power** (`magic/utils/Power.ts` —
 * a Common wand of embers casts Flame Dart as written, a Rare one at power 2).
 *
 * ## Two kinds of item
 *
 * - **Plain items** — a Longsword, Leather Armor, a Buckler, a Healing Potion. Authored
 *   once, as Common. The finer versions are *derived* when the catalogue loads (`withTiers`):
 *   `Rare Longsword`, id `1~rare`, with the bonus written into its own dice and armour.
 *   Nothing is stored for them, so a change to the Longsword is a change to all six.
 * - **Named items** — a Vorpal Sword, a Moonrise Blade. Authored with a `tier` of their own, and
 *   no variants: there is one Vorpal Sword. Their tier's bonus goes **on top of** the dice
 *   they were written with — a Mythical Vorpal Sword, written 1d8+3, rolls 1d8+8.
 *
 * Writing the bonus into the derived record, rather than reading the tier wherever damage
 * or armour is read, is what keeps this in one file: combat, the armour total, the sheet's
 * descriptions, the forge and the shops all read `damage` and `armorValue` as they always
 * have, and get the right number.
 *
 * ## Which tiers turn up where
 *
 * Danger sets a ceiling, and under it the finer a tier the rarer it is — `rollTier`. Loot and
 * shops both draw a plain item first and then its tier, so a village smith does not have a
 * Mythical sword on the wall. See `game-map/utils/Loot.ts` and `trade/utils/Shops.ts`.
 *
 * This reverses the old loot rule — *horizontal, not vertical; a drop is a different tool,
 * not a bigger number* — deliberately, at the user's request (2026-09-29).
 */

import { Item, Tier } from '../types/Item';
import { Rng } from '../../../shared/utils/Rng';
import { fromCopper, toCopper } from '../../trade/utils/Pricing';
import { parseDiceNotation } from '../../game-map/utils/Dice';

export type { Tier };

export const TIERS: readonly Tier[] = [
    'common', 'uncommon', 'rare', 'masterwork', 'legendary', 'mythical'
];

export const TIER_NAMES: Record<Tier, string> = {
    common: 'Common',
    uncommon: 'Uncommon',
    rare: 'Rare',
    masterwork: 'Masterwork',
    legendary: 'Legendary',
    mythical: 'Mythical'
};

/** What a derived version costs, as a multiple of the plain one. Named items keep their own price. */
export const TIER_PRICE: Record<Tier, number> = {
    common: 1, uncommon: 2, rare: 4, masterwork: 8, legendary: 16, mythical: 32
};

/** How often each tier turns up, before the danger ceiling cuts the list short. */
const TIER_WEIGHT: Record<Tier, number> = {
    common: 60, uncommon: 25, rare: 10, masterwork: 4, legendary: 1.5, mythical: 0.5
};

const SEPARATOR = '~';

export const tierOf = (item: Item): Tier => item.tier ?? 'common';

/** 0 for Common … 5 for Mythical — the bonus, and a magic item's power. */
export const tierRank = (tier: Tier | undefined): number =>
    Math.max(0, TIERS.indexOf(tier ?? 'common'));

/** The power a magic item casts its spell at. */
export const itemPower = (item: Item): number => tierRank(tierOf(item));

export const variantId = (baseId: string, tier: Tier): string =>
    tier === 'common' ? baseId : `${baseId}${SEPARATOR}${tier}`;

/** A derived version of something, rather than an authored record. */
export const isVariant = (item: Item): boolean => item.id.includes(SEPARATOR);

/** The authored record this came from — itself, for anything authored. */
export const authoredIdOf = (id: string): string => id.split(SEPARATOR)[0];

/**
 * Whether a tier would change anything about this item — damage that can be read, armour, or
 * a spell it casts. A Chair Leg with no damage, or arrows (whose bonus is on the shot, not the
 * bow), have nothing a tier could improve, and are left alone.
 */
export const takesTier = (item: Item): boolean => {
    if (item.slot === 'ammunition') return false;
    if (item.damage) return true;
    if ((item.armorValue ?? 0) > 0) return true;
    return !!item.magic?.spellId && item.magic.use !== 'passive';
};

/** A plain item — one that comes in every tier — rather than a named one. */
export const isPlain = (item: Item): boolean => tierOf(item) === 'common' && takesTier(item);

/**
 * Dice with the bonus added to the modifier: 1d8 → 1d8+2, 1d8+3 → 1d8+8. `undefined` when
 * the dice cannot be read (`1d8+1d6`), so the caller can put the bonus somewhere else.
 */
const addToDice = (dice: string, bonus: number): string | undefined => {
    const parsed = parseDiceNotation(dice);
    if (!parsed) return undefined;
    const modifier = parsed.modifier + bonus;
    return modifier === 0
        ? `${parsed.count}d${parsed.sides}`
        : `${parsed.count}d${parsed.sides}${modifier > 0 ? '+' : '-'}${Math.abs(modifier)}`;
};

/** The item with a tier's bonus written into its own numbers. */
const withBonus = (item: Item, tier: Tier): Item => {
    const bonus = tierRank(tier);
    if (bonus === 0) return item;

    const next: Item = { ...item };
    if (item.damage) {
        const grown = addToDice(item.damage, bonus);
        if (grown) next.damage = grown;
        else next.damageBonus = (item.damageBonus ?? 0) + bonus;
    }
    if ((item.armorValue ?? 0) > 0) next.armorValue = (item.armorValue ?? 0) + bonus;
    return next;
};

/** A plain item at a finer tier. */
export const derive = (item: Item, tier: Tier): Item => {
    if (tier === 'common') return item;
    const price = item.price
        ? fromCopper(toCopper(item.price) * TIER_PRICE[tier])
        : undefined;

    return {
        ...withBonus(item, tier),
        id: variantId(item.id, tier),
        name: `${TIER_NAMES[tier]} ${item.name}`,
        tier,
        baseId: item.id,
        ...(price ? { price } : {})
    };
};

/**
 * The catalogue as the game uses it: every plain item in all six tiers, and every named item
 * with its tier's bonus applied. Safe to call on its own output — anything already through
 * it carries a `baseId` and is passed along untouched, so a bonus is never applied twice.
 */
export const withTiers = (catalog: Item[]): Item[] => catalog.flatMap(item => {
    if (item.baseId !== undefined) return [item];

    if (isPlain(item)) {
        return [{ ...item, baseId: item.id }, ...TIERS.slice(1).map(tier => derive(item, tier))];
    }

    if (tierOf(item) !== 'common' && takesTier(item)) {
        return [{ ...withBonus(item, tierOf(item)), baseId: item.id }];
    }

    return [item];
});

/**
 * The finest tier this much danger allows: Uncommon at difficulty 1, Rare at 3, Masterwork at
 * 5, Legendary at 7, Mythical from 9. A starting cellar cannot hand out a Legendary blade.
 */
export const tierCeiling = (difficulty: number): number =>
    Math.max(1, Math.min(TIERS.length - 1, Math.floor((difficulty + 1) / 2)));

/** A tier for something found or sold at this difficulty. */
export const rollTier = (rng: Rng, difficulty: number): Tier => {
    const allowed = TIERS.slice(0, tierCeiling(difficulty) + 1);
    return rng.pickWeighted(allowed.map(tier => ({ value: tier, weight: TIER_WEIGHT[tier] })));
};

/** Whether a named item is fine enough to be out of place at this difficulty. */
export const withinReach = (item: Item, difficulty: number): boolean =>
    tierRank(tierOf(item)) <= tierCeiling(difficulty);

/**
 * `item` at `tier`, from the tiered catalogue — or the item itself when there is no such
 * version (a named item, or a catalogue that was never passed through `withTiers`).
 */
export const atTier = (catalog: Item[], item: Item, tier: Tier): Item =>
    isPlain(item)
        ? catalog.find(candidate => candidate.id === variantId(item.id, tier)) ?? item
        : item;

/**
 * Pick an item for a drop, a chest or a shelf: authored items only, nothing named beyond the
 * ceiling, and then a tier for it if it is plain.
 */
export const chooseTiered = (
    rng: Rng,
    catalog: Item[],
    candidates: Item[],
    difficulty: number
): Item | null => {
    const pool = candidates.filter(item => !isVariant(item) && withinReach(item, difficulty));
    if (pool.length === 0) return null;
    const item = rng.pick(pool);
    return isPlain(item) ? atTier(catalog, item, rollTier(rng.derive('tier'), difficulty)) : item;
};
