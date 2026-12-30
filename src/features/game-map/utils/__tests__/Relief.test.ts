import { CELL_TYPES, CellType, Position } from '../../../room-editor/types/Room';
import { climbable, groundOf, HighGround, metersOf, wayOf, wayOfStairs } from '../Relief';

/**
 * The same small hills as the engine's own test (`Packs/Places/Tests/ReliefTests.cpp`): the stage
 * and the rules have to agree on where one can walk. `0` to `9`: ground at that level, `a` to `j`:
 * stairs at level 0 to 9, `#`: a wall at level 0.
 */
const hills = (...rows: string[]): HighGround => groundOf(
    rows.map(row => [...row].map(letter => {
        const type: CellType = letter === '#' ? 'wall' : letter >= 'a' ? 'steps' : 'grass';
        return { type, walkable: CELL_TYPES[type].walkable };
    })),
    rows.map(row => [...row].map(letter => (letter === '#' ? 0 : letter >= 'a' ? letter.charCodeAt(0) - 97 : Number(letter))))
);
const at = (x: number, y: number): Position => ({ x, y });

describe('ground with heights', () => {
    it('is a slope over one level, and a ledge over more', () => {
        const ground = hills('000123336', '000123336', '000123336');
        for (let x = 0; x < 7; x++) {
            expect(climbable(ground, at(x, 1), at(x + 1, 1))).toBe(true);
            expect(climbable(ground, at(x + 1, 1), at(x, 1))).toBe(true);
            expect(climbable(ground, at(x, 0), at(x + 1, 1))).toBe(true);
        }
        expect(climbable(ground, at(7, 1), at(8, 1))).toBe(false);
        expect(climbable(ground, at(8, 1), at(7, 1))).toBe(false);
        expect(climbable(ground, at(7, 0), at(8, 1))).toBe(false);
    });

    it('turns stairs to what there is to climb', () => {
        expect(wayOf(hills('333', '0a0', '000'), at(1, 1))).toBe(0);
        expect(wayOf(hills('4000', '4a00', '4000'), at(1, 1))).toBe(3);
        expect(wayOf(hills('111', '0a0', '000'), at(1, 1))).toBe(-1);
        expect(wayOf(hills('4000', '4a#0', '4000'), at(1, 1))).toBe(-1);
        expect(wayOf(hills('555', '0a0', '000'), at(1, 1))).toBe(-1);
        /* And says so before they are there. */
        expect(wayOfStairs(hills('333', '000', '000'), at(1, 1))).toBe(0);
        expect(wayOf(hills('333', '000', '000'), at(1, 1))).toBe(-1);
    });

    it('lets people over the top of a flight and from its foot, and not over its sides', () => {
        const ground = hills('333', '0a0', '000');
        expect([climbable(ground, at(1, 1), at(1, 0)), climbable(ground, at(1, 0), at(1, 1)), climbable(ground, at(1, 2), at(1, 1)), climbable(ground, at(1, 1), at(1, 2))]).toEqual([true, true, true, true]);
        expect([climbable(ground, at(0, 1), at(1, 1)), climbable(ground, at(1, 1), at(2, 1)), climbable(ground, at(0, 1), at(0, 0))]).toEqual([false, false, false]);
        expect([climbable(ground, at(1, 1), at(0, 0)), climbable(ground, at(2, 2), at(1, 1))]).toEqual([true, true]);
    });

    it('makes one broad flight of two side by side, and one long one of two after each other', () => {
        const ground = hills('66666', '0dd00', '0aa00', '00000');
        expect([wayOf(ground, at(1, 1)), wayOf(ground, at(1, 2)), wayOf(ground, at(2, 2))]).toEqual([0, 0, 0]);
        expect([climbable(ground, at(1, 2), at(1, 1)), climbable(ground, at(1, 1), at(1, 0)), climbable(ground, at(1, 0), at(1, 1))]).toEqual([true, true, true]);
        expect([climbable(ground, at(1, 2), at(2, 2)), climbable(ground, at(0, 2), at(1, 2)), climbable(ground, at(2, 2), at(3, 2))]).toEqual([true, false, false]);
    });

    it('is said in meters', () => {
        expect([metersOf(3), metersOf(-2), metersOf(4)]).toEqual(['1.5 meters', '1 meter', '2 meters']);
    });
});
