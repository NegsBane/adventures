/**
 * Procedural dungeon levels.
 *
 * A level is assembled from **elements** — ordinary rooms in `rooms.json`, marked
 * `Room.element` with scope `dungeon`, read out of storage through an `ElementLibrary`. Same
 * arrangement as towns, and for the same reason: a design can be opened and tweaked, and a new
 * kind of chamber drawn without a line of code changing.
 *
 * ## Two methods, combined
 *
 * This generator has had two previous shapes, and each was right about something.
 *
 * The **first** carved rectangles out of solid rock at free positions and joined their centres
 * with corridors. Organic, unpredictable, no two floors alike — and the rooms were empty boxes
 * and the corridors were ruled lines, because nothing about either was authored.
 *
 * The **second** tiled hand-drawn elements on a fixed lattice of identical cells sharing their
 * walls. The rooms were *places* at last — a forge with an anvil, a crypt with graves, a
 * passage with an alcove — and the floor read as a spreadsheet: every room the same size, every
 * wall on the same line, the grid visible at a glance.
 *
 * So: **free placement from the first, hand-drawn content from the second.** Elements are
 * scattered by rejection sampling, at any size, anywhere they fit. Corridors are then *dug*
 * between their doorways, wandering, one cell wide and occasionally two. The result is a floor
 * with no grid in it and a forge in one corner of it.
 *
 * ## Why connectivity still cannot fail
 *
 * Corridors are dug in order of how near two elements are, keeping a union-find of what is
 * joined to what and only digging where it would join two separate pieces — Kruskal's
 * algorithm, which yields a spanning tree over everything it manages to reach. A few extra
 * corridors are then dug for loops, because a dungeon with exactly one route through it is a
 * corridor with rooms attached.
 *
 * Because the elements come out of the player's own library and one edited five minutes ago
 * carries no guarantees at all, the level's promise is made directly at the end: flood from the
 * entry, seal whatever the flood missed.
 *
 * ## Charter notes
 *
 * - **Always connected**, as above, and asserted per floor.
 * - **Difficulty scales content, not gates.** Depth makes worse things likelier — see
 *   `DungeonParts.weightAtDepth` and `world/utils/Threat.ts` — and never demands a particular
 *   counter.
 */

import {
    Room, RoomCell, CellType, CELL_TYPES, Position, PlacementType
} from '../../room-editor/types/Room';
import { ElementLibrary, ElementDesign, buildElementLibrary } from '../../room-editor/utils/Elements';
import { MapInstance, Connection } from '../../world/types/World';
import { Rng, createRng, hashSeed } from '../../../shared/utils/Rng';
import { SIDES, Side, STEP, doorsFor, isUsableElement } from './elements/Slots';
import { clearDoorways, dropLooseDoors } from './dungeon/Doorways';
import { DUNGEON_PARTS, DungeonPart, LAIR_PART, weightFor, designQuery } from './dungeon/DungeonParts';
import {
    EnvironmentVector, deriveEnvironment, describeEnvironment, fillFor
} from './dungeon/Environment';
import { DungeonNeed, Resident, pickResident, furnishedBy } from './dungeon/Residents';
import {
    Territory, territoriesFor, territoryAt, boundaryMark, describeTerritories
} from './dungeon/Territories';
import { Origin, pickOrigin, ORIGINS_BY_ID } from './dungeon/Origin';
import { Slot, runLedger, describeAge } from './dungeon/Ledger';
import {
    extentFor, pickRooms, pickEras, roomsPerFloor, depthFor, tierFor
} from './dungeon/DungeonScale';
import {
    ConstructionLevel, CONSTRUCTION_PROSE, asLevel, materialFor
} from './elements/Materials';
import { filledWith } from './elements/Fills';
import { Biome } from '../../world/types/Biome';
import { mechanismFor, lockCircuit } from '../utils/Mechanisms';
import { BUILT_IN_DUNGEON_ELEMENTS } from './dungeon/BuiltInDungeonElements';
import { levelFloor } from './dungeon/Levels';
import { dressFloor } from './dungeon/Dressing';
import { gargantuanRoster } from '../../character-builder/data/Roster';

/** The library used when a caller has none. The running game passes the player's own. */
export const BUILT_IN_DUNGEON_LIBRARY: ElementLibrary =
    buildElementLibrary(BUILT_IN_DUNGEON_ELEMENTS, 'dungeon');

/**
 * The largest a level can be, for anything that needs a ceiling.
 *
 * Derived from `MAP_BUDGET` now rather than written down, so the one place that decides how
 * large a rendered map may be is the one the town generator already used. The numbers land
 * close to the 97 × 57 these used to be, which is the calibration §2.3 asks for: most dungeons
 * stay about the size they are now, and the framework is about the *tail* existing.
 */
/**
 * Which version of a floor's look is drawn.
 *
 * 1: what the passes below make. 2: ground that goes up and down (`dungeon/Levels.ts`), and rooms with
 * something in them (`dungeon/Dressing.ts`), over the same walls, doors, stairs, chests and creatures.
 *
 * A floor is drawn anew from its seed whenever its dungeon is loaded, so a floor that somebody has been
 * on has to be asked for by the version it was first made with (`MapInstance.layout`).
 */
export const DUNGEON_LAYOUT = 2;

export const DUNGEON_WIDTH = extentFor(Number.MAX_SAFE_INTEGER).width;
export const DUNGEON_HEIGHT = extentFor(Number.MAX_SAFE_INTEGER).height;

/**
 * Rock kept between one element and the next, so corridors always have somewhere to run.
 *
 * Two is the least that works: a corridor needs one cell, and one more keeps it from running
 * flush against a wall the whole way. Three left visible deserts between rooms, because
 * rejection sampling saturates fast when the exclusion zone is large.
 */
const PADDING = 2;

/**
 * How far round a floor's entry no trap is left, in cells. Five covers the room most entries
 * land in, without reaching far into the next.
 */
export const ARRIVAL_CLEAR = 5;

/*
 * ---- Lairs ------------------------------------------------------------------------------
 *
 * One enormous room on a floor, sometimes, with something at its heart (`LAIR_PART`). Its
 * designs are about eight ordinary rooms across, so a floor that has one is laid out bigger by
 * `LAIR_ROOMS` rooms' worth of ground — the lair's own footprint and the rock round it —
 * while the ledger still cuts the same number of ordinary rooms it would have without.
 */
export const LAIR_ROOMS = 4;

/** How often the bottom of a dungeon is a lair: one in five. */
export const LAIR_AT_BOTTOM = 0.2;

/** Any other floor: one in two hundred near the surface, rising to one in ten deep down. */
export const LAIR_NEAR_SURFACE = 0.005;
export const LAIR_DEEP_DOWN = 0.1;

/**
 * How likely a floor is to have a lair.
 *
 * *Deep down* is `DEPTH_CEILING`, the depth at which danger stops rising (`difficultyAtDepth`):
 * the chance climbs in a straight line from the first floor to that one and stays there.
 */
export const lairChance = (depth: number, bottom: boolean): number => {
    if (bottom) return LAIR_AT_BOTTOM;
    const down = Math.min(1, Math.max(0, depth - 1) / (DEPTH_CEILING - 1));
    return LAIR_NEAR_SURFACE + (LAIR_DEEP_DOWN - LAIR_NEAR_SURFACE) * down;
};

/**
 * TEMPORARY, FOR PLAYTESTING: a lair on every floor of every dungeon. Set back to `false` when
 * done — `lairChance` keeps the real rates, and this only overrides them.
 */
export const LAIR_ON_EVERY_FLOOR = false;

/** The cell a lair's master stands on: the one its design marks `properties.lair`. */
export const isLairHeart = (cell: { properties?: Record<string, unknown> } | undefined): boolean =>
    cell?.properties?.lair === true;

/**
 * The ground round a lair's heart that is kept clear, as an offset from the heart: one cell
 * before it and two after, in both directions. A creature four cells big stands on the heart
 * and the three cells right, below and diagonally below-right of it, with a cell to spare all
 * round — which is what every lair design leaves open, and what nothing is put down on.
 */
export const LAIR_HEART_CLEAR: { from: number; to: number } = { from: -1, to: 2 };

/**
 * How big a level is, and how much is in it.
 *
 * The count comes first and the map is sized to hold it, rather than the other way round. Sized
 * the other way round the first floors came out with eight rooms adrift in an acre of rock —
 * rejection sampling fills perhaps two thirds of what a map could theoretically hold, so a map
 * chosen for its own sake is always too big.
 */
const scaleFor = (roomsOnFloor: number) => {
    const elements = Math.max(1, Math.round(roomsOnFloor));
    const { width, height } = extentFor(elements);

    return { elements, width, height };
};

interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

const centreOf = (rect: Rect): Position => ({
    x: rect.x + Math.floor(rect.width / 2),
    y: rect.y + Math.floor(rect.height / 2)
});

const overlaps = (a: Rect, b: Rect, gap: number): boolean =>
    a.x - gap < b.x + b.width &&
    a.x + a.width + gap > b.x &&
    a.y - gap < b.y + b.height &&
    a.y + a.height + gap > b.y;

const within = (rect: Rect, at: Position): boolean =>
    at.x >= rect.x && at.y >= rect.y &&
    at.x < rect.x + rect.width && at.y < rect.y + rect.height;

/** An element, where it went, and which of its doorways the level actually uses. */
export interface Placement {
    part: DungeonPart;
    design: ElementDesign;
    rect: Rect;
    doors: Set<Side>;
    /**
     * The ledger entry this room *is* (§7.4).
     *
     * Carried through so the material pass can use the slot’s own construction level rather
     * than its territory’s — which is the palimpsest: a hall cut in era two and merely reused
     * since keeps era two’s stonework while the warren around it is era five’s.
     */
    slot?: Slot;
}

/** Solid rock, which elements and corridors are then cut into. */
const solidGrid = (width: number, height: number): RoomCell[][] =>
    Array.from({ length: height }, () =>
        Array.from({ length: width }, (): RoomCell => ({ type: 'wall', walkable: false }))
    );

const setCell = (
    cells: RoomCell[][],
    at: Position,
    type: CellType,
    placement?: RoomCell['placementType']
): void => {
    const row = cells[at.y];
    if (!row || !row[at.x]) return;
    row[at.x] = {
        /*
         * Read off the table rather than restated here.
         *
         * This was `type !== 'wall' && type !== 'void'`, which was true of every cell type the
         * generator used and quietly wrong the moment §10's materials arrived — rock, masonry
         * and warped stone are all walls, and every one of them would have come out walkable.
         * Corridors would have been dug straight through the rock between two chambers.
         */
        type,
        walkable: CELL_TYPES[type].walkable,
        ...(placement ? { placementType: placement } : {})
    };
};

/** The doorway of a placement in map coordinates, and the cell of rock just outside it. */
const doorCell = (placement: Placement, side: Side): Position => {
    const local = doorsFor(placement.design.room)[side];
    return { x: placement.rect.x + local.x, y: placement.rect.y + local.y };
};

const mouthCell = (placement: Placement, side: Side): Position => {
    const door = doorCell(placement, side);
    return { x: door.x + STEP[side].dx, y: door.y + STEP[side].dy };
};

/** The side of `from` that points most directly at `to`. */
const facing = (from: Rect, to: Rect): Side => {
    const a = centreOf(from);
    const b = centreOf(to);
    if (Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)) return b.x >= a.x ? 'east' : 'west';
    return b.y >= a.y ? 'south' : 'north';
};

/**
 * Dig a corridor between two cells, through rock only.
 *
 * A breadth-first search with the four directions tried in a shuffled order. Shuffling does not
 * change the *length* of the route — it is still a shortest path — but it changes which of the
 * many equally short routes is found, which is the difference between every corridor being an
 * L and every corridor being different.
 *
 * Returns the cells dug, or null when there is no way through. Null is a real answer: an
 * element boxed in by its neighbours simply does not get this corridor, and the caller keeps
 * digging elsewhere.
 */
const digCorridor = (
    rng: Rng,
    from: Position,
    to: Position,
    width: number,
    height: number,
    blocked: (at: Position) => boolean
): Position[] | null => {
    const key = (at: Position) => `${at.x},${at.y}`;
    const cameFrom = new Map<string, Position | null>([[key(from), null]]);
    const queue: Position[] = [from];

    const passable = (at: Position) =>
        at.x > 0 && at.y > 0 && at.x < width - 1 && at.y < height - 1 && !blocked(at);

    if (!passable(from) || !passable(to)) return null;

    let head = 0;
    while (head < queue.length) {
        const at = queue[head++];
        if (at.x === to.x && at.y === to.y) break;

        const order = rng.shuffle(SIDES);
        order.forEach(side => {
            const next = { x: at.x + STEP[side].dx, y: at.y + STEP[side].dy };
            if (cameFrom.has(key(next)) || !passable(next)) return;
            cameFrom.set(key(next), at);
            queue.push(next);
        });
    }

    if (!cameFrom.has(key(to))) return null;

    const path: Position[] = [];
    let step: Position | null = to;
    while (step) {
        path.push(step);
        step = cameFrom.get(key(step)) ?? null;
    }
    return path;
};

/**
 * Seal anything the party could not reach from the entry.
 *
 * Belt and braces over the spanning tree. The elements come out of the player's own library,
 * and one edited five minutes ago carries none of the guarantees the shipped designs are tested
 * for — so the level's promise is made here rather than assumed upstream.
 *
 * Four-directional on purpose. Movement may allow diagonals, and a four-connected result is
 * eight-connected too, so sealing conservatively can only leave a level *more* crossable.
 */
/**
 * How much cut-off ground is worth cutting a door for.
 *
 * Four cells: the least that can be a room rather than a nook. Below it, filling in is still
 * the right answer — a single stranded cell behind a pillar is a drafting slip, and putting
 * a doorway through rock to reach it would be stranger than the rock.
 */
const WORTH_A_DOOR = 4;

/** How many doors one floor may be given. A bound, not a budget. */
const BREACHES = 6;

const around = (at: Position): Position[] => [
    { x: at.x + 1, y: at.y }, { x: at.x - 1, y: at.y },
    { x: at.x, y: at.y + 1 }, { x: at.x, y: at.y - 1 }
];

const sealUnreachable = (cells: RoomCell[][], from: Position): void => {
    const key = (x: number, y: number) => `${x},${y}`;

    const reachable = (): Set<string> => {
        const seen = new Set<string>([key(from.x, from.y)]);
        const queue: Position[] = [from];

        while (queue.length > 0) {
            const at = queue.pop() as Position;
            around(at).forEach(next => {
                const id = key(next.x, next.y);
                if (seen.has(id)) return;
                const cell = cells[next.y]?.[next.x];
                if (!cell || !cell.walkable) return;
                seen.add(id);
                queue.push(next);
            });
        }

        return seen;
    };

    /** Everything walkable the flood missed, grouped into the pieces it is in. */
    const stranded = (seen: Set<string>): Position[][] => {
        const counted = new Set<string>();
        const pieces: Position[][] = [];

        cells.forEach((row, y) => row.forEach((cell, x) => {
            if (!cell.walkable || seen.has(key(x, y)) || counted.has(key(x, y))) return;

            const piece: Position[] = [];
            const queue: Position[] = [{ x, y }];
            counted.add(key(x, y));

            while (queue.length > 0) {
                const at = queue.pop() as Position;
                piece.push(at);
                around(at).forEach(next => {
                    const id = key(next.x, next.y);
                    if (counted.has(id) || seen.has(id)) return;
                    if (cells[next.y]?.[next.x]?.walkable !== true) return;
                    counted.add(id);
                    queue.push(next);
                });
            }

            pieces.push(piece);
        }));

        return pieces;
    };

    /*
     * ---- A door before a wall ------------------------------------------------
     *
     * Filling in was the whole of this pass, and for a cell or two of ground trapped behind
     * a pillar that is still right. It is the wrong answer for a **room**, and the
     * difference is what the player sees: the fill writes `wall`, and the material pass
     * then renders `wall` as **Dressed Stone** at construction five and above. So a room
     * the flood could not reach comes out as a neat grey rectangle of impassable masonry
     * with no door, no secret and no way in — reported from a screenshot of four of them.
     *
     * ## Why this was not done when the town got it
     *
     * The town side grew this pass first, and the measurement that justified skipping the
     * dungeon was *the dungeon backstop never fires* — 0 cells sealed across 800 floors,
     * measured twice. That was true and the inference from it was wrong, because it was
     * measured against `BUILT_IN_DUNGEON_LIBRARY` and **the running game does not use it**.
     * It uses the player's own library out of storage, and seeding only adds designs whose
     * ids are missing: a design that has since been corrected in code keeps its older,
     * stored copy for ever. So the backstop that never fires in a measurement can fire in a
     * running game, and the shape it leaves behind is the reported one.
     *
     * Which is what the note on this function said all along — *the elements come out of
     * the player's own library, and one edited five minutes ago carries none of the
     * guarantees the shipped designs are tested for.* The pass was right to exist; what was
     * missing is that its answer should be a door rather than a wall.
     *
     * The cut cell is one that already has open ground on one side and the cut-off piece on
     * the other — a wall one cell thick between the two — which is the only kind of breach
     * that can be made without knowing what the wall belongs to. It cannot make a floor
     * worse: every cut turns something impassable into something passable, so the flood
     * after it reaches strictly more than the flood before, and whatever is still cut off is
     * filled in exactly as it always was.
     */
    let seen = reachable();

    for (let cut = 0; cut < BREACHES; cut++) {
        const rooms = stranded(seen).filter(piece => piece.length >= WORTH_A_DOOR);
        if (rooms.length === 0) break;

        const inside = new Set(rooms.flat().map(at => key(at.x, at.y)));

        let doorway: Position | null = null;
        cells.forEach((row, y) => row.forEach((cell, x) => {
            if (doorway || cell.walkable) return;
            const sides = around({ x, y });
            if (!sides.some(one => seen.has(key(one.x, one.y)))) return;
            if (!sides.some(one => inside.has(key(one.x, one.y)))) return;
            doorway = { x, y };
        }));

        if (!doorway) break;

        /*
         * A door rather than bare floor, for the reason the town pass gives: a gap in a wall
         * reads as damage where a door reads as the way in. It is also what the rest of the
         * floor is already made of — every other room is entered through one.
         */
        const at: Position = doorway;
        cells[at.y][at.x] = { ...cells[at.y][at.x], type: 'door', walkable: true };
        seen = reachable();
    }

    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (cell.walkable && !seen.has(key(x, y))) {
            row[x] = { type: 'wall', walkable: false };
        }
    }));
};

export interface DungeonLevel {
    room: Room;
    /** Where the party arrives. */
    entry: Position;
    /** The stairway down, if this is not the deepest level. */
    /**
     * The stairways down, of which there may now be several (§3.1).
     *
     * This was `descent: Position | null` — one way down, a linear stack, and no choice about
     * where to explore. A dungeon is a **graph** of floors: a floor may lead to two below it,
     * and two floors at the same depth may be joined to each other.
     */
    descents: Position[];
    /** The elements that were placed, for tests and for describing a floor. */
    placements: Placement[];
    /** Their bounding boxes, so callers that counted "rooms" still can. */
    rooms: Rect[];
    /** What the rock is doing here (§9). Biases what was cut into it.  */
    environment: EnvironmentVector;
    /** Who holds this floor (§5). Biases what they dug. */
    resident: Resident;
    /** What it is built out of (§10). The core territory’s level. */
    construction: ConstructionLevel;
    /** Who holds which part of it (§6). One on a small floor, up to four on a large one. */
    territories: Territory[];
    /** What the place was cut for, before anything else happened to it (§4). */
    origin: Origin;
    /** How many occupations it has seen (§7). */
    eras: number;
    /** What the ledger left: one entry per room, in the order they were cut. */
    slots: Slot[];
}

/**
 * How many levels a dungeon has, from its difficulty.
 *
 * Kept short. The charter's 90/10 decision-to-watching ratio argues against long descents where
 * each floor plays like the last, and difficulty already rises with distance from the origin —
 * so a deep dungeon is one you found a long way out, not one you ground into.
 */
/**
 * §2.2’s ceiling, reached at last.
 *
 * It was four, and the plan calls that clamp load-bearing until this step: a hundred floors of
 * linear stack with no way to skip what had been cleared would be a punishment rather than a
 * prize. What makes it safe now is §3.3 — a deep dungeon offers shortcuts home — and §8 — the
 * difficulty curve flattens, so the bottom is *different* rather than merely worse.
 *
 * The cost is bounded by the scale model itself, which is the pleasant surprise of this step.
 * A hundred floors requires a thousand rooms **and** the narrowest profile, so each of those
 * floors holds about ten rooms and is small and cheap. Measured: a hundred-floor dungeon
 * generates in under a second, where fifty floors of fifty rooms — which the draw cannot
 * produce, since that is two and a half thousand rooms — would take four.
 */
export const MAX_DUNGEON_DEPTH = 100;

export const dungeonDepth = (difficulty: number): number =>
    Math.max(1, Math.min(MAX_DUNGEON_DEPTH, 1 + Math.floor(difficulty / 3)));

/**
 * Difficulty added per level descended.
 *
 * This is the "it gets worse as you go down" rule, and after the near-origin ruin that fielded
 * a minotaur on its first floor it is the *main* rule — the entrance of a dungeon near home
 * should be a dungeon near home. It applies on top of the location's own difficulty, which
 * already carries distance from the origin, so the bottom of a frontier ruin is a genuinely
 * different proposition from the bottom of one outside the starting town.
 */
export const DEPTH_DIFFICULTY_STEP = 2;

/**
 * How far the ceiling can rise with depth, and how fast (§8).
 *
 * The curve replaces a linear step, and the reason is a change of scale rather than a change
 * of mind: two per floor was right for four floors and is absurd for a hundred, where it would
 * reach difficulty two hundred and mean nothing at all past the twentieth.
 *
 * §8 reconciles "deeper should mean increasingly **different**, not automatically harder" with
 * the threat ceiling that exists because a first-level party met a minotaur on a first floor:
 *
 * > The ceiling rises with depth and then **saturates**. What fills the space beneath it is
 * > decided by the resident, not by the depth.
 *
 * So it reaches the top tier around the fifteenth floor and flattens. Past that, depth changes
 * *what is there* rather than how outclassed the party is — which is what makes floors twenty
 * to a hundred worth walking instead of a treadmill. The residents and the environment are what
 * make floor ninety unlike floor forty.
 */
export const DEPTH_CEILING = 15;
export const DEPTH_RATE = 9;

export const difficultyAtDepth = (base: number, depth: number): number =>
    Math.max(1, Math.round(
        base + DEPTH_CEILING * (1 - Math.exp(-(Math.max(1, depth) - 1) / DEPTH_RATE))
    ));

export interface DungeonOptions {
    rng: Rng;
    name: string;
    difficulty?: number;
    /** 1 is the entrance level. Deeper levels lead back up rather than out. */
    depth?: number;
    /** When true, no stairway down is cut — this is the bottom. */
    deepest?: boolean;
    /**
     * Whether this floor is at the **lowest level of the whole dungeon**.
     *
     * Not the same question as `deepest`, which asks whether anything hangs below *this*
     * floor — a dead-end branch at level three of a five-level ruin is `deepest` and is not
     * the bottom. `Bosses.isDeepestFloor` uses the second meaning, so the boss and the way
     * home would have disagreed had this reused the first: measured, an exit appeared on a
     * leaf three levels above the thing the dungeon is about.
     *
     * Several floors can share the lowest level when the graph branches, and all of them
     * are the bottom as far as anything downstream is concerned.
     */
    bottom?: boolean;
    /**
     * How many ways down to cut. One unless the floor branches.
     *
     * Decided by `buildDungeonInstance`, which is the only thing that knows the shape of the
     * whole dungeon. A floor on its own has no idea whether anything is below it.
     */
    descentCount?: number;
    /**
     * How many rooms are on *this* floor.
     *
     * Passed in because only `buildDungeonInstance` knows the whole dungeon: the rooms are
     * drawn once for the place and divided among its floors, not drawn per floor. A caller
     * that has no opinion gets the old behaviour, sized from difficulty.
     */
    roomsHere?: number;
    /** How many occupations the dungeon as a whole has seen. Drawn once, per dungeon. */
    eras?: number;
    /**
     * The land above, which is most of what decides the environment (§9).
     *
     * Optional, and absent means unremarkable rock rather than an error — a dungeon saved
     * before this existed still opens, it simply has no biome to lean on.
     */
    biome?: Biome;
    /** Where the chambers come from. Defaults to the designs the game ships with. */
    library?: ElementLibrary;
    /**
     * Whether this floor has a lair, when the caller has decided — true or false. Absent, the
     * floor's own seed decides at `lairChance`. For tests, and for anything that wants a lair
     * on a particular floor rather than one in five.
     */
    lair?: boolean;
}

/**
 * Generate one dungeon level.
 *
 * @param difficulty Scales the size of the level and what is waiting in it.
 */
export const generateDungeonLevel = (options: DungeonOptions): DungeonLevel => {
    const {
        rng, name, difficulty = 1, depth = 1, deepest = true, bottom = deepest, biome,
        roomsHere, eras: givenEras, descentCount = 1,
        library = BUILT_IN_DUNGEON_LIBRARY
    } = options;

    /*
     * What this place *is*, before anything is cut into it.
     *
     * Both are pure in the floor’s own seed, so they survive a reload without being stored
     * (ADR-005) — the same arrangement a town’s traits use. And both are derived before the
     * placement loop rather than inside it, because a floor with two minds about who lives
     * on it would be a floor whose rooms disagree.
     */
    const environment = deriveEnvironment({ seed: rng.seed, biome, depth });
    const resident = pickResident(rng.derive('resident'), environment, depth);

    /*
     * And what this floor has in its channels, decided once for the whole floor.
     *
     * Per floor rather than per room, because a river that is water in one chamber and lava
     * in the next is two rooms rather than one place. It is applied at the very end, in the
     * same sweep as the stone and the fittings — see the note there.
     */
    const fill = fillFor(environment);

    /*
     * The old sizing, kept for callers that do not know the whole dungeon.
     *
     * Seven to sixteen rooms a floor is what §2.3 measures the current generator at, and it
     * remains the right answer for a single floor asked for on its own.
     */
    const onThisFloor = roomsHere ?? Math.min(16, 7 + Math.floor(difficulty / 2));

    /*
     * Whether this floor has a lair, decided before it is sized — a floor with one is laid out
     * bigger by the lair's worth of ground, and the same number of ordinary rooms as without.
     * Its own stream, so the draw changes nothing else about a floor that has none.
     */
    const lairDesigns = library.allFor(LAIR_PART.id, designQuery(LAIR_PART))
        .filter(design => isUsableElement(design.room));
    const lairHere = lairDesigns.length > 0
        && (options.lair ?? (LAIR_ON_EVERY_FLOOR || rng.derive('lair').bool(lairChance(depth, bottom))));

    const { elements } = scaleFor(onThisFloor);
    const { width, height } = scaleFor(onThisFloor + (lairHere ? LAIR_ROOMS : 0));
    const cells = solidGrid(width, height);

    /*
     * Who holds which part of this floor, decided before anything is cut.
     *
     * The partition has to come first because it is what decides the rooms — and it can,
     * because it is spatial rather than graph-based: a Voronoi cell can be asked about a
     * position that has nothing on it yet. See `Territories.ts`.
     *
     * After `scaleFor`, because a partition needs to know how much floor there is: one
     * territory on a small cave, up to four on the largest the generator makes.
     */
    const territories = territoriesFor({
        rng: rng.derive('territories'), width, height, environment, depth
    });

    /*
     * ---- Phase one: the ledger (§7.4) ---------------------------------------
     *
     * **Abstract first, geometry last.** Nothing below this point decides *what* a room is;
     * the ledger has already decided, over numbered slots that have no position yet. What is
     * left is where to put them and what they look like.
     *
     * Running it against real geometry would make the ledger depend on the map and the map on
     * the ledger. Keeping them apart is the same place-then-join-then-stamp discipline this
     * generator already used, with one pass added at the front.
     */
    const origin = pickOrigin(rng.derive('origin'), environment);
    const eras = givenEras ?? pickEras(rng.derive('eras'), difficulty);

    const history = runLedger({
        seed: rng.seed,
        origin,
        eras,
        slotCount: elements,
        holdingCount: territories.length,
        environment,
        depth
    });

    /*
     * The ledger overrules the Voronoi draw about *who* holds each region.
     *
     * Step 3 picked a resident per territory straight from the seed. Now that there is a
     * history, who holds a region is something that *happened* rather than something rolled —
     * and the region keeps its shape, because a shape is geometry and geometry comes last.
     */
    history.holdings.forEach(holding => {
        const region = territories[holding.id];
        if (!region || !holding.resident) return;
        region.resident = holding.resident;
        region.construction = holding.construction;
    });

    /**
     * The floor’s headline material: whatever the first territory builds in.
     *
     * Only for the description and for callers that want one number. Every *cell* takes the
     * level of the territory it actually falls in — see the material pass at the end.
     */
    const construction = asLevel(territories[0]?.construction ?? resident.construction);

    /*
     * What this library can actually build.
     *
     * Read from the library rather than from the catalogue's summary of it: a part whose designs
     * have all been deleted must stop appearing, and one too small to have an inside cannot be
     * used at all.
     */
    const buildable = DUNGEON_PARTS
        .filter(part => part.kind !== 'lair')
        .map(part => ({
            part,
            designs: library.allFor(part.id, designQuery(part))
                .filter(design => isUsableElement(design.room))
        }))
        .filter(entry => entry.designs.length > 0);

    /* ---- Pass one: scatter the elements ---------------------------------- */

    const placements: Placement[] = [];
    const placeStream = rng.derive('placements');

    /*
     * ---- The lair, first and far away ------------------------------------------
     *
     * Placed before any ordinary room, because it is eight of them across and rejection
     * sampling would almost never find it a gap afterwards. At whichever corner or side of the
     * floor is furthest from where the first room — the one the party arrives in — will be
     * drawn: the lair is where the floor ends up, not where it begins.
     *
     * Kept out of `placements` until the rest are down, because the first placement is the
     * room the party arrives in, and nobody should arrive in a lair.
     */
    const lair: Placement | null = (() => {
        if (!lairHere) return null;
        const stream = rng.derive('lair:place');
        const design = stream.pickWeighted(
            lairDesigns.map(candidate => ({ value: candidate, weight: candidate.weight })));

        const arrival = (territories[history.slots[0]?.holding ?? 0] ?? territories[0]).centre;
        const xs = [PADDING, Math.floor((width - design.width) / 2), width - design.width - PADDING];
        const ys = [PADDING, Math.floor((height - design.height) / 2), height - design.height - PADDING];
        const spots = xs.flatMap(x => ys.map(y => ({ x, y })))
            .filter(at => at.x >= PADDING && at.y >= PADDING
                && at.x + design.width < width - 1 && at.y + design.height < height - 1);
        if (spots.length === 0) return null;

        const distance = (at: Position) =>
            Math.abs(at.x + design.width / 2 - arrival.x) + Math.abs(at.y + design.height / 2 - arrival.y);
        const best = spots.reduce((furthest, at) => (distance(at) > distance(furthest) ? at : furthest));

        return {
            part: LAIR_PART,
            design,
            rect: { x: best.x, y: best.y, width: design.width, height: design.height },
            doors: new Set<Side>()
        };
    })();

    /*
     * One slot at a time, in the order the ledger cut them.
     *
     * The loop used to draw a part and a position together and take whatever it got. Now the
     * *slot* is the thing being placed: it already knows whose it is, what it is for, what it
     * is made of and what has happened to it. All that is left is to find it somewhere to be.
     */
    const queue = [...history.slots];

    for (let attempt = 0; attempt < elements * 60 && queue.length > 0; attempt++) {
        if (buildable.length === 0) break;
        const stream = placeStream.derive(`try:${attempt}`);
        const slot = queue[0];

        /*
         * Somewhere in this slot’s own holding, rather than anywhere on the floor.
         *
         * Drawn near the territory’s centre and rejected if it lands in somebody else’s, which
         * is what keeps a holding’s rooms together without a second partition: the Voronoi cell
         * already says whose ground a point is, so the test is one lookup.
         */
        const region = territories[slot.holding] ?? territories[0];
        const reach = Math.max(width, height) / 3;

        const where = {
            x: Math.round(Math.max(PADDING,
                Math.min(width - PADDING * 2, region.centre.x + stream.float(-reach, reach)))),
            y: Math.round(Math.max(PADDING,
                Math.min(height - PADDING * 2, region.centre.y + stream.float(-reach, reach))))
        };

        if (territories.length > 1 && territoryAt(territories, where).id !== region.id) continue;

        /*
         * What the ledger left here, bent to what happened to it since.
         *
         * A ruined slot wants a collapse whatever it used to be; a flooded one wants a cistern
         * or a cavern. That is §7.5 made visible — the map is allowed to go *backward*, and a
         * chamber somebody cut carefully in era two can be a hole in the ground by era five.
         */
        const wanted: DungeonNeed | undefined = slot.ruined ? undefined
            : slot.flooded ? 'water'
                : slot.need;

        const entry = stream.pickWeighted(buildable.map(candidate => ({
            value: candidate,
            weight: weightFor(candidate.part, {
                depth, environment, resident: slot.resident ?? region.resident
            })
                * (wanted !== undefined && candidate.part.need === wanted ? 6 : 1)
                * (slot.ruined && candidate.part.id === 'collapse' ? 12 : 1)
                * (slot.ruined && candidate.part.id === 'cavern' ? 4 : 1)
                * (slot.abandoned && candidate.part.id === 'storeroom' ? 0.4 : 1)
        })));

        const design = stream.pickWeighted(
            entry.designs.map(candidate => ({ value: candidate, weight: candidate.weight }))
        );

        const rect: Rect = {
            x: Math.min(where.x, Math.max(PADDING, width - design.width - PADDING)),
            y: Math.min(where.y, Math.max(PADDING, height - design.height - PADDING)),
            width: design.width,
            height: design.height
        };

        if (rect.x + rect.width >= width - 1 || rect.y + rect.height >= height - 1) continue;
        if (placements.some(existing => overlaps(rect, existing.rect, PADDING))) continue;
        if (lair && overlaps(rect, lair.rect, PADDING)) continue;

        placements.push({ part: entry.part, design, rect, doors: new Set(), slot });
        queue.shift();
    }

    /* Last of all, so the room the party arrives in is never the lair. */
    if (lair) placements.push(lair);

    /* ---- Pass two: dig between them -------------------------------------- */

    /** Rock a corridor may not cross: anything an element occupies. */
    const insideAnElement = (at: Position) =>
        placements.some(placement => within(placement.rect, at));

    /*
     * Kruskal over the elements: nearest pairs first, dug only where the two are not already
     * joined. That is what makes the result a spanning tree, and a spanning tree cannot strand
     * anyone.
     */
    const parent = placements.map((_, index) => index);
    const find = (index: number): number => {
        let root = index;
        while (parent[root] !== root) root = parent[root];
        while (parent[index] !== root) {
            const next = parent[index];
            parent[index] = root;
            index = next;
        }
        return root;
    };
    const union = (a: number, b: number) => { parent[find(a)] = find(b); };

    const pairs: Array<{ a: number; b: number; distance: number }> = [];
    for (let a = 0; a < placements.length; a++) {
        for (let b = a + 1; b < placements.length; b++) {
            const from = centreOf(placements[a].rect);
            const to = centreOf(placements[b].rect);
            pairs.push({ a, b, distance: Math.abs(from.x - to.x) + Math.abs(from.y - to.y) });
        }
    }
    pairs.sort((left, right) => left.distance - right.distance);

    const digStream = rng.derive('corridors');
    const dug: Position[] = [];

    const join = (a: number, b: number, label: string): boolean => {
        const first = placements[a];
        const second = placements[b];
        const outward = facing(first.rect, second.rect);
        const inward = facing(second.rect, first.rect);

        const path = digCorridor(
            digStream.derive(label),
            mouthCell(first, outward),
            mouthCell(second, inward),
            width,
            height,
            insideAnElement
        );
        if (!path) return false;

        first.doors.add(outward);
        second.doors.add(inward);

        /*
         * A corridor that crosses from one holding into another is marked (§6.2).
         *
         * One cell per crossing, at the cell where the ground changes hands, and **walkable**
         * — a boundary is a warning rather than a wall. A marker that blocked would be a
         * gate the charter forbids, and worse: it could seal the only route to half a floor
         * after the spanning tree had already certified it reachable.
         */
        let held = territoryAt(territories, path[0] ?? mouthCell(first, outward));

        path.forEach(at => {
            const here = territoryAt(territories, at);
            const crossing = here.id !== held.id ? boundaryMark(held.resident, here.resident) : 'floor';
            held = here;

            setCell(cells, at, crossing);
            dug.push(at);
        });
        return true;
    };

    pairs.forEach((pair, index) => {
        if (find(pair.a) === find(pair.b)) return;
        if (join(pair.a, pair.b, `link:${index}`)) union(pair.a, pair.b);
    });

    /*
     * A few more, for loops.
     *
     * Charter: multiple solutions. A level with one route through it never offers a way round
     * anything — no flanking, no retreat that is not the way you came.
     */
    const loops = Math.min(3, Math.max(1, Math.floor(placements.length / 4)));
    for (let index = 0; index < loops && pairs.length > 0; index++) {
        const pair = pairs[digStream.derive(`loop:${index}`).int(0, Math.min(pairs.length, 12) - 1)];
        join(pair.a, pair.b, `loop:${index}`);
    }

    /*
     * Widen a scattering of corridor cells.
     *
     * One cell wide everywhere is another kind of uniformity — it reads as plumbing. A handful
     * of wide spots suggests somewhere the digging went wrong, or a place two people could pass.
     */
    const widenStream = rng.derive('widen');
    dug.forEach((at, index) => {
        if (!widenStream.derive(`w:${index}`).bool(0.12)) return;
        const side = widenStream.derive(`s:${index}`).pick(SIDES);
        const next = { x: at.x + STEP[side].dx, y: at.y + STEP[side].dy };
        if (insideAnElement(next)) return;
        if (next.x <= 0 || next.y <= 0 || next.x >= width - 1 || next.y >= height - 1) return;
        setCell(cells, next, 'floor');
    });

    /* ---- Pass three: stamp the elements ---------------------------------- */

    placements.forEach(placement => {
        const doors = doorsFor(placement.design.room);

        placement.design.room.cells.forEach((row, y) => row.forEach((cell, x) => {
            if (cell.type === 'void') return;
            const target = { x: placement.rect.x + x, y: placement.rect.y + y };
            const targetRow = cells[target.y];
            if (!targetRow || !targetRow[target.x]) return;
            targetRow[target.x] = { ...cell };
        }));

        // Doorways nothing was dug to become rock again.
        SIDES.filter(side => !placement.doors.has(side)).forEach(side => {
            const at = doors[side];
            setCell(cells, { x: placement.rect.x + at.x, y: placement.rect.y + at.y }, 'wall');
        });
    });

    /* ---- Where the party arrives, and the way down ------------------------ */

    /** A cell in this element worth standing on: walkable, and not on top of anything. */
    const clearCellIn = (placement: Placement): Position | null => {
        const candidates: Position[] = [];
        for (let y = 1; y < placement.rect.height - 1; y++) {
            for (let x = 1; x < placement.rect.width - 1; x++) {
                candidates.push({ x: placement.rect.x + x, y: placement.rect.y + y });
            }
        }

        return candidates.find(at => {
            const cell = cells[at.y]?.[at.x];
            return cell?.walkable === true && !cell.placementType;
        }) ?? null;
    };

    const fallback = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
    const entryPlacement = placements[0];
    const entry = entryPlacement ? clearCellIn(entryPlacement) ?? fallback : fallback;

    /*
     * On the entrance level the mouth is marked `exit` — the red arrow the player learns to
     * look for — so leaving means walking back to it. Deeper down it is a stairway up, and the
     * way out is several floors of walking away.
     */
    setCell(cells, entry, depth === 1 ? 'exit' : 'stairs_up');

    /*
     * And no traps in the ground the party arrives on.
     *
     * A trap belongs to whatever design the entry happens to land in, and the 2026-10-07
     * playtest arrived in a room with five of them round the door: 6 each, a third of a
     * level-1's health, and the party has had no chance yet to learn the floor is trapped at
     * all. Within `ARRIVAL_CLEAR` of the entry they are taken out. The rest of the floor keeps
     * its hazards; this is the doormat, not the house.
     */
    for (let y = entry.y - ARRIVAL_CLEAR; y <= entry.y + ARRIVAL_CLEAR; y++) {
        for (let x = entry.x - ARRIVAL_CLEAR; x <= entry.x + ARRIVAL_CLEAR; x++) {
            const cell = cells[y]?.[x];
            if (cell?.placementType !== 'trap') continue;
            const { placementType: _trap, ...rest } = cell;
            void _trap;
            cells[y][x] = rest;
        }
    }

    /*
     * Extra hostiles, scaled by how deep and how dangerous this is.
     *
     * The designs carry a baseline of their own — a guardroom has somebody in it because
     * somebody drew them there — and this tops it up, so a frontier ruin's bottom floor is
     * busier than a cellar near home without either needing its own drawings. What those
     * hostiles *are* is bounded by difficulty too; see `world/utils/Threat.ts`.
     */
    const extraSpawns = Math.max(0, Math.round(difficulty / 3));
    const spawnStream = rng.derive('spawns');

    /*
     * The lair's heart and the square round it stay as the design left them: that is the
     * ground kept for whatever is too big for one cell, and a goblin's spawn point in the
     * middle of it would be standing where the dragon is meant to.
     */
    const hearts: Position[] = [];
    if (lair) {
        for (let y = lair.rect.y; y < lair.rect.y + lair.rect.height; y++) {
            for (let x = lair.rect.x; x < lair.rect.x + lair.rect.width; x++) {
                if (isLairHeart(cells[y]?.[x])) hearts.push({ x, y });
            }
        }
    }
    const byHeart = (at: Position): boolean => hearts.some(heart =>
        at.x - heart.x >= LAIR_HEART_CLEAR.from && at.x - heart.x <= LAIR_HEART_CLEAR.to
        && at.y - heart.y >= LAIR_HEART_CLEAR.from && at.y - heart.y <= LAIR_HEART_CLEAR.to);

    for (let placed = 0, attempt = 0;
        placed < extraSpawns && attempt < extraSpawns * 40 && placements.length > 0;
        attempt++) {
        const placement = placements[spawnStream.int(0, placements.length - 1)];
        const at = {
            x: placement.rect.x + spawnStream.int(1, Math.max(1, placement.rect.width - 2)),
            y: placement.rect.y + spawnStream.int(1, Math.max(1, placement.rect.height - 2))
        };

        const cell = cells[at.y]?.[at.x];
        if (!cell?.walkable || cell.placementType) continue;
        if (at.x === entry.x && at.y === entry.y) continue;
        if (byHeart(at)) continue;

        setCell(cells, at, 'floor', 'spawn_point');
        placed++;
    }

    /*
     * The stairway down, in the element furthest from the entry.
     *
     * Placed after content so nothing can land on top of it — a descent the party cannot find
     * would strand them on the floor above.
     */
    const descents: Position[] = [];
    if (!deepest && placements.length > 1) {
        const reach = (placement: Placement) => {
            const at = centreOf(placement.rect);
            return Math.abs(at.x - entry.x) + Math.abs(at.y - entry.y);
        };

        /*
         * The furthest elements from the entry, one per way down.
         *
         * Furthest so that a floor is crossed rather than skipped, and *different* elements so
         * that a branch is a real choice made somewhere rather than two staircases side by
         * side. A floor with fewer elements than branches simply cuts fewer stairways, and
         * `buildDungeonInstance` joins only what exists — which is what keeps the graph
         * connected when a small floor cannot carry the branching the plan wanted.
         */
        /*
         * Never in the lair while there is anywhere else.
         *
         * The lair is placed as far from the way in as the floor allows, which made it the
         * furthest room nearly every time — so every way down ran through the den of the
         * biggest thing on the floor, and on a floor that is not the bottom the lair is meant
         * to be a fight a party can choose, not a toll.
         */
        const ordinary = placements.slice(1).filter(placement => placement.part.kind !== 'lair');
        const byReach = (ordinary.length > 0 ? ordinary : placements.slice(1))
            .sort((a, b) => reach(b) - reach(a));
        const wanted = Math.max(1, Math.min(descentCount, byReach.length));

        byReach.slice(0, wanted).forEach(placement => {
            const at = clearCellIn(placement) ?? centreOf(placement.rect);
            setCell(cells, at, 'stairs_down');
            descents.push(at);
        });
    }

    sealUnreachable(cells, entry);

    /* ---- What was meant not to be found ----------------------------------- */

    /*
     * One room on a floor, occasionally, whose only door is not a door.
     *
     * ## Why this runs *after* the seal pass
     *
     * `sealUnreachable` walls in anything the entry cannot reach, and a room behind a
     * secret door is by definition unreachable — so a secret cut before the seal is a
     * secret filled with rock. This is the one pass in the file that has to come after
     * it, and getting that wrong would not have failed loudly: the room would simply
     * never have existed.
     *
     * ## What may be hidden
     *
     * A **leaf** only: an element the floor reaches by exactly one doorway. That is the
     * whole of the safety argument and it is structural rather than statistical — a
     * room with one way in is a room nothing else is reached through, so hiding its
     * door cannot cut the floor in half. Never the element the party arrives in, and
     * never one holding a way down: a floor whose stairs are behind a secret is a floor
     * that can be failed by an unlucky roll, which the charter rules out.
     *
     * ## Rare, and rarer near the surface
     *
     * Two floors in five have one at all, and a floor never has two. A secret that
     * turns up every time is a room with an extra step in front of it.
     */
    const hideable = placements.slice(1).filter(placement => {
        if (placement.doors.size !== 1) return false;
        /* A lair behind a secret door would hide the boss on an unlucky roll. */
        if (placement.part.kind === 'lair') return false;

        const holds = (at: Position): boolean =>
            at.x >= placement.rect.x && at.x < placement.rect.x + placement.rect.width
            && at.y >= placement.rect.y && at.y < placement.rect.y + placement.rect.height;

        if (holds(entry)) return false;
        return !descents.some(holds);
    });

    const hiding = rng.derive('secrets');

    if (hideable.length > 0 && hiding.bool(SECRET_CHANCE)) {
        const chosen = hiding.pick(hideable);
        const [side] = [...chosen.doors];
        const at = doorCell(chosen, side);

        /*
         * Only if it is still a door.
         *
         * The material pass has not run yet, but the seal pass has, and a doorway the
         * flood could not reach is already wall. Turning that into a secret door would
         * put a hidden way into a room that has no other way out either.
         */
        if (cells[at.y]?.[at.x]?.type === 'door') {
            setCell(cells, at, 'secret_door');
        }
    }

    /*
     * ---- The material pass (§10) --------------------------------------------
     *
     * One drawing, nine materials. Rather than nine copies of every chamber, a floor is built
     * in the generic vocabulary and then rewritten into whatever its tenants build in: rock
     * and silt at level 0, dressed stone at 5, geometry that is wrong at 8.
     *
     * **Over the whole grid, not per stamped element**, and that is the second thing this got
     * right on the second attempt. Applied at stamp time it converted the rooms and left the
     * dug corridors and the rock between them in the generic types — so a natural cavern had
     * masonry-grey passages running between silt-floored chambers. The corridors are part of
     * the same dungeon and were cut by the same hands.
     *
     * **After `sealUnreachable`, not before.** Everything that decides connectivity has
     * finished by here, which makes the ordering safe in the weakest possible sense — but it
     * is safe in a stronger one too: every rewrite pairs cell types of the *same*
     * walkability, checked over the table by `materialsAreSafe()`. A pass that could sever a
     * corridor would do it silently, and the seal pass would then wall off half a floor, so
     * the guarantee is structural rather than left to the seeds a test happens to try.
     */
    cells.forEach((row, y) => row.forEach((cell, x) => {
        const ground = territoryAt(territories, { x, y });

        /*
         * The slot’s own level where a room stands, the territory’s everywhere else.
         *
         * This is the palimpsest, and it is the reason the ledger bothers to track a level per
         * slot rather than per holding. A hall cut in era two and merely *reused* since keeps
         * era two’s stonework — so a temple’s dressed masonry stands in the middle of a goblin
         * warren, with the warren’s rough tunnels running up to its door. Corridors and rock
         * belong to whoever holds the ground, which is the territory.
         */
        const standing = placements.find(placement => within(placement.rect, { x, y }));
        const level = standing?.slot?.construction ?? ground.construction;

        /*
         * What is in the gap, then the stone, then the fittings.
         *
         * Three rewrites in one sweep, and all three are pairs of the same walkability —
         * checked over the tables themselves by `fillsAreSafe()`, `materialsAreSafe()` and
         * `furnishingIsSafe()`, which is what makes it safe to run *after* connectivity is
         * decided.
         *
         * They divide the room between them and the division is the design: the environment
         * owns **what is in the gap**, a construction level owns the **stone**, and a
         * resident owns the **fittings**. None of the three can answer another’s question,
         * and together they turn one drawing into a very large number of rooms.
         *
         * The material is the floor’s and the fittings are the *slot’s* tenants, so a hall
         * cut in era two and taken over in era five has era two’s masonry and era five’s
         * furniture — which is precisely what a palimpsest looks like from inside.
         *
         * ## Why the fill goes first now, and it did not before
         *
         * Increment three ran it last, on the reasoning that the fill is the most specific
         * of the three. It is not: it is the most *structural*. A fill may produce `wall`,
         * which is how a gate and a portcullis are a flow with masonry in the channel rather
         * than water — and a `wall` that arrives after the material pass has run is a plain
         * generic wall standing in a room of dressed stone.
         *
         * Run first, a fill states *what kind of thing* is there and the material pass then
         * says what it is made of, which is the division the three passes are supposed to
         * keep. Nothing else changes: water, lava, ice, crystal, fungus and roots are all
         * cell types the material table says nothing about, so they pass through untouched.
         */
        const tenants = standing?.slot?.resident ?? ground.resident;

        /*
         * The floor’s fill, unless the room is named after a different one.
         *
         * A part only overrides where its *name* is a claim about what is there — a lava
         * tube, a frozen fall, a crystal seam, a barred gate. Everything else, including the
         * corridors and the rock between the rooms, takes what this place has; see
         * `DungeonParts.fill`.
         */
        const here = standing?.part.fill ?? fill;
        const type = furnishedBy(tenants, materialFor(filledWith(cell.type, here), level));
        const changed = type !== cell.type;

        /*
         * And the roster rides on the marker.
         *
         * The spawner runs long afterwards, from a stored instance, and has no idea what a
         * territory is — so who lives here travels on the cell, the way an NPC’s trade
         * already did. The threat ceiling is applied there, after the resident has chosen.
         */
        const owned = cell.placementType === 'spawn_point';
        if (!changed && !owned) return;

        row[x] = {
            ...cell,
            ...(changed ? { type } : {}),
            ...(owned ? {
                properties: {
                    ...cell.properties,
                    resident: ground.resident.id,
                    races: ground.resident.races
                }
            } : {})
        };
    }));

    /*
     * A floor says who holds it and what the rock is doing, then one thing that is in it.
     *
     * The visible half of Step 1. It was the third clause alone, drawn from whatever happened
     * to be placed — which made two floors at the same depth read alike whenever the draw
     * landed similarly. The first two clauses are the ones that differ by *place* rather than
     * by dice, so they lead.
     */
    const rock = describeEnvironment(environment);
    const flavour = placements.map(placement => placement.part.description);

    const description = [
        territories[0]?.resident.description ?? resident.description,
        CONSTRUCTION_PROSE[construction],
        rock ? `Here ${rock}.` : null,
        describeTerritories(territories) || null,
        describeAge(eras),
        flavour.length > 0 ? flavour[Math.floor(flavour.length / 2)] : 'Cold stone and older air.'
    ].filter(Boolean).join(' ');

    /*
     * And something stowed where nobody would look.
     *
     * §11 asks for secret **treasure** as well as secret doors, and the door already
     * carries the whole of the mechanism — who looks, how hard it is, what is written
     * down when they find it. So this is a marker rather than a second system: a
     * `hidden_cache` is a chest that reads as bare floor until somebody notices it.
     *
     * Commoner than a hidden room, because it costs the floor nothing. A room behind a
     * door the party never finds is a room they never see; a cache they never find is a
     * cache, and the floor is the same floor without it.
     *
     * Last of all the passes, after §10 has rewritten the stone: a marker written before
     * that is a marker the material pass may not carry.
     */
    if (rng.derive('caches').bool(CACHE_CHANCE)) {
        const claimed = new Set([
            `${entry.x},${entry.y}`,
            ...descents.map(at => `${at.x},${at.y}`)
        ]);

        const stowable: Position[] = [];
        cells.forEach((row, y) => row.forEach((cell, x) => {
            if (!cell.walkable || cell.placementType) return;
            if (MEANS_SOMETHING.includes(cell.type)) return;
            if (claimed.has(`${x},${y}`)) return;
            stowable.push({ x, y });
        }));

        if (stowable.length > 0) {
            const spot = rng.derive('cache-spot').pick(stowable);
            setCell(cells, spot, cells[spot.y][spot.x].type, 'hidden_cache');
        }
    }

    /*
     * ---- And a gate, with the thing that lifts it ------------------------
     *
     * §11 asks for object interactions as well as hidden ones. Both secret kinds are
     * *found* rather than *worked out*, and a lever is the smallest honest piece that
     * is neither: it is in plain sight, it does nothing where it stands, and what it
     * does is somewhere else. See `utils/Mechanisms.ts` for what a circuit can mean.
     *
     * ## Where a gate may go
     *
     * Across a one-cell corridor, and only where shutting it leaves the way down and
     * the lever both still reachable from the entry. That is checked by flooding the
     * floor with the cell removed rather than reasoned about, because the charter has
     * no room for a hard fail and a gate that shuts the stair is exactly one — and
     * because the shape of a generated floor is not something anybody can reason about
     * in advance.
     *
     * ## What it is worth opening
     *
     * Whatever was already behind it. Anything back there that the table knows a
     * meaning for joins the circuit, so one pull lifts the gate, stills the traps on
     * that side and springs the panel on anything stowed there. A lever wired to one
     * gate is a door with extra steps; a lever that works the whole of what lies
     * beyond it is a decision about when to go and pull it.
     *
     * Last of all the passes, after the cache, so what is behind the gate is whatever
     * is finally there.
     */
    if (rng.derive('gates').bool(GATE_CHANCE)) {
        const gateRng = rng.derive('gate-spot');
        const at = (x: number, y: number) => cells[y]?.[x];
        /*
         * Walkable **to the party**, which is not the same as walkable in the table.
         *
         * A secret door is a door nobody has noticed, so `buildMapGrid` refuses it until
         * somebody does. Flooding without that rule put two levers behind an unnoticed door
         * and called them reachable: the gate could not be lifted until a perception check
         * that may never come. Measured, which is the only way this was ever going to show.
         */
        const walkableAt = (x: number, y: number) => {
            const cell = at(x, y);
            return cell?.walkable === true && cell.type !== 'secret_door';
        };

        /* Eight-way, because that is how the party walks. */
        const around = (spot: Position): Position[] => [
            { x: spot.x - 1, y: spot.y - 1 }, { x: spot.x, y: spot.y - 1 },
            { x: spot.x + 1, y: spot.y - 1 }, { x: spot.x - 1, y: spot.y },
            { x: spot.x + 1, y: spot.y }, { x: spot.x - 1, y: spot.y + 1 },
            { x: spot.x, y: spot.y + 1 }, { x: spot.x + 1, y: spot.y + 1 }
        ];

        const claimed = new Set([
            `${entry.x},${entry.y}`,
            ...descents.map(spot => `${spot.x},${spot.y}`)
        ]);

        /* Plain ground a marker may be written on. Corridors count; stairways do not. */
        const plain = (x: number, y: number): boolean => {
            const cell = at(x, y);
            if (!cell?.walkable || cell.placementType) return false;
            if (MEANS_SOMETHING.includes(cell.type) && cell.type !== 'tunnel') return false;
            return !claimed.has(`${x},${y}`);
        };

        /*
         * Cells with exactly two walkable neighbours: the inside of a one-cell corridor.
         *
         * A prefilter rather than the test — the flood below is what actually decides —
         * but it cuts the candidates from every cell on the floor to a few dozen, which
         * is the difference between a flood fill each and a flood fill per floor.
         */
        const chokes: Position[] = [];
        cells.forEach((row, y) => row.forEach((_, x) => {
            if (!plain(x, y)) return;
            if (around({ x, y }).filter(one => walkableAt(one.x, one.y)).length !== 2) return;
            chokes.push({ x, y });
        }));

        const reachedWithout = (shut: Position): Set<string> => {
            const seen = new Set<string>([`${entry.x},${entry.y}`]);
            const queue: Position[] = [entry];

            while (queue.length > 0) {
                const here = queue.pop() as Position;
                around(here).forEach(next => {
                    if (next.x === shut.x && next.y === shut.y) return;
                    if (!walkableAt(next.x, next.y)) return;
                    const seenKey = `${next.x},${next.y}`;
                    if (seen.has(seenKey)) return;
                    seen.add(seenKey);
                    queue.push(next);
                });
            }

            return seen;
        };

        for (const gate of gateRng.shuffle(chokes).slice(0, GATE_TRIES)) {
            const open = reachedWithout(gate);

            /* The way down is never behind it. This is the whole of the safety rule. */
            if (descents.some(spot => !open.has(`${spot.x},${spot.y}`))) continue;

            const behind: Position[] = [];
            cells.forEach((row, y) => row.forEach((cell, x) => {
                if (!cell.walkable) return;
                if (x === gate.x && y === gate.y) return;
                if (open.has(`${x},${y}`)) return;
                behind.push({ x, y });
            }));
            if (behind.length < GATE_MIN_BEHIND) continue;

            /* And the lever is on the side the party is already on. */
            const reach: Position[] = [];
            open.forEach(spot => {
                const [x, y] = spot.split(',').map(Number);
                if (!plain(x, y)) return;
                if (Math.max(Math.abs(x - gate.x), Math.abs(y - gate.y)) < GATE_LEVER_AWAY) return;
                reach.push({ x, y });
            });
            if (reach.length === 0) continue;

            const lever = gateRng.pick(reach);
            const circuit = `circuit_${rng.seed}_${depth}`;

            const wire = (
                spot: Position,
                placement: PlacementType,
                extra: Record<string, unknown> = {}
            ) => {
                const cell = cells[spot.y][spot.x];
                cells[spot.y][spot.x] = {
                    ...cell,
                    placementType: placement,
                    properties: { ...cell.properties, circuit, ...extra }
                };
            };

            /*
             * Two kinds of shut door, chosen here and nowhere else.
             *
             * This loop has already done the hard part — it has proved that the way down is
             * not behind this choke point and that there is meaningful ground beyond it —
             * and that proof is the expensive thing. What is on the cell afterwards is
             * cheap, so a **locked door** is drawn here rather than in a pass of its own.
             *
             * They ask different questions of a party, which is the point of having both:
             *
             * - A **portcullis** is a puzzle with an answer somewhere else on the floor. You
             *   go and find the lever, and the floor is the lock.
             * - A **locked door** is a problem you solve standing in front of it. Pick it if
             *   somebody brought the picks, force it if nobody did.
             *
             * A locked door has no lever, so the reachability rule is *stronger* rather than
             * weaker: there is nothing to find, and Athletics opens it from where you stand.
             */
            if (gateRng.next() < LOCKED_DOOR_SHARE) {
                /*
                 * Harder the deeper it is, on the same curve the trap difficulty uses, so a
                 * lock near the surface is a lock a generalist can pick.
                 */
                wire(gate, 'locked_door', { lock: 12 + depth * 2 });
                break;
            }

            wire(gate, 'portcullis');
            wire(lever, 'lever');

            /* Whatever was already back there answers to the same pull. */
            behind.forEach(spot => {
                const cell = cells[spot.y][spot.x];
                if (!cell.placementType) return;
                if (!mechanismFor(cell.placementType)) return;
                cells[spot.y][spot.x] = {
                    ...cell,
                    properties: { ...cell.properties, circuit }
                };
            });

            break;
        }
    }

    /*
     * ---- A way out of the bottom ---------------------------------------------
     *
     * The mouth of a dungeon is marked `exit` on the entrance level and nowhere else, so
     * finishing a seven-floor ruin meant walking every one of those floors again — past
     * rooms already cleared, fighting nothing, for several minutes. The fight the place is
     * about is the last interesting thing in it, and it was followed by the least
     * interesting thing in it.
     *
     * So the deepest floor gets one too, beside whoever is standing at the far end of it.
     *
     * ## Why it cannot be a shortcut in
     *
     * An `exit` is a way *out*; nothing on the overworld leads to this cell, and the only
     * way to stand on it is to have walked down. A party who takes it the moment they arrive
     * has skipped the boss, not the descent — and leaving a fight you would rather not have
     * is a choice the charter asks for rather than one to be closed off.
     *
     * ## Beside the far end rather than on it
     *
     * Placed next to the spawn point furthest from the way in, which is the same rule
     * `Bosses.placeBoss` uses to choose where the boss stands — so the two land in the same
     * room without either needing to know about the other. *Next to* rather than *on*,
     * because an exit under the boss would be a cell that both ends the dungeon and holds
     * the fight.
     */
    if (bottom && depth > 1) {
        const spawns: Position[] = [];
        cells.forEach((row, y) => row.forEach((cell, x) => {
            if (cell.placementType === 'spawn_point') spawns.push({ x, y });
        }));

        const away = (at: Position) =>
            Math.abs(at.x - entry.x) + Math.abs(at.y - entry.y);

        /*
         * Where the boss will stand, if the floor has a lair — the same rule `placeBoss`
         * follows, so the way out lands beside it. The heart is a gargantuan creature's
         * whenever there is one to be, and then the boss takes the lair's nearest other spawn
         * point; with none, the boss takes the heart, and the way out goes beside it, outside
         * the square kept clear round it.
         */
        const lairHeart: Position | null = spawns.find(spot =>
            isLairHeart(cells[spot.y]?.[spot.x])) ?? null;
        let heart: Position | null = lairHeart;
        const besideHeart = lairHeart !== null && gargantuanRoster().length > 0
            ? spawns
                .filter(spot => spot.x !== lairHeart.x || spot.y !== lairHeart.y)
                .reduce<Position | null>((nearest, spot) => {
                    const gap = (at: Position) => Math.max(Math.abs(at.x - lairHeart.x), Math.abs(at.y - lairHeart.y));
                    return !nearest || gap(spot) < gap(nearest) ? spot : nearest;
                }, null)
            : null;
        if (besideHeart) heart = null;

        const far = besideHeart ?? heart ?? spawns.reduce<Position | null>(
            (furthest, spot) => !furthest || away(spot) > away(furthest) ? spot : furthest,
            null
        );
        const inHeartSquare = (dx: number, dy: number): boolean => heart !== null
            && dx >= LAIR_HEART_CLEAR.from && dx <= LAIR_HEART_CLEAR.to
            && dy >= LAIR_HEART_CLEAR.from && dy <= LAIR_HEART_CLEAR.to;

        /*
         * Plain ground: walkable, carrying no marker, and not one of the cell types that
         * already mean something when stood on.
         *
         * `type === 'floor'` is the trap here and it cost a measurement to find. Most
         * walkable ground in a dungeon is **not** `floor` — the construction pass rewrites
         * it as `silt` or `mosaic` and the environment pass can make it `fungus` or
         * `roots`, all of which are floors wearing a material. Testing for the literal type
         * put an exit on 4 bottom floors in 26.
         */
        const plainGround = (spot: Position): boolean => {
            const cell = cells[spot.y]?.[spot.x];
            if (!cell?.walkable || cell.placementType) return false;
            return !MEANS_SOMETHING.includes(cell.type);
        };

        /* Failing that, the furthest plain ground — a floor with no spawn points at all. */
        const anchor = far ?? cells.reduce<Position | null>((furthest, row, y) => {
            row.forEach((_cell, x) => {
                if (!plainGround({ x, y })) return;
                if (!furthest || away({ x, y }) > away(furthest)) furthest = { x, y };
            });
            return furthest;
        }, null);

        if (anchor) {
            /*
             * The nearest plain floor cell to it that is not carrying anything already —
             * never a stairway, a gate, a chest or a spawn point, all of which mean
             * something else when stood on.
             */
            /*
             * Outward until something will take it.
             *
             * The first version looked only at the eight neighbours and gave up, which left
             * 2 bottom floors in 26 with no way out — a spawn point wedged among walls and
             * markers has no plain cell touching it. Widening the ring keeps the exit in
             * the same room without making its presence a matter of luck, and a promise
             * that is kept 24 times in 26 is the sort that gets reported.
             */
            let beside: Position | undefined;
            for (let ring = 1; ring <= 4 && !beside; ring++) {
                for (let dy = -ring; dy <= ring && !beside; dy++) {
                    for (let dx = -ring; dx <= ring && !beside; dx++) {
                        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
                        if (anchor === heart && inHeartSquare(dx, dy)) continue;
                        const spot = { x: anchor.x + dx, y: anchor.y + dy };
                        if (plainGround(spot)) beside = spot;
                    }
                }
            }

            if (beside) setCell(cells, beside, 'exit');
        }
    }

    /*
     * ---- Locked chests -------------------------------------------------------
     *
     * A pass rather than a property of the drawings, because a chest arrives from an
     * authored sketch — a `!` in a room design — and whether *this* one is locked is a fact
     * about the floor it landed on rather than about the design. The same strongbox drawing
     * is a locked strongbox on level nine and an unlatched one on level one, which is what a
     * pass can express and a drawing cannot.
     *
     * Safe by construction, unlike the gate pass above, and worth saying why: a locked chest
     * cannot cut anything off. Nothing is behind it but its own contents, so there is no
     * reachability argument to make — which is why this runs unconditionally and the gates
     * have to prove themselves first.
     *
     * Every lock gets its **own** circuit, keyed on where it is. Two chests sharing one
     * would mean picking the first opened the second, which is a lever rather than a lock.
     */
    clearDoorways(cells);
    const lockRng = rng.derive('locks');

    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (cell.placementType !== 'treasure_chest') return;
        if (lockRng.next() >= LOCKED_CHEST_SHARE) return;

        cells[y][x] = {
            ...cell,
            properties: {
                ...cell.properties,
                circuit: lockCircuit(`chest_${rng.seed}_${depth}_${x}_${y}`),
                /*
                 * A shade harder than a door on the same floor. Whoever locked a strongbox
                 * was protecting one specific thing and knew what it was worth; whoever
                 * locked a door was closing a corridor.
                 */
                lock: 13 + depth * 2
            }
        };
    }));

    return {
        room: {
            id: `dungeon_${rng.seed}`,
            name,
            description,
            dimensions: { width, height },
            cells,
            createdAt: new Date(),
            updatedAt: new Date(),
            tags: ['dungeon', 'generated', `depth:${depth}`],
            difficulty
        },
        entry,
        descents,
        placements,
        rooms: placements.map(placement => placement.rect),
        environment,
        resident,
        construction,
        territories,
        origin,
        eras,
        slots: history.slots
    };
};

/**
 * Build a whole dungeon: every level, and the stairways joining them.
 *
 * All levels are generated up front rather than on descent. They are cheap — four grids at most
 * — and generating them together is what lets the stairways be ordinary `Connection`s, which
 * the movement code has understood since Slice 1. Generating on demand would mean teaching
 * `usePlaySession` to build maps and register room templates mid-step, which is work it has no
 * business doing.
 *
 * `room` and `instance` are the entrance level, so every existing caller keeps working and the
 * entrance keeps its original instance id — saves made before dungeons had depth still resolve.
 */
/**
 * How big a dungeon is, without generating a cell of it.
 *
 * Pure in the location’s seed, exactly as the generator is — it repeats the same three
 * draws and stops. That is the point: the travel list wants to say *Vast dungeon · 12 floors*
 * about a ruin eleven days away, and generating eleven floors of geometry to find out would
 * be absurd. The framework’s own performance note says the same thing about deep dungeons:
 * anything that needs to **describe** one must read the cheap part, not the floors.
 *
 * Kept beside `buildDungeonInstance` rather than in `DungeonScale.ts` because the thing that
 * has to stay true is that both derive from the seed *in the same order*. Put them in
 * different files and they drift the first time a draw is added.
 */
export const dungeonScaleFor = (location: {
    seed: number;
    difficulty?: number;
    biome?: string;
}): { rooms: number; tier: string; drawnDepth: number; depth: number; eras: number } => {
    const rng = createRng(location.seed).derive('dungeon');
    const difficulty = location.difficulty ?? 1;

    const rooms = pickRooms(rng.derive('rooms'), difficulty);
    const eras = pickEras(rng.derive('age'), difficulty);

    const surface = deriveEnvironment({
        seed: rng.seed, biome: location.biome as Biome | undefined, depth: 1
    });
    const origin = pickOrigin(rng.derive('origin'), surface);
    const drawnDepth = depthFor(rooms, roomsPerFloor(origin, surface));

    return {
        rooms,
        tier: tierFor(rooms).name,
        drawnDepth,
        depth: Math.max(1, Math.min(MAX_DUNGEON_DEPTH, drawnDepth)),
        eras
    };
};

/**
 * How deep a dungeon has to be before it offers a way out of the bottom, and how often.
 *
 * §3.3. Four is about where re-walking starts to feel like a tax rather than a journey, and
 * every fourth floor after that keeps the longest climb home to three floors however deep the
 * place goes — which is what makes a hundred-floor shaft fast to re-descend and slow to
 * explore, rather than a hundred grinds.
 */
export const SHORTCUT_FROM = 4;
export const SHORTCUT_EVERY = 4;

/**
 * How many ways home a dungeon may have, however deep it goes.
 *
 * Without a ceiling this is "every fourth floor", which is fine at the sizes most dungeons
 * are and absurd at the tail: a 131-floor shaft produced **thirty-two** shafts, every one of
 * them landing on the entrance floor, and `spareCellIn` prefers the middle of a floor — so
 * they piled up against each other into a carpet of identical tiles in one room. Reported as
 * "a room with at least six floor transition tiles", which was the shallow end of it.
 *
 * Four is enough to keep the promise §3.3 actually makes — *a way to skip what has been
 * cleared* — without turning the entrance into a lift lobby. They are spread evenly through
 * the depth rather than taken from the top, because the shortcut that matters is the deep one.
 */
export const SHORTCUTS_MAX = 4;

/**
 * How far apart two ways home have to be on the same floor.
 *
 * A ceiling alone is not enough: four shafts chosen by "nearest the middle" are four adjacent
 * cells, which is the same unreadable blob with fewer tiles in it. Each has a different
 * destination and they look identical, so they have to be somewhere a player can tell apart.
 */
export const SHORTCUT_APART = 8;

/**
 * Cell types that already mean something. A shaft may not be cut into any of them.
 *
 * Listed as what to *avoid* rather than as what to accept, and that is the correction this
 * needed: it first asked for `type === 'floor'`, which is true only at construction level 4.
 * The material pass has already run by this point, so plain floor is `silt` on a natural
 * floor, `rubble` on a rough one, `mosaic` on an ancient one — and every dungeon that was not
 * deliberately constructed had **no shortcut at all**, silently.
 *
 * A deny-list also survives the next material somebody adds, which an allow-list would not.
 */
/**
 * How often a floor hides one of its rooms.
 *
 * One floor in four. The framework asks for secrets to be **rare**, and rare here has to mean
 * rare *per floor* rather than rare per room: a dungeon of eight floors at this rate has two
 * in it, which is enough that looking at walls is worth doing and few enough that finding one
 * is an event rather than a step.
 *
 * Measured at two in five first, which came out at three or four a dungeon — commoner than
 * the word rare will carry.
 */
export const SECRET_CHANCE = 0.25;

/**
 * How often a floor holds a portal, and how often one does in a place built for them.
 *
 * Rare anywhere else, because a way across the floor is a strong thing to hand a party:
 * it turns the far corner into the next room. In a portal nexus or a rift it is the
 * point of the place, and a nexus without one would be a nexus in name.
 */
/**
 * How often a floor has something stowed on it.
 *
 * Commoner than a hidden room, for the reason the pass itself gives: a cache costs the
 * floor nothing if it is never found, where a room behind a door nobody notices is a
 * room nobody sees.
 */
export const CACHE_CHANCE = 0.45;

export const PORTAL_CHANCE = 0.12;
export const PORTAL_CHANCE_NEXUS = 0.8;

/**
 * How often a floor is laid out with a gate across it.
 *
 * A third, which is commoner than either secret and deliberately so: a lever is not
 * hidden and finding it is not the point. The point is that the floor has a shape the
 * party changes, and a thing that happens once every third floor is a thing a player
 * learns to look for rather than a curiosity they see twice in a run.
 */
export const GATE_CHANCE = 0.33;

/**
 * How much floor a gate has to be shutting off to be worth laying.
 *
 * A gate across a dead end two cells deep is a puzzle whose answer is *why bother*.
 * Twelve cells is about a small room, which is the least that can hold anything.
 */
const GATE_MIN_BEHIND = 12;

/** And how far from it the lever goes, so the two are not one glance. */
const GATE_LEVER_AWAY = 6;

/**
 * How often a chokepoint becomes a locked door rather than a lever-gate.
 *
 * A bit over a third, so a floor with a gate on it is usually still the lever puzzle the
 * generator has always made and a locked door is the variation rather than the rule. Two
 * kinds of shut door, and the player should not be able to guess which before they see it.
 */
const LOCKED_DOOR_SHARE = 0.4;

/**
 * How many of a floor's chests are locked.
 *
 * A third. Locking all of them would make picking a lock the tax on looting rather than a
 * thing worth being good at, and locking none is where this started.
 */
const LOCKED_CHEST_SHARE = 0.34;

/** Chokepoints tried before giving up on a floor. A flood fill each; most floors have few. */
const GATE_TRIES = 24;

const MEANS_SOMETHING: CellType[] = [
    'door', 'secret_door', 'stairs_up', 'stairs_down', 'hatch_up', 'hatch_down',
    'elevator_up', 'elevator_down', 'pit_down', 'entrance', 'exit', 'tunnel'
];

/**
 * A walkable cell on this floor that nothing else has claimed.
 *
 * Deliberately not the entry and not a stairway: a shaft sharing a cell with the way down
 * would make one of the two unreachable, since `findConnectionAt` matches a position and would
 * find whichever was registered first. Prefers the middle of the floor, where a player
 * crossing it will actually pass.
 */
const spareCellIn = (
    level: DungeonLevel,
    /** An extra condition the caller needs — used to keep the ways home apart. */
    acceptable: (at: Position) => boolean = () => true
): Position | null => {
    const room = level.room;
    const claimed = new Set([
        `${level.entry.x},${level.entry.y}`,
        ...level.descents.map(at => `${at.x},${at.y}`)
    ]);

    const middle = {
        x: Math.floor(room.dimensions.width / 2),
        y: Math.floor(room.dimensions.height / 2)
    };

    let best: Position | null = null;
    let bestReach = Infinity;

    room.cells.forEach((row, y) => row.forEach((cell, x) => {
        if (!cell.walkable || cell.placementType) return;
        if (MEANS_SOMETHING.includes(cell.type)) return;
        if (claimed.has(`${x},${y}`)) return;
        if (!acceptable({ x, y })) return;

        const reach = Math.abs(x - middle.x) + Math.abs(y - middle.y);
        if (reach < bestReach) {
            bestReach = reach;
            best = { x, y };
        }
    }));

    return best;
};

/**
 * Write a cell straight into a generated room.
 *
 * Only ever used for shortcuts, and only ever on a cell `spareCellIn` has just confirmed is
 * plain walkable floor — so it cannot change what can be walked on, and the connectivity the
 * floor was built with still holds. An authored template is never touched (ADR-004); these
 * rooms were generated moments ago by the caller.
 */
const setCellIn = (room: Room, at: Position, type: CellType): void => {
    const row = room.cells[at.y];
    if (!row || !row[at.x]) return;
    row[at.x] = { ...row[at.x], type, walkable: CELL_TYPES[type].walkable };
};

/** From so little worked stone on, a room is a cave to look at: it has slopes rather than stairs. */
const ROUGH_BELOW = 2;
/** Rooms where somebody or something is looked up to. */
const GRAND = new Set(['worship', 'leadership', 'ritual', 'magic']);

/**
 * What the second layout adds to a finished floor: heights, and things in its rooms.
 *
 * Over everything that was decided before, and changing none of it: walls and doors, the ways between
 * floors, chests and markers stay where they are, and all that could be reached still can
 * (`Levels.ts` and `Dressing.ts` say how they make sure).
 */
const furnishFloor = (level: DungeonLevel): void => {
    const { room, placements, territories, origin, entry } = level;
    const { cells } = room;
    const rng = createRng(hashSeed(room.id)).derive('layout:2');
    const hearts: Position[] = [];
    const ways: Position[] = [entry];
    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (isLairHeart(cell)) hearts.push({ x, y });
        if (MEANS_SOMETHING.includes(cell.type) && !cell.type.endsWith('door')) ways.push({ x, y });
    }));

    const rooms = placements.map(placement => {
        const ground = territoryAt(territories, centreOf(placement.rect));
        const construction = placement.slot?.construction ?? ground.construction;
        const need = placement.part.need ?? placement.slot?.need;
        return {
            ...placement.rect,
            part: placement.part.id,
            family: placement.part.family,
            need,
            kind: placement.part.kind,
            natural: construction < ROUGH_BELOW || (placement.part.family === 'hollow' && construction === ROUGH_BELOW),
            ruined: placement.slot?.ruined ?? false,
            abandoned: placement.slot?.abandoned ?? false,
            resident: placement.slot?.resident ?? ground.resident,
            timber: origin.id === 'mine' || origin.id === 'wreck' || origin.id === 'treehouse',
            grand: need !== undefined && GRAND.has(need),
            lair: placement.part.kind === 'lair'
        };
    });

    const levels = levelFloor({ cells, rng, rooms, entry, calm: [...hearts, ...ways] });
    if (levels) room.heights = levels.heights;
    dressFloor({
        cells, rng, rooms, origin, ways, hearts,
        heights: levels?.heights ?? null,
        pieces: levels?.pieces ?? []
    });
};

export const buildDungeonInstance = (options: {
    rng: Rng;
    locationId: string;
    name: string;
    difficulty?: number;
    /** The land above. Threaded through to every floor — see `DungeonOptions.biome`. */
    biome?: Biome;
    library?: ElementLibrary;
    /**
     * Force the shape of the stack, by origin id.
     *
     * Only the *stack* — how many floors the rooms fall into — because each floor already
     * draws its own origin from its own stream and always has. Left out, the shape is drawn
     * like everything else, which is what every dungeon in the world does.
     *
     * It exists for the one place in the world there is only one of. A story ending whose
     * depth is a coin toss is a story ending that is sometimes a single room: measured
     * across eight worlds the calling-house came out anywhere between one floor of 57x33
     * and thirteen floors, because a wide origin divides the same room count into fewer
     * storeys. Naming the origin fixes the *shape* and leaves the size, the age, the
     * residents and every floor to the seed.
     */
    stackAs?: string;
    /** A lair on the bottom floor whatever the seed says — see `DungeonOptions.lair`. */
    lairAtBottom?: boolean;
    /**
     * Which version of the look to draw: one for all floors, or for each by the id of its map. Left out, or
     * nothing for that floor: the newest (`DUNGEON_LAYOUT`).
     */
    layout?: number | ((mapId: string) => number | undefined);
}): {
    room: Room;
    instance: MapInstance;
    /** Every level's template, entrance first. */
    rooms: Room[];
    /** Every level's instance, entrance first. */
    instances: MapInstance[];
    /**
     * How big the place is, before any clamp (§2.2).
     *
     * `roomCount` rather than `rooms` because `rooms` already means "every level's template"
     * on this same object, and two meanings of one word in one return type is how a caller
     * ends up rendering a number where a list should be.
     */
    scale: {
        roomCount: number;
        /** Floors the draw implies, before the ceiling Step 6 lifts. */
        drawnDepth: number;
        /** Floors actually built today. */
        depth: number;
        tier: string;
        eras: number;
    };
} => {
    const { rng, locationId, name, difficulty = 1, biome, library, stackAs } = options;

    /*
     * ---- The two draws (§2.2) -----------------------------------------------
     *
     * Rooms and age, drawn once for the whole place and **independently of each other**. That
     * independence is the whole of §2.1: a five-room dungeon a thousand years old is a sealed
     * temple with five enormous chambers, and a fifty-room dungeon twenty years old is a
     * goblin warren. Deriving age from size would collapse those two into one dungeon.
     *
     * Depth is not drawn at all. It falls out of the room count and how *vertical* the origin
     * is, which is what makes a hundred-floor shaft need a thousand rooms **and** the narrowest
     * profile — a coincidence of both tails, and the reason the world should have one.
     */
    const rooms = pickRooms(rng.derive('rooms'), difficulty);
    const eras = pickEras(rng.derive('age'), difficulty);

    /*
     * The origin has to be known here, because it decides how the rooms stack.
     *
     * Drawn from the *entrance* floor’s environment, which is the one the party meets. Each
     * floor derives its own environment as before; this is only for the shape of the place.
     */
    const surface = deriveEnvironment({ seed: rng.seed, biome, depth: 1 });
    const origin = (stackAs ? ORIGINS_BY_ID.get(stackAs) : undefined)
        ?? pickOrigin(rng.derive('origin'), surface);

    const perFloor = roomsPerFloor(origin, surface);
    const drawnDepth = depthFor(rooms, perFloor);

    /*
     * ---- The clamp, and what it clamps --------------------------------------
     *
     * **Floors generated, never the drawn scale.** A dungeon may be drawn at nine hundred rooms
     * and twenty floors today and have four of them built; Step 6 changes one constant and the
     * other sixteen appear. Clamping the *draw* instead would mean lifting the ceiling changed
     * the distribution, and every dungeon in every existing world would quietly become a
     * different dungeon.
     *
     * Exactly the arrangement the town plan used for population, and for the same reason.
     */
    const depth = Math.max(1, Math.min(MAX_DUNGEON_DEPTH, drawnDepth));
    const baseId = `dungeon_${locationId}`;

    /*
     * The rooms that fit in the floors actually built, shared out evenly.
     *
     * A clamped dungeon keeps its *floors* honest rather than cramming nine hundred rooms into
     * four: what is over the ceiling is simply not generated yet. `MAP_BUDGET` bounds a floor
     * regardless, so nothing here can produce a map that cannot be drawn.
     */
    const budgetPerFloor = Math.max(3, Math.min(perFloor, Math.ceil(rooms / depth)));

    /*
     * ---- The floor graph (§3.1) ----------------------------------------------
     *
     * A stack becomes a graph. Most depths hold one floor; some hold two, and then the floor
     * above has a real choice of stairways and the two siblings are joined to each other as
     * well — so a player can cross between branches without climbing back up.
     *
     * Planned abstractly first, exactly as the ledger is: which floors exist and what joins to
     * what is decided here, and the geometry is asked for afterwards. A floor cannot know
     * whether anything branches off it, so it has to be told how many stairways to cut.
     *
     * Branching is rarer at the top. The first floors of a dungeon are its front door and
     * should read as one route in; a place that forks immediately reads as two dungeons.
     */
    const planStream = rng.derive('graph');

    const widths: number[] = [];
    for (let level = 1; level <= depth; level += 1) {
        const canBranch = level > 2 && level < depth;
        widths.push(canBranch && planStream.derive(`branch:${level}`).bool(0.3) ? 2 : 1);
    }

    /** Every floor, flattened, with its depth and its position within that depth. */
    const plan: Array<{ at: number; level: number; sibling: number }> = [];
    widths.forEach((width, index) => {
        for (let sibling = 0; sibling < width; sibling += 1) {
            plan.push({ at: plan.length, level: index + 1, sibling });
        }
    });

    const floorsAt = (level: number) => plan.filter(floor => floor.level === level);

    /*
     * How many stairways each floor needs: one per floor on the level below that will hang
     * off it. The first sibling takes any spare children, so a single floor above a branching
     * pair gets two stairways and the graph stays connected.
     */
    const childrenOf = (floor: { level: number; sibling: number }) => {
        const below = floorsAt(floor.level + 1);
        if (below.length === 0) return [];
        const above = floorsAt(floor.level).length;

        return below.filter((_, index) => (index % above) === floor.sibling);
    };

    const levels = plan.map(floor => {
        const remaining = rooms - budgetPerFloor * (floor.level - 1);
        const children = childrenOf(floor);

        /*
         * A sibling is named for where it is rather than numbered, because "level 7" twice in
         * one dungeon is the one thing a player cannot navigate by.
         */
        const label = depth === 1 ? name
            : floor.sibling === 0 ? `${name} — level ${floor.level}`
                : `${name} — level ${floor.level}, the far side`;

        return generateDungeonLevel({
            // Derived per floor, so each level is its own place and the whole dungeon is still
            // reproducible from the location seed alone (ADR-005).
            rng: floor.at === 0 ? rng : rng.derive(`level:${floor.level}:${floor.sibling}`),
            name: label,
            difficulty: difficultyAtDepth(difficulty, floor.level),
            depth: floor.level,
            deepest: children.length === 0,
            bottom: floor.level === depth,
            ...(options.lairAtBottom && floor.level === depth ? { lair: true } : {}),
            biome,
            roomsHere: Math.max(3, Math.min(budgetPerFloor, remaining)),
            eras,
            descentCount: children.length,
            library
        });
    });

    const instances: MapInstance[] = levels.map((level, index) => {
        const floor = plan[index];

        /*
         * The entrance keeps the original id; every other floor is suffixed by *where it is*
         * rather than by its position in the array. Two floors at depth seven both used to
         * want `_L7`, and connections are matched by room id — a collision would join a
         * branch to itself, which is the bug that took a day out of the city work.
         */
        const instanceId = floor.at === 0 ? baseId
            : `${baseId}_L${floor.level}` + (floor.sibling > 0 ? `_b${floor.sibling}` : '');

        return {
            id: instanceId,
            locationId,
            name: level.room.name,
            level: floor.level,
            layout: (typeof options.layout === 'function' ? options.layout(instanceId) : options.layout) ?? DUNGEON_LAYOUT,
            seed: rng.seed,
            rooms: [{
                instanceId: `${instanceId}_r0`,
                roomTemplateId: level.room.id,
                origin: { x: 0, y: 0 },
                exploredCells: [],
                consumedPlacements: []
            }],
            connections: [],
            entities: []
        };
    });

    /*
     * Each way through is one connection, held by *both* floors it joins.
     *
     * `findConnectionAt` looks at the current map's own list and matches either end, so holding
     * it on both sides is what makes a stairway work in both directions without a second
     * connection pointing the other way. The city quarters use the same arrangement.
     */
    const join = (a: number, b: number, at: Position, to: Position, kind: Connection['kind'],
        id: string, extra: Partial<Connection> = {}) => {
        const connection: Connection = {
            id,
            fromRoomId: levels[a].room.id,
            fromCell: at,
            toRoomId: levels[b].room.id,
            toCell: to,
            kind,
            ...extra
        };

        instances[a].connections.push(connection);
        instances[b].connections.push(connection);
    };

    /* ---- Down: one stairway per child ---- */

    plan.forEach(floor => {
        const children = childrenOf(floor);

        children.forEach((child, index) => {
            const at = levels[floor.at].descents[index];
            if (!at) return;
            join(floor.at, child.at, at, levels[child.at].entry, 'level',
                `${baseId}_stair_${floor.at}_${child.at}`);
        });
    });

    /* ---- Across: siblings are joined to each other ---- */

    /*
     * So a branch is a fork rather than a cul-de-sac. Without this, reaching the far side of
     * level seven means climbing back to six and coming down the other stairway — which is
     * exactly the "returning to a place is a tax" the charter rules out.
     *
     * ## It gets its own cell, and it did not use to
     *
     * This was put at each floor's **entry**, on the reasoning that the entry is guaranteed to
     * exist, to be walkable, and to be where the party already is. All three are true, and it
     * broke the rule `spareCellIn` three functions above was written to keep: the entry of any
     * floor below the first is *already* the stairway up, so that cell carried two connections.
     * `findConnectionAt` matches on position and returns the first it finds, so stepping onto
     * something drawn as a staircase took the party sideways to the sibling floor instead — a
     * transition with no marker of its own, on a tile whose marker said something else.
     * Measured across forty dungeons when it was reported: **388 cells held two connections.**
     *
     * So it takes a spare cell on each side, exactly as the shortcuts below do, and is drawn as
     * what it is. If either floor has no spare cell the link is skipped: both floors are still
     * reachable through the parent they branched from, so the graph stays connected and only
     * the convenience is lost.
     */
    for (let level = 1; level <= depth; level += 1) {
        const here = floorsAt(level);
        if (here.length < 2) continue;

        const left = spareCellIn(levels[here[0].at]);
        const right = spareCellIn(levels[here[1].at]);
        if (!left || !right) continue;

        setCellIn(levels[here[0].at].room, left, 'tunnel');
        setCellIn(levels[here[1].at].room, right, 'tunnel');

        join(here[0].at, here[1].at, left, right, 'level', `${baseId}_across_${level}`);
    }

    /*
     * ---- Portals: two cells on one floor that are the same place -------------
     *
     * The catalogue has had rooms *about* portals since the themed origins landed —
     * `portal`, `portal_hall`, `sigil_floor`, `waystone_ring`, `anchor_stone` — and the
     * party walked through every one of them like any other room. This is the half that
     * was missing, and it needed no new machinery: a `Connection` whose two ends are on
     * **the same map** is something `findConnectionAt` and `traverseConnection` have
     * both understood since Slice 1, because neither ever asked whether the far side was
     * somewhere else.
     *
     * ## Which floors get one
     *
     * A place cut for it, mostly. A portal nexus or a rift is *about* this, so it gets
     * one on nearly every floor; anywhere else it is rare and reads as something left
     * over from whoever was here before — which is what a palimpsest is for.
     *
     * ## Why the two ends have to be far apart
     *
     * A portal between two cells you can see at once is a curiosity. The point of one is
     * that it changes the *shape* of the floor — it makes the far corner adjacent to the
     * stair — so the ends are taken from opposite halves of the map and skipped
     * entirely if the floor is not big enough for that to mean anything.
     */
    const portalRng = rng.derive('portals');
    const portalPlace = origin.id === 'portal_nexus' || origin.id === 'rift';

    levels.forEach((level, at) => {
        if (!portalRng.derive(`floor:${at}`).bool(
            portalPlace ? PORTAL_CHANCE_NEXUS : PORTAL_CHANCE
        )) return;

        const width = level.room.dimensions.width;
        const near = spareCellIn(level, spot => spot.x < width * 0.4);
        const far = spareCellIn(level, spot => spot.x > width * 0.6);
        if (!near || !far) return;

        setCellIn(level.room, near, 'tunnel');
        setCellIn(level.room, far, 'tunnel');

        instances[at].connections.push({
            id: `${baseId}_portal_${at}`,
            fromRoomId: level.room.id,
            fromCell: near,
            toRoomId: level.room.id,
            toCell: far,
            /*
             * Its own kind rather than a door, so the map can say what it is.
             * A door leads off the floor and this does not, and the view drew the
             * amber "leads off this floor" ring on both ends until it could tell.
             */
            kind: 'portal'
        });
    });

    /* ---- Home: shortcuts out of the deep (§3.3) ---- */

    /*
     * **A dungeon deeper than a handful of floors must offer a way to skip what has been
     * cleared.** Otherwise the tail of the distribution is a punishment rather than a prize:
     * a hundred-floor shaft that has to be re-walked from the top is a hundred grinds.
     *
     * A shaft every few floors, up to the entrance. Charter work rather than flavour — nothing
     * should make returning to a place a tax.
     *
     * **At most `SHORTCUTS_MAX` of them, spread through the depth.** "Every fourth floor" is
     * right for the dungeons most seeds draw and wrong for the tail, where it put thirty-two
     * lift heads on one floor. Evenly spread rather than the first four, because a way home
     * from floor eight is worth much less than one from floor eighty.
     */
    const candidates = plan.filter(floor =>
        floor.level >= SHORTCUT_FROM && floor.level % SHORTCUT_EVERY === 0 && floor.sibling === 0);

    const step = Math.max(1, Math.ceil(candidates.length / SHORTCUTS_MAX));
    const shortcutFrom = candidates.filter((_, index) =>
        index % step === 0 || index === candidates.length - 1)
        .slice(-SHORTCUTS_MAX);

    /*
     * Landing cells kept apart, so four ways home read as four places rather than a blob.
     *
     * `spareCellIn` prefers the middle of a floor, which is right for one cell and wrong for
     * the fourth: it hands back the nearest unclaimed neighbour of the last one. Anything
     * already taken as a landing is passed in as claimed, along with a radius around it.
     */
    const landings: Position[] = [];
    const farEnough = (at: Position): boolean => landings.every(other =>
        Math.abs(other.x - at.x) + Math.abs(other.y - at.y) >= SHORTCUT_APART);

    shortcutFrom.forEach(floor => {
        const below = spareCellIn(levels[floor.at]);
        const above = spareCellIn(levels[0], farEnough);
        if (!below || !above) return;

        landings.push(above);
        setCellIn(levels[floor.at].room, below, 'elevator_up');
        setCellIn(levels[0].room, above, 'elevator_down');

        /*
         * Up from the deep floor always; down from the entrance only once the party has been
         * down there on foot (`returnOnly`). It was open both ways from the first visit, so the
         * lift two cells from a dungeon's door went straight to the bottom floor and its boss,
         * past everything the shortcut was meant to let a party skip *after* clearing it.
         */
        join(floor.at, 0, below, above, 'level', `${baseId}_shaft_${floor.level}`,
            { returnOnly: true });
    });

    /* ---- Last: heights, and what is in the rooms. Every way between floors has its cell by now ---- */
    levels.forEach((level, index) => {
        if ((instances[index].layout ?? 1) >= 2) furnishFloor(level);
        dropLooseDoors(level.room.cells);
    });

    return {
        room: levels[0].room,
        instance: instances[0],
        rooms: levels.map(level => level.room),
        instances,
        scale: {
            roomCount: rooms,
            drawnDepth,
            depth,
            tier: tierFor(rooms).name,
            eras
        }
    };
};
