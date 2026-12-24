/**
 * What an underground hazard does when it springs, and what keeps it from springing — the plan's
 * *Hazards* (`data/Hazards.ts` for where they lie).
 *
 * ## When
 *
 * Only when the **party** clears the tile a hazard lies in. Workers never clear, so a hazard never
 * touches them. Each springs once (`Base.hazards`). Before it does, the tile says what is wrong
 * with it, on its title and with a mark on the map (`hazardHints`).
 *
 * ## What
 *
 * - **Cave-in:** open ground round the tile falls back to rubble, which needs no tool to clear,
 *   and everybody close is hurt. A support within 3 tiles holds the roof.
 * - **Flooding:** water pours out through the open ground round it, walls keeping it back, and
 *   drains away in a few days. A pump or a drainage channel within 4 tiles takes it at once.
 * - **Gas pocket:** gas that chokes everybody close — or, with a flame near it (a fixed light, or
 *   one of the party carrying one), blows, and hurts more and further. A ventilation shaft within
 *   4 tiles lets it out harmlessly.
 * - **Lava seep:** lava wells up through the open ground round it, walls keeping it back, burns
 *   whoever is beside it, and cools into rock that needs no tool in a few days. Water from a pump
 *   or a drainage channel within 4 tiles cools it at once.
 * - **Unstable floor:** the floor gives way and the party falls to the layer below, hurt, and lands
 *   beside a rope back up: the hole stays as a way between the layers. A support within 3 tiles
 *   holds the floor.
 *
 * ## Never a trap
 *
 * No hazard leaves the party with no way out. Ground is filled only if the party can still walk
 * from where it stands to the way out of the layer (`routeOpen`) — the way up, or on the surface the
 * way out of the base — and never where anybody stands. A hazard hurts, but never past 1 health.
 *
 * Pure.
 */

import { Position, CELL_TYPES } from '../../room-editor/types/Room';
import { Base } from '../types/Base';
import { HAZARD_TYPES, HazardSite, hazardsIn } from '../data/Hazards';
import { BURNING } from '../../game-map/utils/Light';
import {
    BASE_CHUNK_SIZE, chunkOf, isCleared, layerOf, parseKey, setTile, storedTile, tileKey, visibleChunks, visibleTiles, campCellAt
} from './BaseTiles';
import { DOWN_CELLS, UP_CELLS, openLayerBelow, layerName } from './Layers';

export const SUPPORT_REACH = 3;
export const WATER_REACH = 4;
export const VENT_REACH = 4;
export const FLAME_REACH = 3;

export const CAVE_IN_RADIUS = 2;
export const CAVE_IN_DAMAGE = 4;
export const FLOOD_RADIUS = 4;
export const FLOOD_TILES = 12;
export const FLOOD_DAYS = 3;
export const GAS_RADIUS = 2;
export const GAS_DAMAGE = 3;
export const BLAST_RADIUS = 3;
export const BLAST_DAMAGE = 6;
export const LAVA_RADIUS = 2;
export const LAVA_TILES = 6;
export const LAVA_DAYS = 4;
export const LAVA_DAMAGE = 4;
export const FALL_DAMAGE = 3;

/** The cells that keep each kind of hazard from springing. */
const SUPPORTS = ['support'];
const WATER_WORKS = ['pump', 'drain'];
const VENTS = ['vent_shaft'];

const chebyshev = (a: Position, b: Position): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** The hazard lying in a tile, if there is one and it has not sprung. */
export const hazardAt = (base: Base, depth: number, position: Position): HazardSite | null => {
    const { cx, cy } = chunkOf(position);
    const site = hazardsIn(base, depth, cx, cy).find(one => one.at.x === position.x && one.at.y === position.y);
    return site && base.hazards?.[site.id] !== 'sprung' ? site : null;
};

/** The hint on every tile the party can see that a hazard lies in, by `"x,y"`. */
export const hazardHints = (base: Base, depth: number): Map<string, string> => {
    const layer = layerOf(base, depth);
    const hints = new Map<string, string>();
    if (!layer || depth <= 0) return hints;
    const visible = visibleTiles(layer);
    visibleChunks(visible).forEach(key => {
        const { x: cx, y: cy } = parseKey(key);
        hazardsIn(base, depth, cx, cy).forEach(site => {
            if (base.hazards?.[site.id] === 'sprung' || isCleared(layer, site.at) || !visible.has(tileKey(site.at))) return;
            hints.set(tileKey(site.at), HAZARD_TYPES[site.type].hint);
        });
    });
    return hints;
};

/** Whether something of these kinds is built within so many tiles of a place. */
export const builtNear = (base: Base, depth: number, position: Position, cells: string[], reach: number): boolean => {
    const layer = layerOf(base, depth);
    if (!layer) return false;
    for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
            const built = storedTile(layer, { x: position.x + dx, y: position.y + dy })?.built;
            if (built && cells.includes(built)) return true;
        }
    }
    return false;
};

/** Whether the party can walk a tile: cleared and unfilled, with nothing on it that blocks. */
const walkable = (base: Base, depth: number, at: Position): boolean => {
    const layer = layerOf(base, depth);
    if (!layer || !isCleared(layer, at)) return false;
    const built = storedTile(layer, at)?.built ?? campCellAt(depth, at);
    if (!built) return true;
    return built === 'exit' || CELL_TYPES[built as keyof typeof CELL_TYPES]?.walkable === true
        || [...UP_CELLS, ...DOWN_CELLS].includes(built as never);
};

/** The ways out of a layer: its ways up, or on the surface the way out of the base. */
const waysOut = (base: Base, depth: number): Position[] => {
    const layer = layerOf(base, depth);
    if (!layer) return [];
    const found: Position[] = [];
    Object.entries(layer.chunks).forEach(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        Object.entries(chunk.tiles ?? {}).forEach(([at, tile]) => {
            if (!tile.built || !(UP_CELLS as string[]).includes(tile.built)) return;
            const local = parseKey(at);
            found.push({ x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y });
        });
    });
    return found;
};

/**
 * Whether everybody standing can still walk to a way out of the layer with these tiles filled.
 * A layer with no way out on it — which nothing makes — is left to itself.
 */
export const routeOpen = (base: Base, depth: number, from: Position[], filled: Set<string>): boolean => {
    const outs = waysOut(base, depth);
    if (outs.length === 0 || from.length === 0) return true;
    const goal = new Set(outs.map(tileKey));
    return from.every(start => {
        const seen = new Set<string>([tileKey(start)]);
        const queue: Position[] = [start];
        while (queue.length > 0) {
            const here = queue.shift()!;
            if (goal.has(tileKey(here))) return true;
            [-1, 0, 1].forEach(dy => [-1, 0, 1].forEach(dx => {
                const next = { x: here.x + dx, y: here.y + dy };
                const key = tileKey(next);
                if (seen.has(key) || filled.has(key) || !walkable(base, depth, next)) return;
                seen.add(key);
                queue.push(next);
            }));
        }
        return false;
    });
};

/**
 * Fill ground round a hazard, nearest first, as far as `radius` and up to `most` tiles, through
 * open ground only — a wall keeps it back — and never so the party is cut off, nor where anybody
 * stands. Hands back the base and how many tiles were filled.
 */
const fill = (options: {
    base: Base;
    depth: number;
    from: Position;
    radius: number;
    most: number;
    refill: { kind: string; until?: number; then?: string };
    party: Position[];
}): { base: Base; filled: Position[] } => {
    const { depth, from, radius, most, refill, party } = options;
    let base = options.base;
    const standing = new Set(party.map(tileKey));
    const filled = new Set<string>();
    const order: Position[] = [];
    const seen = new Set<string>([tileKey(from)]);
    const queue: Position[] = [from];
    while (queue.length > 0 && order.length < most) {
        const here = queue.shift()!;
        const key = tileKey(here);
        const stored = storedTile(layerOf(base, depth)!, here);
        const fillable = walkable(base, depth, here) && !standing.has(key) && !stored?.built;
        if (fillable && routeOpen(base, depth, party, new Set([...filled, key]))) {
            filled.add(key);
            order.push(here);
        }
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
            const next = { x: here.x + dx, y: here.y + dy };
            const nextKey = tileKey(next);
            if (seen.has(nextKey) || chebyshev(next, from) > radius || !walkable(base, depth, next)) return;
            seen.add(nextKey);
            queue.push(next);
        });
    }
    order.forEach(at => { base = setTile(base, depth, at, { refill: { ...refill } }); });
    return { base, filled: order };
};

/** Somebody in the party, where they stand. */
export interface Standing {
    id: string;
    position: Position;
}

export interface Sprung {
    base: Base;
    /** What happened, for the log. */
    entry: string;
    tone: 'danger' | 'info';
    /** Who was hurt, and by how much. A hazard never takes anybody below 1 health. */
    hurt: Array<{ id: string; damage: number }>;
    /** The party fell through to the layer below, onto the rope back up at the same place. */
    fall: boolean;
}

/**
 * A hazard springing as the party clears its tile. \`flame\` is whether one of the party close to it
 * carries a flame. Marks the hazard as sprung, whatever it does.
 */
export const springHazard = (options: {
    base: Base;
    site: HazardSite;
    party: Standing[];
    flame: boolean;
    today: number;
}): Sprung => {
    const { site, party, flame, today } = options;
    const { depth, at } = site;
    let base: Base = { ...options.base, hazards: { ...(options.base.hazards ?? {}), [site.id]: 'sprung' } };
    const positions = party.map(one => one.position);
    const within = (radius: number, damage: number) =>
        party.filter(one => chebyshev(one.position, at) <= radius).map(one => ({ id: one.id, damage }));
    const quiet = (entry: string): Sprung => ({ base, entry, tone: 'info', hurt: [], fall: false });

    switch (site.type) {
        case 'cave_in': {
            if (builtNear(base, depth, at, SUPPORTS, SUPPORT_REACH)) return quiet('The rock groans as it comes away, but the supports hold the roof.');
            const result = fill({ base, depth, from: at, radius: CAVE_IN_RADIUS, most: 25, refill: { kind: 'cave_rubble' }, party: positions });
            base = result.base;
            return {
                base, tone: 'danger', fall: false, hurt: within(CAVE_IN_RADIUS, CAVE_IN_DAMAGE),
                entry: `The roof comes down! ${result.filled.length} tile${result.filled.length === 1 ? '' : 's'} fill with rubble, and everybody close is hurt. Rubble clears with no tool.`
            };
        }
        case 'flood': {
            if (builtNear(base, depth, at, WATER_WORKS, WATER_REACH)) return quiet('Water bursts out of the rock, and runs away down the drains.');
            const result = fill({
                base, depth, from: at, radius: FLOOD_RADIUS, most: FLOOD_TILES,
                refill: { kind: 'floodwater', until: Math.floor(today) + FLOOD_DAYS }, party: positions
            });
            base = result.base;
            return {
                base, tone: 'danger', fall: false, hurt: [],
                entry: `Water bursts out of the rock and floods ${result.filled.length} tile${result.filled.length === 1 ? '' : 's'}. It will drain away in ${FLOOD_DAYS} days, or at once with a pump nearby.`
            };
        }
        case 'gas': {
            if (builtNear(base, depth, at, VENTS, VENT_REACH)) return quiet('Gas hisses out of the rock and away up the ventilation shaft.');
            const lit = flame || builtNear(base, depth, at, Object.keys(BURNING), FLAME_REACH);
            return lit
                ? {
                    base, tone: 'danger', fall: false, hurt: within(BLAST_RADIUS, BLAST_DAMAGE),
                    entry: 'Gas pours out of the rock, finds the flame, and blows! Everybody near is thrown down and burned.'
                }
                : {
                    base, tone: 'danger', fall: false, hurt: within(GAS_RADIUS, GAS_DAMAGE),
                    entry: 'Gas pours out of the rock. Everybody close chokes on it before it thins.'
                };
        }
        case 'lava': {
            if (builtNear(base, depth, at, WATER_WORKS, WATER_REACH)) {
                base = setTile(base, depth, at, { refill: { kind: 'cooled_lava' } });
                return quiet('Lava wells up, hisses against the water, and sets to rock. It needs no tool to clear.');
            }
            const result = fill({
                base, depth, from: at, radius: LAVA_RADIUS, most: LAVA_TILES,
                refill: { kind: 'lava_flow', until: Math.floor(today) + LAVA_DAYS, then: 'cooled_lava' }, party: positions
            });
            base = result.base;
            const burned = party
                .filter(one => result.filled.some(tile => chebyshev(tile, one.position) <= 1))
                .map(one => ({ id: one.id, damage: LAVA_DAMAGE }));
            return {
                base, tone: 'danger', fall: false, hurt: burned,
                entry: `Lava wells up through the floor across ${result.filled.length} tile${result.filled.length === 1 ? '' : 's'}. It will cool into rock in ${LAVA_DAYS} days.`
            };
        }
        case 'unstable': {
            if (builtNear(base, depth, at, SUPPORTS, SUPPORT_REACH)) return quiet('The floor sags as the rock comes away, but the supports hold it.');
            base = setTile(base, depth, at, { state: 'built', built: 'hatch_down', recipe: 'way_down', variant: 'fall' });
            base = openLayerBelow(base, depth, at, 'shaft');
            return {
                base, tone: 'danger', fall: true, hurt: party.map(one => ({ id: one.id, damage: FALL_DAMAGE })),
                entry: `The floor gives way! The party falls to ${layerName(depth + 1)}, and lands hurt beside a rope back up.`
            };
        }
    }
};

/**
 * Water drained and lava cooled, as the days pass: floodwater goes back to cleared ground, and
 * fresh lava to rock that needs no tool. Hands back the base and how many tiles changed.
 */
export const settleRefills = (base: Base, today: number): { base: Base; changed: number } => {
    let out = base;
    let changed = 0;
    (base.layers ?? []).forEach(layer => Object.entries(layer.chunks).forEach(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        Object.entries(chunk.tiles ?? {}).forEach(([at, tile]) => {
            if (!tile.refill?.until || tile.refill.until > Math.floor(today)) return;
            const local = parseKey(at);
            const position = { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y };
            out = setTile(out, layer.depth, position, tile.refill.then ? { refill: { kind: tile.refill.then } } : { state: 'cleared' });
            changed++;
        });
    }));
    return { base: out, changed };
};

/** Somebody's health after a hazard: never below 1. */
export const hurtBy = (health: number, damage: number): number => Math.max(1, health - damage);
