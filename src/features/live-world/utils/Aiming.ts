/**
 * Where something that is being placed would go, asked once for everything that shows it.
 *
 * The frame on the ground, the card over the picture and the key that builds each asked on their
 * own, and did not agree: with the leader standing on the tile the frame was red, the card said
 * "Build here", and only the key pressed said why not (found in play, 2026-12-30).
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { anchorBeyond } from './Places';

/** The cells something would take if it went where the leader looks, and whether it can. */
export interface Aim {
    cells: Position[];
    fits: boolean;
    /** Why it cannot go there, said as the work itself would say it. */
    why?: string | null;
    /** The kind of cell each of them would become, to show it standing there before it is built. */
    shows?: Array<string | undefined>;
}

/** The same, seen from where the leader stands. */
export interface AimHere extends Aim {
    /** Where its first cell goes, for all of it to lie away from the leader. */
    at: Position;
    /** Further off than the party works: it is planned there, and built once they come near. */
    far: boolean;
}

export const UNDERFOOT = 'You are standing on the ground it would take. Step back first.';

const strides = (a: Position, b: Position): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export const aimFrom = (options: {
    /** What the rules say of a cell; `far`: of only planning it there. */
    aimAt: (at: Position, far: boolean) => Aim;
    feet: Position;
    target: Position;
    /** Built by hand and now, rather than planned, stamped or taken down: from near by, and not under one's own feet. */
    byHand: boolean;
    /** Whether the party can work on a cell from where it stands (`bases/utils/Sites.inReach`). */
    reaches: (at: Position) => boolean;
}): AimHere => {
    const { aimAt, feet, target, byHand, reaches } = options;
    const at = anchorBeyond(feet, target, aimAt(target, false).cells);
    const near = aimAt(at, false);
    const underfoot = byHand && near.cells.some(one => strides(one, feet) === 0);
    const far = byHand && !underfoot && !near.cells.some(reaches);
    const aim = far ? aimAt(at, true) : near;
    return { ...aim, at, far, fits: aim.fits && !underfoot, why: underfoot ? UNDERFOOT : aim.why };
};
