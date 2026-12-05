import {
    PARTY_LIMITS,
    createParty,
    validateParty,
    addMember,
    benchMember,
    swapMember,
    setMarchingOrder
} from '../Party';

describe('Party', () => {
    describe('createParty', () => {
        it('defaults marching order to roster order', () => {
            const party = createParty({ memberIds: ['a', 'b', 'c'] });
            expect(party.marchingOrder).toEqual(['a', 'b', 'c']);
        });

        it('starts with an empty purse and validates clean', () => {
            const party = createParty({ memberIds: ['a'] });
            expect(party.gold).toEqual({ gold: 0, silver: 0, copper: 0 });
            expect(validateParty(party).valid).toBe(true);
        });

        it('does not alias the caller\'s arrays', () => {
            const members = ['a', 'b'];
            const party = createParty({ memberIds: members });
            members.push('c');

            expect(party.memberIds).toEqual(['a', 'b']);
            expect(party.marchingOrder).toEqual(['a', 'b']);
        });

        it('gives every party a distinct id', () => {
            const ids = new Set(Array.from({ length: 50 }, () => createParty().id));
            expect(ids.size).toBe(50);
        });
    });

    describe('validateParty', () => {
        it('rejects more than the maximum active members', () => {
            const tooMany = Array.from({ length: PARTY_LIMITS.MAX_ACTIVE_MEMBERS + 1 }, (_, i) => `c${i}`);
            const result = validateParty(createParty({ memberIds: tooMany }));

            expect(result.valid).toBe(false);
            expect(result.errors.join(' ')).toMatch(/at most/);
        });

        it('rejects duplicate active members', () => {
            const party = createParty({ memberIds: ['a', 'a'] });
            expect(validateParty(party).errors.join(' ')).toMatch(/Duplicate/);
        });

        it('rejects a character both active and in reserve', () => {
            const party = createParty({ memberIds: ['a'], reserveIds: ['a'] });
            expect(validateParty(party).errors.join(' ')).toMatch(/both active and in reserve/);
        });

        it('rejects a marching order missing a member', () => {
            const party = { ...createParty({ memberIds: ['a', 'b'] }), marchingOrder: ['a'] };
            expect(validateParty(party).errors.join(' ')).toMatch(/missing member/);
        });

        it('rejects a marching order naming a non-member', () => {
            const party = { ...createParty({ memberIds: ['a'] }), marchingOrder: ['a', 'ghost'] };
            expect(validateParty(party).errors.join(' ')).toMatch(/non-member/);
        });

        it('reports every problem at once rather than only the first', () => {
            const party = { ...createParty({ memberIds: ['a', 'a'], reserveIds: ['a'] }), marchingOrder: ['x'] };
            expect(validateParty(party).errors.length).toBeGreaterThan(1);
        });
    });

    describe('addMember', () => {
        it('adds to the roster and the marching order together', () => {
            const party = addMember(createParty({ memberIds: ['a'] }), 'b');

            expect(party.memberIds).toEqual(['a', 'b']);
            expect(party.marchingOrder).toEqual(['a', 'b']);
            expect(validateParty(party).valid).toBe(true);
        });

        it('promotes a reserve member rather than duplicating them', () => {
            const party = addMember(createParty({ memberIds: ['a'], reserveIds: ['b'] }), 'b');

            expect(party.memberIds).toEqual(['a', 'b']);
            expect(party.reserveIds).toEqual([]);
        });

        it('is a no-op for someone already active', () => {
            const before = createParty({ memberIds: ['a'] });
            expect(addMember(before, 'a')).toBe(before);
        });

        it('refuses to exceed the party cap', () => {
            const full = createParty({
                memberIds: Array.from({ length: PARTY_LIMITS.MAX_ACTIVE_MEMBERS }, (_, i) => `c${i}`)
            });
            expect(() => addMember(full, 'extra')).toThrow(/full/);
        });

        it('does not mutate the original party', () => {
            const before = createParty({ memberIds: ['a'] });
            addMember(before, 'b');
            expect(before.memberIds).toEqual(['a']);
        });
    });

    describe('benchMember', () => {
        it('moves an active member to reserve and out of the order', () => {
            const party = benchMember(createParty({ memberIds: ['a', 'b'] }), 'a');

            expect(party.memberIds).toEqual(['b']);
            expect(party.marchingOrder).toEqual(['b']);
            expect(party.reserveIds).toEqual(['a']);
            expect(validateParty(party).valid).toBe(true);
        });

        it('is a no-op for a non-member', () => {
            const before = createParty({ memberIds: ['a'] });
            expect(benchMember(before, 'ghost')).toBe(before);
        });
    });

    describe('swapMember', () => {
        it('preserves the formation slot of the member replaced', () => {
            const party = createParty({ memberIds: ['a', 'b', 'c'], reserveIds: ['d'] });
            const swapped = swapMember(party, 'b', 'd');

            expect(swapped.memberIds).toEqual(['a', 'd', 'c']);
            expect(swapped.marchingOrder).toEqual(['a', 'd', 'c']);
            expect(swapped.reserveIds).toEqual(['b']);
            expect(validateParty(swapped).valid).toBe(true);
        });

        it('rejects swapping someone who is not active', () => {
            const party = createParty({ memberIds: ['a'], reserveIds: ['d'] });
            expect(() => swapMember(party, 'ghost', 'd')).toThrow(/not an active party member/);
        });

        it('rejects swapping in someone who is not in reserve', () => {
            const party = createParty({ memberIds: ['a'], reserveIds: [] });
            expect(() => swapMember(party, 'a', 'ghost')).toThrow(/not in the reserve roster/);
        });

        it('keeps the party size unchanged', () => {
            const party = createParty({ memberIds: ['a', 'b'], reserveIds: ['c'] });
            expect(swapMember(party, 'a', 'c').memberIds).toHaveLength(2);
        });
    });

    describe('setMarchingOrder', () => {
        it('accepts a permutation of the roster', () => {
            const party = setMarchingOrder(createParty({ memberIds: ['a', 'b', 'c'] }), ['c', 'a', 'b']);

            expect(party.marchingOrder).toEqual(['c', 'a', 'b']);
            expect(party.memberIds).toEqual(['a', 'b', 'c']); // roster order untouched
            expect(validateParty(party).valid).toBe(true);
        });

        it('rejects an order that drops a member', () => {
            const party = createParty({ memberIds: ['a', 'b'] });
            expect(() => setMarchingOrder(party, ['a'])).toThrow(/permutation/);
        });

        it('rejects an order with duplicates', () => {
            const party = createParty({ memberIds: ['a', 'b'] });
            expect(() => setMarchingOrder(party, ['a', 'a'])).toThrow(/permutation/);
        });

        it('rejects an order naming a non-member', () => {
            const party = createParty({ memberIds: ['a', 'b'] });
            expect(() => setMarchingOrder(party, ['a', 'ghost'])).toThrow(/permutation/);
        });
    });
});

/**
 * Moving somebody up or down the file.
 *
 * `setMarchingOrder` has been here and tested since the party landed and **nothing had ever
 * called it** — the same written-tested-never-wired shape as `recordArrival`. The order is
 * not cosmetic: it decides who walks at the head of the file and where everybody stands when
 * a fight begins, so it decides who is in reach of what.
 *
 * These are the properties the panel's two arrows rely on. The arithmetic lives in
 * `useGameSession.movePartyMember`; what has to hold is that a swap is still a permutation,
 * and that the ends are the ends.
 */
describe('moving somebody along the marching order', () => {
    /** The same swap the arrows make. */
    const moved = (order: string[], id: string, by: -1 | 1): string[] | null => {
        const next = [...order];
        const at = next.indexOf(id);
        const to = at + by;
        if (at < 0 || to < 0 || to >= next.length) return null;

        [next[at], next[to]] = [next[to], next[at]];
        return next;
    };

    it('brings somebody forward', () => {
        const party = createParty({ memberIds: ['a', 'b', 'c'] });
        const order = moved(party.marchingOrder, 'c', -1)!;

        expect(setMarchingOrder(party, order).marchingOrder).toEqual(['a', 'c', 'b']);
    });

    it('sends somebody back', () => {
        const party = createParty({ memberIds: ['a', 'b', 'c'] });
        const order = moved(party.marchingOrder, 'a', 1)!;

        expect(setMarchingOrder(party, order).marchingOrder).toEqual(['b', 'a', 'c']);
    });

    /** Off either end is not a move, so the arrows at the ends are disabled rather than lying. */
    it('refuses to move past either end', () => {
        const party = createParty({ memberIds: ['a', 'b', 'c'] });

        expect(moved(party.marchingOrder, 'a', -1)).toBeNull();
        expect(moved(party.marchingOrder, 'c', 1)).toBeNull();
    });

    /** However often it is moved, it stays the same party. */
    it('is still a permutation after any number of moves', () => {
        let party = createParty({ memberIds: ['a', 'b', 'c', 'd'] });

        const walk: Array<[string, -1 | 1]> = [
            ['d', -1], ['d', -1], ['a', 1], ['c', -1], ['b', 1], ['d', -1]
        ];

        walk.forEach(([id, by]) => {
            const order = moved(party.marchingOrder, id, by);
            if (order) party = setMarchingOrder(party, order);
        });

        expect([...party.marchingOrder].sort()).toEqual(['a', 'b', 'c', 'd']);
        expect(party.memberIds).toEqual(['a', 'b', 'c', 'd']);
    });
});
