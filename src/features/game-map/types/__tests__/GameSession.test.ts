/**
 * Loading a run saved by an older build.
 *
 * Fields have accrued on GameSession slice by slice, so saves in the wild are missing
 * whichever ones postdate them. These tests pin the contract that such a save still loads
 * and stays playable — a run the player has hours in must never be bricked by an upgrade.
 */

import { GameSession, migrateSession, createGameSession } from '../GameSession';
import { seasonForDay, SEASON_ORDER } from '../../../world/types/Weather';

/** A session as written before `dayNumber`, quests and dispositions existed. */
const legacySession = (): GameSession => ({
    id: 'session_legacy',
    partyId: 'party_1',
    seed: 1234,
    worldId: 'world_1',
    worldPosition: { x: 5, y: 7 },
    currentLocationId: null,
    mapInstances: [],
    currentMapInstanceId: null,
    turnState: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01')
} as unknown as GameSession);

describe('migrateSession', () => {
    it('defaults counters that postdate the save', () => {
        const migrated = migrateSession(legacySession());
        expect(migrated.dayNumber).toBe(0);
        expect(migrated.travelProgress).toBe(0);
    });

    it('defaults collections that postdate the save', () => {
        const migrated = migrateSession(legacySession());
        expect(migrated.quests).toEqual([]);
        expect(migrated.dispositions).toEqual({});
        expect(migrated.captured).toBe(false);
    });

    /**
     * The specific failure that blanked the Game Map: a missing counter went to NaN on the
     * first move, NaN survived `?? 0` on reload, and `SEASON_ORDER[NaN]` was undefined.
     */
    it('repairs a counter already poisoned to NaN', () => {
        const poisoned = { ...legacySession(), dayNumber: NaN, travelProgress: NaN };
        const migrated = migrateSession(poisoned);

        expect(migrated.dayNumber).toBe(0);
        expect(migrated.travelProgress).toBe(0);
        expect(SEASON_ORDER).toContain(seasonForDay(migrated.dayNumber));
    });

    it('leaves a current save untouched', () => {
        const current = {
            ...createGameSession({
                partyId: 'party_1',
                seed: 99,
                worldId: 'world_1',
                worldPosition: { x: 1, y: 2 }
            }),
            dayNumber: 31,
            travelProgress: 4
        };

        expect(migrateSession(current)).toEqual(current);
    });

    it('does not zero a legitimate day count', () => {
        const migrated = migrateSession({ ...legacySession(), dayNumber: 57 });
        expect(migrated.dayNumber).toBe(57);
    });

    it('keeps the run playable: a migrated legacy save yields a real season', () => {
        const migrated = migrateSession(legacySession());
        // One move's worth of arithmetic must stay finite rather than turning into NaN.
        const nextDay = migrated.dayNumber + 1;
        expect(Number.isFinite(nextDay)).toBe(true);
        expect(SEASON_ORDER).toContain(seasonForDay(nextDay));
    });
});
