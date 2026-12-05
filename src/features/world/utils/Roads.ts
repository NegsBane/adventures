/**
 * Roads — the base plan's *Overland rivers, roads & river towns*.
 *
 * ## Between neighbouring settlements
 *
 * Each region has at most one settlement (`ChunkGeneration.locationsForRegion`). A road joins it
 * to the settlement of the region east of it and of the region south of it, where both have
 * one: a net across the settled country. The road takes the easiest way over the land
 * (`roadBetween`), the way a track wears in: by each tile's travel cost, on the diagonal too,
 * keeping off water it cannot cross and shy of fording rivers (`FORD_COST`), though it crosses
 * one where it must, at no extra cost to the traveller (a bridge). A pair with no way between
 * them in reach, as with a settlement on an island, has no road.
 *
 * ## Pure, and so never saved
 *
 * As rivers are (`Rivers.ts`): worked out from position and seed, kept a while, and moving no
 * location. A road tile carries the directions its road runs in (`TerrainTile.road`, bits by
 * `Rivers.DIRECTIONS`), the biome underneath unchanged.
 */

import { Position } from '../../room-editor/types/Room';
import { BIOMES } from '../types/Biome';
import { WorldLocation } from '../types/World';
import { CHUNK_SIZE, REGION_TILES, locationsForRegion, tileAtWorld } from './ChunkGeneration';
import { bitToward, DIRECTIONS, riverAt } from './Rivers';

/**
 * What a step along a road costs, as a share of the land's: from a road tile to the next. A
 * mount's pace still applies, down to the overland's least for a tile (0.5).
 */
export const ROAD_TRAVEL = 0.6;
/** How far round the straight line between two settlements a road may wander, in tiles. */
export const ROAD_MARGIN = 12;
/** What a road builder counts against fording a river: it avoids one where it can. */
export const FORD_COST = 3;
/** A diagonal step's length. */
const DIAGONAL = Math.SQRT2;

const keyOf = (x: number, y: number) => `${x},${y}`;
const floorDiv = (value: number, by: number) => Math.floor(value / by);

/** The settlement of a region, if it has one a road can come to. */
export const settlementOfRegion = (worldSeed: number, rx: number, ry: number): WorldLocation | null =>
    locationsForRegion(rx, ry, worldSeed).find(one => one.kind === 'city') ?? null;

/** A min-heap by cost. */
class Cheapest {
    private items: Array<{ key: string; at: Position; cost: number }> = [];
    get size() { return this.items.length; }
    push(key: string, at: Position, cost: number) {
        const items = this.items;
        items.push({ key, at, cost });
        let i = items.length - 1;
        while (i > 0) {
            const up = (i - 1) >> 1;
            if (items[up].cost <= items[i].cost) break;
            [items[up], items[i]] = [items[i], items[up]];
            i = up;
        }
    }
    pop() {
        const items = this.items;
        const top = items[0];
        const last = items.pop()!;
        if (items.length > 0) {
            items[0] = last;
            let i = 0;
            for (;;) {
                const l = i * 2 + 1, r = l + 1;
                let low = i;
                if (l < items.length && items[l].cost < items[low].cost) low = l;
                if (r < items.length && items[r].cost < items[low].cost) low = r;
                if (low === i) break;
                [items[low], items[i]] = [items[i], items[low]];
                i = low;
            }
        }
        return top;
    }
}

/** The bounds a road between two places is looked for in. */
export const roadBounds = (a: Position, b: Position) => ({
    minX: Math.min(a.x, b.x) - ROAD_MARGIN, maxX: Math.max(a.x, b.x) + ROAD_MARGIN,
    minY: Math.min(a.y, b.y) - ROAD_MARGIN, maxY: Math.max(a.y, b.y) + ROAD_MARGIN
});

/** The easiest way over the land between two places (see the header), both ends in it, or `null`. */
export const roadBetween = (worldSeed: number, from: Position, to: Position): Position[] | null => {
    const box = roadBounds(from, to);
    /* Each tile's cost once: the search asks of a tile again for every neighbour. */
    const costs = new Map<string, number>();
    const stepCost = (at: Position): number => {
        const key = keyOf(at.x, at.y);
        const known = costs.get(key);
        if (known !== undefined) return known;
        const biome = BIOMES[tileAtWorld(at.x, at.y, worldSeed).biome];
        const cost = !biome.passable ? Infinity : biome.travelCost + (riverAt(at, worldSeed) ? FORD_COST : 0);
        costs.set(key, cost);
        return cost;
    };
    const guess = (at: Position) => {
        const dx = Math.abs(at.x - to.x), dy = Math.abs(at.y - to.y);
        return Math.max(dx, dy) + (DIAGONAL - 1) * Math.min(dx, dy);
    };
    const best = new Map<string, number>([[keyOf(from.x, from.y), 0]]);
    const parent = new Map<string, Position | null>([[keyOf(from.x, from.y), null]]);
    const open = new Cheapest();
    open.push(keyOf(from.x, from.y), from, guess(from));
    const done = new Set<string>();
    while (open.size > 0) {
        const { key, at } = open.pop();
        if (done.has(key)) continue;
        done.add(key);
        if (at.x === to.x && at.y === to.y) {
            const path: Position[] = [];
            let step: Position | null = at;
            while (step) {
                path.unshift(step);
                step = parent.get(keyOf(step.x, step.y)) ?? null;
            }
            return path;
        }
        const here = best.get(key)!;
        for (const dir of DIRECTIONS) {
            const next = { x: at.x + dir.dx, y: at.y + dir.dy };
            if (next.x < box.minX || next.x > box.maxX || next.y < box.minY || next.y > box.maxY) continue;
            const nextKey = keyOf(next.x, next.y);
            if (done.has(nextKey)) continue;
            /* The far end is a settlement, so always enterable; past it, the land decides. */
            const cost = next.x === to.x && next.y === to.y ? 1 : stepCost(next);
            if (!Number.isFinite(cost)) continue;
            /* No cutting a corner between two tiles nobody could cross. */
            if (dir.dx !== 0 && dir.dy !== 0
                && !Number.isFinite(stepCost({ x: at.x + dir.dx, y: at.y })) && !Number.isFinite(stepCost({ x: at.x, y: at.y + dir.dy }))) continue;
            const total = here + cost * (dir.dx !== 0 && dir.dy !== 0 ? DIAGONAL : 1);
            if (total >= (best.get(nextKey) ?? Infinity)) continue;
            best.set(nextKey, total);
            parent.set(nextKey, at);
            open.push(nextKey, next, total + guess(next));
        }
    }
    return null;
};

/* Kept a while: pure, so safe to drop. */
const PAIR_ROADS = new Map<string, Position[] | null>();
const CHUNK_ROADS = new Map<string, Map<string, number>>();
const remember = <T>(cache: Map<string, T>, key: string, value: T, limit: number): T => {
    cache.set(key, value);
    if (cache.size > limit) cache.delete(cache.keys().next().value as string);
    return value;
};

/** The road from a region's settlement to the one east (`'east'`) or south of it, if there is one. */
export const roadFromRegion = (worldSeed: number, rx: number, ry: number, toward: 'east' | 'south'): Position[] | null => {
    const key = `${worldSeed}:${rx},${ry}:${toward}`;
    if (PAIR_ROADS.has(key)) return PAIR_ROADS.get(key)!;
    const here = settlementOfRegion(worldSeed, rx, ry);
    const there = settlementOfRegion(worldSeed, toward === 'east' ? rx + 1 : rx, toward === 'south' ? ry + 1 : ry);
    const road = here && there ? roadBetween(worldSeed, here.position, there.position) : null;
    return remember(PAIR_ROADS, key, road, 1024);
};

/** The roads' masks on every road tile of a chunk, as `"x,y"`. */
export const roadMasksOfChunk = (worldSeed: number, cx: number, cy: number): Map<string, number> => {
    const key = `${worldSeed}:${cx},${cy}`;
    const known = CHUNK_ROADS.get(key);
    if (known) return known;
    const minX = cx * CHUNK_SIZE, minY = cy * CHUNK_SIZE, maxX = minX + CHUNK_SIZE - 1, maxY = minY + CHUNK_SIZE - 1;
    const masks = new Map<string, number>();
    const rx = floorDiv(minX, REGION_TILES), ry = floorDiv(minY, REGION_TILES);
    /* Only pairs whose road could reach this chunk: both regions' extent and the margin round them. */
    const touches = (ax: number, ay: number, bx: number, by: number) =>
        Math.min(ax, bx) * REGION_TILES - ROAD_MARGIN <= maxX && (Math.max(ax, bx) + 1) * REGION_TILES + ROAD_MARGIN > minX
        && Math.min(ay, by) * REGION_TILES - ROAD_MARGIN <= maxY && (Math.max(ay, by) + 1) * REGION_TILES + ROAD_MARGIN > minY;
    for (let y = ry - 2; y <= ry + 1; y++) {
        for (let x = rx - 2; x <= rx + 1; x++) {
            const pairs: Array<['east' | 'south', number, number]> = [['east', x + 1, y], ['south', x, y + 1]];
            pairs.forEach(([toward, ox, oy]) => {
                if (!touches(x, y, ox, oy)) return;
                const road = roadFromRegion(worldSeed, x, y, toward);
                road?.forEach((at, index) => {
                    if (at.x < minX || at.x > maxX || at.y < minY || at.y > maxY) return;
                    const before = index > 0 ? road[index - 1] : null;
                    const after = road[index + 1] ?? null;
                    const bits = (before ? bitToward(at, before) : 0) | (after ? bitToward(at, after) : 0);
                    const k = keyOf(at.x, at.y);
                    masks.set(k, (masks.get(k) ?? 0) | bits);
                });
            });
        }
    }
    return remember(CHUNK_ROADS, key, masks, 1024);
};

/** A tile's road mask: the directions its road runs in, or 0 for no road. */
export const roadAt = (position: Position, worldSeed: number): number =>
    roadMasksOfChunk(worldSeed, floorDiv(position.x, CHUNK_SIZE), floorDiv(position.y, CHUNK_SIZE))
        .get(keyOf(position.x, position.y)) ?? 0;
