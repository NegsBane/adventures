/**
 * The way through a door is left free.
 *
 * A chest is a mark in the drawing of a room, and rooms are turned and joined by doors that the
 * drawing knew nothing about. So one stood right behind a door: whoever came to it had to squeeze
 * past in the live world, and could not go on at all on the flat map, where a chest fills its cell.
 */

import { CELL_TYPES, CellType, Position, RoomCell } from '../../../room-editor/types/Room';

const NEXT: Position[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

const isDoor = (type: CellType | undefined): boolean => type !== undefined && /door|gate|portcullis/.test(type);

/** Plain ground that nothing stands on and that means nothing when stood on. */
const isPlain = (cell: RoomCell | undefined): boolean =>
    cell !== undefined && cell.walkable && !cell.placementType && !isDoor(cell.type) && !/stairs|hatch|elevator|pit|entrance|exit|tunnel/.test(cell.type);

/** How far a chest is moved at most: it stays in its room. */
const AWAY = 6;

/** Moves every chest that stands before a door to a place beside a wall of the same room. Changes `cells`. */
export const clearDoorways = (cells: RoomCell[][]): number => {
    const at = (spot: Position): RoomCell | undefined => cells[spot.y]?.[spot.x];
    const around = (spot: Position): Position[] => NEXT.map(one => ({ x: spot.x + one.x, y: spot.y + one.y }));
    const beforeDoor = (spot: Position): boolean => around(spot).some(one => isDoor(at(one)?.type));

    const chests = cells.flatMap((row, y) => row.flatMap((cell, x) => (cell.placementType === 'treasure_chest' && beforeDoor({ x, y }) ? [{ x, y }] : [])));
    let moved = 0;

    chests.forEach(chest => {
        const seen = new Set([`${chest.x},${chest.y}`]);
        let ring = [chest];
        let fallback: Position | null = null;
        let place: Position | null = null;
        for (let step = 0; step < AWAY && ring.length > 0 && !place; step++) {
            ring = ring.flatMap(around).filter(spot => {
                const key = `${spot.x},${spot.y}`;
                const cell = at(spot);
                if (seen.has(key) || !cell?.walkable || isDoor(cell.type)) return false;
                seen.add(key);
                return true;
            });
            for (const spot of ring) {
                if (!isPlain(at(spot)) || beforeDoor(spot)) continue;
                const open = around(spot).filter(one => at(one)?.walkable).length;
                /* In a passage it would be in the way again: three free sides, and a wall behind it. */
                if (open === 3) { place = spot; break; }
                if (open === 4 && !fallback) fallback = spot;
            }
        }
        const to = place ?? fallback;
        if (!to) return;

        const { placementType, properties } = at(chest)!;
        cells[to.y][to.x] = { ...at(to)!, placementType, ...(properties ? { properties } : {}) };
        const left = { ...at(chest)! };
        delete left.placementType;
        delete left.properties;
        cells[chest.y][chest.x] = { ...left, walkable: CELL_TYPES[left.type].walkable };
        moved++;
    });
    return moved;
};

/** Ground a doorway can be made of: not what is in a room, only what one walks on. */
const isGround = (cell: RoomCell | undefined): boolean =>
    isPlain(cell) && /^(floor|path|silt|masonry|mosaic|warped|dirt|sand|grass|snow|rubble|tunnel)$/.test(cell!.type);

/**
 * Takes out every door that stands beside an opening, and leaves the ground of the room there. Some prison rooms
 * are drawn with cells that have no wall toward the passage: two doors stood free in the room, and led nowhere.
 * Only a door goes, and no wall comes: whoever stands on such a floor in a saved game is still free to walk.
 * What has a lock or a lever is left alone. Changes `cells`.
 */
export const dropLooseDoors = (cells: RoomCell[][]): number => {
    let gone = 0;
    const open = (x: number, y: number): boolean => cells[y]?.[x]?.walkable === true;
    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (cell.type !== 'door' || cell.properties?.circuit) return;
        const [west, east, north, south] = [open(x - 1, y), open(x + 1, y), open(x, y - 1), open(x, y + 1)];
        if ([west, east, north, south].filter(Boolean).length < 3) return;
        const ground = NEXT.map(one => cells[y + one.y]?.[x + one.x]).find(isGround);
        row[x] = { ...cell, type: ground?.type ?? 'floor', walkable: true };
        gone++;
    }));
    return gone;
};
