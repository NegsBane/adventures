/**
 * A base's surface as the overland at a closer scale: which overland tile each of its tiles
 * lies in, what land that is, and growing into the tiles next door.
 *
 * ## Scale
 *
 * One overland tile is `OVERLAND_TILE_SIZE` base tiles across, 256, which is 16 chunks. The
 * founding tile covers base tiles −128 to 127 each way, so the origin chunk sits in its middle
 * and the party can clear about 8 chunks in any direction before it reaches the next tile.
 *
 * ## A fuzzy edge
 *
 * The line between two overland tiles is not straight. A base tile's position is pushed about
 * by smooth noise (`EDGE_WARP` tiles at most, from the base's seed) before it is placed, so one
 * land gives way to the next unevenly, in and out along the edge. The middle of every tile is
 * never moved far enough to change hands, so the origin chunk is always the founding tile's.
 *
 * ## The land past the edge
 *
 * - **Land:** the next tile's biome, with its own uncleared ground and its own cleared ground.
 * - **Ocean:** a strip of shore along the edge, then open water, which cannot be cleared.
 * - **A town:** its wall line, which cannot be cleared. **A dungeon:** a rock face, the same.
 *
 * ## Growing
 *
 * When the base clears ground in an overland tile it has not reached before, that tile is
 * **absorbed**: stored on the base, shown on the overland as part of it, and entered from. A
 * tile already absorbed by another base is closed to this one — bases stay separate.
 *
 * Pure in the base and the world's seed. A base with no world seed (founded before this) is its
 * own biome all the way out, as it always was.
 */

import { Position } from '../../room-editor/types/Room';
import { Biome, BIOMES } from '../../world/types/Biome';
import { WorldLocation } from '../../world/types/World';
import { valueNoise2D } from '../../world/utils/WorldNoise';
import { createChunkManager, ChunkManager } from '../../world/utils/ChunkManager';
import { deriveSeed } from '../../../shared/utils/Rng';
import { Base } from '../types/Base';
import { BASE_CHUNK_SIZE, layersOf, parseKey } from './BaseTiles';

/** Base tiles across one overland tile. */
export const OVERLAND_TILE_SIZE = 256;

/** How far the founding tile reaches from the base's origin, west and north. */
export const FOUNDING_REACH = OVERLAND_TILE_SIZE / 2;

/** How far, in base tiles, the edge between overland tiles wanders in and out. */
export const EDGE_WARP = 24;

/** How long a wander is, in base tiles: the size of the noise's features. */
export const EDGE_SCALE = 40;

/** How wide the shore is, in base tiles, before the open water. */
export const SHORE_WIDTH = 6;

/** One chunk manager per world seed, kept, since the overland is pure in its seed. */
const MANAGERS = new Map<number, ChunkManager>();
const managerFor = (worldSeed: number): ChunkManager => {
    let manager = MANAGERS.get(worldSeed);
    if (!manager) {
        manager = createChunkManager(worldSeed, { maxChunks: 64 });
        MANAGERS.set(worldSeed, manager);
    }
    return manager;
};

export const overlandKey = (position: Position): string => `${position.x},${position.y}`;

/** The overland for a world seed, kept: for the base modules that read it (`Shipping.ts`). */
export const overlandManager = (worldSeed: number): ChunkManager => managerFor(worldSeed);

/** A base tile's position, pushed about by the edge's noise. */
export const warped = (base: Pick<Base, 'seed'>, position: Position): Position => {
    const sx = deriveSeed(base.seed, 'edge:x');
    const sy = deriveSeed(base.seed, 'edge:y');
    const nx = valueNoise2D(position.x / EDGE_SCALE, position.y / EDGE_SCALE, sx) * 2 - 1;
    const ny = valueNoise2D(position.x / EDGE_SCALE, position.y / EDGE_SCALE, sy) * 2 - 1;
    return { x: position.x + Math.round(nx * EDGE_WARP), y: position.y + Math.round(ny * EDGE_WARP) };
};

/** Which overland tile a base tile lies in, as an offset from the founding tile. */
export const overlandOffsetAt = (base: Pick<Base, 'seed'>, position: Position): Position => {
    const at = warped(base, position);
    return {
        x: Math.floor((at.x + FOUNDING_REACH) / OVERLAND_TILE_SIZE),
        y: Math.floor((at.y + FOUNDING_REACH) / OVERLAND_TILE_SIZE)
    };
};

/** Which overland tile a base tile lies in, by its overland position. */
export const overlandTileAt = (base: Pick<Base, 'seed' | 'position'>, position: Position): Position => {
    const offset = overlandOffsetAt(base, position);
    return { x: base.position.x + offset.x, y: base.position.y + offset.y };
};

/** The middle of an overland tile, in the base's own coordinates. */
export const middleOf = (offset: Position): Position =>
    ({ x: offset.x * OVERLAND_TILE_SIZE, y: offset.y * OVERLAND_TILE_SIZE });

export type LandKind = 'founding' | 'land' | 'shore' | 'water' | 'town' | 'dungeon';

export interface Land {
    kind: LandKind;
    /** The biome the ground there is drawn from. */
    biome: Biome;
    /** The overland tile it lies in. */
    tile: Position;
    /** The place on that tile, for a town or a dungeon. */
    place?: WorldLocation;
}

/** What land a base tile is: the founding tile's own, the next tile's, a shore, water, or a wall. */
export const landAt = (base: Base, position: Position): Land => {
    const offset = overlandOffsetAt(base, position);
    const tile = { x: base.position.x + offset.x, y: base.position.y + offset.y };
    if ((offset.x === 0 && offset.y === 0) || base.worldSeed === undefined) {
        return { kind: 'founding', biome: base.biome, tile: base.position };
    }

    const manager = managerFor(base.worldSeed);
    const place = manager.locationAt(tile);
    const biome = manager.biomeAt(tile);
    if (place) return { kind: place.kind === 'city' ? 'town' : 'dungeon', biome, tile, place };

    if (biome !== Biome.Ocean && BIOMES[biome].passable) return { kind: 'land', biome, tile };

    /* Water: a shore where it meets land, then open water. */
    const at = warped(base, position);
    const local = {
        x: at.x + FOUNDING_REACH - offset.x * OVERLAND_TILE_SIZE,
        y: at.y + FOUNDING_REACH - offset.y * OVERLAND_TILE_SIZE
    };
    const dry = (dx: number, dy: number) => {
        const next = manager.biomeAt({ x: tile.x + dx, y: tile.y + dy });
        return next !== Biome.Ocean && BIOMES[next].passable;
    };
    const near = (local.x < SHORE_WIDTH && dry(-1, 0))
        || (OVERLAND_TILE_SIZE - 1 - local.x < SHORE_WIDTH && dry(1, 0))
        || (local.y < SHORE_WIDTH && dry(0, -1))
        || (OVERLAND_TILE_SIZE - 1 - local.y < SHORE_WIDTH && dry(0, 1));
    return { kind: near ? 'shore' : 'water', biome: Biome.Coast, tile };
};

/** Every overland tile a base covers: its founding tile, and every one it has absorbed. */
export const tilesOf = (base: Base): Position[] => [base.position, ...(base.absorbed ?? [])];

/** Whether a base covers an overland tile. */
export const covers = (base: Base, tile: Position): boolean =>
    tilesOf(base).some(one => one.x === tile.x && one.y === tile.y);

/** Overland tiles other bases cover, by key, with the name of the base that has each. */
export const claimedByOthers = (bases: Base[], self: Base): Map<string, string> => {
    const claimed = new Map<string, string>();
    bases.filter(one => one.id !== self.id).forEach(one =>
        tilesOf(one).forEach(tile => claimed.set(overlandKey(tile), one.name)));
    return claimed;
};

/**
 * A base founded before bases knew their world (before 2026-11-07), given it: its world's seed,
 * so ground uncovered from now on follows the overland tiles it lies in, and the overland tiles
 * its cleared ground already reaches, absorbed, so the overland shows them as the base's. The
 * surface chunks already drawn, and the ring round them, are pinned (`Base.pinnedLand`): kept
 * exactly as they were drawn, cleared ground and all. A tile another base covers stays theirs.
 * A base that knows its world comes back as it was.
 */
export const adoptWorld = (base: Base, worldSeed: number, others: Base[] = []): Base => {
    if (base.worldSeed !== undefined) return base;
    const surface = layersOf(base).find(layer => layer.depth === 0);
    const drawn = Object.keys(surface?.chunks ?? {}).map(parseKey);
    const pinned = new Set<string>();
    drawn.forEach(({ x, y }) => [-1, 0, 1].forEach(dy => [-1, 0, 1].forEach(dx => pinned.add(`${x + dx},${y + dy}`))));
    const claimed = claimedByOthers(others, base);
    const known: Base = { ...base, worldSeed };
    const absorbed: Position[] = [];
    Object.entries(surface?.chunks ?? {}).forEach(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        Object.entries(chunk.tiles ?? {}).forEach(([at, tile]) => {
            if (!tile.state) return;
            const local = parseKey(at);
            const tileAt = overlandTileAt(known, { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y });
            const key2 = overlandKey(tileAt);
            if ((tileAt.x === base.position.x && tileAt.y === base.position.y) || claimed.has(key2)) return;
            if (!absorbed.some(one => one.x === tileAt.x && one.y === tileAt.y)) absorbed.push(tileAt);
        });
    });
    const already = base.absorbed ?? [];
    return {
        ...known,
        absorbed: [...already, ...absorbed.filter(one => !already.some(had => had.x === one.x && had.y === one.y))],
        pinnedLand: [...pinned].sort()
    };
};

/** Whether a surface chunk keeps the ground it was drawn with before the base knew its world. */
export const isPinnedLand = (base: Pick<Base, 'pinnedLand'> | undefined, cx: number, cy: number): boolean =>
    !!base?.pinnedLand?.includes(`${cx},${cy}`);

/** The base, with the overland tile this cleared tile lies in absorbed, if it is new. Surface only. */
export const absorbAt = (base: Base, depth: number, position: Position): Base => {
    if (depth !== 0 || base.worldSeed === undefined) return base;
    const tile = overlandTileAt(base, position);
    if (covers(base, tile)) return base;
    return { ...base, absorbed: [...(base.absorbed ?? []), tile] };
};

/* ---- Rivers across a base's land (`world/utils/Rivers.ts`) ---- */

/** Half a river's width on a base's map, in base tiles: a river is this either side of its line, and one more. */
export const RIVER_HALF_WIDTH = 3;
/** How far a river wanders off its line, at most, in base tiles. */
const RIVER_MEANDER = 10;
/** How far from the middle of its tile a river's meeting point may lie, and its crossing of a side from the side's middle. */
const RIVER_JUNCTION_SPREAD = 48;
const RIVER_CROSSING_SPREAD = 80;
/** The founding tile's camp is never under water: its meeting point at least this far off, and no river this near. */
const CAMP_CLEAR = 40;
const CAMP_MARGIN = 4;

const spread = (worldSeed: number, key: string, by: number): number =>
    Math.round((valueNoise2D(0.5, 0.5, deriveSeed(worldSeed, key)) * 2 - 1) * by);

/** Where a tile's river lines meet, in the base's coordinates for an overland offset. */
const junctionOf = (base: Base, offset: Position): Position => {
    const tile = { x: base.position.x + offset.x, y: base.position.y + offset.y };
    const middle = middleOf(offset);
    let x = middle.x + spread(base.worldSeed ?? 0, `river:junction:x:${tile.x},${tile.y}`, RIVER_JUNCTION_SPREAD);
    let y = middle.y + spread(base.worldSeed ?? 0, `river:junction:y:${tile.x},${tile.y}`, RIVER_JUNCTION_SPREAD);
    if (offset.x === 0 && offset.y === 0 && Math.abs(x) < CAMP_CLEAR && Math.abs(y) < CAMP_CLEAR) {
        x = x < 0 ? -CAMP_CLEAR : CAMP_CLEAR + BASE_ORIGIN_SPAN;
        y = y < 0 ? -CAMP_CLEAR : CAMP_CLEAR + BASE_ORIGIN_SPAN;
    }
    return { x, y };
};
/** The origin chunk's width: the camp's ground (`BaseTiles.BASE_CHUNK_SIZE`). */
const BASE_ORIGIN_SPAN = 16;

/** Where a river crosses the side of an overland tile, in the base's coordinates: the same from both tiles. */
const crossingOf = (base: Base, offset: Position, dx: number, dy: number): Position => {
    /* Named by the tile west or north of the side, so both tiles name it alike. */
    const owner = { x: base.position.x + offset.x + Math.min(dx, 0), y: base.position.y + offset.y + Math.min(dy, 0) };
    const middle = middleOf(offset);
    const along = spread(base.worldSeed ?? 0, `river:crossing:${dx !== 0 ? 'e' : 's'}:${owner.x},${owner.y}`, RIVER_CROSSING_SPREAD);
    return dx !== 0
        ? { x: middle.x + dx * FOUNDING_REACH, y: middle.y + along }
        : { x: middle.x + along, y: middle.y + dy * FOUNDING_REACH };
};

/** Whether a base tile is near a line from `a` to `b`, the line wandering off its course between its ends. */
const nearWanderingLine = (worldSeed: number, key: string, a: Position, b: Position, at: Position): boolean => {
    const lx = b.x - a.x, ly = b.y - a.y;
    const length = Math.hypot(lx, ly);
    if (length === 0) return false;
    const t = Math.max(0, Math.min(1, ((at.x - a.x) * lx + (at.y - a.y) * ly) / (length * length)));
    const nx = -ly / length, ny = lx / length;
    const wander = Math.sin(Math.PI * t) * RIVER_MEANDER
        * (valueNoise2D((t * length) / 30, 0.5, deriveSeed(worldSeed, `river:meander:${key}`)) * 2 - 1);
    const px = at.x - (a.x + lx * t), py = at.y - (a.y + ly * t);
    const across = px * nx + py * ny - wander;
    const beyond = Math.hypot(px - nx * (px * nx + py * ny), py - ny * (px * nx + py * ny));
    return Math.abs(across) <= RIVER_HALF_WIDTH && beyond <= RIVER_HALF_WIDTH;
};

/**
 * Whether a base tile is river water: where an overland river runs through the tile it lies
 * in, it crosses the base's land from the tile's meeting point out to each side the river
 * flows to, wandering, and meets itself across every side. Never on the camp's ground.
 */
export const riverAtBase = (base: Base, position: Position): boolean => {
    if (base.worldSeed === undefined) return false;
    const offset = {
        x: Math.floor((position.x + FOUNDING_REACH) / OVERLAND_TILE_SIZE),
        y: Math.floor((position.y + FOUNDING_REACH) / OVERLAND_TILE_SIZE)
    };
    if (offset.x === 0 && offset.y === 0
        && position.x >= -CAMP_MARGIN && position.x < BASE_ORIGIN_SPAN + CAMP_MARGIN
        && position.y >= -CAMP_MARGIN && position.y < BASE_ORIGIN_SPAN + CAMP_MARGIN) return false;
    const tile = { x: base.position.x + offset.x, y: base.position.y + offset.y };
    const mask = managerFor(base.worldSeed).tileAt(tile).river ?? 0;
    if (!mask) return false;
    const junction = junctionOf(base, offset);
    /* North, east, south, west: the bits of `Rivers.DIRECTIONS` a river runs by. */
    return ([[1, 0, -1], [4, 1, 0], [16, 0, 1], [64, -1, 0]] as const).some(([bit, dx, dy]) =>
        (mask & bit) !== 0
        && nearWanderingLine(base.worldSeed!, `${tile.x},${tile.y}:${bit}`, junction, crossingOf(base, offset, dx, dy), position));
};

/* ---- On the road (`world/utils/Roads.ts`) ---- */

/**
 * Whether a base is on the road: a road runs through, or beside, a tile it covers. Traders
 * come by a base on the road (the plan's *Trade & faction ties*).
 */
export const onTheRoad = (base: Base): boolean => {
    if (base.worldSeed === undefined) return false;
    const manager = managerFor(base.worldSeed);
    return tilesOf(base).some(tile => [-1, 0, 1].some(dy => [-1, 0, 1].some(dx =>
        (manager.tileAt({ x: tile.x + dx, y: tile.y + dy }).road ?? 0) !== 0)));
};

/** Whether a river runs through a tile a base covers. */
export const byTheRiver = (base: Base): boolean => {
    if (base.worldSeed === undefined) return false;
    const manager = managerFor(base.worldSeed);
    return tilesOf(base).some(tile => (manager.tileAt(tile).river ?? 0) !== 0);
};
