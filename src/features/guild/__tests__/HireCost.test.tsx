/**
 * Hiring is where gold finally leaves the purse.
 *
 * The guild panel has refused unaffordable hires since it was written, but nothing ever
 * charged for an affordable one — the party could hire the whole roster on an empty purse
 * and the refusal meant nothing. Quest rewards now give an income, so there is finally
 * something for it to be spent on.
 *
 * The charter's line holds either side of this: gold is for luxury, never for the right to
 * keep playing. Guild healing stays free.
 */

import { canAfford, deduct } from '../utils/HireGeneration';
import { Price } from '../../items/types/Item';

const purse = (gold: number, silver = 0, copper = 0): Price => ({ gold, silver, copper });

describe('affording a hire', () => {
    it('allows a purse that exactly covers the fee', () => {
        expect(canAfford(purse(25), purse(25))).toBe(true);
    });

    it('refuses a purse one copper short', () => {
        expect(canAfford(purse(24, 9, 9), purse(25))).toBe(false);
    });

    it('counts silver and copper toward a gold price', () => {
        // 100 silver is 10 gold.
        expect(canAfford(purse(0, 100, 0), purse(10))).toBe(true);
    });

    it('refuses any fee on an empty purse', () => {
        expect(canAfford(purse(0), purse(1))).toBe(false);
    });
});

describe('paying a hire', () => {
    it('takes the fee out of the purse', () => {
        expect(deduct(purse(30), purse(10))).toEqual(purse(20));
    });

    it('makes change across denominations', () => {
        // 1 gold less 5 copper leaves 9 silver 5 copper.
        expect(deduct(purse(1), purse(0, 0, 5))).toEqual({ gold: 0, silver: 9, copper: 5 });
    });

    it('empties the purse exactly when the fee matches it', () => {
        expect(deduct(purse(25), purse(25))).toEqual(purse(0));
    });

    /** A negative purse would be a debt the game has no concept of. */
    it('never leaves a negative balance', () => {
        const result = deduct(purse(1), purse(100));
        expect(result.gold).toBeGreaterThanOrEqual(0);
        expect(result.silver).toBeGreaterThanOrEqual(0);
        expect(result.copper).toBeGreaterThanOrEqual(0);
    });

    it('always normalises to the largest coins', () => {
        const result = deduct(purse(5), purse(0, 3, 7));
        expect(result.silver).toBeLessThan(10);
        expect(result.copper).toBeLessThan(10);
    });

    it('leaves the purse alone when nothing is owed', () => {
        expect(deduct(purse(7, 3, 2), purse(0))).toEqual(purse(7, 3, 2));
    });
});
