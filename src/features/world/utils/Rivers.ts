/**
 * Rivers — the base plan's *Overland rivers, roads & river towns*.
 *
 * ## Downhill to the coast
 *
 * A region (`REGION_TILES` square) has a few places a river may rise (`RIVER_SOURCES`): high
 * ground, by its own seed. From each, the river runs downhill by **fill and spill**: always on
 * to the lowest ground next to where it has been, so it fills a hollow and spills out at its
 * lowest edge, until it meets the sea (`traceRiver`). It goes a cell at a time, north, south,
 * east or west, never on the diagonal. A river that does not find the sea within reach
 * (`MAX_RIVER`), or is a trickle (`MIN_RIVER`), is not one. Two that meet run on together, as
 * the ground takes both the same way.
 *
 * ## Pure, and so never saved
 *
 * Everything here is a function of position and seed, like the rest of the overland. A
 * chunk's rivers are worked out from every source near enough to reach it, and kept a while.
 * Rivers move no location: places are drawn from the terrain, which rivers do not change.
 *
 * ## On a tile
 *
 * A river tile carries the directions its river runs in (`TerrainTile.river`, bits by
 * `DIRECTIONS`): from the tile before it and to the tile after, the last one into the sea.
 * The biome underneath stays exactly as it was: a river is an overlay.
 */

import { Position } from '../../room-editor/types/Room';
import { deriveSeed } from '../../../shared/utils/Rng';
import { hashLattice } from './WorldNoise';
import { CHUNK_SIZE, REGION_TILES, SEA_LEVEL, elevationAt } from './ChunkGeneration';

/** Places a river may rise in a region. */
export const RIVER_SOURCES = 8;
/** How high a river's source has to be. */
export const SOURCE_HEIGHT = 0.4;
/** The longest river, in tiles: further from the sea than this, no river rises. */
export const MAX_RIVER = 120;
/** The shortest: anything less is a stream nobody would draw. */
export const MIN_RIVER = 8;
/** What fording a river on foot adds to a step onto it: never a wall. A road's bridge, or a boat, takes none. */
export const RIVER_CROSSING = 1;
/** Ground looked at while finding the way down, before giving up. */
const SEARCH_LIMIT = 4000;

/** The eight directions, each a bit of a tile's mask: north first, clockwise. */
export const DIRECTIONS: Array<{ dx: number; dy: number; bit: number }> = [
    { dx: 0, dy: -1, bit: 1 }, { dx: 1, dy: -1, bit: 2 }, { dx: 1, dy: 0, bit: 4 }, { dx: 1, dy: 1, bit: 8 },
    { dx: 0, dy: 1, bit: 16 }, { dx: -1, dy: 1, bit: 32 }, { dx: -1, dy: 0, bit: 64 }, { dx: -1, dy: -1, bit: 128 }
];

/** The bit for a step from one tile to the next. */
export const bitToward = (from: Position, to: Position): number =>
    DIRECTIONS.find(one => one.dx === Math.sign(to.x - from.x) && one.dy === Math.sign(to.y - from.y))?.bit ?? 0;

const CARDINAL = DIRECTIONS.filter(one => one.dx === 0 || one.dy === 0);
const keyOf = (x: number, y: number) => `${x},${y}`;
const floorDiv = (value: number, by: number) => Math.floor(value / by);

/** Where a river from this region rises, if it does: high ground, by the region's seed. */
const sourcesOf = (worldSeed: number, rx: number, ry: number): Position[] => {
    const seed = deriveSeed(worldSeed, `rivers:${rx},${ry}`);
    const found: Position[] = [];
    for (let attempt = 0; attempt < RIVER_SOURCES * 4 && found.length < RIVER_SOURCES; attempt++) {
        const x = rx * REGION_TILES + Math.floor(hashLattice(attempt, 1, seed) * REGION_TILES);
        const y = ry * REGION_TILES + Math.floor(hashLattice(attempt, 2, seed) * REGION_TILES);
        if (elevationAt(x, y, worldSeed) >= SOURCE_HEIGHT) found.push({ x, y });
    }
    return found;
};

export interface River {
    /** Source first, every tile it runs through. */
    tiles: Position[];
    /** The sea tile it runs out into. */
    mouth: Position;
}

/** A small binary heap by elevation. */
class Lowest {
    private items: Array<{ at: Position; height: number }> = [];
    get size() { return this.items.length; }
    push(at: Position, height: number) {
        const items = this.items;
        items.push({ at, height });
        let i = items.length - 1;
        while (i > 0) {
            const up = (i - 1) >> 1;
            if (items[up].height <= items[i].height) break;
            [items[up], items[i]] = [items[i], items[up]];
            i = up;
        }
    }
    pop(): { at: Position; height: number } {
        const items = this.items;
        const top = items[0];
        const last = items.pop()!;
        if (items.length > 0) {
            items[0] = last;
            let i = 0;
            for (;;) {
                const l = i * 2 + 1, r = l + 1;
                let low = i;
                if (l < items.length && items[l].height < items[low].height) low = l;
                if (r < items.length && items[r].height < items[low].height) low = r;
                if (low === i) break;
                [items[low], items[i]] = [items[i], items[low]];
                i = low;
            }
        }
        return top;
    }
}

/** The river from a source to the sea (see the header), or `null` if it never gets there. */
export const traceRiver = (worldSeed: number, source: Position): River | null => {
    const parent = new Map<string, Position | null>([[keyOf(source.x, source.y), null]]);
    const frontier = new Lowest();
    frontier.push(source, elevationAt(source.x, source.y, worldSeed));
    let looked = 0;
    while (frontier.size > 0 && looked < SEARCH_LIMIT) {
        const { at } = frontier.pop();
        looked += 1;
        for (const step of CARDINAL) {
            const next = { x: at.x + step.dx, y: at.y + step.dy };
            const key = keyOf(next.x, next.y);
            if (parent.has(key)) continue;
            parent.set(key, at);
            const height = elevationAt(next.x, next.y, worldSeed);
            if (height < SEA_LEVEL) {
                /* The sea: back along the way it came. */
                const tiles: Position[] = [];
                let step: Position | null = at;
                while (step) {
                    tiles.unshift(step);
                    step = parent.get(keyOf(step.x, step.y)) ?? null;
                }
                if (tiles.length < MIN_RIVER || tiles.length > MAX_RIVER) return null;
                return { tiles, mouth: next };
            }
            frontier.push(next, height);
        }
    }
    return null;
};

/* Kept a while: pure, so safe to drop. */
const REGION_RIVERS = new Map<string, River[]>();
const CHUNK_RIVERS = new Map<string, Map<string, number>>();
const remember = <T>(cache: Map<string, T>, key: string, value: T, limit: number): T => {
    cache.set(key, value);
    if (cache.size > limit) cache.delete(cache.keys().next().value as string);
    return value;
};

/** Every river rising in a region. */
export const riversOfRegion = (worldSeed: number, rx: number, ry: number): River[] => {
    const key = `${worldSeed}:${rx},${ry}`;
    const known = REGION_RIVERS.get(key);
    if (known) return known;
    const rivers = sourcesOf(worldSeed, rx, ry).map(one => traceRiver(worldSeed, one)).filter((one): one is River => one !== null);
    return remember(REGION_RIVERS, key, rivers, 512);
};

/*
 * How many regions out a river can rise and still reach a tile. Asked when needed, not worked
 * out on loading: `ChunkGeneration` and this module import one another, and `REGION_TILES` may
 * not be there yet while this one loads.
 */
const reach = (): number => Math.ceil(MAX_RIVER / REGION_TILES);

/** The rivers' masks on every river tile of a chunk, as `"x,y"`. */
export const riverMasksOfChunk = (worldSeed: number, cx: number, cy: number): Map<string, number> => {
    const key = `${worldSeed}:${cx},${cy}`;
    const known = CHUNK_RIVERS.get(key);
    if (known) return known;
    const minX = cx * CHUNK_SIZE, minY = cy * CHUNK_SIZE;
    const inside = (at: Position) => at.x >= minX && at.x < minX + CHUNK_SIZE && at.y >= minY && at.y < minY + CHUNK_SIZE;
    const masks = new Map<string, number>();
    const rx = floorDiv(minX, REGION_TILES), ry = floorDiv(minY, REGION_TILES);
    const out = reach();
    for (let y = ry - out; y <= ry + out; y++) {
        for (let x = rx - out; x <= rx + out; x++) {
            riversOfRegion(worldSeed, x, y).forEach(river => river.tiles.forEach((at, index) => {
                if (!inside(at)) return;
                const before = index > 0 ? river.tiles[index - 1] : null;
                const after = river.tiles[index + 1] ?? river.mouth;
                const bits = (before ? bitToward(at, before) : 0) | bitToward(at, after);
                const k = keyOf(at.x, at.y);
                masks.set(k, (masks.get(k) ?? 0) | bits);
            }));
        }
    }
    return remember(CHUNK_RIVERS, key, masks, 1024);
};

/** A tile's river mask: the directions its river runs in, or 0 for no river. */
export const riverAt = (position: Position, worldSeed: number): number =>
    riverMasksOfChunk(worldSeed, floorDiv(position.x, CHUNK_SIZE), floorDiv(position.y, CHUNK_SIZE))
        .get(keyOf(position.x, position.y)) ?? 0;
