/**
 * How high the ground of a map is, and where one can walk because of it.
 *
 * A map may give each of its cells a level (`Room.heights`), a whole number of steps of half a
 * meter; a map without them is flat, as every dungeon, town and base is that was made before
 * there were heights. Between neighbors one level apart the ground slopes and everybody walks up.
 * Where it is more it breaks off: a wall holds the higher ground, and only stairs (`steps`,
 * `timber_steps`) lead up there.
 *
 * The stage builds the same from the same numbers (the engine's `Relief`, `Packs/Places`), so the
 * rules here have to stay the same as those there: `way`, `passes`.
 */

import { CELL_TYPES, CellType, Position, RoomCell } from '../../room-editor/types/Room';

/** How high one level is. */
export const LEVEL_METERS = 0.5;
/** So many levels apart, neighbors are one slope. */
export const WALK_UP = 1;
/** So many levels one cell of stairs takes: two meters. */
export const STAIRS_MOST = 4;

/** The cells that are stairs, wherever there is something to climb beside them. */
export const STAIR_CELLS: ReadonlySet<CellType> = new Set<CellType>(['steps', 'timber_steps']);

/** What the rules ask about a map: the level of a cell, and what is on it. */
export interface HighGround {
    levelAt(at: Position): number;
    cellAt(at: Position): RoomCell | null | undefined;
}

/** North, east, south, west: the order in which stairs look for something to climb. */
export const FOUR_WAYS: Position[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

const beside = (at: Position, way: number): Position => ({ x: at.x + FOUR_WAYS[way].x, y: at.y + FOUR_WAYS[way].y });
const isStair = (ground: HighGround, at: Position): boolean => {
    const cell = ground.cellAt(at);
    return !!cell && STAIR_CELLS.has(cell.type);
};
/** Nobody walks there, whoever is about: stairs neither begin nor end at it. */
const shut = (ground: HighGround, at: Position): boolean => {
    const cell = ground.cellAt(at);
    return !cell || !CELL_TYPES[cell.type]?.walkable;
};
const climbs = (levels: number): boolean => levels > WALK_UP && levels <= STAIRS_MOST;

/**
 * Where stairs on a cell would lead up to: 0 north, 1 east, 2 south, 3 west, or -1 if there is
 * nothing to climb. A neighbor as much higher as one flight takes, with a place to come from on
 * the other side, or another flight that ends here.
 */
export const wayOfStairs = (ground: HighGround, at: Position): number => {
    const level = ground.levelAt(at);
    for (let way = 0; way < 4; way++) {
        const top = beside(at, way), foot = beside(at, (way + 2) % 4);
        if (shut(ground, top) || shut(ground, foot) || !climbs(ground.levelAt(top) - level)) continue;
        const under = level - ground.levelAt(foot);
        if (Math.abs(under) <= WALK_UP || (isStair(ground, foot) && climbs(under))) return way;
    }
    return -1;
};

/** Where the stairs on a cell lead up to, or -1 where there are none. */
export const wayOf = (ground: HighGround, at: Position): number => (isStair(ground, at) ? wayOfStairs(ground, at) : -1);

/** Whether two cells beside each other are one broad flight. */
const sameFlight = (ground: HighGround, a: Position, b: Position, way: number): boolean =>
    ground.levelAt(a) === ground.levelAt(b) && ground.levelAt(beside(a, way)) === ground.levelAt(beside(b, way));

/** Whether somebody walks from a cell to one of the eight beside it, as far as the heights go. */
export const climbable = (ground: HighGround, from: Position, to: Position): boolean => {
    const dx = to.x - from.x, dy = to.y - from.y;
    if (dx !== 0 && dy !== 0) {
        const across = { x: to.x, y: from.y }, along = { x: from.x, y: to.y };
        return (climbable(ground, from, across) && climbable(ground, across, to))
            || (climbable(ground, from, along) && climbable(ground, along, to));
    }
    /* Nearly all ground has no stairs, and this is asked for every step of every search. */
    if (!isStair(ground, from) && !isStair(ground, to)) return Math.abs(ground.levelAt(from) - ground.levelAt(to)) <= WALK_UP;
    const up = dx !== 0 ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
    const down = (up + 2) % 4;
    const mine = wayOf(ground, from), other = wayOf(ground, to);
    /* Over the top of a flight, whichever way one goes; onto another flight only if that goes on the same way. */
    if (mine === up) return other < 0 || other === up;
    if (other === down) return mine < 0 || mine === down;
    if (Math.abs(ground.levelAt(from) - ground.levelAt(to)) > WALK_UP) return false;
    /* From the foot of a flight; beside it only onto the same broad one. */
    if (mine >= 0 && mine !== down) return other === mine && sameFlight(ground, from, to, mine);
    if (other >= 0 && other !== up) return mine === other && sameFlight(ground, from, to, other);
    return true;
};

/** The level of a cell of one room, by its own rows; ground that says nothing is at level 0. */
export const levelIn = (heights: number[][] | undefined, x: number, y: number): number => heights?.[y]?.[x] ?? 0;

/** A map's cells and levels as one thing to ask, where they are held as rows. */
export const groundOf = (cells: RoomCell[][], heights: number[][] | undefined): HighGround => ({
    levelAt: at => levelIn(heights, at.x, at.y),
    cellAt: at => cells[at.y]?.[at.x]
});

/** The height of a cell in words: "1.5 meters". */
export const metersOf = (levels: number): string => {
    const meters = Math.abs(levels) * LEVEL_METERS;
    return `${Number.isInteger(meters) ? meters : meters.toFixed(1)} meter${meters === 1 ? '' : 's'}`;
};
