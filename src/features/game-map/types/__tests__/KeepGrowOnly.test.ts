/**
 * A save built from a stale copy cannot undo what was recorded after it was copied.
 *
 * The boss was placed and recorded, and the play session then saved the floor from the copy it
 * held before the record — so the boss was never remembered, and was placed again on every
 * return, stacked on the one already there.
 */

import { keepGrowOnly, createGameSession, GameSession } from '../GameSession';

const base = (): GameSession =>
    createGameSession({ partyId: 'party', seed: 1, worldId: 'w', worldPosition: { x: 0, y: 0 } });

describe('keepGrowOnly', () => {
    it('keeps a boss recorded after the incoming copy was made', () => {
        const stale = base();
        const recorded = { ...stale, bossesPlaced: ['loc_crypt:2'] };
        const withNewFloor = { ...stale, currentMapInstanceId: 'floor_2' };

        const saved = keepGrowOnly(recorded, withNewFloor);

        expect(saved.bossesPlaced).toEqual(['loc_crypt:2']);
        expect(saved.currentMapInstanceId).toBe('floor_2');
    });

    it('joins the lists and the captains rather than choosing one side', () => {
        const stale = base();
        const previous = {
            ...stale,
            clearedLocationIds: ['a'], clearedQuarters: ['q1'], captains: { c1: 'q1' }
        };
        const next = {
            ...stale,
            clearedLocationIds: ['b'], clearedQuarters: ['q2'], captains: { c2: 'q2' }
        };

        const saved = keepGrowOnly(previous, next);

        expect(saved.clearedLocationIds).toEqual(['a', 'b']);
        expect(saved.clearedQuarters).toEqual(['q1', 'q2']);
        expect(saved.captains).toEqual({ c1: 'q1', c2: 'q2' });
    });

    it('does not mix two different games', () => {
        const one = { ...base(), id: 'session_one', bossesPlaced: ['x'] };
        const two = { ...base(), id: 'session_two' };
        expect(keepGrowOnly(one, two).bossesPlaced).toBeUndefined();
    });
});
