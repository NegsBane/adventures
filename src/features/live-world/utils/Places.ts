/**
 * A floor, a street or a base's ground, as the stage builds it: one cell of the map is a square of
 * three meters, so a corridor one cell wide lets three fight side by side, and its doorways two.
 *
 * What the party cannot know is not said. A door nobody has noticed is a wall, and a trap nobody
 * has seen is floor — the engine cannot give away what it was never told.
 */

import { Position, Room, RoomCell } from '../../room-editor/types/Room';
import { cellKey, MapInstance } from '../../world/types/World';
import { Season } from '../../world/types/Weather';
import { buildMapGrid, MapGrid } from '../../game-map/utils/MapGrid';
import { circuitOf, isBarred, isLocked, workedCircuits } from '../../game-map/utils/Mechanisms';
import { isFound, knowsTrap } from '../../game-map/utils/Secrets';
import { findPlacements, hasBeenResolved, hasDeparted, PlacementMarker } from '../../game-map/utils/Spawning';
import { isUnderground } from '../../game-map/utils/Light';
import { hashSeed } from '../../../shared/utils/Rng';
import { Order } from '../types';
import type { Home } from './Homes';
import type { Country } from './Country';

/** A map laid out for the stage: every cell's kind, row after row, from its north-west corner. */
export interface Layout {
    minX: number;
    minY: number;
    width: number;
    height: number;
    kinds: string[];
    /** The floor under a thing that stands on one, by the cell's place in `kinds`. */
    unders?: Map<number, string>;
    /** Doors that will not open, as `x,y` on the map. */
    locked: Set<string>;
    /** How high each cell lies, in steps of half a meter, row after row (`game-map/utils/Relief.ts`). Absent on a flat map. */
    heights?: number[];
}

/**
 * What stands on ground of a base that nobody has explored. Under the sky it is country in fog, so
 * that nothing springs up out of open land when a tile at its edge is cleared; below, more rock.
 */
const unexplored = (map: MapInstance): string | null =>
    map.id.startsWith('basemap_') ? (openToSky(map) ? 'mist' : 'rock') : null;

/** What a cell says of itself for the stage alone (`bases/data/BaseMap.ts`). */
const wordOf = (cell: RoomCell | null, name: 'under' | 'look' | 'glimpse'): string | undefined => {
    const word = cell?.properties?.[name];
    return typeof word === 'string' ? word : undefined;
};

/**
 * Whether somebody has opened the chest on a cell, or pulled the lever: its marker is spent, as `findPlacements`
 * names it. The stage shows a chest with its lid up, and lifts the lid of one that is opened while the party looks
 * on; a lever has its handle on the other side.
 */
const emptied = (grid: MapGrid, at: Position): boolean => {
    const room = grid.roomAt(at);
    return !!room && room.consumedPlacements.includes(`${room.instanceId}:${cellKey(at)}`);
};

/** Whether somebody has taken the tension out of the trap there. */
const stilled = (grid: MapGrid, at: Position): boolean => {
    const room = grid.roomAt(at);
    return !!room && (room.disarmedTraps ?? []).includes(`${room.instanceId}:${cellKey(at)}`);
};

/** The kind of ground a marker makes of its cell, where the cell itself says only "floor". */
const kindAt = (map: MapInstance, grid: MapGrid, worked: Set<string>, at: Position): string => {
    const cell = grid.cellAt(at);
    if (!cell) return 'void';
    if (map.breached?.includes(`${at.x},${at.y}`)) return 'rubble';
    if (cell.type === 'secret_door') return isFound(map, at) ? 'door' : 'wall';

    switch (cell.placementType) {
        case 'portcullis': return isBarred(cell, worked) ? 'portcullis' : 'floor';
        case 'locked_door': return 'door';
        case 'treasure_chest': return emptied(grid, at) ? 'open_chest' : 'chest';
        /* A lever that somebody has pulled keeps its handle on the other side: its marker is spent, as a chest's is. */
        case 'lever': return emptied(grid, at) ? 'pulled_lever' : 'lever';
        /* An open pit is what it is. Any other is bare floor until somebody notices it or steps on it; then one sees which. */
        case 'trap': return cell.type === 'spike_pit' ? 'spike_pit'
            : stilled(grid, at) ? 'disarmed_trap' : emptied(grid, at) ? 'sprung_trap' : isFound(map, at) ? 'trap' : cell.type;
        default: return wordOf(cell, 'glimpse') ?? wordOf(cell, 'look')
            /* A town's board, with its papers on it. A sign anywhere else is a sign. */
            ?? (cell.type === 'sign' && map.locationId.startsWith('loc_city') ? 'notice_board' : cell.type);
    }
};

/** What nobody looks through or walks into. */
const SHUT = new Set(['wall', 'rock', 'void', 'mist', 'door', 'portcullis', 'cliff', 'window', 'statue', 'tree']);

/** What lies under snow. Water stays water: whoever could not cross it still cannot. */
const SNOWED = new Set(['grass', 'flowers', 'sand']);

export const layoutOf = (map: MapInstance, templates: Map<string, Room>, snowed = false): Layout => {
    const grid = buildMapGrid(map, templates);
    const bounds = grid.bounds();
    const worked = workedCircuits(map);
    const width = bounds.maxX - bounds.minX + 1;
    const height = bounds.maxY - bounds.minY + 1;
    const kinds: string[] = [];
    const locked = new Set<string>();
    const unders = new Map<number, string>();
    const hidden = unexplored(map);
    const heights: number[] | undefined = grid.levelAt ? [] : undefined;

    for (let y = bounds.minY; y <= bounds.maxY; y++) {
        for (let x = bounds.minX; x <= bounds.maxX; x++) {
            const at = { x, y };
            const kind = kindAt(map, grid, worked, at);
            heights?.push(grid.cellAt(at) ? grid.levelAt!(at) : NaN);
            const under = wordOf(grid.cellAt(at), 'under');
            if (under) unders.set(kinds.length, under);
            kinds.push(kind === 'void' && hidden ? hidden : kind);
            if (isBarred(grid.cellAt(at), worked)) locked.add(`${x},${y}`);
        }
    }
    /* Every place by the road has a way out all around, but for the deck of a ship. */
    const deck = map.locationId === 'wilderness' && !kinds.includes('exit');
    /* Out in the open the whole edge is the way out, and it is country like the rest: no row of gates.
       So it is around a town without a wall; one with a wall has gates, a few cells wide. */
    const exits = kinds.filter(kind => kind === 'exit').length;
    if (map.locationId === 'wilderness' || map.locationId === 'camp' || (openToSky(map) && exits > width)) {
        const ground = (at: number): string | undefined => [at - 1, at + 1, at - width, at + width, at - width - 1, at - width + 1, at + width - 1, at + width + 1]
            .map(one => before[one]).find(kind => kind && kind !== 'exit' && kind !== 'void' && !SHUT.has(kind));
        const before = [...kinds];
        kinds.forEach((kind, at) => { if (kind === 'exit') kinds[at] = ground(at) ?? 'grass'; });
    }
    if (deck) kinds.forEach((kind, at) => { if (kind === 'floor') kinds[at] = 'planks'; });
    if (snowed) kinds.forEach((kind, at) => { if (SNOWED.has(kind)) kinds[at] = 'snow'; });
    return { minX: bounds.minX, minY: bounds.minY, width, height, kinds, unders, locked, ...(heights ? { heights: goneOn(heights, width) } : {}) };
};

/** Where a map has no room, between those of a base that are known, the ground goes on as high as beside it. */
const goneOn = (heights: number[], width: number): number[] => {
    let front = heights.flatMap((level, at) => (Number.isNaN(level) ? [] : [at]));
    if (front.length === heights.length) return heights;
    const filled = [...heights];
    while (front.length > 0) {
        const next: number[] = [];
        front.forEach(at => {
            const x = at % width;
            [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width].forEach(beside => {
                if (beside < 0 || beside >= filled.length || !Number.isNaN(filled[beside])) return;
                /* And comes down to the land around by and by, a level a cell. */
                filled[beside] = filled[at] - Math.sign(filled[at]);
                next.push(beside);
            });
        });
        front = next;
    }
    return filled.map(level => (Number.isNaN(level) ? 0 : level));
};

/** From the map's own cells to the stage's, which begin at nought. */
export const toStage = (layout: Pick<Layout, 'minX' | 'minY'>, at: Position): [number, number] => [at.x - layout.minX, at.y - layout.minY];
export const fromStage = (layout: Pick<Layout, 'minX' | 'minY'>, x: number, y: number): Position => ({ x: x + layout.minX, y: y + layout.minY });

/**
 * What goes on beyond the map: the ground there is most of along its rim. The sea around a deck, sand around a desert town.
 *
 * The rim is where the map ends, which is not its last row: a town's map has a ring of nothing beyond its gates, and
 * corners cut off. Behind a wall all around, it is the ground the place is mostly made of.
 */
const aroundOf = ({ kinds, width, height }: Layout, snowed: boolean): string => {
    const most = (cells: string[]): string | undefined => {
        const count = new Map<string, number>();
        cells.forEach(kind => { if (AROUND.has(kind)) count.set(kind, (count.get(kind) ?? 0) + 1); });
        return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
    };
    const isNothing = (kind: string): boolean => kind === 'void' || kind === 'mist';
    const nothing = (x: number, y: number): boolean => x < 0 || y < 0 || x >= width || y >= height || isNothing(kinds[y * width + x]);
    const rim = kinds.filter((kind, at) => !isNothing(kind)
        && BESIDE.some(([dx, dy]) => nothing(at % width + dx, Math.floor(at / width) + dy)));
    /* A base is not all of its land: beyond what is known of it that land goes on, whatever pond lies at the edge. */
    return (kinds.includes('mist') ? undefined : most(rim)) ?? most(kinds.filter(kind => kind !== 'water')) ?? (snowed ? 'snow' : 'grass');
};
const BESIDE = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const AROUND = new Set(['grass', 'sand', 'snow', 'water', 'dirt', 'gravel']);

/**
 * What only the eye needs, on the free floor of a map drawn by hand: the square where a run begins
 * is twelve bare cells on the flat map, and it is the first thing anybody sees of the world.
 * The rules do not know of it, so it stays off the way from the start to the stair and the gate.
 */
const SCENERY: Record<string, { floor: string; things: Array<[number, number, string]> }> = {
    loc_starter_town: {
        floor: 'cobbles',
        things: [
            [1, 1, 'tree'], [2, 1, 'flowers'], [10, 1, 'flowers'], [11, 1, 'tree'], [3, 1, 'bench'],
            [2, 3, 'fountain'], [1, 5, 'tree'], [2, 5, 'flowers'], [4, 5, 'bench'], [8, 5, 'lantern_post'],
            [9, 1, 'lantern_post'], [10, 5, 'crate'], [11, 5, 'barrel'], [11, 4, 'barrel']
        ]
    }
};
const dressed = (map: MapInstance, layout: Layout): string[] => {
    const scenery = map.level === 0 ? SCENERY[map.locationId] : undefined;
    if (!scenery) return layout.kinds;
    const kinds = layout.kinds.map(kind => (kind === 'floor' ? scenery.floor : kind));
    scenery.things.forEach(([x, y, kind]) => {
        const at = y * layout.width + x;
        if (kinds[at] === scenery.floor) kinds[at] = kind;
    });
    return kinds;
};

/** Added to where a base's map begins, so that no base begins at 0, 0: that says that a place does not grow. */
const BASE_FAR = 4096;

/**
 * `country`: what lies around the place on the map (`Country.ts`). Under the sky the stage shows it beyond the last
 * houses, out to the horizon; without it the country is like the ground the place stands on.
 */
export const placeOrder = (map: MapInstance, layout: Layout, start: Position, sky: { hour: number; weather?: string; dark?: boolean; snow?: number }, homes: Home[] = [], country?: Country): Order => {
    const kinds = dressed(map, layout);
    const unders = layout.unders?.size ? kinds.map((_, at) => layout.unders!.get(at) ?? 'void') : null;
    /* A floor under nothing is number 0: with floors under things, "void" comes first. */
    const legend = [...new Set([...(unders ? ['void', ...unders] : []), ...kinds])];
    const numbers = new Map(legend.map((kind, index) => [kind, index]));
    const runs = (all: number[]): Array<number | [number, number]> => {
        const said: Array<number | [number, number]> = [];
        for (let i = 0; i < all.length;) {
            let often = 1;
            while (all[i + often] === all[i]) often++;
            said.push(often === 1 ? all[i] : [all[i], often]);
            i += often;
        }
        return said;
    };
    const runsOf = (words: string[]): Array<number | [number, number]> => runs(words.map(word => numbers.get(word)!));
    const cells = runsOf(kinds);
    return {
        do: 'place',
        w: layout.width,
        h: layout.height,
        inside: !openToSky(map),
        seed: hashSeed(map.id) % 100000,
        /* A base grows, to the west and north too: told where it lies, its houses keep their doors and roofs. */
        ...(map.id.startsWith('basemap_') ? { origin: [layout.minX - BASE_FAR, layout.minY - BASE_FAR] } : {}),
        legend,
        cells,
        ...(unders ? { under: runsOf(unders) } : {}),
        ...(layout.heights?.some(level => level !== 0) ? { heights: runs(layout.heights) } : {}),
        /* The wild breaks off in rock, a town has walls built (`game-map/utils/Relief.ts`). */
        ...(layout.heights && map.id.startsWith('basemap_') ? { faces: 'rock' } : {}),
        locked: [...layout.locked].map(key => {
            const [x, y] = key.split(',').map(Number);
            return toStage(layout, { x, y });
        }),
        start: [...toStage(layout, start), facing(layout, start)],
        ...(homes.length > 0 ? { homes: homes.map(one => [one.kind, one.x, one.y, one.w, one.h, one.door, one.luck]) } : {}),
        around: aroundOf(layout, (sky.snow ?? 0) > 0),
        ...(country && openToSky(map) ? { country } : {}),
        ...sky
    };
};

/**
 * Whether snow lies on the ground: all through winter, on the tundra until summer, and anywhere
 * while it falls. Only the desert stays bare in a winter without snowfall. Without a biome it is
 * asked of the country as a whole, which is white all winter.
 */
export const snowLies = (season: Season, biome: string | undefined, weather?: string): boolean =>
    weather === 'snow' || (season === Season.Winter && biome !== 'desert') || (biome === 'tundra' && season !== Season.Summer);

/** What the live world shows of something that changes from tile to tile, and what it has seen since. */
export interface Steady<T> { shown: T; next: T; held: number; at: Position; day: number }

/** Tiles in a row that something new has to last before the live world shows it. */
export const STEADY_STEPS = 3;

/**
 * The weather is worked out for the tile the party stands on, so along a shore or the edge of a
 * wood it can differ at every step. The live world does not follow each of them: what it shows
 * changes only once the new thing has lasted a few tiles in a row. A new day, a jump to another
 * place and a change while standing still are shown at once.
 */
export const steadied = <T>(before: Steady<T> | null, value: T, at: Position, day: number, steps = STEADY_STEPS): Steady<T> => {
    const fresh = { shown: value, next: value, held: 0, at, day };
    if (!before || before.day !== day || Math.max(Math.abs(before.at.x - at.x), Math.abs(before.at.y - at.y)) > 3) return fresh;
    const moved = before.at.x !== at.x || before.at.y !== at.y;
    if (!moved) return value === before.next ? before : fresh;
    if (value === before.shown) return { ...before, next: value, held: 0, at };
    const held = value === before.next ? before.held + 1 : 1;
    return held >= steps ? fresh : { ...before, next: value, held, at };
};

/**
 * Where to put the top left corner of something that takes several cells, for all of it to lie
 * ahead of whoever looks at `ahead`: west and north of them it is moved on by its own size.
 */
export const anchorBeyond = (from: Position, ahead: Position, cells: Position[]): Position => ({
    x: ahead.x < from.x ? ahead.x - Math.max(0, ...cells.map(one => one.x - ahead.x)) : ahead.x,
    y: ahead.y < from.y ? ahead.y - Math.max(0, ...cells.map(one => one.y - ahead.y)) : ahead.y
});

/**
 * Frames that shine on the ground: planned, broken, marked to be cleared, and where something
 * would go or could not. The pale two are the rest of a row, before it is asked for.
 */
export const MARK_COLORS = {
    planned: '#7AB8FF', broken: '#FF9A3D', wanted: '#FFD23D', fits: '#7DFF8A', refused: '#FF4A3D',
    rowFits: '#C4F5C9', rowRefused: '#F5B8B2',
    /** Around a cell that has work in it and no other frame. */
    working: '#F2E3B8'
};

/** A frame on a cell of the map, and what it shows beside its color. */
export interface GroundMark {
    /** The cell, as `x,y` on the map. */
    key: string;
    color: string;
    /** A kind of cell: what is planned there is shown standing on it, and stops nobody. */
    shows?: string;
    /** 0 to 1: how far the work on the cell is, as a bar over it. */
    done?: number;
}

/**
 * The frames of a place, as the stage is told them. One frame a cell: a later mark takes the
 * cell and its color, and keeps what an earlier one showed where it shows nothing itself.
 */
export const marksOrder = (layout: Pick<Layout, 'minX' | 'minY'>, marks: GroundMark[]): Order => {
    const byCell = new Map<string, GroundMark>();
    marks.forEach(mark => {
        const before = byCell.get(mark.key);
        byCell.set(mark.key, { ...mark, shows: mark.shows ?? before?.shows, done: mark.done ?? before?.done });
    });
    return {
        do: 'marks',
        cells: [...byCell.values()].map(({ key, color, shows, done }) => {
            const [x, y] = key.split(',').map(Number);
            const cell: Array<string | number> = [...toStage(layout, { x, y }), color];
            if (shows !== undefined || done !== undefined) cell.push(shows ?? '');
            if (done !== undefined) cell.push(Math.round(Math.max(0, Math.min(1, done)) * 100) / 100);
            return cell;
        })
    };
};

/** Whether a place lies under the open sky: in three dimensions a roof is something one looks at. */
export const openToSky = (map: MapInstance): boolean => !isUnderground(map);

/** A camp for the night is this small: there one looks at the fire. A base has one too, and more to see. */
const CAMP_WIDTH = 30;

/** Which way to look on arriving: at the fire of a camp; else where there is most room, and not at the wall one came through. */
export const facing = (layout: Layout, from: Position): number => {
    const [x, y] = toStage(layout, from);
    if (layout.width <= CAMP_WIDTH) {
        const fire = layout.kinds.indexOf('campfire');
        const [dx, dy] = [fire % layout.width - x, Math.floor(fire / layout.width) - y];
        /* All six stood with their backs to it, because behind them the meadow went on for longer. */
        if (fire >= 0 && Math.max(Math.abs(dx), Math.abs(dy)) <= 5 && (dx !== 0 || dy !== 0)) return Math.atan2(-dx, -dy);
    }
    const room = (dx: number, dy: number): number => {
        let far = 0;
        for (let i = 1; i <= 12; i++) {
            const cx = x + dx * i, cy = y + dy * i;
            if (cx < 0 || cy < 0 || cx >= layout.width || cy >= layout.height || SHUT.has(layout.kinds[cy * layout.width + cx])) break;
            far++;
        }
        return far;
    };
    /* The stage's own angles: 0 looks up the map, and they grow to the left. */
    return [[0, -1, 0], [-1, 0, 1.57], [0, 1, 3.14], [1, 0, -1.57]]
        .map(([dx, dy, yaw]) => ({ yaw, far: room(dx, dy) }))
        .reduce((best, one) => (one.far > best.far ? one : best)).yaw;
};

/** What has to change on the stage for one layout to become the other, or null if it is another place. */
export const layoutChanges = (before: Layout, after: Layout): Order[] | null => {
    if (before.width !== after.width || before.height !== after.height
        || before.minX !== after.minX || before.minY !== after.minY) return null;

    const orders: Order[] = [];
    after.kinds.forEach((kind, index) => {
        const under = after.unders?.get(index);
        const level = after.heights?.[index] ?? 0;
        /* How high ground in the fog lies is told as it comes out of it: whoever clears a tile uncovers a whole chunk. */
        const opens = before.kinds[index] === 'mist' && kind !== 'mist' && after.heights !== undefined;
        const moved = opens || (kind !== 'mist' && level !== (before.heights?.[index] ?? 0));
        if (kind === before.kinds[index] && under === before.unders?.get(index) && !moved) return;
        orders.push({ do: 'cell', x: index % after.width, y: Math.floor(index / after.width), kind, ...(under ? { under } : {}), ...(moved ? { level } : {}) });
    });
    const lock = (key: string, on: boolean) => {
        const [x, y] = key.split(',').map(Number);
        const [sx, sy] = toStage(after, { x, y });
        orders.push({ do: 'lock', x: sx, y: sy, on });
    };
    before.locked.forEach(key => { if (!after.locked.has(key)) lock(key, false); });
    after.locked.forEach(key => { if (!before.locked.has(key)) lock(key, true); });
    /* A base rebuilt from end to end is quicker made anew. */
    return orders.length > 400 ? null : orders;
};

/** Something to use, and where. */
export interface Spot {
    id: string;
    at: Position;
    label: string;
    item?: 'gold' | 'flask' | 'scroll' | 'other';
    color?: string;
    reach?: number;
}

const LABELS: Partial<Record<PlacementMarker['placement'], Pick<Spot, 'label' | 'item' | 'color' | 'reach'>>> = {
    treasure_chest: { label: 'Open the chest' },
    fixed_item: { label: 'Pick it up', item: 'other', color: '#c9a043' },
    random_item_spot: { label: 'Search here', item: 'other', color: '#8a6a4a' },
    lore_fragment: { label: 'Read it', item: 'scroll', color: '#e8dcb8' },
    hidden_cache: { label: 'Open the hiding place', item: 'other', color: '#7a5a3a' },
    lever: { label: 'Pull the lever' }
};

/** Where the party leaves a place, or goes to another part of it. */
const WAYS: Record<string, string> = { exit: 'Leave', entrance: 'Leave' };

/** What the key does on each kind of way from one floor to another. */
const FLOORS: Record<string, string> = {
    stairs_down: 'Go down the stairs', stairs_up: 'Go up the stairs',
    hatch_down: 'Climb down the hatch', hatch_up: 'Climb up the hatch',
    elevator_down: 'Ride the cage down', elevator_up: 'Ride the cage up',
    pit_down: 'Climb down the pit'
};

/** The way between the two halves of a deep floor (`DungeonGeneration`, "Across"), by where it leads. */
const acrossFrom = (map: MapInstance): string => (/the far side$/.test(map.name) ? `Cross over to level ${map.level}` : `Cross over to the far side of level ${map.level}`);

/**
 * The ways from this floor to another, which are asked for as gates are: nobody falls into a cellar
 * because they stepped back a little. The streets between a town's quarters are not among them, nor a
 * ring in the floor that leads across it: those are walked onto (`usePlaySession.takeWay`).
 */
export const waysOf = (map: MapInstance, cellAt: (at: Position) => RoomCell | null): Spot[] => {
    const here = map.rooms[0]?.roomTemplateId;
    const across = new Set(map.connections.filter(one => one.id.includes('_across_')).flatMap(one => [one.fromRoomId === here ? one.fromCell : one.toCell]).map(at => `${at.x},${at.y}`));
    const cells = map.connections.filter(one => one.kind !== 'district' && one.fromRoomId !== one.toRoomId).flatMap(one => [
        ...(one.fromRoomId === here ? [one.fromCell] : []),
        ...(one.toRoomId === here && !one.oneWay ? [one.toCell] : [])
    ]);
    return [...new Map(cells.map(at => [`${at.x},${at.y}`, at])).entries()]
        .map(([key, at]) => ({ id: `way:${key}`, at, label: FLOORS[cellAt(at)?.type ?? ''] ?? (across.has(key) ? acrossFrom(map) : 'Go on from here'), reach: 3 }));
};

/**
 * Everything on a floor that can be used from beside it. Doors and people are not here: a door opens
 * by itself, and people are somebody rather than something.
 */
export const spotsOf = (map: MapInstance, templates: Map<string, Room>, canLeave: boolean): Spot[] => {
    const worked = workedCircuits(map);
    const spots: Spot[] = waysOf(map, buildMapGrid(map, templates).cellAt);

    const { cellAt } = buildMapGrid(map, templates);
    findPlacements(map, templates).forEach(marker => {
        if (marker.placement === 'trap' && !hasBeenResolved(map, marker.id) && knowsTrap(map, marker.position, cellAt(marker.position))) {
            spots.push({ id: `trap:${marker.position.x},${marker.position.y}`, at: marker.position, label: 'Disarm the trap', reach: 3 });
        }
        const says = LABELS[marker.placement];
        if (!says || hasBeenResolved(map, marker.id) || hasDeparted(map, marker.id)) return;
        if (marker.placement === 'hidden_cache' && !isFound(map, marker.position)
            && !(circuitOf(marker) && worked.has(circuitOf(marker)!))) return;
        const shut = isLocked(marker, worked);
        spots.push({ id: `mark:${marker.position.x},${marker.position.y}`, at: marker.position, ...says, ...(shut ? { label: 'Locked' } : {}) });
    });

    map.rooms.forEach(room => templates.get(room.roomTemplateId)?.cells.forEach((row, y) => row.forEach((cell, x) => {
        const at = { x: x + room.origin.x, y: y + room.origin.y };
        const key = `${at.x},${at.y}`;
        if (canLeave && WAYS[cell.type]) spots.push({ id: `leave:${key}`, at, label: WAYS[cell.type], reach: 3 });
        else if (cell.type === 'sign' || cell.type === 'guild_sign') spots.push({ id: `board:${key}`, at, label: 'Read the board', reach: 3 });
    })));
    return spots;
};
