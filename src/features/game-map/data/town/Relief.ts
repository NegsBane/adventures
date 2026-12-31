/**
 * The hills a town stands on: how high each of its cells lies (`Room.heights`).
 *
 * Every town was a plain, and three dimensions made that plain to see. So the ground rises now, in
 * two ways that a town built on a slope has:
 *
 * - **Hills**, so gentle that every street climbs them by itself. Between neighbors the ground
 *   never rises by more than `WALK_UP`, and a building and the step around it are level.
 * - **Terraces**: a raised quarter, a castle's mound, a sunken market. Their edge is a wall a
 *   meter and a half high, and where a street crosses it the street becomes stairs.
 *
 * ## It cannot break the map
 *
 * This runs last, over a finished town, and like the roads and the lamps it keeps what was checked
 * before it. No cell changes whether it can be walked on: a street's cell that becomes `steps` is
 * still a street. A terrace's edge never runs through a building, and the ground by the walls, at
 * every way out and around the water is where it always was, at level 0 or level with itself. At
 * the end the whole town is walked from the way in, up and down as people walk (`climbable`), and
 * whatever cannot be reached gets stairs. If that does not help, the hills are made lower, then the
 * terraces go, and a town that will have none of it stays flat.
 */

import { Position, RoomCell } from '../../../room-editor/types/Room';
import { Rng } from '../../../../shared/utils/Rng';
import { climbable, FOUR_WAYS, groundOf, STAIR_CELLS, STAIRS_MOST, WALK_UP } from '../../utils/Relief';

interface Rect { x: number; y: number; width: number; height: number }

export interface TownGround {
    cells: RoomCell[][];
    rng: Rng;
    /** Everything that was drawn as one thing, a house or a garden: each stands level. */
    parts: Rect[];
    /** The market square, where this map has it. */
    square: Rect | null;
    /** Whether that has a wall around it. Nobody digs a keep into the ground. */
    walled: boolean;
    /** Where people come in: from here everything has to be reached. */
    entry: Position;
    /**
     * A town that stands close (`Close.ts`). On half the ground its hills are half as high, or they would be steeper than
     * a house can stand on; and a terrace is smaller and looked for longer, as there are few gaps for its edge to run through.
     */
    close?: boolean;
}

/** How high a terrace stands above the ground before it, in levels: one flight of stairs, whatever the slope does there. */
const TERRACE = 3;
/** The highest hill, in levels, and how fast one rises from the edge of town. */
const HIGHEST_HILL = 9;
const HILL_FROM_EDGE = 0.45;
/** A street wider than this gets stairs on so much of it, and the wall goes on beside them. */
const BROADEST_STAIRS = 3;
/** Cells of a map for each terrace. */
const CELLS_PER_TERRACE = 2600;
const MOST_TERRACES = 4;
/** The same in a town that stands close, how high its hills are, and how small a terrace may be there. */
const CELLS_PER_CLOSE_TERRACE = 1500;
const CLOSE_HILLS = 0.55;
const CLOSE_LEAST = 7;

const far = (rect: Rect, x: number, y: number): number => Math.max(
    rect.x - x, x - (rect.x + rect.width - 1), rect.y - y, y - (rect.y + rect.height - 1), 0);

/** The heights of a finished town, or nothing if it stays flat. Turns the cells of its streets that climb a terrace into steps. */
export const raiseGround = (town: TownGround): number[][] | undefined => {
    const rng = town.rng.derive('relief');
    for (const [hills, terraces] of [[1, 1], [1, 0.5], [0.5, 1], [0.6, 0], [0.3, 0]]) {
        const made = attempt(town, rng.derive(`${hills}:${terraces}`), hills * (town.close ? CLOSE_HILLS : 1), terraces);
        if (made) return made;
    }
    return undefined;
};

const attempt = (town: TownGround, rng: Rng, hills: number, terraces: number): number[][] | null => {
    const { cells, parts, entry } = town;
    const height = cells.length, width = cells[0]?.length ?? 0;
    const all = width * height;
    const at = (x: number, y: number): number => y * width + x;
    const cellAt = (x: number, y: number): RoomCell | undefined => cells[y]?.[x];

    /* ---- What stays at the bottom: nothing, the edge beside it, and the ways out ---- */
    /* (The sea around an island is no ground either: water that reaches the end of the map.) */
    const sea = new Uint8Array(all);
    const waves: number[] = [];
    const flood = (x: number, y: number): void => {
        if (cellAt(x, y)?.type !== 'water' || sea[at(x, y)]) return;
        sea[at(x, y)] = 1;
        waves.push(at(x, y));
    };
    for (let x = 0; x < width; x++) { flood(x, 0); flood(x, height - 1); }
    for (let y = 0; y < height; y++) { flood(0, y); flood(width - 1, y); }
    for (let k = 0; k < waves.length; k++) FOUR_WAYS.forEach(way => flood(waves[k] % width + way.x, Math.floor(waves[k] / width) + way.y));
    const nothing = (x: number, y: number): boolean => (cellAt(x, y)?.type ?? 'void') === 'void' || sea[at(x, y)] === 1;

    const edge = new Int32Array(all).fill(-1);
    let front: number[] = [];
    const zero = (x: number, y: number): boolean => {
        const cell = cellAt(x, y);
        if (!cell || nothing(x, y) || cell.type === 'exit' || cell.type === 'entrance') return true;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (nothing(x + dx, y + dy)) return true;
        return false;
    };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (zero(x, y)) { edge[at(x, y)] = 0; front.push(at(x, y)); }
    for (let step = 1; front.length > 0; step++) {
        const next: number[] = [];
        front.forEach(one => {
            const x = one % width, y = Math.floor(one / width);
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const nx = x + dx, ny = y + dy;
                    if (nx < 0 || ny < 0 || nx >= width || ny >= height || edge[at(nx, ny)] >= 0) continue;
                    edge[at(nx, ny)] = step;
                    next.push(at(nx, ny));
                }
            }
        });
        front = next;
    }

    /* ---- The hills, as a town would like them ---- */
    const deepest = edge.reduce((most, one) => Math.max(most, one), 0);
    const inner: number[] = [];
    edge.forEach((one, i) => { if (one >= deepest * 0.4) inner.push(i); });
    const mounds = Array.from({ length: inner.length > 0 ? 1 + Math.min(2, Math.floor(all / 7000)) : 0 }, () => {
        const top = inner[rng.int(0, inner.length - 1)];
        return { x: top % width, y: Math.floor(top / width), reach: rng.float(0.35, 0.65) * Math.max(16, Math.min(width, height)), high: rng.float(0.6, 1) * HIGHEST_HILL * hills };
    });
    const swells = Array.from({ length: 3 }, () => ({ x: rng.float(-0.12, 0.12), y: rng.float(-0.12, 0.12), phase: rng.float(0, 6.28) }));
    const wish = (x: number, y: number): number => {
        const rises = mounds.reduce((sum, one) => {
            const off = Math.hypot(x - one.x, y - one.y) / one.reach;
            return sum + (off < 1 ? one.high * (1 - off * off) ** 2 : 0);
        }, 0);
        const rolls = swells.reduce((sum, one) => sum + Math.sin(x * one.x + y * one.y + one.phase), 0) * 0.7 * hills;
        return Math.min(rises + rolls + hills, edge[at(x, y)] * HILL_FROM_EDGE);
    };

    /* ---- What is level: each part, the square, each water. Outermost first, and each as high as those before it allow ---- */
    const low = new Float32Array(all), high = new Float32Array(all);
    for (let i = 0; i < all; i++) { high[i] = Math.max(0, edge[i] - 1); low[i] = -high[i]; }
    const groups: Array<{ cells: number[]; from: (x: number, y: number) => number }> = [];
    const owned = new Uint8Array(all);
    const claim = (rect: Rect): void => {
        const mine: number[] = [];
        for (let y = Math.max(0, rect.y); y < Math.min(height, rect.y + rect.height); y++) {
            for (let x = Math.max(0, rect.x); x < Math.min(width, rect.x + rect.width); x++) { mine.push(at(x, y)); owned[at(x, y)] = 1; }
        }
        if (mine.length > 0) groups.push({ cells: mine, from: (x, y) => far(rect, x, y) });
    };
    if (town.square) claim(town.square);
    parts.forEach(claim);
    for (let i = 0; i < all; i++) {
        if (owned[i] || sea[i] || cells[Math.floor(i / width)][i % width].type !== 'water') continue;
        const pond: number[] = [i];
        owned[i] = 1;
        for (let k = 0; k < pond.length; k++) {
            FOUR_WAYS.forEach(way => {
                const x = pond[k] % width + way.x, y = Math.floor(pond[k] / width) + way.y;
                if (cellAt(x, y)?.type !== 'water' || owned[at(x, y)]) return;
                owned[at(x, y)] = 1;
                pond.push(at(x, y));
            });
        }
        groups.push({ cells: pond, from: (x, y) => pond.reduce((near, one) => Math.min(near, Math.max(Math.abs(one % width - x), Math.abs(Math.floor(one / width) - y))), Infinity) });
    }
    const nearest = (group: { cells: number[] }): number => group.cells.reduce((near, one) => Math.min(near, edge[one]), Infinity);
    groups.sort((a, b) => nearest(a) - nearest(b));
    const taken = new Int16Array(all).fill(-999);
    groups.forEach(group => {
        let most = Infinity, least = -Infinity, sum = 0;
        group.cells.forEach(one => {
            most = Math.min(most, high[one]);
            least = Math.max(least, low[one]);
            sum += wish(one % width, Math.floor(one / width));
        });
        /* (Two parts that lie over each other are one: the square and the well on it.) */
        const same = group.cells.find(one => taken[one] !== -999);
        const level = same !== undefined ? taken[same] : Math.round(Math.min(most, Math.max(least, sum / group.cells.length)));
        group.cells.forEach(one => { taken[one] = level; });
        /* (No further than it can matter: beyond that every level is allowed.) */
        const reach = HIGHEST_HILL * 2 + 2;
        const xs = group.cells.map(one => one % width), ys = group.cells.map(one => Math.floor(one / width));
        const right = Math.min(width - 1, Math.max(...xs) + reach), bottom = Math.min(height - 1, Math.max(...ys) + reach);
        for (let y = Math.max(0, Math.min(...ys) - reach); y <= bottom; y++) {
            for (let x = Math.max(0, Math.min(...xs) - reach); x <= right; x++) {
                /* The step around it is level with it; from there on one level for each cell. */
                const off = Math.max(0, group.from(x, y) - 1), i = at(x, y);
                if (level + off < high[i]) high[i] = level + off;
                if (level - off > low[i]) low[i] = level - off;
            }
        }
    });

    /* ---- The ground between them ---- */
    const ground = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
        const i = at(x, y);
        if (taken[i] !== -999) return taken[i];
        if (edge[i] === 0) return 0;
        return low[i] > high[i] ? Math.round((low[i] + high[i]) / 2) : Math.round(Math.min(high[i], Math.max(low[i], wish(x, y))));
    }));

    /* ---- Terraces: blocks of the town, set higher as a whole. Their edge keeps clear of everything that stands ---- */
    const blocks: Array<Rect & { rise: number }> = [];
    const square = town.square;
    const deepEnough = (rect: Rect): boolean => {
        for (let x = rect.x - 1; x <= rect.x + rect.width; x++) if ((edge[at(x, rect.y - 1)] ?? 0) < 3 || (edge[at(x, rect.y + rect.height)] ?? 0) < 3) return false;
        for (let y = rect.y - 1; y <= rect.y + rect.height; y++) if ((edge[at(rect.x - 1, y)] ?? 0) < 3 || (edge[at(rect.x + rect.width, y)] ?? 0) < 3) return false;
        return true;
    };
    const apart = (a: Rect, b: Rect, gap: number): boolean =>
        a.x + a.width + gap <= b.x || b.x + b.width + gap <= a.x || a.y + a.height + gap <= b.y || b.y + b.height + gap <= a.y;
    const holds = (outer: Rect, inside: Rect, rim: number): boolean =>
        inside.x >= outer.x + rim && inside.y >= outer.y + rim
        && inside.x + inside.width <= outer.x + outer.width - rim && inside.y + inside.height <= outer.y + outer.height - rim;
    const things = [...parts, ...(square ? [square] : [])];
    if (square && !town.walled && terraces >= 1 && square.width >= 7 && square.height >= 5 && deepEnough(square) && rng.bool(0.4)
        && parts.every(one => holds(square, one, 1) || apart(square, one, 1))) blocks.push({ ...square, rise: -TERRACE });
    const wanted = Math.round(Math.min(MOST_TERRACES, Math.max(rng.bool(0.6) ? 1 : 0, all / (town.close ? CELLS_PER_CLOSE_TERRACE : CELLS_PER_TERRACE))) * terraces);
    const least = town.close ? CLOSE_LEAST : Math.min(width, height) < 34 ? 7 : 10;
    for (let raised = 0; raised < wanted; raised++) {
        let best: Rect | null = null;
        let bestWorth = 0;
        for (let tries = 0; tries < (town.close ? 900 : 160); tries++) {
            const size = { width: rng.int(least, Math.max(least, Math.min(30, Math.floor(width / 3)))), height: rng.int(least - 2, Math.max(least - 2, Math.min(24, Math.floor(height / 3)))) };
            const spot: Rect = { x: rng.int(2, Math.max(2, width - size.width - 3)), y: rng.int(2, Math.max(2, height - size.height - 3)), ...size };
            if (spot.x + spot.width > width - 2 || spot.y + spot.height > height - 2 || !deepEnough(spot)) continue;
            if (!blocks.every(one => apart(spot, one, 3))) continue;
            /* What stands on it stands on it whole, with room to walk around; what does not is clear of the wall and its stairs. (In a
               close town clear of the wall: the stairs look for their own room below, and all is walked at the end.) */
            if (!things.every(one => holds(spot, one, 1) || apart(spot, one, town.close ? 1 : 2))) continue;
            const inside = parts.filter(one => holds(spot, one, 1));
            const worth = inside.reduce((sum, one) => sum + one.width * one.height, 0) / (spot.width * spot.height) + Math.min(inside.length, 4) * 0.12;
            if (inside.length > 0 && worth > bestWorth) { best = spot; bestWorth = worth; }
        }
        if (!best) break;
        blocks.push({ ...(best as Rect), rise: TERRACE });
    }
    blocks.forEach(block => {
        for (let y = block.y; y < block.y + block.height; y++) for (let x = block.x; x < block.x + block.width; x++) ground[y][x] += block.rise;
    });

    /* ---- Stairs, on the streets that cross an edge ---- */
    const changed = new Map<number, RoomCell>();
    const land = groundOf(cells, ground);
    const level = (x: number, y: number): number => ground[y]?.[x] ?? 0;
    const walkable = (x: number, y: number): boolean => cellAt(x, y)?.walkable === true;
    /** Whether a flight can stand on a cell and lead up that way, with room before it for whoever walks past. */
    const stairsFit = (x: number, y: number, way: Position): boolean => {
        const cell = cellAt(x, y);
        if (!cell?.walkable || cell.placementType || cell.properties?.lamp || cell.type === 'door' || cell.type === 'exit' || STAIR_CELLS.has(cell.type) || owned[at(x, y)]) return false;
        const rise = level(x + way.x, y + way.y) - level(x, y);
        if (rise <= WALK_UP || rise > STAIRS_MOST || !walkable(x + way.x, y + way.y) || cellAt(x + way.x, y + way.y)?.type === 'door') return false;
        const fx = x - way.x, fy = y - way.y;
        if (!walkable(fx, fy) || STAIR_CELLS.has(cells[fy][fx].type) || Math.abs(level(fx, fy) - level(x, y)) > WALK_UP) return false;
        return [-1, 1].every(side => {
            const sx = way.y * side, sy = way.x * side;
            return !walkable(x + sx, y + sy) || STAIR_CELLS.has(cells[y + sy][x + sx].type)
                || (walkable(fx + sx, fy + sy) && climbable(land, { x: x + sx, y: y + sy }, { x: fx + sx, y: fy + sy }) && climbable(land, { x: fx + sx, y: fy + sy }, { x: fx, y: fy }));
        });
    };
    const build = (x: number, y: number): void => {
        changed.set(at(x, y), cells[y][x]);
        cells[y][x] = { ...cells[y][x], type: 'steps', walkable: true };
    };
    const undo = (): null => {
        changed.forEach((cell, i) => { cells[Math.floor(i / width)][i % width] = cell; });
        return null;
    };
    const paved = (x: number, y: number): boolean => ['path', 'floor', 'cobbles'].includes(cellAt(x, y)?.type ?? '');
    blocks.forEach(block => {
        let flights = 0;
        const spare: Array<{ run: Position[]; street: boolean }> = [];
        /* Along each of its four sides: `way` leads up, from the cell on the lower side of the edge. */
        FOUR_WAYS.forEach((out, side) => {
            const long = side % 2 === 0 ? block.width : block.height;
            const edgeAt = (k: number): Position => side % 2 === 0
                ? { x: block.x + k, y: out.y < 0 ? block.y : block.y + block.height - 1 }
                : { x: out.x < 0 ? block.x : block.x + block.width - 1, y: block.y + k };
            const lower = (k: number): Position => (block.rise > 0 ? { x: edgeAt(k).x + out.x, y: edgeAt(k).y + out.y } : edgeAt(k));
            const way = block.rise > 0 ? { x: -out.x, y: -out.y } : out;
            const upper = (k: number): Position => ({ x: lower(k).x + way.x, y: lower(k).y + way.y });
            const fits = (k: number): boolean => k >= 0 && k < long && stairsFit(lower(k).x, lower(k).y, way);
            const street = (k: number): boolean => paved(lower(k).x, lower(k).y) && paved(upper(k).x, upper(k).y);
            for (let k = 0; k < long; k++) {
                if (!fits(k)) continue;
                const isStreet = street(k);
                let end = k;
                while (fits(end + 1) && street(end + 1) === isStreet) end++;
                const broad = Math.min(BROADEST_STAIRS, end - k + 1), from = k + Math.floor((end - k + 1 - broad) / 2);
                spare.push({ run: Array.from({ length: broad }, (_, i) => lower(from + i)), street: isStreet });
                k = end;
            }
        });
        const put = (one: { run: Position[] }): void => { one.run.forEach(cell => build(cell.x, cell.y)); flights++; };
        spare.filter(one => one.street).forEach(put);
        /* A terrace has two ways up at least: where no street leads up, over the grass, as far from the others as there is one. */
        const rest = spare.filter(one => !one.street);
        while (flights < 2 && rest.length > 0) {
            const built = [...changed.keys()].map(i => ({ x: i % width, y: Math.floor(i / width) }));
            const lonely = (one: { run: Position[] }): number => built.reduce((near, other) => Math.min(near, Math.abs(other.x - one.run[0].x) + Math.abs(other.y - one.run[0].y)), 99) + rng.next() * 6;
            rest.sort((a, b) => lonely(b) - lonely(a));
            const next = rest.shift()!;
            put({ run: next.run.slice(0, 2) });
        }
    });

    /* ---- And the whole of it walked ---- */
    const reached = (): Uint8Array => {
        const seen = new Uint8Array(all);
        const queue = [at(entry.x, entry.y)];
        seen[queue[0]] = 1;
        for (let k = 0; k < queue.length; k++) {
            const x = queue[k] % width, y = Math.floor(queue[k] / width);
            FOUR_WAYS.forEach(way => {
                const nx = x + way.x, ny = y + way.y;
                if (!walkable(nx, ny) || seen[at(nx, ny)] || !climbable(land, { x, y }, { x: nx, y: ny })) return;
                seen[at(nx, ny)] = 1;
                queue.push(at(nx, ny));
            });
        }
        return seen;
    };
    for (let more = 0; more < 12; more++) {
        const seen = reached();
        let lost = false, built = false;
        for (let i = 0; i < all && !built; i++) {
            const x = i % width, y = Math.floor(i / width);
            if (seen[i] || !walkable(x, y)) continue;
            lost = true;
            /* Up to it from ground that is reached, or from it up to such ground. */
            built = FOUR_WAYS.some(way => {
                const nx = x + way.x, ny = y + way.y;
                if (!walkable(nx, ny) || !seen[at(nx, ny)]) return false;
                if (stairsFit(nx, ny, { x: -way.x, y: -way.y })) { build(nx, ny); return true; }
                if (stairsFit(x, y, way)) { build(x, y); return true; }
                return false;
            });
        }
        if (!lost) return ground.some(row => row.some(one => one !== 0)) ? ground : null;
        if (!built) return undo();
    }
    return undo();
};
