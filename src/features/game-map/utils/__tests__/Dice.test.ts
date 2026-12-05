import {
    parseDiceNotation,
    parseDiceTerms,
    rollDice,
    rollDamage,
    minimumRoll,
    maximumRoll,
    averageRoll
} from '../Dice';

describe('Dice', () => {
    describe('parseDiceNotation', () => {
        it('parses standard notation', () => {
            expect(parseDiceNotation('1d8')).toEqual({ count: 1, sides: 8, modifier: 0 });
            expect(parseDiceNotation('2d6')).toEqual({ count: 2, sides: 6, modifier: 0 });
        });

        it('treats a bare d as a single die', () => {
            expect(parseDiceNotation('d20')).toEqual({ count: 1, sides: 20, modifier: 0 });
        });

        it('parses positive and negative modifiers', () => {
            expect(parseDiceNotation('2d6+3')).toEqual({ count: 2, sides: 6, modifier: 3 });
            expect(parseDiceNotation('1d4-1')).toEqual({ count: 1, sides: 4, modifier: -1 });
        });

        it('is case-insensitive and whitespace tolerant', () => {
            expect(parseDiceNotation(' 2 D 6 + 1 ')).toEqual({ count: 2, sides: 6, modifier: 1 });
        });

        it('returns null for unparseable input rather than throwing', () => {
            ['', 'sword', '2x6', 'd', '0d6', '2d0', '1d', 'abc+1']
                .forEach(input => expect(parseDiceNotation(input)).toBeNull());
        });

        it('tolerates a non-string safely', () => {
            expect(parseDiceNotation(undefined as unknown as string)).toBeNull();
        });
    });

    describe('rollDice', () => {
        it('returns the minimum when every die rolls low', () => {
            expect(rollDice({ count: 2, sides: 6, modifier: 0 }, () => 0)).toBe(2);
        });

        it('returns the maximum when every die rolls high', () => {
            expect(rollDice({ count: 2, sides: 6, modifier: 0 }, () => 0.999)).toBe(12);
        });

        it('applies the modifier', () => {
            expect(rollDice({ count: 1, sides: 6, modifier: 3 }, () => 0)).toBe(4);
        });

        it('never returns a negative result', () => {
            expect(rollDice({ count: 1, sides: 4, modifier: -10 }, () => 0)).toBe(0);
        });

        it('stays within bounds across many rolls', () => {
            const dice = { count: 3, sides: 6, modifier: 2 };
            for (let i = 0; i < 500; i++) {
                const value = rollDice(dice);
                expect(value).toBeGreaterThanOrEqual(minimumRoll(dice));
                expect(value).toBeLessThanOrEqual(maximumRoll(dice));
            }
        });

        it('produces every face of a single die', () => {
            const seen = new Set<number>();
            for (let i = 0; i < 500; i++) seen.add(rollDice({ count: 1, sides: 6, modifier: 0 }));
            expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
        });
    });

    describe('statistics', () => {
        it('computes min, max and average', () => {
            const dice = { count: 2, sides: 6, modifier: 1 };
            expect(minimumRoll(dice)).toBe(3);
            expect(maximumRoll(dice)).toBe(13);
            expect(averageRoll(dice)).toBe(8);
        });

        it('floors statistics at zero', () => {
            expect(minimumRoll({ count: 1, sides: 4, modifier: -10 })).toBe(0);
        });
    });

    describe('rollDamage', () => {
        it('rolls from a notation string', () => {
            expect(rollDamage('2d6', () => 0)).toBe(2);
        });

        it('returns the fallback for missing notation', () => {
            expect(rollDamage(undefined, () => 0, 7)).toBe(7);
        });

        it('returns the fallback for unparseable notation', () => {
            expect(rollDamage('a sharp stick', () => 0, 3)).toBe(3);
        });
    });
});

describe('compound dice', () => {
    /**
     * `1d8+1d6` — a Flame-tongue Sword. It failed to parse and rolled the fallback, so every
     * weapon written this way hit for 1.
     */
    it('reads a sum of dice and numbers', () => {
        expect(parseDiceTerms('1d8+1d6')).toEqual([
            { sign: 1, count: 1, sides: 8 }, { sign: 1, count: 1, sides: 6 }
        ]);
        expect(parseDiceTerms('1d6 + 1d4 + 2')).toHaveLength(3);
        expect(parseDiceTerms('fire')).toBeNull();
        expect(parseDiceTerms('1d8++1')).toBeNull();
    });

    it('rolls every term', () => {
        // Every die at its top face: 8 + 6.
        expect(rollDamage('1d8+1d6', () => 0.999, 1)).toBe(14);
        // And at its bottom: 1 + 1 + 2.
        expect(rollDamage('1d6+1d4+2', () => 0, 1)).toBe(4);
    });

    it('still falls back for what is not dice at all', () => {
        expect(rollDamage('a lot', () => 0.5, 1)).toBe(1);
    });
});
