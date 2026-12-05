/**
 * What a run came to, and where it stands among the others.
 */

import {
    tallyRun, rankScores, founderOf, fellAt, epitaphFor, likenessOf, ScoreEntry, RunStats
} from '../utils/HallOfFame';
import { createGameSession, keepGrowOnly, GameSession } from '../../game-map/types/GameSession';
import { createSoloParty } from '../types/Party';
import { createWorld } from '../../world/utils/ChunkGeneration';
import { makeCharacter } from '../../../test/characterFactory';

const session = (extra: Partial<GameSession> = {}): GameSession => ({
    ...createGameSession({ partyId: 'party', seed: 1, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
    ...extra
});

const stats = (extra: Partial<RunStats> = {}): RunStats => ({
    daysSurvived: 5, monstersSlain: 5, townsFound: 1, dungeonsFound: 1, dungeonsCleared: 0,
    quartersTaken: 0, questsCompleted: 0, fragmentsFound: 0, regionsExplored: 3, companions: 0,
    highestLevel: 1, purse: { gold: 0, silver: 0, copper: 0 },
    ...extra
});

const entry = (id: string, extra: Partial<RunStats>, endedAt = new Date(2026, 0, 1)): ScoreEntry => ({
    id,
    partyName: id,
    hero: likenessOf(makeCharacter({ name: id })),
    fellAt: 'on the road',
    stats: stats(extra),
    endedAt
});

describe('tallyRun', () => {
    it('counts what the run did', () => {
        const founder = makeCharacter({ id: 'hero', level: 4 });
        const party = { ...createSoloParty('hero'), reserveIds: ['benched'], memberIds: ['hero', 'friend'] };
        const world = {
            ...createWorld({ seed: 'tally' }),
            discoveredLocationIds: ['loc_city_0_0', 'loc_city_1_0', 'loc_dungeon_2_2', 'nonsense']
        };

        const tally = tallyRun({
            session: session({
                dayNumber: 9.7,
                defeated: ['a', 'b', 'c', 'd'],
                clearedLocationIds: ['loc_dungeon_2_2'],
                exploredChunks: ['0,0', '0,1'],
                archive: ['f1']
            }),
            world,
            party,
            people: [founder, makeCharacter({ id: 'friend', level: 2 })]
        });

        expect(tally).toMatchObject({
            daysSurvived: 10,
            monstersSlain: 4,
            townsFound: 2,
            dungeonsFound: 1,
            dungeonsCleared: 1,
            fragmentsFound: 1,
            regionsExplored: 2,
            companions: 2,
            highestLevel: 4
        });
    });

    /* The date in the corner reads Day 1 on the first day, so this does too. */
    it('counts the first day as a day survived', () => {
        const tally = tallyRun({
            session: session({ dayNumber: 0 }),
            world: null,
            party: createSoloParty('hero'),
            people: []
        });

        expect(tally.daysSurvived).toBe(1);
        expect(tally.monstersSlain).toBe(0);
    });
});

describe('rankScores', () => {
    it('puts the longest-lived first, then the most slain, then the latest', () => {
        const ranked = rankScores([
            entry('short', { daysSurvived: 2 }),
            entry('long', { daysSurvived: 20 }),
            entry('bloody', { daysSurvived: 2, monstersSlain: 40 }),
            entry('recent', { daysSurvived: 2 }, new Date(2026, 5, 1))
        ]);

        expect(ranked.map(one => one.id)).toEqual(['long', 'bloody', 'recent', 'short']);
    });
});

describe('founderOf', () => {
    /* Companions carry the run's id; the founder came from the library and does not. */
    it('finds the founder wherever they are in the line', () => {
        const companion = { ...makeCharacter({ id: 'c' }), partyId: 'party' };
        const founder = makeCharacter({ id: 'f' });

        expect(founderOf([companion, founder])?.id).toBe('f');
    });
});

describe('fellAt', () => {
    it('says where, to follow "fell"', () => {
        expect(fellAt(session())).toBe('on the road');
        expect(fellAt(session({ captured: true }))).toBe('in the gaol');
        expect(fellAt(session({
            currentLocation: { id: 'x', name: 'Bleakmoor', kind: 'city', seed: 1, difficulty: 1 }
        }))).toBe('in Bleakmoor');
    });
});

describe('epitaphFor', () => {
    it('says something about a run that never struck a blow', () => {
        expect(epitaphFor(stats({ monstersSlain: 0 }))).toMatch(/blow/);
    });
});

/* A kill and the end are both recorded by small saves that a stale copy must not undo. */
describe('keepGrowOnly, for the end of a run', () => {
    it('keeps every kill from both copies', () => {
        const stale = session();
        const saved = keepGrowOnly({ ...stale, defeated: ['a'] }, { ...stale, defeated: ['b'] });

        expect(saved.defeated).toEqual(['a', 'b']);
    });

    it('never stands an ended run back up', () => {
        const stale = session();
        const saved = keepGrowOnly({ ...stale, ended: true }, { ...stale, dayNumber: 3 });

        expect(saved.ended).toBe(true);
    });
});
