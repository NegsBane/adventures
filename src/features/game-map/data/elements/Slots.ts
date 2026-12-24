/**
 * How dungeon elements join up.
 *
 * A town is built by *placing* buildings into open ground, which works because the ground is
 * already connected and a building only has to have a door on it. Underground there is no
 * ground: a level is solid rock, and what connects one chamber to the next has to be dug.
 *
 * ## One rule: doorways at the midpoints
 *
 * Every element carries a doorway at the middle of each of its four walls. The generator
 * places elements wherever they fit, digs corridors from doorway to doorway, and seals the
 * doorways it did not use. That is the whole contract, and it is deliberately the *only* thing
 * an element has to get right — a player drawing a new chamber has one rule to follow, and
 * `DungeonTemplates.test.ts` says so out loud when they do not.
 *
 * ## This used to be a grid, and it looked like one
 *
 * The first version tiled elements on a fixed lattice of identical 13×9 cells sharing their
 * walls, so a door on one cell's east side *was* a door on the next cell's west side and
 * nothing had to be dug at all. It was elegant and it was instantly readable as a spreadsheet:
 * every room the same size, every wall on the same line, a visible grid across the whole floor.
 *
 * So placement is free now and corridors are dug between doorways. Elements no longer have to
 * be one size — the midpoints are computed from each room's own dimensions — which means an
 * author can draw a broom cupboard or a great hall and both simply work.
 *
 * ## Sealing
 *
 * An element usually has more doorways than the level needs. The extras are sealed back to
 * rock, which is why every design has to keep all four of them mutually reachable *inside*
 * itself: seal three and the fourth must still lead everywhere the element goes.
 */

import { Position, Room } from '../../../room-editor/types/Room';

/**
 * The size a dungeon element is drawn at unless there is a reason not to.
 *
 * A recommendation now rather than a requirement, and kept because it is a good one: big
 * enough for a chamber with something in it, small enough that a level is a dozen of them.
 * Odd on both axes so the doorway midpoints land on exact cells.
 */
export const SLOT_WIDTH = 13;
export const SLOT_HEIGHT = 9;

export type Side = 'north' | 'south' | 'east' | 'west';

export const SIDES: Side[] = ['north', 'south', 'east', 'west'];

export const OPPOSITE: Record<Side, Side> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east'
};

/** Which way a side faces. */
export const STEP: Record<Side, { dx: number; dy: number }> = {
    north: { dx: 0, dy: -1 },
    south: { dx: 0, dy: 1 },
    east: { dx: 1, dy: 0 },
    west: { dx: -1, dy: 0 }
};

/**
 * Where the doorways sit on a room of a given size, in element-local coordinates.
 *
 * Computed rather than fixed, so an element is not obliged to be any particular size. The
 * midpoint of an even-length wall rounds down, which is arbitrary but consistent — and
 * consistency is all that matters, because both ends of a corridor ask this same question.
 */
export const doorPositions = (width: number, height: number): Record<Side, Position> => ({
    north: { x: Math.floor((width - 1) / 2), y: 0 },
    south: { x: Math.floor((width - 1) / 2), y: height - 1 },
    west: { x: 0, y: Math.floor((height - 1) / 2) },
    east: { x: width - 1, y: Math.floor((height - 1) / 2) }
});

/** The doorways of a particular room. */
export const doorsFor = (room: Room): Record<Side, Position> =>
    doorPositions(room.dimensions.width, room.dimensions.height);

/**
 * The size a dungeon element must be at minimum.
 *
 * Below this there is no inside: a 3×3 has one cell of floor and its four doorways are its
 * corners' neighbours, which is a junction rather than a room, but it does work.
 */
export const MIN_ELEMENT_SIZE = 3;

/** Whether a room is usable as a dungeon element at all. */
export const isUsableElement = (room: Room): boolean =>
    room.dimensions.width >= MIN_ELEMENT_SIZE && room.dimensions.height >= MIN_ELEMENT_SIZE;

/**
 * Which sides of an element have a doorway.
 *
 * Read off the cells rather than declared alongside them. A player who draws a chamber and puts
 * a doorway at the midpoint of its west wall has made a west-facing element, and nothing else
 * is required of them — there is no second place to keep the answer and no way for the two to
 * disagree.
 */
export const doorsOf = (room: Room): Set<Side> => {
    const found = new Set<Side>();
    if (!isUsableElement(room)) return found;

    const doors = doorsFor(room);
    SIDES.forEach(side => {
        const at = doors[side];
        if (room.cells[at.y]?.[at.x]?.walkable) found.add(side);
    });

    return found;
};
