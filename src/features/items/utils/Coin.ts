/**
 * Money is not luggage.
 *
 * The catalogue carries three `Currency` items — a Gold Coin, a Silver Coin and a Copper
 * Coin — because a coin is a thing that can sit on a dungeon floor and be drawn in a chest,
 * and the item model is how anything gets onto a floor. That part is right.
 *
 * What was wrong is what happened when the party picked one up: it went into somebody's
 * **pack**, as a line item weighing 0.02 lb, beside the bedroll. So a run accumulated
 * *Copper Coin ×1* and *Silver Coin ×1* rows in an inventory the player has to scroll, none
 * of which could be spent, while the purse the shops actually read stayed where it was.
 * Reported from a screenshot of exactly that.
 *
 * ## Worth, read off the price
 *
 * A coin's value is its own price — `Gold Coin` is priced at one gold — so there is no second
 * table to keep in step with the first. Somebody who edits the catalogue and decides a gold
 * coin is worth eighty copper gets a world where it is worth eighty copper, which is the
 * behaviour every other open vocabulary in this codebase has.
 *
 * A coin with no price at all is worth nothing rather than a guess: the alternative is
 * inventing money, and a currency item somebody drew and never priced should not quietly
 * mint itself.
 */

import { Item, Price } from '../types/Item';

/** Whether this is money rather than a thing. */
export const isCoin = (item: Item): boolean => item.category === 'Currency';

/** What one of them is worth, in copper. */
export const coinWorth = (item: Item): number => {
    const price = item.price;
    if (!price) return 0;
    return price.gold * 100 + price.silver * 10 + price.copper;
};

/**
 * Split a pile of found things into the coin and the rest.
 *
 * One function so both places the party picks something up — a chest and a body — divert
 * money the same way. They did not use to do anything at all with it, and two copies of
 * this rule would have meant fixing one of them.
 */
export const partitionCoin = (found: Item[]): {
    /** Everything that goes in a pack. */
    goods: Item[];
    /** What the purse gains, in copper. */
    copper: number;
    /** The coins themselves, for saying what was found. */
    coins: Item[];
} => {
    const coins = found.filter(isCoin);

    return {
        goods: found.filter(item => !isCoin(item)),
        copper: coins.reduce((total, item) => total + coinWorth(item), 0),
        coins
    };
};

/** Copper as gold, silver and copper again. The inverse of `coinWorth`. */
export const asPrice = (copper: number): Price => ({
    gold: Math.floor(copper / 100),
    silver: Math.floor((copper % 100) / 10),
    copper: copper % 10
});
