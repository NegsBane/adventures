/**
 * The run's own random stream.
 *
 * Almost everything in the game is *derived* rather than drawn: a location's contents come
 * from `createRng(seed).derive('city')`, which is pure in the root seed (ADR-005) and gives
 * the same answer however many times it is asked. That is exactly what a regenerable world
 * needs, and it is why reloading cannot change the shape of a town.
 *
 * But a handful of things must **not** repeat. A wilderness ambush keyed only to the tile
 * you stood on is the same ambush every time you cross that tile — the same monster, in the
 * same place, forever. Those need a stream that moves forward, and a stream that moves
 * forward has a position that must be saved or a reload silently rewinds it.
 *
 * That position is `session.rngState`. This module is the only thing that advances it, so
 * there is one place to look when asking whether a draw is repeatable.
 *
 * ## Why not simply derive from the day as well
 *
 * Mixing the calendar into the key would vary the encounter, but it would still be a pure
 * function of (place, day) — so a reload on the same day in the same spot replays it. The
 * point of a saved position is that a draw, once made, is *spent*.
 */

import { createRng } from '../../../shared/utils/Rng';
import { GameSession } from '../types/GameSession';

export interface RunDraw {
    /** The value drawn, in [0, 1). */
    value: number;
    /** The stream position to store back on the session. */
    rngState: number;
}

/**
 * Take one value from the run's stream.
 *
 * Pure: it reports the next position rather than writing it, so the caller commits it in
 * the same session update as whatever the draw was for. That matters — advancing the stream
 * and then failing to save would hand the same value out twice.
 */
export const drawFromRun = (session: GameSession): RunDraw => {
    const rng = createRng(session.seed, session.rngState);
    const value = rng.next();
    return { value, rngState: rng.getState() };
};

/**
 * A seed for something that should differ each time it happens, at the same place.
 *
 * Combines the run's advancing stream with the caller's own label, so the result is still
 * reproducible from a saved game — restore the session and the same seed comes back — while
 * never repeating within a run.
 */
export const uniqueSeedFor = (session: GameSession, label: string): RunDraw & { seed: number } => {
    const draw = drawFromRun(session);
    return {
        ...draw,
        // Scaled into a large integer range so neighbouring draws give unrelated seeds.
        seed: Math.floor(draw.value * 0xffffffff) ^ hashLabel(label)
    };
};

/** Small, stable string hash. FNV-1a, matching the one in `shared/utils/Rng`. */
const hashLabel = (label: string): number => {
    let hash = 0x811c9dc5;
    for (let i = 0; i < label.length; i++) {
        hash ^= label.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
};
