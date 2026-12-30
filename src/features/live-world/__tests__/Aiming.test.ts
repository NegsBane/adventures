/**
 * Where something goes that is being placed (`utils/Aiming.ts`): one answer for the frame on the
 * ground, the card and the key. They used to be asked apart, and did not agree.
 */

import { Aim, aimFrom, UNDERFOOT } from '../utils/Aiming';
import { Closes, inReach, LIVE_REACH } from '../../bases/utils/Sites';

const at = (x: number, y: number) => ({ x, y });
const FEET = at(5, 5);
/** Fits on every cell but one, and asks for materials only when it is built now. */
const rules = (width = 1) => (position: { x: number; y: number }, far: boolean): Aim => {
    const why = position.x === 9 ? 'Something is built there already.' : far ? null : position.y === 1 ? 'It still needs 2 more Timber.' : null;
    return { cells: Array.from({ length: width }, (_, i) => at(position.x + i, position.y)), fits: !why, why };
};
const aim = (target: { x: number; y: number }, byHand = true, width = 1, closes?: Closes) => aimFrom({ aimAt: rules(width), feet: FEET, target, byHand, reaches: one => inReach([FEET], one, LIVE_REACH, closes) });

describe('where something goes that is being placed', () => {
    it('is built from up to two tiles off, and planned further away', () => {
        expect(aim(at(6, 5))).toMatchObject({ fits: true, far: false, at: at(6, 5) });
        expect(aim(at(7, 7))).toMatchObject({ fits: true, far: false });
        expect(aim(at(8, 5))).toMatchObject({ fits: true, far: true });
        /* Planning asks for no materials: a plan waits for them. */
        expect(aim(at(5, 1))).toMatchObject({ fits: true, far: true });
        expect(aim(at(9, 5))).toMatchObject({ fits: false, why: 'Something is built there already.' });
    });

    it('is not built under one\'s own feet, and says so; a plan can lie there', () => {
        expect(aim(FEET)).toMatchObject({ fits: false, why: UNDERFOOT, far: false });
        expect(aim(FEET, false)).toMatchObject({ fits: true, far: false });
    });

    it('lies away from the leader where it is wider than a cell', () => {
        expect(aim(at(4, 5), true, 2)).toMatchObject({ at: at(3, 5), fits: true, cells: [at(3, 5), at(4, 5)] });
        expect(aim(at(6, 5), true, 2)).toMatchObject({ at: at(6, 5), fits: true });
    });

    it('is only planned behind a wall, however near it is', () => {
        const wall: Closes = one => one.x === 6;
        expect(aim(at(7, 5), true, 1, wall)).toMatchObject({ fits: true, far: true });
        /* The wall itself, and this side of it. */
        expect(aim(at(6, 5), true, 1, wall)).toMatchObject({ far: false });
        expect(aim(at(5, 7), true, 1, wall)).toMatchObject({ far: false });
    });

    it('is never too far to plan, stamp or take down', () => {
        expect(aim(at(8, 8), false)).toMatchObject({ far: false, fits: true });
    });
});
