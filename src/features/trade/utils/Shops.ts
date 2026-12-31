/**
 * A shopkeeper's stock, and what they will pay for yours.
 *
 * ## Stock is seeded on the shop and the week
 *
 * Exactly the shape the guild roster settled on, and for the same reason. A stock list that
 * was pure in the shop's position would make a smithy that has no mail today a smithy with
 * no mail forever, which is a building with no reason to revisit. A stock list re-rolled on
 * every visit would be a slot machine, which the charter forbids outright.
 *
 * Keying on the shop *and the week* gives the only honest version: what is on the shelf
 * today is on the shelf all week, coming back costs the days it takes, and a save reloaded
 * shows the same shelf it showed before.
 *
 * ## Prices come from the region
 *
 * `Pricing.ts` already knows that a mining region is thick with ore and short of grain. This
 * maps each item category onto the commodity its trade depends on, so that ecology reaches
 * the shops: a smith in the mountains sells cheap steel, and the same blade costs half again
 * as much out on the moor. Nothing else in the game made the biome data *cost* anything.
 */

import { Item, ItemCategory, Price } from '../../items/types/Item';
import { Rng } from '../../../shared/utils/Rng';
import { TownService } from './Services';
import { PricingContext, priceFor, sellPriceFor, toCopper, fromCopper } from './Pricing';
import { isAmmunition } from '../../items/utils/Ammunition';
import { secondHand, worthOf } from '../../items/utils/Worth';
import { atTier, isPlain, isVariant, rollTier, withinReach } from '../../items/utils/Tiers';

/**
 * The commodity a category's price rides on.
 *
 * A rough mapping and deliberately so — the point is that a region's economy is felt in the
 * shops at all, not that a buckler is priced off a precise bill of materials.
 */
const TRADE_TAG: Record<ItemCategory, string> = {
    Weapon: 'ore',
    Armor: 'ore',
    Food: 'grain',
    'General Gear': 'timber',
    'Crafting Tools': 'ore',
    'Survival Gear': 'timber',
    'Exploration Tools': 'timber',
    'Intrusion Tools': 'ore',
    'Medical Supplies': 'herbs',
    'Trade Goods': 'salt',
    'Social Items': 'gems',
    'Worker Tools': 'timber',
    Currency: 'gems',
    Materials: 'ore'
};

export const tradeTagFor = (item: Item): string => TRADE_TAG[item.category] ?? 'salt';

/**
 * ---- What a shop will touch, beyond the categories it deals in --------------
 *
 * A category is the right unit for most trades and the wrong one for three of them, and
 * the three are the ones a player asks for by name.
 *
 * A **fletcher** deals in `Weapon` and would otherwise stock greatswords. A **bowyer**
 * the same. And every magical thing in the catalogue — twenty-four of them, wands,
 * staves, scrolls, rings — is filed under `General Gear` or `Medical Supplies`, so
 * without a second question the person selling lamp oil also sells the Rod of Winter,
 * and the hedgewitch has nothing to her name that the pedlar has not.
 *
 * A **word** rather than a predicate on the service, for the usual reason: a vocabulary
 * can be authored as data and a closure cannot, and `Services.ts` stays a table that names
 * things rather than a table that contains code.
 */
export interface StockFilter {
    /** How the shelf describes itself, for the heading. */
    label: string;
    matches: (item: Item) => boolean;
}

/** The words a `TownService.only` may use. */
export const STOCK_FILTERS: Record<string, StockFilter> = {
    /*
     * Anything with `magic` on it — see `items/types/Item.ts`.
     *
     * Read off the field rather than off a category, because there is no magical
     * category and there should not be: a Wand of Embers is general gear that happens
     * to be enchanted, and filing it separately would mean a second answer to *what
     * kind of thing is this* for every item somebody ever enchants.
     */
    magical: {
        label: 'Enchanted',
        matches: item => item.magic !== undefined
    },
    /*
     * And its opposite, which is what nearly every shop in a town actually keeps.
     *
     * Worth being explicit about rather than leaving as the default: a pedlar whose
     * cart might contain a Ring of the Ox makes the enchanter redundant, and
     * the charter’s gold-never-buys-survival line is easier to hold when the
     * remarkable things are sold by the remarkable people.
     */
    mundane: {
        label: 'Plain',
        matches: item => item.magic === undefined
    },
    /*
     * Anything shot or thrown.
     *
     * Matched on the name, which is how every other open vocabulary in this codebase
     * matches — the catalogue is the player’s to edit, and a fletcher who could only
     * stock the twenty bows that shipped would stop working the moment somebody drew a
     * twenty-first.
     */
    ranged: {
        label: 'Shot and thrown',
        /*
         * The name, or the fact that it is ammunition at all.
         *
         * The second half is not redundant. A *Pouch of Lead Shot* and a *Bandolier of
         * Throwing Knives* are exactly what a fletcher deals in and neither contains a word
         * this pattern was ever going to guess — measured at 9 of 13 quivers reaching a
         * fletcher's shelf before this line. `isAmmunition` asks the item rather than its
         * name, which is the more reliable question wherever it can be asked.
         */
        matches: item => isAmmunition(item)
            || /bow|sling|dart|javelin|arrow|bolt|quiver|quarrel|blowpipe|boomerang|chakram|net/i
                .test(item.name)
    },
    /*
     * And anything with an edge on it, which is a cutler’s whole trade.
     */
    edged: {
        label: 'Edged',
        matches: item => /sword|blade|dagger|knife|dirk|rapier|sabre|saber|scimitar|falchion|cleaver|razor|axe|glaive|halberd|spear|lance|pike/i
            .test(item.name)
    }
};

/** The filter a service names, if it names one it knows. */
export const filterFor = (service: TownService): StockFilter | null =>
    (service.only ? STOCK_FILTERS[service.only] : undefined) ?? null;

/**
 * Whether this shop has anything to do with this item at all.
 *
 * The category **and** the refinement, and both halves are used twice — once to decide
 * what is on the shelf and once to decide what the shopkeeper will take off your hands.
 * One function, so a fletcher who will not sell you a greatsword will not buy one either.
 */
export const dealsIn = (item: Item, service: TownService): boolean => {
    if (!service.deals.includes(item.category)) return false;
    const only = filterFor(service);
    return only ? only.matches(item) : true;
};

/**
 * What an item is worth before any market's mood: its catalogue price, or one worked out from what
 * it is (`items/utils/Worth.ts`). Never nothing: a shop would give it away. Shared with a base's
 * traders and contracts.
 */
export const basePriceOf = (item: Item): Price => worthOf(item);

/** What the party pays for it here. */
export const buyPriceFor = (item: Item, context: PricingContext): Price =>
    priceFor(basePriceOf(item), tradeTagFor(item), context);

/** What this shopkeeper will pay for it. */
export const offerPriceFor = (item: Item, context: PricingContext): Price =>
    sellPriceFor(fromCopper(toCopper(basePriceOf(item)) * secondHand(item)), tradeTagFor(item), context);

export interface StockEntry {
    item: Item;
    price: Price;
    /** How many are on the shelf. Spent purchases are tracked by the caller. */
    quantity: number;
}

/** Most a single shop will ever have on its shelves. A town is not a department store. */
export const MAX_STOCK_LINES = 8;

/** How many of an always-stocked item are on the shelf each week — see `TownService.stocks`. */
export const ALWAYS_STOCKED = 3;

/**
 * What is on the shelf.
 *
 * @param week Rosters and shelves both turn over weekly; pass `Math.floor(day / 7)`.
 */
export const shopStock = (options: {
    /** Stream for this particular shop — derive it from the marker, not from the run. */
    rng: Rng;
    catalog: Item[];
    service: TownService;
    context: PricingContext;
    week?: number;
    /** Scales how much a shop carries: a frontier hamlet stocks less than a city. */
    difficulty?: number;
}): StockEntry[] => {
    const { rng, catalog, service, context, week = 0, difficulty = 1 } = options;

    /*
     * What this shop always has, ahead of the week's sample — see `TownService.stocks`.
     * The authored item only, never a finer tier: a charter is a charter.
     */
    const always = (names: string[] | undefined): StockEntry[] => (names ?? []).flatMap(name => {
        const item = catalog.find(one => one.name === name && !isVariant(one));
        return item ? [{ item, price: buyPriceFor(item, context), quantity: ALWAYS_STOCKED }] : [];
    });
    const kept = always(service.stocks);
    /* After the draw, not before it: one name more or less in the hat would change every shelf (`TownService.tools`). */
    const tools = always(service.tools);
    const withTools = (drawn: StockEntry[]): StockEntry[] =>
        [...kept, ...tools, ...drawn.filter(entry => !tools.some(tool => tool.item.id === entry.item.id))];

    if (service.deals.length === 0) return withTools([]);

    // Sorted by id so the pool is a stable order whatever the catalogue's own order is —
    // otherwise the same seed would stock different shelves after an item was renamed.
    /*
     * Authored items only, and nothing named finer than this place could sell — the tier is
     * rolled per line below. Without it the shelf sampled every derived version too, and a
     * village smith hung a Mythical sword on the wall. See `items/utils/Tiers.ts`.
     */
    const keptIds = new Set(kept.map(entry => entry.item.id));
    const eligible = catalog
        .filter(item => dealsIn(item, service) && !keptIds.has(item.id))
        /* Nobody sells a crude tool: it is what a party makes when it has nothing (`items/utils/Wear.ts`). */
        .filter(item => !isVariant(item) && withinReach(item, difficulty) && !item.wearsOut)
        .sort((a, b) => a.id.localeCompare(b.id));

    if (eligible.length === 0) return withTools([]);

    const stream = rng.derive(`stock:${week}`);
    const lines = Math.min(
        eligible.length,
        MAX_STOCK_LINES,
        Math.max(2, 3 + Math.floor(difficulty / 2))
    );

    return withTools(stream.sample(eligible, lines).map(authored => {
        const item = isPlain(authored)
            ? atTier(catalog, authored, rollTier(stream.derive(`tier:${authored.id}`), difficulty))
            : authored;
        return {
            item,
            price: buyPriceFor(item, context),
            // Small numbers. A shop that can outfit a whole party at once removes the reason
            // to ever visit another one.
            quantity: stream.int(1, 3)
        };
    }));
};

export interface PurseResult {
    ok: boolean;
    reason?: string;
    purse: Price;
}

export const canPay = (purse: Price, cost: Price): boolean =>
    toCopper(purse) >= toCopper(cost);

export const pay = (purse: Price, cost: Price): PurseResult =>
    canPay(purse, cost)
        ? { ok: true, purse: fromCopper(toCopper(purse) - toCopper(cost)) }
        : { ok: false, reason: 'Not enough coin.', purse };

export const receive = (purse: Price, amount: Price): Price =>
    fromCopper(toCopper(purse) + toCopper(amount));

/**
 * Whether this shopkeeper has any use for a thing the party is carrying.
 *
 * A smith will not buy your rations. Refusing is better than quoting a derisory price:
 * "he has no use for that" is a fact about the world, where "1 copper" is a number that
 * looks like a bug.
 */
export const willBuy = (item: Item, service: TownService): boolean =>
    dealsIn(item, service);
