/**
 * Bulk goods, bought in one town and sold in another.
 *
 * The Market panel has quoted a spread on thirteen commodities since it was built, and
 * there was nowhere to act on any of it — a price list for goods that did not exist. The
 * question it invited ("where can these be bought and sold?") had no answer.
 *
 * This is the answer. A commodity is a **load**: an amount of grain or ore or furs large
 * enough to be worth hauling and too large to be an inventory item. The party carries loads
 * on the run itself (`session.cargo`) rather than in anyone's pack, because the interesting
 * question about a load of salt is *where to take it*, not who is holding it.
 *
 * ## Why this is a trade rather than a money printer
 *
 * - `Pricing.ts` already clamps the local multiplier to 0.4–2.5, and the sell spread takes
 *   30% off. So the best possible round trip is buy at 0.4 and sell at 2.5 × 0.7 = 1.75 —
 *   a real profit, and one that costs the days it takes to walk between two regions that
 *   disagree that sharply.
 * - `CARGO_CAPACITY` bounds a run. Trade is a thing you do *while* travelling, not instead
 *   of travelling.
 * - Nothing is gated on it. A party that never buys a load of anything can finish the game;
 *   the charter's rule about gold holds (see `Services.ts`).
 */

import { Price } from '../../items/types/Item';
import { cartHold } from '../../party/types/Conveyance';
import { PricingContext, priceFor, sellPriceFor, fromCopper, toCopper } from './Pricing';

/**
 * How many loads the party can haul at once.
 *
 * Small on purpose. The margin on a good run is a few gold, which is a meaningful sum next
 * to a mercenary's fee and nowhere near enough to trivialise anything.
 */
export const CARGO_CAPACITY = 24;

export interface Commodity {
    /** The tag `Pricing` and `Biome` both already speak. */
    tag: string;
    name: string;
    /** Copper for one load, before any local adjustment. */
    base: number;
    description: string;
}

/**
 * The thirteen goods the world's biomes have opinions about.
 *
 * Base prices are spread widely so that *what* you carry matters as much as where: a cart
 * of peat is a rounding error, a cart of gems is most of a run's purse and a reason to
 * avoid the road after dark.
 */
export const COMMODITIES: Commodity[] = [
    { tag: 'grain', name: 'Grain', base: 40, description: 'Sacked and heavy. Everywhere wants it in winter.' },
    { tag: 'timber', name: 'Timber', base: 35, description: 'Sawn planks. Worth nothing in a forest.' },
    { tag: 'ore', name: 'Ore', base: 60, description: 'Raw and unsmelted. The smith upstream will want it.' },
    { tag: 'stone', name: 'Cut stone', base: 25, description: 'Dressed blocks. Bulky, dull, and always needed.' },
    { tag: 'salt', name: 'Salt', base: 55, description: 'Keeps meat through a winter. Inland, that is the whole argument.' },
    { tag: 'fish', name: 'Salt fish', base: 30, description: 'Barrelled. Travels better than it tastes.' },
    { tag: 'livestock', name: 'Livestock', base: 90, description: 'Walks itself, eats the profit, and arrives worth more.' },
    { tag: 'game', name: 'Game', base: 45, description: 'Hung and salted. A forest sells it; a city pays for it.' },
    { tag: 'herbs', name: 'Herbs', base: 70, description: 'Dried and bundled. The apothecary two valleys on has none.' },
    { tag: 'furs', name: 'Furs', base: 110, description: 'Baled. The further south you take them, the better they do.' },
    { tag: 'gems', name: 'Rough gems', base: 300, description: 'Uncut. Light, valuable, and an excellent reason to be robbed.' },
    { tag: 'peat', name: 'Peat', base: 20, description: 'Cut and stacked. Burns badly and cheaply.' },
    { tag: 'water', name: 'Fresh water', base: 15, description: 'Casked. Worthless in the rain and priceless in the dunes.' }
];

export const COMMODITY_BY_TAG = new Map(COMMODITIES.map(good => [good.tag, good]));

const basePrice = (commodity: Commodity): Price => fromCopper(commodity.base);

/** What one load costs here. */
export const buyPrice = (commodity: Commodity, context: PricingContext): Price =>
    priceFor(basePrice(commodity), commodity.tag, context);

/** What a dealer here will pay for one load. Always below the buy price — that is the trade. */
export const salePrice = (commodity: Commodity, context: PricingContext): Price =>
    sellPriceFor(basePrice(commodity), commodity.tag, context);

export type Cargo = Record<string, number>;

/** Loads currently carried, across every commodity. */
export const cargoLoad = (cargo: Cargo | undefined): number =>
    Object.values(cargo ?? {}).reduce((total, loads) => total + Math.max(0, loads), 0);

/**
 * How many loads the party can carry: what it can shoulder, and whatever its cart adds — a hand
 * cart or a wagon with a team (`party/types/Conveyance.ts`, `cartHold`).
 */
export const cargoCapacity = (conveyances?: string[]): number =>
    CARGO_CAPACITY + cartHold(conveyances);

export const cargoSpace = (cargo: Cargo | undefined, capacity = CARGO_CAPACITY): number =>
    Math.max(0, capacity - cargoLoad(cargo));

export const loadsOf = (cargo: Cargo | undefined, tag: string): number =>
    Math.max(0, (cargo ?? {})[tag] ?? 0);

export interface TradeResult {
    ok: boolean;
    /** Why not, in words the panel can show without translating. */
    reason?: string;
    cargo: Cargo;
    purse: Price;
}

/**
 * Buy loads.
 *
 * Refuses rather than partially filling: a purchase that silently bought three of the five
 * you asked for would be the kind of quiet surprise the charter's clarity rule rules out.
 */
export const buyCargo = (options: {
    cargo: Cargo | undefined;
    purse: Price;
    commodity: Commodity;
    loads: number;
    context: PricingContext;
    /** What the party can carry — `cargoCapacity`. The plain limit when left out. */
    capacity?: number;
}): TradeResult => {
    const { cargo = {}, purse, commodity, loads, context } = options;

    if (loads <= 0) return { ok: false, reason: 'Nothing to buy.', cargo, purse };
    if (loads > cargoSpace(cargo, options.capacity)) {
        return { ok: false, reason: 'You cannot carry that much.', cargo, purse };
    }

    const cost = toCopper(buyPrice(commodity, context)) * loads;
    if (toCopper(purse) < cost) {
        return { ok: false, reason: 'Not enough coin.', cargo, purse };
    }

    return {
        ok: true,
        cargo: { ...cargo, [commodity.tag]: loadsOf(cargo, commodity.tag) + loads },
        purse: fromCopper(toCopper(purse) - cost)
    };
};

/** Sell loads to a dealer here. */
export const sellCargo = (options: {
    cargo: Cargo | undefined;
    purse: Price;
    commodity: Commodity;
    loads: number;
    context: PricingContext;
}): TradeResult => {
    const { cargo = {}, purse, commodity, loads, context } = options;

    const held = loadsOf(cargo, commodity.tag);
    if (loads <= 0) return { ok: false, reason: 'Nothing to sell.', cargo, purse };
    if (loads > held) return { ok: false, reason: 'You are not carrying that much.', cargo, purse };

    const paid = toCopper(salePrice(commodity, context)) * loads;
    const remaining = held - loads;
    const next = { ...cargo };
    if (remaining > 0) next[commodity.tag] = remaining;
    else delete next[commodity.tag];

    return { ok: true, cargo: next, purse: fromCopper(toCopper(purse) + paid) };
};

/**
 * What the party stands to make or lose on what it is carrying, right here.
 *
 * Shown rather than left to be worked out, because the whole point of a spread is that the
 * player can see it and decide. Positive means this is a good place to sell.
 */
export const cargoValueHere = (cargo: Cargo | undefined, context: PricingContext): Price =>
    fromCopper(
        Object.entries(cargo ?? {}).reduce((total, [tag, loads]) => {
            const commodity = COMMODITY_BY_TAG.get(tag);
            if (!commodity || loads <= 0) return total;
            return total + toCopper(salePrice(commodity, context)) * loads;
        }, 0)
    );
