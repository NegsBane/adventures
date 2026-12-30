/**
 * Roofs: which rooms of a base get one in the live world, and what is still missing for those that do not.
 *
 * ## The engine's rule, said here as well
 *
 * Nobody builds a roof. The engine puts one over every room of a place under the sky by a rule of
 * its own (`Place::room`, in its pack Places), and this is that rule again, so that the game can
 * tell players what to do before they stand in the snow between four walls. If the one changes, so
 * must the other. A room is all the ground reached from a tile without passing a wall or a door. It
 * gets a roof when
 *
 * - it is **closed**: it reaches neither the edge of the known ground nor `MOST` tiles. A doorway
 *   without a door, or a hole of one or two tiles, counts as closed as long as the wall goes on at
 *   both of its sides (`gapAt`), and no more than a quarter of the way around is such gaps;
 * - it has a **floor**: more tiles of a laid floor than of bare ground. Tamped earth is a floor;
 *   a road of dirt or gravel is not. Furniture on bare ground counts as neither, and on a floor as that floor.
 *
 * On the flat map there are no roofs, and what a building is for never asks for one (`Buildings.ts`).
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { Base } from '../types/Base';
import { tileKind } from '../data/TileKinds';
import { tileRecipe } from '../data/TileRecipes';
import { clearedLook, generatedTileAt } from '../data/BaseMap';
import { campCellAt, EIGHT_WAYS, isCleared, layerOf, storedTile, tileKey } from './BaseTiles';

/** What a roof takes, in one sentence: for the build window. */
export const ROOF_RULE = 'In the world around you a roof comes by itself over a room with walls all around, a door or a doorway, and a floor on more than half of its ground: tamped earth, planks, flagstones, mosaic or cobblestones.';
/** The same in a few words, for the card in the live world. */
export const ROOF_SHORT = 'For a roof: walls all around, a door or a doorway, and a floor.';

/** The most tiles a room with a roof can have. */
const MOST = 700;
/** The widest gap in a wall that is still a doorway, in tiles. */
const GAP_MOST = 2;

/** What closes a room in, and what nobody works through (`Sites.closesOn`). */
export const SHUT: ReadonlySet<string> = new Set([
    'wall', 'rock', 'masonry', 'warped', 'timber_wall', 'iron_wall', 'glass_wall', 'crystal_wall', 'wall_torch',
    'door', 'secret_door', 'reinforced_door', 'iron_door', 'gate', 'portcullis'
]);
/** What is a laid floor, or stands on one of its own. */
const LAID = new Set([
    'floor', 'path', 'mosaic', 'dirt', 'planks', 'cobbles', 'rug', 'guard_post', 'dock', 'bridge', 'pier', 'fishing_pier',
    'fountain', 'stairs_up', 'stairs_down', 'hatch_up', 'hatch_down', 'elevator_up', 'elevator_down', 'tunnel', 'entrance', 'exit'
]);
/** What grows out of bare ground and stands in the way. With a gap in the wall, its room is a yard. */
const GROWN = new Set(['tree', 'hedge', 'fence', 'grave', 'ornamental_tree']);
/** Other bare ground. */
const BARE = new Set([
    ...GROWN, 'grass', 'meadow', 'sand', 'snow', 'silt', 'gravel', 'dirt_road', 'spike_pit', 'drain', 'irrigation_channel', 'cart_track', 'rail', 'minecart',
    'flowers', 'fence_gate', 'fungus', 'roots', 'berry_bushes', 'desert_orchard', 'garden_plot', 'tilled_soil', 'grain_field',
    'vegetable_field', 'herb_field', 'mushroom_bed', 'vine_rows', 'water', 'lava', 'ice', 'ornamental_pond'
]);
/** What no doorway is made of: nobody walks through it. */
const NO_WAY = new Set([...GROWN, 'fungus', 'roots', 'fishing_pier', 'fountain', 'water', 'lava', 'ice', 'ornamental_pond']);
const WAYS_OUT = new Set(['exit', 'entrance', 'tunnel']);

/** One tile, as the rule sees it: what is on it, and the floor under that. `null`: nothing known. */
export interface RoofCell { cell: string; under?: string }
export type RoofGround = (at: Position) => RoofCell | null;

const FOUR: Array<[number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** What the room around a tile is to a roof. */
export interface RoofRoom {
    /** Its tiles. Not all of them, where it is not closed. */
    cells: Position[];
    closed: boolean;
    roofed: boolean;
    /** Tiles of floor still to be laid on its bare ground, where that is all it wants. */
    missing: number;
}

/** Asked again and again as the leader looks about: worked out once for each ground. */
const GAPS = new WeakMap<RoofGround, Map<string, boolean>>();
/** Whether a tile is a gap in a wall that still counts as closed: a doorway, or a hole somebody broke. */
const gapAt = (ground: RoofGround, x: number, y: number): boolean => {
    const known = GAPS.get(ground) ?? new Map<string, boolean>();
    GAPS.set(ground, known);
    const key = `${x},${y}`;
    const before = known.get(key);
    if (before !== undefined) return before;
    const gap = isGap(ground, x, y);
    known.set(key, gap);
    return gap;
};
const isGap = (ground: RoofGround, x: number, y: number): boolean => {
    const cellAt = (ax: number, ay: number) => ground({ x: ax, y: ay })?.cell;
    const shut = (ax: number, ay: number) => SHUT.has(cellAt(ax, ay) ?? '');
    const open = (ax: number, ay: number) => { const cell = cellAt(ax, ay); return cell !== undefined && !SHUT.has(cell) && !NO_WAY.has(cell); };
    const here = cellAt(x, y);
    if (here === undefined || WAYS_OUT.has(here)) return false;
    const broken = here === 'rubble';
    /* One or two tiles wide, with the wall going on at both ends. */
    const narrow = (ax: number, ay: number, dx: number, dy: number, corners: boolean): boolean => {
        const ends = (bx: number, by: number) => shut(bx, by) || (corners && (shut(bx + dy, by + dx) || shut(bx - dy, by - dx)));
        if (!open(ax, ay)) return false;
        let wide = 1;
        for (const way of [1, -1]) {
            let far = 1;
            while (far <= GAP_MOST && open(ax + way * dx * far, ay + way * dy * far) && !ends(ax + way * dx * far, ay + way * dy * far)) { far++; wide++; }
            if (!ends(ax + way * dx * far, ay + way * dy * far)) return false;
        }
        return wide <= GAP_MOST;
    };
    return [[1, 0], [0, 1]].some(([dx, dy]) => {
        if (!narrow(x, y, dx, dy, broken) || shut(x + dy, y + dx) || shut(x - dy, y - dx)) return false;
        /* As narrow before or behind it, it is an alley and no gap. */
        return broken || !(narrow(x + dy, y + dx, dx, dy, false) || narrow(x - dy, y - dx, dx, dy, false));
    });
};

/** The room around a tile, with its gaps open or shut. */
const roomFrom = (ground: RoofGround, start: Position, gapsShut: boolean): RoofRoom => {
    const cells: Position[] = [start];
    const seen = new Set([tileKey(start)]);
    let floors = 0, bare = 0, walls = 0, gaps = 0, edge = false, grows = false;
    for (let i = 0; i < cells.length && cells.length <= MOST; i++) {
        const { x, y } = cells[i];
        const here = ground(cells[i]);
        /* What stands on a floor counts as that floor. */
        const soil = here?.under ?? here?.cell ?? '';
        if (LAID.has(soil)) floors++;
        else if (BARE.has(soil)) bare++;
        if (here && GROWN.has(here.cell)) grows = true;
        for (const [dx, dy] of FOUR) {
            const next = { x: x + dx, y: y + dy };
            const there = ground(next);
            if (!there) { edge = true; continue; }
            const wall = SHUT.has(there.cell);
            const gap = !wall && gapsShut && gapAt(ground, next.x, next.y);
            if (wall) walls++;
            if (gap) gaps++;
            if (wall || gap || seen.has(tileKey(next))) continue;
            seen.add(tileKey(next));
            cells.push(next);
        }
    }
    const closed = !edge && cells.length <= MOST && walls >= 3 * gaps && !(gaps > 0 && grows);
    const roofed = closed && floors > bare;
    return { cells, closed, roofed, missing: roofed ? 0 : Math.floor((bare - floors) / 2) + 1 };
};

/** What the room around a tile is to a roof; `null` on a wall, a door or unknown ground. */
export const roofRoomAt = (ground: RoofGround, at: Position): RoofRoom | null => {
    const here = ground(at);
    if (!here || SHUT.has(here.cell)) return null;
    const open = roomFrom(ground, at, false);
    /* What is open to the street through a gap is looked at again with the gap shut. */
    if (open.roofed || gapAt(ground, at.x, at.y)) return open;
    const shut = roomFrom(ground, at, true);
    return shut.closed ? shut : open;
};

/** A base is a new record whenever it changes, so what was read of one holds. */
const GROUNDS = new WeakMap<Base, RoofGround>();
/** The surface of a base, as the rule reads it: what the engine is told of each tile. */
export const roofGroundOf = (base: Base): RoofGround => {
    const kept = GROUNDS.get(base);
    if (kept) return kept;
    const read = readGround(base);
    const known = new Map<string, RoofCell | null>();
    const ground: RoofGround = at => {
        const key = tileKey(at);
        let cell = known.get(key);
        if (cell === undefined) known.set(key, cell = read(at));
        return cell;
    };
    GROUNDS.set(base, ground);
    return ground;
};
const readGround = (base: Base): RoofGround => {
    const layer = layerOf(base, 0);
    return at => {
        if (!layer) return null;
        const stored = storedTile(layer, at);
        if (!isCleared(layer, at)) {
            /* Ground still to clear is there as far as it is seen, and beyond it nothing is known. */
            if (!EIGHT_WAYS.some(step => isCleared(layer, { x: at.x + step.x, y: at.y + step.y }))) return null;
            const wild = generatedTileAt(base, 0, at);
            return { cell: tileKind(wild.kind)?.look ?? wild.cell };
        }
        const recipe = tileRecipe(stored?.recipe ?? '');
        if (stored?.state === 'broken' && recipe && ['walls', 'doors', 'fences'].includes(recipe.category)) return { cell: 'rubble' };
        const cell = stored?.built ?? campCellAt(0, at) ?? clearedLook(generatedTileAt(base, 0, at).ground);
        return { cell, ...(stored?.under ? { under: stored.under.built } : {}) };
    };
};

const tilesSaid = (count: number): string => (count === 1 ? 'one more tile of floor' : `${count} more tiles of floor`);

/**
 * What to say of a roof where somebody lays a floor or builds a wall: how much floor the room there
 * still wants, or what a roof takes at all.
 */
export const roofLine = (base: Base, depth: number, at: Position): string | null => {
    if (depth !== 0) return null;
    const room = roofRoomAt(roofGroundOf(base), at);
    if (room?.roofed) return null;
    return room?.closed ? `This room is closed. With ${tilesSaid(room.missing)} it gets a roof.` : ROOF_SHORT;
};

/**
 * What to say once when a tile that was just built closed a room which gets no roof yet: how much
 * floor is missing. Nothing, if the room was closed before or has its roof.
 */
export const roofNews = (before: Base, after: Base, depth: number, at: Position): string | null => {
    if (depth !== 0) return null;
    const now = roofGroundOf(after);
    const then = roofGroundOf(before);
    for (const step of EIGHT_WAYS) {
        const beside = { x: at.x + step.x, y: at.y + step.y };
        const room = roofRoomAt(now, beside);
        if (!room?.closed || room.roofed || roofRoomAt(then, beside)?.closed) continue;
        return `The room is closed, but it has no roof yet. A roof needs a floor too: ${tilesSaid(room.missing)}, and it goes up by itself.`;
    }
    return null;
};
