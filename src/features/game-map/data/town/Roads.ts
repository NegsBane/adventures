/**
 * The streets, laid after the town is built rather than drawn before it.
 *
 * ## What this replaces
 *
 * Concentric rings, painted from the nucleus outward at a fixed radius — the "outgrown wall"
 * idea from §8.2 of the framework, taken literally. On paper it is a settlement's history made
 * visible. On screen it is a bullseye: perfect circles crossing buildings at random, going
 * nowhere, connecting nothing. A road that does not *lead* anywhere is decoration, and a
 * perfect circle is the one shape a town grown by hand never makes.
 *
 * ## What a road is for
 *
 * Getting from somewhere to somewhere else. So the network is built from the places worth
 * standing — the buildings, the market square, the ways out — and nothing else. Every lane on
 * screen joins two of them.
 *
 * ## A tree, not a mesh
 *
 * The temptation is to join everything to everything, and the result is a paved field with
 * houses in it. A **minimum spanning tree** over the doorsteps gives each building one lane and
 * a few of them two, at the least total road the town can be connected with — which is both the
 * brief and, not coincidentally, how a place that grew rather than being planned ends up.
 *
 * Rooted at the market square, so the tree drains inward. Main roads are then not a separate
 * idea that has to be invented and placed: they are the edges with the most town behind them,
 * and they fall out of counting. A lane serving six buildings is drawn two cells wide; a lane
 * serving one stays a footpath. Nobody chose where the high street goes.
 *
 * ## It cannot break the map
 *
 * The pass runs last, over a finished town, so the guarantee has to be structural rather than
 * argued: **a road may only be painted over ground that is already walkable and already
 * empty** — the biome's verge, or paving. Never a wall, a building, a doorway, a water cell or
 * an exit. So no cell changes walkability, nothing stamped is overwritten, and a lane simply
 * stops where it meets something that was there first. The same rule the material pass keeps
 * underground, for the same reason.
 */

import { CellType, Position, RoomCell } from '../../../room-editor/types/Room';


/** A rectangle a building stands in. */
export interface RoadPlot {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * How much of the town has to be behind a lane before it is a road rather than a path.
 *
 * Six is chosen to be a *shape* rather than a number: on a hamlet of eight buildings nothing
 * reaches it and every lane is a footpath, which is right — a hamlet has no high street. On a
 * city it picks out the handful of trunks the whole quarter drains through.
 */
export const MAIN_ROAD_FROM = 6;

/** The most ways out a single quarter will run a road to. See `layRoads`. */
export const MOST_WAYS_OUT = 4;

/**
 * How far paving reaches around a building.
 *
 * One. A doorstep, so a building meets the lane that serves it on something other than
 * grass, and so the shape of it reads from outside.
 *
 * It was three, and around the **plot** rather than the building, laid before anything was
 * stamped. A plot is bigger than what goes on it, so three cells past that covered most of
 * the gap to the next plot: the aprons met, and a third of every town came out as one paved
 * slab with houses in it. The lanes were invisible because everything was a lane.
 */
export const DOORSTEP = 1;

interface Edge {
    from: number;
    to: number;
}

/**
 * Whether a road may be painted here.
 *
 * The whole safety property, in one predicate. `verge` is the biome's own ground — grass,
 * sand, snow — and `path` is ground the town has already paved. Both are walkable and neither
 * carries anything, so replacing one with paving changes what a cell *looks* like and nothing
 * about what can be done on it.
 */
const paveable = (cell: RoomCell | undefined, verge: CellType): boolean =>
    cell !== undefined
    && cell.placementType === undefined
    && (cell.type === verge || cell.type === 'path');

/**
 * The nearest cell to `at` that a road could reach.
 *
 * A building's own cells are not paveable, so a node placed inside one would be unreachable and
 * every lane to it would stop at its wall. This walks outward until it finds ground.
 *
 * Square rings rather than a flood fill, because the answer is always a cell or two away and a
 * flood would happily cross the town looking for it.
 */
const nearestGround = (
    cells: RoomCell[][],
    at: Position,
    verge: CellType,
    reach: number
): Position | null => {
    if (paveable(cells[at.y]?.[at.x], verge)) return at;

    for (let ring = 1; ring <= reach; ring++) {
        for (let dy = -ring; dy <= ring; dy++) {
            for (let dx = -ring; dx <= ring; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
                const here = { x: at.x + dx, y: at.y + dy };
                if (paveable(cells[here.y]?.[here.x], verge)) return here;
            }
        }
    }

    return null;
};

/**
 * Where a lane should meet a building: just outside it, on the side it can be reached from.
 *
 * Measured from the **edge** rather than the centre, which is the correction that mattered. The
 * first version searched outward from the middle of the building and gave up after six cells —
 * so a hall thirteen wide, whose centre is seven cells from daylight, got no doorstep, no node
 * and no street. Nineteen buildings in one town, all of them the big ones, which is the worst
 * possible set to lose: those are the ones a player is looking for.
 *
 * The four side midpoints are tried first because they are where a door usually is, and because
 * the doorstep ring laid moments ago has already paved them. The ring search is the fallback
 * for a building hemmed in on all four sides.
 */
const doorstepOf = (
    cells: RoomCell[][],
    plot: RoadPlot,
    verge: CellType
): Position | null => {
    const sides: Position[] = [
        { x: plot.x + Math.floor(plot.width / 2), y: plot.y - 1 },
        { x: plot.x + Math.floor(plot.width / 2), y: plot.y + plot.height },
        { x: plot.x - 1, y: plot.y + Math.floor(plot.height / 2) },
        { x: plot.x + plot.width, y: plot.y + Math.floor(plot.height / 2) }
    ];

    const open = sides.find(at => paveable(cells[at.y]?.[at.x], verge));
    if (open) return open;

    return nearestGround(
        cells,
        { x: plot.x + Math.floor(plot.width / 2), y: plot.y + Math.floor(plot.height / 2) },
        verge,
        Math.max(plot.width, plot.height) + 4
    );
};

const distance = (a: Position, b: Position): number =>
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * The cheapest tree that joins every node — Prim's, because the graph is dense and small.
 *
 * Dense because every node is a candidate neighbour of every other, so there is nothing to be
 * gained from an edge list; small because a quarter holds at most a couple of hundred
 * buildings. Manhattan distance, since a lane is drawn in right angles.
 */
const spanningTree = (nodes: Position[]): Edge[] => {
    if (nodes.length < 2) return [];

    const joined = new Set<number>([0]);
    const edges: Edge[] = [];

    while (joined.size < nodes.length) {
        let best: Edge | null = null;
        let bestCost = Infinity;

        joined.forEach(from => {
            nodes.forEach((node, to) => {
                if (joined.has(to)) return;
                const cost = distance(nodes[from], node);
                if (cost < bestCost) {
                    bestCost = cost;
                    best = { from, to };
                }
            });
        });

        if (!best) break;
        const edge: Edge = best;
        joined.add(edge.to);
        edges.push(edge);
    }

    return edges;
};

/**
 * How many nodes sit behind each edge, looking outward from the root.
 *
 * This is what turns a tree into a road network with a hierarchy in it. An edge near the market
 * square carries everything beyond it; an edge at the end of a cul-de-sac carries one building.
 * Returned per edge, in the order the edges were built.
 */
const loadOf = (edges: Edge[], count: number, root: number): number[] => {
    const neighbours: number[][] = Array.from({ length: count }, () => []);
    edges.forEach((edge, at) => {
        neighbours[edge.from].push(at);
        neighbours[edge.to].push(at);
    });

    const load = new Array<number>(edges.length).fill(1);
    const seen = new Set<number>([root]);

    /* Depth-first from the root, counting on the way back up. Iterative: a city's tree is deep
     * enough that recursion is a real risk on a long thin quarter. */
    const stack: Array<{ node: number; via: number | null; done: boolean }> = [
        { node: root, via: null, done: false }
    ];
    const size = new Array<number>(count).fill(1);

    while (stack.length > 0) {
        const frame = stack[stack.length - 1];

        if (!frame.done) {
            frame.done = true;
            neighbours[frame.node].forEach(at => {
                if (at === frame.via) return;
                const other = edges[at].from === frame.node ? edges[at].to : edges[at].from;
                if (seen.has(other)) return;
                seen.add(other);
                stack.push({ node: other, via: at, done: false });
            });
            continue;
        }

        stack.pop();
        if (frame.via !== null) {
            const parent = edges[frame.via].from === frame.node
                ? edges[frame.via].to
                : edges[frame.via].from;
            size[parent] += size[frame.node];
            load[frame.via] = size[frame.node];
        }
    }

    return load;
};

/**
 * The shortest way from one doorstep to another **that a person could actually walk**.
 *
 * Breadth-first over paveable ground, which is the whole point and was learned the hard way.
 * The first version drew each lane as two straight runs with a corner — cheap, tidy, and it went
 * *through* whatever stood in the way. A road may not paint over a building, so the lane stopped
 * at one wall and resumed at the other, and everything beyond that gap was joined to the network
 * on paper and to nothing at all on the map. Three buildings, in the first town the test looked
 * at.
 *
 * A route cannot fail to exist. Before any lane is drawn every cell of the verge is paveable, so
 * the open ground of a town is one connected region and the search always finds its way round.
 * What it finds is a street that hugs the buildings it passes — which is what a street that grew
 * between them looks like.
 *
 * Four-connected, because the map is: a diagonal lane is a row of cells nobody can walk along.
 * The neighbour order is fixed rather than shuffled, so the same town lays the same streets
 * every time (ADR-005).
 */
const route = (
    cells: RoomCell[][],
    verge: CellType,
    from: Position,
    to: Position
): Position[] | null => {
    const key = (at: Position) => `${at.x},${at.y}`;
    const cameFrom = new Map<string, Position | null>([[key(from), null]]);
    const queue: Position[] = [from];
    let head = 0;

    while (head < queue.length) {
        const at = queue[head++];

        if (at.x === to.x && at.y === to.y) {
            const path: Position[] = [];
            let step: Position | null = at;
            while (step) {
                path.push(step);
                step = cameFrom.get(key(step)) ?? null;
            }
            return path;
        }

        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const next = { x: at.x + dx, y: at.y + dy };
            const id = key(next);
            if (cameFrom.has(id)) continue;
            if (!paveable(cells[next.y]?.[next.x], verge)) continue;
            cameFrom.set(id, at);
            queue.push(next);
        }
    }

    return null;
};

/**
 * Pave a route, optionally two cells wide.
 *
 * The second cell is taken perpendicular to the direction of travel, so a road widens sideways
 * rather than doubling back on itself — and it is skipped wherever it would fall on something
 * already there, so a main road narrows past a building rather than through it.
 */
const paveRoute = (
    cells: RoomCell[][],
    verge: CellType,
    path: Position[],
    width: number
): void => {
    const lay = (at: Position): void => {
        if (!paveable(cells[at.y]?.[at.x], verge)) return;
        cells[at.y][at.x] = { type: 'path', walkable: true };
    };

    path.forEach((at, index) => {
        lay(at);
        if (width < 2) return;

        const before = path[index - 1] ?? path[index + 1] ?? at;
        const along = { x: at.x - before.x, y: at.y - before.y };
        lay({ x: at.x + along.y, y: at.y + along.x });
    });
};

/**
 * Lay the streets of a finished town.
 *
 * Mutates `cells`. Returns nothing worth having — the map is the result.
 */
export const layRoads = (options: {
    cells: RoomCell[][];
    /** The biome's own ground. The only thing besides paving a road may replace. */
    verge: CellType;
    /** What was actually drawn. One node each; a town with none gets no roads. */
    buildings: RoadPlot[];
    /** The market square, or the heart of town. The tree is rooted here. */
    hub: Position;
    /**
     * The ways out worth a road: gates, and the sides a neighbouring quarter lies on.
     *
     * **Capped**, and that is the point of the argument existing. An unwalled settlement makes
     * *every* boundary cell an exit — a hamlet in a field has no gate to find — so "a road to
     * each exit" would be a road to each of four hundred cells, which is not a town, it is a
     * car park. The caller picks one or two that mean something and passes those.
     */
    waysOut: Position[];
}): void => {
    const { cells, verge, buildings, hub, waysOut } = options;

    /*
     * Everywhere worth joining, as cells a road can actually reach.
     *
     * The hub first, because `spanningTree` grows from node zero and `loadOf` roots there —
     * which is what makes the market square the middle of the network rather than a place the
     * network happens to pass.
     */
    const nodes: Position[] = [];

    const record = (spot: Position | null): number | null => {
        if (!spot) return null;
        const already = nodes.findIndex(node => node.x === spot.x && node.y === spot.y);
        if (already >= 0) return already;
        nodes.push(spot);
        return nodes.length - 1;
    };

    /** A gate or the market square: a point, so the ground nearest it will do. */
    const addPoint = (at: Position): number | null =>
        record(nearestGround(cells, at, verge, 6));

    /*
     * A doorstep first, so there is something for a lane to arrive at.
     *
     * Round each building as it was **drawn**, which is why this waits for the stamping
     * pass: the design that went onto a plot is usually smaller than the plot, and paving
     * the plot paves ground the building never occupied.
     */
    buildings.forEach(plot => {
        for (let y = plot.y - DOORSTEP; y < plot.y + plot.height + DOORSTEP; y++) {
            for (let x = plot.x - DOORSTEP; x < plot.x + plot.width + DOORSTEP; x++) {
                const cell = cells[y]?.[x];
                if (!paveable(cell, verge)) continue;
                cells[y][x] = { type: 'path', walkable: true };
            }
        }
    });

    /*
     * The hub is a **hint**, not a precondition, and getting that wrong cost five quarters
     * of every city their streets.
     *
     * `plaza` is in whole-settlement coordinates and a city is drawn one quarter at a time, so
     * the market square is off the grid of every quarter that does not contain it. This used to
     * resolve the hub first and give up if it found nothing — so the quarter with the square in
     * it got a road network and the five around it got doorsteps and bare grass, on the same
     * map, in the same town. Reported from four screenshots side by side, which is the only way
     * anybody would ever have seen it.
     *
     * A quarter without the market square still has a middle. It is just its own.
     */
    const hubNode = addPoint(hub);

    waysOut.slice(0, MOST_WAYS_OUT).forEach(addPoint);
    buildings.forEach(plot => record(doorstepOf(cells, plot, verge)));

    if (nodes.length < 2) return;

    const edges = spanningTree(nodes);
    if (edges.length === 0) return;

    /*
     * Where the network drains to, which decides which lanes become roads.
     *
     * The market square when this quarter has it. Otherwise the node nearest the middle of
     * everything here — so the trunks still run through the busiest part of the quarter rather
     * than being rooted at whichever building happened to be first in the list.
     */
    const centroid = nodes.reduce(
        (total, node) => ({ x: total.x + node.x, y: total.y + node.y }),
        { x: 0, y: 0 }
    );
    const middle = {
        x: Math.round(centroid.x / nodes.length),
        y: Math.round(centroid.y / nodes.length)
    };

    const root = hubNode ?? nodes.reduce(
        (best, node, at) => (distance(node, middle) < distance(nodes[best], middle) ? at : best),
        0
    );

    const load = loadOf(edges, nodes.length, root);

    /*
     * Trunks first, and the ordering is doing real work.
     *
     * A route prefers ground that is *short*, and paving is paveable — so a spur laid after the
     * trunk it feeds will happily run along it rather than cutting a second lane a cell to one
     * side. Laid in the other order, the town comes out combed: parallel tracks a cell apart,
     * going the same way, joining nothing to each other.
     */
    const order = edges
        .map((edge, at) => ({ edge, carried: load[at] }))
        .sort((a, b) => b.carried - a.carried);

    order.forEach(({ edge, carried }) => {
        const path = route(cells, verge, nodes[edge.from], nodes[edge.to]);
        if (!path) return;
        paveRoute(cells, verge, path, carried >= MAIN_ROAD_FROM ? 2 : 1);
    });
};
