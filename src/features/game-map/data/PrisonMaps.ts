/**
 * Capture and escape — what happens when the party is defeated.
 *
 * The charter is explicit about this:
 *
 * > "Death in a 'Dark Medieval' world should be significant, but not devastating. Maybe
 * > your party gets 'captured' and you have to play a 'prison break' zoom-in map, but you
 * > never lose the items you spent hours crafting."
 *
 * So a wipe is not a game over and not a free respawn: the party wakes in a cell and has to
 * get out. Three rules follow directly from the charter and are worth stating because they
 * are easy to erode later:
 *
 * 1. **Gear is never taken.** Nothing here touches equipment or inventory.
 * 2. **Escape is always possible.** Every gaol has a route from the cell to a way out that
 *    passes through nothing locked, and `escapable` asserts it of each one.
 * 3. **Guards are avoidable.** They sit off the direct route, so sneaking past is a real
 *    option alongside fighting — the charter's "multiple solutions".
 *
 * ## Why there are three of them now
 *
 * There was one, and it was the same twenty-five cells every capture. A set-piece the player
 * meets at their lowest point should read as a place rather than as noise, which is the
 * argument for drawing it by hand and is still right — but a place you have already escaped
 * from twice is a corridor you walk without looking. Three hand-drawn gaols keep the
 * authored quality and take away the memorisation, which is the same trade the town
 * generator makes with its ten `GAOLS` templates.
 *
 * Picked by seed, so a given capture is always the same gaol: a reload during a prison break
 * must not put the party in a different prison.
 *
 * ## What the rewrite found
 *
 * **Both guards in the shipped gaol were sealed inside rooms nothing could reach.** Eighteen
 * of its hundred and eighty-five open cells were walled off, two of them holding the
 * gaolers — so rule 3 above was not merely unenforced, it was false in the other direction:
 * the guards were not avoidable, they were *absent*, and every escape was uncontested.
 *
 * It survived because the only structural test asked whether an **exit** was reachable, and
 * it was. Nothing ever asked whether everything else was. `escapable` now checks every
 * marker, which is why the three below are laid out the way they are.
 *
 * ## What it looks like to wake there
 *
 * The party woke on a stair, "barred above": five steps in the middle of a bare cell that ended in the
 * air, and in the live world that was the first thing anybody saw of the place. There is no stair now. They
 * wake on the floor of a cell with straw in it and somebody's bones, before a gate of iron bars whose lock
 * no longer holds, and there are more such cells beside it. The walls are where they always were.
 */

import { Room, RoomCell, CellType, Position } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { Rng } from '../../../shared/utils/Rng';
import { lockCircuit } from '../utils/Mechanisms';
import { fitted, FittingId } from './dungeon/Fittings';

/**
 * Every gaol is this size.
 *
 * A constraint on the authoring rather than a fact about the drawing, and deliberately so:
 * the party wakes here, so the map must fit a screen without scrolling at the one moment the
 * player is least inclined to explore. A validation test holds every sketch to it.
 */
export const PRISON_WIDTH = 25;
export const PRISON_HEIGHT = 15;

/**
 * How hard a gaol door is.
 *
 * Fixed rather than scaled by anything, because a gaol is not a dungeon floor and there is
 * no depth to read. Middling: a character with any `sleight_of_hand` at all gets through
 * quickly, and everybody else puts a shoulder to it — which is the point of there always
 * being two roads through a lock.
 */
export const PRISON_LOCK = 13;

export interface GaolSketch {
    id: string;
    name: string;
    description: string;
    /**
     * `#` wall · `.` floor · `<` where the party wakes · `E` the way out
     * `S` a guard · `T` a strongbox · `L` a locked door · `G` a gate of bars that opens
     *
     * And what is in the rooms (`FURNISHED`): `_` straw, `;` a bucket, `,` bones and `j` somebody who
     * never left, which people walk over; `b` a bedroll, `C` a cage, `K` stocks, `t` a table, `p` a bench,
     * `o` barrels, `w` armor on its stand and `B` a brazier, which are in the way.
     */
    rows: string[];
}

/**
 * The gaols.
 *
 * Every `L` guards **loot or a shortcut, never the way out**. That is the rule that lets a
 * gaol have locks in it at all: a locked door can always be forced with Athletics, so it
 * could not brick a run either way, but a party that had to win a contest before the escape
 * could begin would be a party held up at the worst moment of their run by a die. Behind a
 * lock is something worth having; past it is never the only road.
 */
export const GAOL_SKETCHES: GaolSketch[] = [
    {
        id: 'cell_block',
        name: 'The Gaol',
        description: 'Straw, cold iron, and a corridor that turns more often than it needs to.',
        rows: [
            '#########################',
            '#b._#_.j#b..#_..........#',
            '#.<.G...#...G...#####.#.#',
            '#;.j#..,#.;_#...#.,.#.#.#',
            '#####G###G###G###.#.#.#.#',
            '#....,.....;..........#.#',
            '#.###.#####.#####.###.#.#',
            '#.#T#.#o.w#.#.Bo#.#.#...#',
            /*
             * Two changes from the original, and the second is the bug.
             *
             * `L` replaced the floor below the strongbox, which is the only way to it —
             * so the one thing worth taking on the way out is behind a lock. And the two
             * guard rooms, which were `#.#.#.#.S.#.#.S.#.#` — walled on every side — are
             * opened onto the corridor. The gap at index 23 is still load-bearing: without
             * it the right-hand stair well is sealed and the exit is unreachable.
             */
            '#.L.#...S.#...S.#.#.###.#',
            '#.#.#.#.pt#.#pt.#.#.....#',
            '#.#.#.#####.#####.#####.#',
            '#.#....,........;...#...#',
            '#.#################.#.#E#',
            '#...................#...#',
            '#########################'
        ]
    },
    {
        id: 'long_row',
        name: 'The Long Row',
        description: 'Six cells off one straight corridor, and a guard room at either end.',
        rows: [
            '#########################',
            '#.......................#',
            '#.#####################.#',
            '#.#b._#_.j#b..#._.#...#.#',
            '#.#.<.#...#...#..,#.T.#.#',
            '#.#;.j#,._#_.;#b..#...#.#',
            /* The lock is on the cell holding the strongbox, four doors along from yours. */
            '#.##G###G###G###G##L##..#',
            '#......,..........;.....#',
            '#.##.##.####.####.##.##.#',
            '#.#o.w#.#...S..w#.#_.,#.#',
            '#.#.S.#.#.......#.#.K.#.#',
            '#.#pt.#.#B.ptp.o#.#..j#.#',
            '#.####..#########..####.#',
            '#......................E#',
            '#########################'
        ]
    },
    {
        id: 'gate_house',
        name: 'The Gate House',
        description: 'Built into the wall, so the way out is the way everybody comes in.',
        rows: [
            '#########################',
            '#b._#_.j#...............#',
            '#.<.#.,.#...#########...#',
            '#.;j#b..#.C.#_.....,#...#',
            /* Twenty-two cells behind this one, and a strongbox in the middle of them. */
            '#G#####G#...#..T....L...#',
            '#.....#.#.K.#..j..._#...#',
            '#.###.#.#...#########...#',
            '#.#.S.#.#....;..........#',
            '#.#ot.#.###############.#',
            '#.#####....,............#',
            '#.......######.########.#',
            '#########o.B...w.o..p.#.#',
            '#.,...........S.......#.#',
            '#o.b.b..t.p.......,...#E#',
            '#########################'
        ]
    }
];

/** What the cell says where the party wakes: what this is, that it is not shut, and where the way out is. */
export const GAOL_WAKES_TITLE = 'The cell you woke in. The lock on its gate has rusted through. The way out is the exit, past the guards.';

const CHAR_TO_CELL: Record<string, { type: CellType; placement?: RoomCell['placementType'] }> = {
    '#': { type: 'wall' },
    '.': { type: 'floor' },
    '<': { type: 'floor' },
    'G': { type: 'gate' },
    'E': { type: 'exit' },
    'S': { type: 'floor', placement: 'spawn_point' },
    'T': { type: 'floor', placement: 'treasure_chest' },
    'L': { type: 'door', placement: 'locked_door' }
};

/** What stands and lies about in a gaol, on its floor. */
const FURNISHED: Record<string, FittingId> = {
    _: 'straw_mats', ';': 'litter', ',': 'bones', j: 'skeleton',
    b: 'bedroll', C: 'cage', K: 'stocks', t: 'table', p: 'bench', o: 'barrel', w: 'armor_stand', B: 'brazier'
};

/**
 * Who keeps a gaol: people, and the plainer sort.
 *
 * The guards came from the ordinary spawner, which draws any race the difficulty allows — so a
 * playtest woke twice beside a Grave Moss and an Insect Swarm, and the swarm, which is nobody's
 * idea of a gaoler, took the party from a quarter health to two on the way out. Written onto the
 * spawn markers as `races`, the same way a territory names who holds a dungeon floor, so the
 * spawner needs no special case.
 */
export const GAOLER_RACES = ['goblin', 'kobold', 'orc', 'hobgoblin', 'cynocephalus', 'bandit_captain'];

/** Template ids are prefixed, so anything can tell a gaol from the rest of the world. */
export const PRISON_ROOM_PREFIX = 'prison_gaol';

export const prisonRoomId = (sketchId: string): string =>
    `${PRISON_ROOM_PREFIX}_${sketchId}`;

/**
 * The first one, and what `PRISON_ROOM_ID` used to name.
 *
 * Kept as a named default so a caller with nothing to go on — a save written before there
 * were three, a recovery path with no instance in hand — still gets a gaol rather than an
 * error.
 */
export const PRISON_ROOM_ID = prisonRoomId(GAOL_SKETCHES[0].id);

export const buildGaol = (sketch: GaolSketch): Room => ({
    id: prisonRoomId(sketch.id),
    name: sketch.name,
    description: sketch.description,
    dimensions: { width: PRISON_WIDTH, height: PRISON_HEIGHT },
    cells: sketch.rows.map((row, y) =>
        [...row].map((char, x): RoomCell => {
            if (FURNISHED[char]) return fitted({ type: 'floor', walkable: true }, FURNISHED[char]);
            const mapping = CHAR_TO_CELL[char] ?? CHAR_TO_CELL['.'];

            return {
                type: mapping.type,
                walkable: mapping.type !== 'wall',
                ...(mapping.placement ? { placementType: mapping.placement } : {}),
                /*
                 * A lock is a circuit (see `Mechanisms.ts`), and it is named after where it
                 * stands — so it survives a save, two gaols cannot share one, and picking
                 * the door in the long row does not quietly open the one in the gate house.
                 */
                ...(mapping.placement === 'locked_door'
                    ? {
                        properties: {
                            circuit: lockCircuit(`${sketch.id}_${x}_${y}`),
                            lock: PRISON_LOCK
                        }
                    }
                    : {}),
                /* A guard post holds a gaoler — see `GAOLER_RACES`. */
                ...(mapping.placement === 'spawn_point'
                    ? { properties: { races: GAOLER_RACES } }
                    : {}),
                /* Nothing is drawn where the party wakes; whoever points at it is told where they are. */
                ...(char === '<'
                    ? { properties: { wakes: true, title: GAOL_WAKES_TITLE } }
                    : {})
            };
        })
    ),
    createdAt: new Date('2026-09-12'),
    updatedAt: new Date('2026-12-31'),
    tags: ['prison', 'setpiece'],
    difficulty: 1
});

/**
 * Every gaol, built.
 *
 * The recovery path pushes all of them for the reason it pushed the one: a set-piece has no
 * inputs, so this costs three small array builds and removes the awkward failure where the
 * party is captured *while* the page is reloading and the map they need does not exist yet.
 */
export const buildAllPrisonRooms = (): Room[] => GAOL_SKETCHES.map(buildGaol);

/** The gaol a template id names, for rebuilding one from a saved instance alone. */
export const prisonRoomById = (id: string): Room | null => {
    const sketch = GAOL_SKETCHES.find(one => prisonRoomId(one.id) === id);
    return sketch ? buildGaol(sketch) : null;
};

/**
 * A gaol, chosen if a seed is offered and the first one if not.
 *
 * Nullary still works, which is what keeps *recoverable from nothing but its id* true.
 */
export const buildPrisonRoom = (rng?: Rng): Room =>
    buildGaol(rng ? rng.pick(GAOL_SKETCHES) : GAOL_SKETCHES[0]);

/** Whether this is the cell the party wakes on (`MapEntry.findEntryCell` looks for it before any way in). */
export const wakesHere = (cell: RoomCell): boolean => cell.properties?.wakes === true;

/** Where the party wakes in a given gaol, matching its `<`. */
export const prisonEntry = (room: Room): Position => {
    for (let y = 0; y < room.cells.length; y++) {
        for (let x = 0; x < room.cells[y].length; x++) {
            if (wakesHere(room.cells[y][x])) return { x, y };
        }
    }
    return { x: 1, y: 1 };
};

/** Where the party wakes in the default gaol. Kept for callers that want a constant. */
export const PRISON_ENTRY: Position = prisonEntry(buildPrisonRoom());

/** Every `exit` cell — reaching one is escaping. */
export const prisonExits = (room: Room): Position[] =>
    room.cells.flatMap((row, y) =>
        row
            .map((cell, x) => ({ cell, position: { x, y } }))
            .filter(entry => entry.cell.type === 'exit')
            .map(entry => entry.position)
    );

/**
 * Build the capture map.
 *
 * Guards come from the sketch's `spawn_point` markers via the normal spawning path, so they
 * are ordinary hostiles the party can fight, avoid, or run past.
 */
export const buildPrisonInstance = (options: {
    rng: Rng;
    worldPosition: Position;
}): { room: Room; instance: MapInstance } => {
    const room = buildPrisonRoom(options.rng);
    const instanceId = `prison_${options.worldPosition.x}_${options.worldPosition.y}`;

    return {
        room,
        instance: {
            id: instanceId,
            locationId: 'gaol',
            name: room.name,
            level: 0,
            seed: options.rng.seed,
            rooms: [{
                instanceId: `${instanceId}_r0`,
                /*
                 * Which gaol, named on the instance.
                 *
                 * This is what makes three of them cost nothing in the save: the instance
                 * has always carried its template id, so the gaol the party is standing in
                 * is rebuildable from the instance alone (ADR-004) exactly as it was when
                 * there was only one to rebuild.
                 */
                roomTemplateId: room.id,
                origin: { x: 0, y: 0 },
                exploredCells: [],
                consumedPlacements: []
            }],
            connections: [],
            entities: []
        }
    };
};
