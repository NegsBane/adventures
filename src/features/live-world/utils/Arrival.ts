import { Position } from '../../room-editor/types/Room';

/** How long after arriving the way back stays shut to somebody who is only being jostled, in ms. */
const SETTLING = 1500;

/**
 * Which of the leader's cells are steps, just after the party has been put somewhere.
 *
 * The stage says which cell the leader stands on as soon as they stand on it, and a way between
 * floors sets the party down on its other end. Taken for a step, that sends them straight back,
 * and so on without an end. So nothing counts until the leader is where they were put, and coming
 * back onto that very cell counts only once they have had a moment to walk off it.
 */
export const createArrival = () => {
    let cell: Position | null = null;
    let until = 0;
    let settled = true;
    return {
        /** The party has been put down here. */
        came(at: Position, now: number): void {
            cell = at;
            until = now + SETTLING;
            settled = false;
        },
        /** Whether the leader standing there is a step they took. */
        isStep(at: Position, now: number): boolean {
            if (!cell || now >= until) return true;
            const same = at.x === cell.x && at.y === cell.y;
            if (settled) return !same;
            settled = same;
            return false;
        }
    };
};
