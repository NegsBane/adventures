import { drawFromRun, uniqueSeedFor } from '../RunRng';
import { GameSession, createGameSession } from '../../types/GameSession';

const session = (rngState?: number): GameSession => ({
    ...createGameSession({
        partyId: 'p', seed: 4242, worldId: 'w', worldPosition: { x: 0, y: 0 }
    }),
    rngState
});

describe('drawFromRun', () => {
    it('returns a value in range', () => {
        const draw = drawFromRun(session());
        expect(draw.value).toBeGreaterThanOrEqual(0);
        expect(draw.value).toBeLessThan(1);
    });

    /** Pure: advancing and committing are the caller's to pair up. */
    it('does not mutate the session it reads', () => {
        const current = session();
        drawFromRun(current);
        expect(current.rngState).toBeUndefined();
    });

    it('reports a new position to store back', () => {
        const draw = drawFromRun(session());
        expect(draw.rngState).toEqual(expect.any(Number));
    });

    it('hands out a different value once the position is committed', () => {
        const first = drawFromRun(session());
        const second = drawFromRun(session(first.rngState));
        expect(second.value).not.toBe(first.value);
    });

    /** The reason the position is saved at all. */
    it('repeats itself if the position is never committed', () => {
        expect(drawFromRun(session()).value).toBe(drawFromRun(session()).value);
    });

    it('resumes exactly where a saved game left off', () => {
        // Play forward a few draws.
        let current = session();
        const live: number[] = [];
        for (let i = 0; i < 4; i++) {
            const draw = drawFromRun(current);
            live.push(draw.value);
            current = { ...current, rngState: draw.rngState };
        }

        // Reload from the saved position and keep going.
        const reloaded = drawFromRun(session(current.rngState));
        const continued = drawFromRun(current);

        expect(reloaded.value).toBe(continued.value);
        expect(live).toHaveLength(4);
    });

    it('gives different runs different streams', () => {
        const other: GameSession = { ...session(), seed: 999 };
        expect(drawFromRun(other).value).not.toBe(drawFromRun(session()).value);
    });
});

describe('uniqueSeedFor', () => {
    it('produces a usable seed and the position to store', () => {
        const result = uniqueSeedFor(session(), 'encounter:1,1');
        expect(Number.isFinite(result.seed)).toBe(true);
        expect(result.rngState).toEqual(expect.any(Number));
    });

    /**
     * The bug this exists to fix: an encounter keyed only to the tile produced the same
     * ambush every time the party crossed it.
     */
    it('gives the same place a different seed on a later visit', () => {
        const first = uniqueSeedFor(session(), 'encounter:5,5');
        const second = uniqueSeedFor(session(first.rngState), 'encounter:5,5');
        expect(second.seed).not.toBe(first.seed);
    });

    it('separates different places drawn at the same position', () => {
        const here = uniqueSeedFor(session(), 'encounter:1,1');
        const there = uniqueSeedFor(session(), 'encounter:9,9');
        expect(here.seed).not.toBe(there.seed);
    });

    it('is reproducible from a saved game', () => {
        const saved = session(12345);
        expect(uniqueSeedFor(saved, 'encounter:2,2').seed)
            .toBe(uniqueSeedFor(saved, 'encounter:2,2').seed);
    });

    it('does not collapse to the same seed over a long run', () => {
        let current = session();
        const seeds = new Set<number>();

        for (let i = 0; i < 200; i++) {
            const draw = uniqueSeedFor(current, 'encounter:0,0');
            seeds.add(draw.seed);
            current = { ...current, rngState: draw.rngState };
        }

        // Allow a handful of collisions from the 32-bit space, but nothing like a cycle.
        expect(seeds.size).toBeGreaterThan(190);
    });
});
