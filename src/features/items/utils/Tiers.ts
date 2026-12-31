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

/** The item with a bonus written into its own numbers. */
const withBonus = (item: Item, bonus: number): Item => {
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
        ...withBonus(item, tierRank(tier)),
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
        return [{ ...withBonus(item, tierRank(tierOf(item))), baseId: item.id }];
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

/** The bonus of the finest tier that has a name. */
const NAMED_MOST = TIERS.length - 1;

/** What each point past the finest tier adds to a price, as a share of the Mythical one. */
const PRICE_PAST = 0.5;

/**
 * A plain item with a bonus, also past the end of the ladder: "Mythical Longsword +7".
 *
 * The six tiers end at +5, and monsters do not: what a boss of level seven leaves behind has seven. The
 * catalogue does not list these, since there is no last one. Whoever hands one out also adds it to what the
 * run has made (`mintItem`), as with a relic: see `unlisted`.
 */
export const withPlus = (catalog: Item[], item: Item, bonus: number): Item => {
    if (!isPlain(item) || bonus <= 0) return item;
    const finest = atTier(catalog, item, TIERS[Math.min(NAMED_MOST, bonus)]);
    if (bonus <= NAMED_MOST || finest === item) return finest;

    const past = bonus - NAMED_MOST;
    return {
        ...withBonus(finest, past),
        id: `${finest.id}${SEPARATOR}${bonus}`,
        name: `${finest.name} +${bonus}`,
        ...(finest.price ? { price: fromCopper(Math.round(toCopper(finest.price) * (1 + PRICE_PAST * past))) } : {})
    };
};

/** Those of the things found that no catalogue knows: to be added to it before anybody carries one. */
export const unlisted = (catalog: Item[], found: Item[]): Item[] => {
    const known = new Set(catalog.map(item => item.id));
    return found.filter((item, at) => !known.has(item.id) && found.findIndex(one => one.id === item.id) === at);
};

/** The best bonus on what is found where monsters have this level: half of it, and one in the first country. */
export const bonusCeiling = (level: number): number => Math.max(1, Math.floor((level + 1) / 2));

/** How far below the best the least of it is: past that, plain steel is no longer worth picking up. */
const BONUS_SPREAD = 4;

/** Each point of a bonus is this much rarer than the one before, and at most as common again far out. */
const PER_POINT = 0.4;
const LIFT_PER_LEVEL = 0.15;
const MOST_LIFT = 2.6;

/**
 * The bonus of something found, half the monsters' level at best (`MonsterLevels.ts`).
 *
 * Not only the best grows: with the ceiling alone, six in ten things out of a dungeon at the end of the
 * world were still Common. So the finer ones also become less rare, and the whole range moves up in the end.
 */
export const rollBonus = (rng: Rng, level: number): number => {
    const most = bonusCeiling(level);
    const least = Math.max(0, most - 1 - BONUS_SPREAD);
    const lift = Math.min(MOST_LIFT, 1 + LIFT_PER_LEVEL * (Math.max(1, level) - 1));
    return rng.pickWeighted(Array.from({ length: most - least + 1 }, (_, at) => ({
        value: least + at, weight: Math.pow(PER_POINT * lift, at)
    })));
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
 * ceiling, and then a bonus for it if it is plain.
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
    return withPlus(catalog, item, isPlain(item) ? rollBonus(rng.derive('tier'), difficulty) : 0);
};
