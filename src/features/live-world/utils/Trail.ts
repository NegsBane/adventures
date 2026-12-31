import type { Position } from '../../room-editor/types/Room';

const same = (a: Position, b: Position): boolean => a.x === b.x && a.y === b.y;

/** More than the game is ever behind. Tiles it refused stay in here, and are of no use to anybody. */
const LONGEST = 16;

/**
 * The tiles walked in the live world of which the game has not said yet that the party is there.
 *
 * The game follows the live world a moment later. So a position from the game is either one of these, a
 * step that was made already, or the game has put the party somewhere: a fast journey, a rescue. How far
 * it is tells nothing: a journey of two tiles was taken for a step, and the party stood where it had been.
 */
export class Trail {
    private ahead: Position[] = [];

    /** The live world has gone there. */
    walked(at: Position): void {
        this.ahead.push(at);
        if (this.ahead.length > LONGEST) this.ahead.shift();
    }

    /** Whether the game only says what was walked. What comes before that is done with. */
    follows(at: Position): boolean {
        const index = this.ahead.findIndex(one => same(one, at));
        if (index < 0) return false;
        this.ahead.splice(0, index + 1);
        return true;
    }

    /** Somewhere else altogether. */
    clear(): void { this.ahead = []; }
}
