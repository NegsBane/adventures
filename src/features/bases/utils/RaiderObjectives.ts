/**
 * Raider objectives — the plan's *Raiders have objectives*.
 *
 * Monsters go after party members they can see, or where they last saw one, and otherwise stay
 * put. Raiders have a target: the base's **core** (`Raids.layerCore`: the camp's fire, or the
 * way up underground). In the raid's fight, each raider's turn:
 *
 * - **Somebody reaches it:** a party member it can see within `RAIDER_TURN_RANGE` and it fights
 *   them, the ordinary way (`HostileAi.decideHostileAction`).
 * - **Otherwise it marches** on the core (`marchPlan`): along the cheapest way there, walking
 *   what it can and **breaking what stands in the way** (`Breaking.strikeTile`). A wall still to
 *   break costs its blows on the way, so an open gate beats a long bash, but a raider walled out
 *   will bash.
 * - **At the core** it breaks whatever stands beside it, walls, doors, gates and fences first.
 *
 * Once a raid is over or left (`Raids.leaveRaid`), whatever is left stands idle: only a raid
 * under way marches.
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { MapGrid } from '../../game-map/utils/MapGrid';

/** A raider turns from the core to fight a party member it can see this close. */
export const RAIDER_TURN_RANGE = 3;

/** What a blow still to land costs a route, in steps: a wall in the way is worth going round. */
export const BLOW_COST = 3;

/** Cells searched at most for a way to the core: a base's few chunks, with room to spare. */
const SEARCH_LIMIT = 6000;

const STEPS: Position[] = [
    { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
    { x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 }
];
const keyOf = (at: Position): string => `${at.x},${at.y}`;
const stride = (a: Position, b: Position): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** What a raider can break at a cell: its blows left, and whether it is a wall, door, gate or fence. */
export type BreakableLookup = (at: Position) => { left: number; barrier: boolean } | null;

/**
 * A raid under way on the map the party is on, as the fight needs it: who is marching, on what,
 * and how a blow lands. Handed to the play session by the session (`useGameSession.siegeHere`).
 */
export interface Siege {
    /** The raiders, as character ids. */
    raiders: string[];
    /** Whether they march on the core: a raid under way. Left over, they stand idle. */
    marching: boolean;
    /** Armour a defender has here: a Militia member's (`Defenders.militiaArmour`), by character id. */
    armour: (characterId: string) => number;
    /** An armed trap at a cell (`Traps.ts`). */
    trapAt: (at: Position) => boolean;
    /** A raider steps on an armed trap: it springs, and what it does. */
    spring: (at: Position) => { damage: number; holds: boolean; name: string } | null;
    core: Position;
    breakable: BreakableLookup;
    /** A raider's blow on a tile (`Breaking.strikeTile`): whether it broke, what it was, and every cell it covered. */
    strike: (at: Position) => { broke: boolean; name: string; cells: Position[] } | null;
}

export interface March {
    /** The cells to walk this turn, in order: as far as its move and the way allow. */
    path: Position[];
    /** A tile to strike from where the walk ends, if one is in reach. */
    strike: Position | null;
    /** Whether it ends beside the core. */
    atCore: boolean;
}

/** The tile beside a cell a raider at the core breaks: walls, doors, gates and fences first, then the nearest done. */
const strikeBeside = (at: Position, breakable: BreakableLookup): Position | null => {
    const options = STEPS.map(step => ({ x: at.x + step.x, y: at.y + step.y }))
        .map(cell => ({ cell, what: breakable(cell) }))
        .filter((one): one is { cell: Position; what: { left: number; barrier: boolean } } => one.what !== null)
        .sort((a, b) => Number(b.what.barrier) - Number(a.what.barrier) || a.what.left - b.what.left || a.cell.y - b.cell.y || a.cell.x - b.cell.x);
    return options[0]?.cell ?? null;
};

/**
 * A raider's march on the core this turn: the cheapest way there, where an open cell is a step,
 * one with somebody on it a little more, and a tile still to break its blows. It walks while the
 * way is open and its move lasts, and strikes the tile that stops it. Beside the core it strikes
 * what stands there.
 */
export const marchPlan = (options: {
    grid: MapGrid;
    from: Position;
    core: Position;
    /** Steps it has this turn. */
    budget: number;
    /** Its own entity id, so it does not count as in its own way. */
    selfId: string;
    breakable: BreakableLookup;
}): March => {
    const { grid, from, core, budget, selfId, breakable } = options;
    if (stride(from, core) <= 1) return { path: [], strike: strikeBeside(from, breakable), atCore: true };

    const walkable = (at: Position) => grid.isWalkable(at);
    const costOf = (at: Position): number | null => {
        if (walkable(at)) {
            const someone = grid.entityAt(at);
            return someone && someone.id !== selfId ? 3 : 1;
        }
        const what = breakable(at);
        return what?.barrier ? 1 + what.left * BLOW_COST : null;
    };

    /* Cheapest first: a small search over a base's ground, so a plain sorted list does. */
    const best = new Map<string, number>([[keyOf(from), 0]]);
    const cameFrom = new Map<string, Position>();
    const open: Array<{ at: Position; cost: number }> = [{ at: from, cost: 0 }];
    let goal: Position | null = null;
    let searched = 0;
    while (open.length > 0 && searched < SEARCH_LIMIT) {
        open.sort((a, b) => a.cost - b.cost);
        const { at, cost } = open.shift()!;
        if (cost > (best.get(keyOf(at)) ?? Infinity)) continue;
        searched++;
        if (stride(at, core) <= 1 && (at.x !== from.x || at.y !== from.y)) { goal = at; break; }
        for (const step of STEPS) {
            const next = { x: at.x + step.x, y: at.y + step.y };
            const stepCost = costOf(next);
            if (stepCost === null) continue;
            /* Not over a ledge, but up a slope or by stairs (`game-map/utils/Relief.ts`). */
            if (grid.climbs && !grid.climbs(at, next)) continue;
            /* Not through a corner, as everyone walks (`Movement.canTakeStep`). */
            if (step.x !== 0 && step.y !== 0
                && !walkable({ x: at.x + step.x, y: at.y }) && !walkable({ x: at.x, y: at.y + step.y })) continue;
            const total = cost + stepCost;
            if (total >= (best.get(keyOf(next)) ?? Infinity)) continue;
            best.set(keyOf(next), total);
            cameFrom.set(keyOf(next), at);
            open.push({ at: next, cost: total });
        }
    }
    if (!goal) return { path: [], strike: null, atCore: false };

    const route: Position[] = [];
    for (let at: Position | undefined = goal; at && (at.x !== from.x || at.y !== from.y); at = cameFrom.get(keyOf(at))) route.unshift(at);

    /* Walk while the way is open; the first tile in the way is what it strikes. */
    const path: Position[] = [];
    let strike: Position | null = null;
    for (const cell of route) {
        if (grid.isEnterable(cell, selfId)) {
            if (path.length >= budget) break;
            path.push(cell);
            continue;
        }
        if (!walkable(cell) && breakable(cell)) strike = cell;
        break;
    }
    const end = path[path.length - 1] ?? from;
    const atCore = stride(end, core) <= 1;
    /* A tile to strike only from beside it: a walk cut short leaves it for next turn. */
    if (strike && stride(end, strike) > 1) strike = null;
    return { path, strike: strike ?? (atCore ? strikeBeside(end, breakable) : null), atCore };
};
