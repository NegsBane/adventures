/**
 * Money is not luggage.
 *
 * The rule is one line and the reason it needs a test is that it has **two call sites** — a
 * body and a chest — and the whole point of the module is that they cannot drift apart.
 */

import { Item } from '../../types/Item';
import { isCoin, coinWorth, partitionCoin, asPrice } from '../Coin';

const coin = (name: string, price: Item['price']): Item =>
    ({ id: name, name, weight: 0.02, category: 'Currency', price } as Item);

const thing = (name: string): Item =>
    ({ id: name, name, weight: 2, category: 'General Gear' } as Item);

const GOLD = coin('Gold Coin', { gold: 1, silver: 0, copper: 0 });
const SILVER = coin('Silver Coin', { gold: 0, silver: 1, copper: 0 });
const COPPER = coin('Copper Coin', { gold: 0, silver: 0, copper: 1 });

describe('telling money from things', () => {
    it('knows a coin by its category, not its name', () => {
        expect(isCoin(GOLD)).toBe(true);
        expect(isCoin(thing('Gold Ring'))).toBe(false);
    });

    /**
     * Worth is read off the item's own price rather than a second table.
     *
     * So somebody who edits the catalogue and decides a gold coin is worth eighty copper
     * gets a world where it is worth eighty copper — the behaviour every other open
     * vocabulary here has.
     */
    it('reads a coin\'s worth off its price', () => {
        expect(coinWorth(GOLD)).toBe(100);
        expect(coinWorth(SILVER)).toBe(10);
        expect(coinWorth(COPPER)).toBe(1);
        expect(coinWorth(coin('Odd Coin', { gold: 0, silver: 8, copper: 0 }))).toBe(80);
    });

    /**
     * A currency item nobody priced is worth nothing, not a guess.
     *
     * The alternative is inventing money: a coin somebody drew and forgot to price would
     * quietly mint itself every time one was found.
     */
    it('is worth nothing when nobody priced it', () => {
        expect(coinWorth({ id: 'x', name: 'Blank', weight: 0, category: 'Currency' } as Item))
            .toBe(0);
    });
});

describe('splitting a haul', () => {
    it('sends coin to the purse and everything else to the pack', () => {
        const haul = partitionCoin([thing('Rope'), GOLD, thing('Torch'), SILVER]);

        expect(haul.goods.map(one => one.name)).toEqual(['Rope', 'Torch']);
        expect(haul.coins.map(one => one.name)).toEqual(['Gold Coin', 'Silver Coin']);
        expect(haul.copper).toBe(110);
    });

    it('leaves a haul with no coin in it entirely alone', () => {
        const haul = partitionCoin([thing('Rope')]);
        expect(haul.copper).toBe(0);
        expect(haul.coins).toHaveLength(0);
        expect(haul.goods).toHaveLength(1);
    });

    it('handles a haul that is nothing but coin', () => {
        const haul = partitionCoin([GOLD, GOLD, COPPER]);
        expect(haul.goods).toHaveLength(0);
        expect(haul.copper).toBe(201);
    });

    it('copes with an empty haul', () => {
        expect(partitionCoin([])).toEqual({ goods: [], copper: 0, coins: [] });
    });
});

describe('copper back into coins', () => {
    it('is the inverse of what a coin is worth', () => {
        expect(asPrice(110)).toEqual({ gold: 1, silver: 1, copper: 0 });
        expect(asPrice(100)).toEqual({ gold: 1, silver: 0, copper: 0 });
        expect(asPrice(9)).toEqual({ gold: 0, silver: 0, copper: 9 });
        expect(asPrice(0)).toEqual({ gold: 0, silver: 0, copper: 0 });
    });

    it('round-trips whatever a pile of coins was worth', () => {
        const { copper } = partitionCoin([GOLD, GOLD, SILVER, COPPER, COPPER]);
        const price = asPrice(copper);
        expect(price.gold * 100 + price.silver * 10 + price.copper).toBe(copper);
    });
});
