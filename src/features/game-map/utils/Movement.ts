/**
 * Movement over a MapGrid.
 *
 * This is where `race.speed` — declared as "Movement speed in cells per turn", displayed in
 * two components and used by nothing — finally drives behaviour.
 *
 * Movement is 8-directional at a cost of 1 per cell, or less onto a base's road (`MapGrid.stepCost`). Diagonals were originally
 * excluded because uniform cost makes diagonal travel cheaper per unit distance, but
 * keyboard play needs all eight directions and the tactical layer reads far better with
 * them. Corner-cutting is prevented instead (see `canTakeStep`), which is the rule
 * players expect.
 *
 * A ledge is not walked over either: where the ground has heights (`Relief.ts`) a step goes up a
 * slope or by stairs, on this map as on the stage.
 */

import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { calculateWeightLoad, WeightLoadCategory } from '../../character-builder/utils/WeightSystem';
import { injurySpeedPenalty } from '../../character-builder/utils/Injuries';
import { conditionSpeedPenalty } from '../../magic/utils/Conditions';
import { Item } from '../../items/types/Item';
import { MapGrid } from './MapGrid';

export const MOVEMENT = {
    /** Floor for an encumbered character — nobody is ever fully immobilised (charter: soft setbacks). */
    MIN_SPEED: 1,
    /** Cells deducted from the budget when Heavy. */
    HEAVY_LOAD_SPEED_PENALTY: 1,
    /** Cells deducted from the budget when Overburdened. */
    OVERBURDENED_SPEED_PENALTY: 2
} as const;

/** The four cardinal steps. */
export const CARDINAL_STEPS: Position[] = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 }
];

/** The four diagonal steps. */
export const DIAGONAL_STEPS: Position[] = [
    { x: -1, y: -1 },
    { x: 1, y: -1 },
    { x: 1, y: 1 },
    { x: -1, y: 1 }
];

const STEPS: Position[] = [...CARDINAL_STEPS, ...DIAGONAL_STEPS];

/**
 * Diagonal movement is allowed, but not *through* a corner, and no step over a ledge.
 *
 * Squeezing between two walls that touch only at their corner would let a character pass
 * through solid geometry, so a diagonal step requires at least one of its two adjoining
 * cardinal cells to be open. This is the usual roguelike rule and keeps walls meaningful.
 */
const canTakeStep = (
    grid: MapGrid,
    from: Position,
    step: Position,
    moverEntityId?: string
): boolean => {
    const to = { x: from.x + step.x, y: from.y + step.y };
    if (step.x === 0 || step.y === 0) return grid.climbs?.(from, to) ?? true;
    /* Around the corner: over a cell that is open, and up and down as somebody walks. */
    return [{ x: to.x, y: from.y }, { x: from.x, y: to.y }].some(corner =>
        grid.isEnterable(corner, moverEntityId)
        && (!grid.climbs || (grid.climbs(from, corner) && grid.climbs(corner, to))));
};

/**
 * Whether a single step from `from` to an adjacent `to` is legal.
 * Same corner rule as pathfinding, exposed for step-at-a-time movement.
 */
export const canStepTo = (
    grid: MapGrid,
    from: Position,
    to: Position,
    moverEntityId?: string
): boolean => {
    if (!isAdjacent(from, to)) return false;
    if (!grid.isEnterable(to, moverEntityId)) return false;
    return canTakeStep(grid, from, { x: to.x - from.x, y: to.y - from.y }, moverEntityId);
};

const key = (position: Position): string => `${position.x},${position.y}`;

/** Slack for adding up shares of a cell: three steps at 0.7 fit a budget of 2.1. */
const EPSILON = 1e-6;

/** What a step onto a cell costs: 1, or less along a road. */
export const stepCostAt = (grid: MapGrid, position: Position): number => grid.stepCost?.(position) ?? 1;

/** What a walk along a path costs, start excluded. */
export const pathCost = (grid: MapGrid, path: Position[]): number =>
    path.reduce((sum, step) => sum + stepCostAt(grid, step), 0);

/** As much of a path as a budget walks: every step while what it costs still fits. */
export const withinBudget = (grid: MapGrid, path: Position[], budget: number): Position[] => {
    if (!grid.costed) return path.slice(0, Math.max(0, Math.floor(budget + EPSILON)));
    let spent = 0;
    const walked: Position[] = [];
    for (const step of path) {
        spent += stepCostAt(grid, step);
        if (spent > budget + EPSILON) break;
        walked.push(step);
    }
    return walked;
};

/** Whether a budget still has a step onto this cell in it. */
export const canAfford = (grid: MapGrid, position: Position, budget: number): boolean =>
    stepCostAt(grid, position) <= budget + EPSILON;

/**
 * Cheapest costs from `start` over a grid with road costs (Dijkstra), within `budget`: what the
 * breadth-first passes below do when every step costs 1. Small maps, so a sorted frontier.
 */
const costedSearch = (
    grid: MapGrid,
    start: Position,
    budget: number,
    moverEntityId?: string,
    avoid?: (cell: Position) => boolean,
    goal?: Position
): { costs: Map<string, number>; cameFrom: Map<string, Position | null> } => {
    const costs = new Map<string, number>([[key(start), 0]]);
    const cameFrom = new Map<string, Position | null>([[key(start), null]]);
    const done = new Set<string>();
    let frontier: Position[] = [start];
    while (frontier.length > 0) {
        frontier.sort((a, b) => costs.get(key(a))! - costs.get(key(b))!);
        const current = frontier.shift()!;
        const currentKey = key(current);
        if (done.has(currentKey)) continue;
        done.add(currentKey);
        if (goal && current.x === goal.x && current.y === goal.y) break;
        const here = costs.get(currentKey)!;
        for (const step of STEPS) {
            const candidate = { x: current.x + step.x, y: current.y + step.y };
            const candidateKey = key(candidate);
            if (done.has(candidateKey)) continue;
            if (!grid.isEnterable(candidate, moverEntityId)) continue;
            if (avoid?.(candidate)) continue;
            if (!canTakeStep(grid, current, step, moverEntityId)) continue;
            const cost = here + stepCostAt(grid, candidate);
            if (cost > budget + EPSILON) continue;
            if (cost >= (costs.get(candidateKey) ?? Infinity) - EPSILON) continue;
            costs.set(candidateKey, cost);
            cameFrom.set(candidateKey, current);
            frontier.push(candidate);
        }
    }
    return { costs, cameFrom };
};

/**
 * Cells a character may move this turn.
 *
 * ADR-001 keeps encumbrance meaningful, and its binding constraint is that it modifies
 * rather than prevents — hence the MIN_SPEED floor. An overburdened character is slow,
 * never stuck.
 */
export const getMovementBudget = (character: Character, items: Item[]): number => {
    const base = character.race?.speed ?? MOVEMENT.MIN_SPEED;
    const load = calculateWeightLoad(character, items);

    let penalty = 0;
    if (load.category === WeightLoadCategory.HEAVY) penalty = MOVEMENT.HEAVY_LOAD_SPEED_PENALTY;
    else if (load.category === WeightLoadCategory.OVERBURDENED) penalty = MOVEMENT.OVERBURDENED_SPEED_PENALTY;

    // A bad leg slows you as surely as a heavy pack. Still floored at MIN_SPEED, so an
    // injured, overloaded character is slow but never immobilised.
    penalty += injurySpeedPenalty(character);

    /*
     * And so does being frozen, webbed or slowed — or hastened, which gives cells back.
     *
     * Read here rather than written into the character, the same arrangement injuries are
     * under: a penalty stored on the record has to be un-stored exactly, by whatever lifts
     * it, or the character is quietly wrong for ever.
     */
    penalty += conditionSpeedPenalty(character);

    return Math.max(MOVEMENT.MIN_SPEED, base - penalty);
};

export interface ReachableCell {
    position: Position;
    /** Cells travelled from the origin. */
    cost: number;
}

/**
 * Breadth-first flood fill of every cell reachable within `budget`.
 * Uniform step cost makes BFS optimal here; no priority queue is needed.
 */
export const getReachableCells = (
    grid: MapGrid,
    start: Position,
    budget: number,
    moverEntityId?: string
): ReachableCell[] => {
    if (budget <= 0) return [];

    /* Along a base's roads a step can cost less than a cell: the cheapest cost to each, then. */
    if (grid.costed) {
        const { costs } = costedSearch(grid, start, budget, moverEntityId);
        return [...costs.entries()]
            .filter(([at]) => at !== key(start))
            .map(([at, cost]) => {
                const [x, y] = at.split(',').map(Number);
                return { position: { x, y }, cost };
            });
    }

    const visited = new Map<string, number>([[key(start), 0]]);
    const reachable: ReachableCell[] = [];
    let frontier: Position[] = [start];

    for (let cost = 1; cost <= budget && frontier.length > 0; cost++) {
        const next: Position[] = [];

        for (const current of frontier) {
            for (const step of STEPS) {
                const candidate = { x: current.x + step.x, y: current.y + step.y };
                const candidateKey = key(candidate);
                if (visited.has(candidateKey)) continue;
                if (!grid.isEnterable(candidate, moverEntityId)) continue;
                if (!canTakeStep(grid, current, step, moverEntityId)) continue;

                visited.set(candidateKey, cost);
                reachable.push({ position: candidate, cost });
                next.push(candidate);
            }
        }
        frontier = next;
    }

    return reachable;
};

/**
 * Shortest path from `start` to `goal`, inclusive of `goal` and exclusive of `start`.
 * Returns null when unreachable, or when it would exceed `budget` if one is given.
 */
export const findPath = (
    grid: MapGrid,
    start: Position,
    goal: Position,
    budget?: number,
    moverEntityId?: string,
    /**
     * Cells that are passable but would rather not be walked on.
     *
     * Treated as blocked, so the route goes **round** them. Separate from
     * `isEnterable` because the distinction matters to the caller: a wall is not a
     * route at all, and a fire is a route you would take if there were no other. A
     * caller that wants the second meaning searches twice — once with this, once
     * without — which is exactly what `approachCell` does.
     */
    avoid?: (cell: Position) => boolean
): Position[] | null => {
    if (start.x === goal.x && start.y === goal.y) return [];
    if (!grid.isEnterable(goal, moverEntityId)) return null;
    /* A destination worth avoiding is not a destination, on the avoiding pass. */
    if (avoid?.(goal)) return null;

    /* Along a base's roads, the cheapest way rather than the fewest steps, within the budget's cost. */
    if (grid.costed) {
        const { cameFrom: came } = costedSearch(grid, start, budget ?? Infinity, moverEntityId, avoid, goal);
        if (!came.has(key(goal))) return null;
        const path: Position[] = [];
        let step: Position | null = goal;
        while (step && !(step.x === start.x && step.y === start.y)) {
            path.unshift(step);
            step = came.get(key(step)) ?? null;
        }
        return path;
    }

    const cameFrom = new Map<string, Position | null>([[key(start), null]]);
    const queue: Position[] = [start];
    const limit = budget ?? Infinity;
    const depth = new Map<string, number>([[key(start), 0]]);

    while (queue.length > 0) {
        const current = queue.shift()!;
        const currentDepth = depth.get(key(current))!;
        if (currentDepth >= limit) continue;

        for (const step of STEPS) {
            const candidate = { x: current.x + step.x, y: current.y + step.y };
            const candidateKey = key(candidate);
            if (cameFrom.has(candidateKey)) continue;
            if (!grid.isEnterable(candidate, moverEntityId)) continue;
            if (avoid?.(candidate)) continue;
            if (!canTakeStep(grid, current, step, moverEntityId)) continue;

            cameFrom.set(candidateKey, current);
            depth.set(candidateKey, currentDepth + 1);

            if (candidate.x === goal.x && candidate.y === goal.y) {
                const path: Position[] = [];
                let step: Position | null = candidate;
                while (step && !(step.x === start.x && step.y === start.y)) {
                    path.unshift(step);
                    step = cameFrom.get(key(step)) ?? null;
                }
                return path;
            }
            queue.push(candidate);
        }
    }

    return null;
};

/**
 * Adjacent in any of the eight directions — the reach of a melee attack and the span of a
 * single movement step. Chebyshev distance of exactly 1, so diagonals count.
 */
export const isAdjacent = (a: Position, b: Position): boolean => {
    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);
    return Math.max(dx, dy) === 1;
};

/** Chebyshev distance — steps needed when diagonals are allowed. */
export const stepDistance = (a: Position, b: Position): number =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Step distance ignoring walls; useful for ordering targets. */
export const manhattanDistance = (a: Position, b: Position): number =>
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
