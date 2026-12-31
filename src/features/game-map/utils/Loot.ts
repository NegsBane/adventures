/**
 * Loot generation.
 *
 * Seeded (ADR-005), so the same chest on the same seed always holds the same thing —
 * which also satisfies the charter's **deterministic acquisition** rule: wanting a
 * particular kind of gear means going somewhere specific, never re-rolling a slot machine.
 *
 * ## Breadth first, then tier
 *
 * The tables are weighted by *category breadth*: what a drop **is** comes first, and it is a
 * different tool before it is a bigger number. Since 2026-09-29 it is also a **tier** —
 * Common to Mythical — rolled against the danger of the place (`items/utils/Tiers.ts`). That
 * reverses the charter's old *horizontal, not vertical* rule, at the user's request: a
 * Rare Longsword is a better Longsword. The ceiling keeps it honest — nothing finer than
 * Uncommon at difficulty 1.
 *
 * Since 2026-12-31 it grows with the level of the monsters around it, at half their pace
 * (`rollBonus`), and a dungeon's boss may leave something as good as the boss itself
 * (`rollBossPrize`).
 */

import { Item, ItemCategory } from '../../items/types/Item';
import { chooseTiered, isPlain, withPlus } from '../../items/utils/Tiers';
import { Rng } from '../../../shared/utils/Rng';

/** Categories a defeated monster can drop, with relative weights. */
const MONSTER_DROP_WEIGHTS: Array<{ category: ItemCategory; weight: number }> = [
    { category: 'Weapon', weight: 3 },
    { category: 'Armor', weight: 3 },
    { category: 'Food', weight: 4 },
    { category: 'General Gear', weight: 3 },
    { category: 'Medical Supplies', weight: 2 },
    { category: 'Survival Gear', weight: 2 },
    { category: 'Trade Goods', weight: 1 },
    { category: 'Currency', weight: 2 }
];

/** Chests skew toward the useful and the valuable, but still span categories. */
const CHEST_WEIGHTS: Array<{ category: ItemCategory; weight: number }> = [
    { category: 'Weapon', weight: 3 },
    { category: 'Armor', weight: 3 },
    { category: 'Currency', weight: 3 },
    { category: 'Trade Goods', weight: 2 },
    { category: 'Medical Supplies', weight: 2 },
    { category: 'Exploration Tools', weight: 2 },
    { category: 'Intrusion Tools', weight: 1 },
    { category: 'Crafting Tools', weight: 1 }
];

/** What somebody great leaves behind: a giant fell for a splint and a blanket roll. */
const GREAT_WEIGHTS: Array<{ category: ItemCategory; weight: number }> = [
    { category: 'Weapon', weight: 4 },
    { category: 'Armor', weight: 4 },
    { category: 'Trade Goods', weight: 3 },
    { category: 'Medical Supplies', weight: 1 }
];

const pickFromCategories = (
    rng: Rng,
    catalog: Item[],
    weights: Array<{ category: ItemCategory; weight: number }>,
    /** How dangerous the place is — sets the finest tier that can turn up. See `Tiers.ts`. */
    difficulty = 1
): Item | null => {
    // Only offer categories the catalog can actually satisfy.
    const available = weights
        .map(entry => ({
            value: entry.category,
            weight: catalog.some(item => item.category === entry.category) ? entry.weight : 0
        }))
        .filter(entry => entry.weight > 0);

    if (available.length === 0) return null;

    const category = rng.pickWeighted(available);
    /* Never a crude tool: made, not found (`items/utils/Wear.ts`). */
    const candidates = catalog.filter(item => item.category === category && !item.wearsOut);
    /* An authored item, then its tier — never a Mythical sword out of a cellar. See `Tiers.ts`. */
    return chooseTiered(rng, catalog, candidates, difficulty);
};

/**
 * Items dropped by a defeated monster.
 *
 * Drop chance and count scale gently with level, so a tougher fight is worth more without
 * making earlier gear obsolete.
 *
 * **A creature that owns nothing drops nothing** — the rule `rollMonsterCoin` already
 * applied to money, now applied to goods, and read off the same table. Without it a bat
 * swarm dropped a pair of Sabatons, which is the wolf-with-silver dishonesty in armour.
 * A category the table does not know keeps the old behaviour rather than silently
 * dropping nothing.
 */
export const rollMonsterDrops = (options: {
    rng: Rng;
    catalog: Item[];
    monsterLevel?: number;
    /** The roster's `race.category`. */
    category?: string;
    /** One nobody fells for nothing: always leaves something, whatever its kind (`Might.isGreat`). */
    certain?: boolean;
}): Item[] => {
    const { rng, catalog, monsterLevel = 1, category, certain = false } = options;
    if (catalog.length === 0) return [];
    if (!certain && category !== undefined && COIN_BY_CATEGORY[category] === 0) return [];

    // 55% at level 1, rising slowly, capped so drops never become guaranteed.
    const dropChance = Math.min(0.85, 0.55 + (monsterLevel - 1) * 0.03);
    if (!rng.bool(dropChance) && !certain) return [];

    const count = rng.int(1, monsterLevel >= 5 || certain ? 2 : 1);
    const drops: Item[] = [];

    for (let i = 0; i < count; i++) {
        /* And what it had is better than its level says: whoever wants it has to get past it. */
        const item = pickFromCategories(
            rng.derive(`drop:${i}`), catalog, certain ? GREAT_WEIGHTS : MONSTER_DROP_WEIGHTS, monsterLevel + (certain ? 3 : 0));
        if (item) drops.push(item);
    }

    return drops;
};

/** How often a dungeon's boss leaves something as good as itself. */
export const PRIZE_CHANCE = 1 / 3;

/**
 * What the boss of a dungeon may leave besides: a weapon or a piece of armor with a bonus of the boss's own
 * level, twice what anything else down there has. It is why one goes to the bottom, and not only to the third floor.
 */
export const rollBossPrize = (options: { rng: Rng; catalog: Item[]; level: number }): Item | null => {
    const { rng, catalog, level } = options;
    if (!rng.derive('prize').bool(PRIZE_CHANCE)) return null;
    const pool = catalog.filter(item => (item.category === 'Weapon' || item.category === 'Armor') && isPlain(item) && !item.wearsOut);
    return pool.length > 0 ? withPlus(catalog, rng.derive('prize-kind').pick(pool), level) : null;
};

/**
 * How much coin a kind of creature is carrying, as a multiple of its level.
 *
 * The question is not *how dangerous is it* but **does this thing use money**, and that
 * is almost entirely a fact about the category it belongs to. A giant rat has no pockets
 * and no reason; a goblin has both. Reaching into a wolf and finding silver is the kind
 * of small dishonesty that teaches a player to stop reading the world.
 *
 * Read off `race.category`, which the roster has carried since it was written and which
 * nothing had ever consulted.
 *
 * ## The three that are not obvious
 *
 * **Undead** carry coin, because they were people and were buried with it. **Draconic**
 * carry the most of anything, because a hoard is the whole idea of a dragon. **Spirits**
 * carry none despite once being people — they have no hands, and a ghost with a purse is
 * a joke rather than a monster.
 *
 * ## Copper per level, calibrated against what things cost
 *
 * A gold is a hundred copper and the catalogue sells swords at 5 to 30 gold, so the
 * numbers here are in **hundreds** rather than tens. The first draft used tens and
 * measured out at 0.67 gold for a whole dungeon floor — technically a reward, and small
 * enough that a player would stop reading the line. A level-two humanoid now carries
 * about a gold, and eight kills on a floor come to roughly five: real money against a
 * fifteen-gold sword, and nowhere near enough to buy one outright.
 */
const COIN_BY_CATEGORY: Record<string, number> = {
    Humanoids: 100,
    Vampires: 160,
    Draconic: 320,
    Undead: 65,
    Giants: 80,
    Demons: 110,
    Hybrids: 50,
    Aberrations: 50,
    Aquatic: 25,

    /* Everything below owns nothing, and that is the point of listing it. */
    Beasts: 0,
    Swarms: 0,
    Elementals: 0,
    Constructs: 0,
    Spirits: 0
};

/**
 * The coin on a defeated monster, in copper.
 *
 * Seeded off the entity like every other drop, so the same kill always yields the same
 * purse — the charter’s deterministic-acquisition rule applies to money as much as to a
 * sword, and a re-rollable coin drop is the slot machine it forbids.
 *
 * A wide spread around the average (half to one and a half), because a *range* is what
 * makes a purse worth opening; a number that is always the same is a tax rebate.
 */
export const rollMonsterCoin = (options: {
    rng: Rng;
    category?: string;
    monsterLevel?: number;
}): number => {
    const { rng, category, monsterLevel = 1 } = options;

    const per = COIN_BY_CATEGORY[category ?? ''] ?? 0;
    if (per <= 0) return 0;

    /* Not every one of them is carrying anything. A third are broke. */
    if (!rng.bool(0.66)) return 0;

    const average = per * Math.max(1, monsterLevel);
    return Math.max(1, Math.round(average * (0.5 + rng.next())));
};

/** Contents of a treasure chest. Always yields something — an empty chest is just a tease. */
export const rollChestContents = (options: {
    rng: Rng;
    catalog: Item[];
    difficulty?: number;
}): Item[] => {
    const { rng, catalog, difficulty = 1 } = options;
    if (catalog.length === 0) return [];

    const count = rng.int(1, Math.min(4, 1 + Math.floor(difficulty / 2)));
    const contents: Item[] = [];

    for (let i = 0; i < count; i++) {
        const item = pickFromCategories(rng.derive(`chest:${i}`), catalog, CHEST_WEIGHTS, difficulty);
        if (item) contents.push(item);
    }

    return contents;
};

/**
 * The money in a chest below the ground, in copper: one to three gold for each point of its difficulty.
 *
 * A lock that took two people a quarter of an hour had one gold coin and a stick of chalk behind it.
 */
export const rollChestCoin = (options: { rng: Rng; difficulty?: number }): number =>
    Math.round(Math.max(1, options.difficulty ?? 1) * options.rng.derive('chest-coin').int(100, 300));

/**
 * Resolve a `random_item_spot` marker: a single ordinary item lying on the floor.
 */
export const rollFloorItem = (options: { rng: Rng; catalog: Item[]; difficulty?: number }): Item | null => {
    const { rng, catalog, difficulty = 1 } = options;
    if (catalog.length === 0) return null;
    return pickFromCategories(rng, catalog, MONSTER_DROP_WEIGHTS, difficulty);
};
