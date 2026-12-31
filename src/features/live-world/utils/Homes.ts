/**
 * Whole houses on a town's free ground.
 *
 * The buildings a town is planned from, its inn and its shops, are rooms made of cells. Between
 * them lies grass, far more of it than a town has, so houses stand there on lots along the streets:
 * the engine takes any of its models that fits, with rooms, stairs and furniture of its own. They stand
 * in rows, a gap of one cell between them, as houses along a street do; what is around them and what
 * grows on the rest of the ground is `Yards.ts`.
 *
 * A town of the third layout stands close (`game-map/data/town/Close.ts`), and has its houses in rows from
 * the middle outward (`Rows.ts`). An older one keeps those it had, and gets rows where there was room for more.
 */

import { Position, Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { findPlacements } from '../../game-map/utils/Spawning';
import { WALK_UP } from '../../game-map/utils/Relief';
import { createRng, hashSeed } from '../../../shared/utils/Rng';
import { layoutOf, type Layout } from './Places';
import { buildRows } from './Rows';
import { drawnAs, townOf } from './Yards';

/** A lot on the stage's cells. `door` is the way it looks: 0 south, 1 east, 2 north, 3 west. */
export interface Home {
    kind: string;
    x: number;
    y: number;
    w: number;
    h: number;
    door: number;
    luck: number;
}

/** What a house may stand on, and what people come to its door by. */
export const FREE = new Set(['grass', 'flowers', 'snow', 'sand', 'rubble']);
export const STREET = new Set(['path', 'cobbles', 'dirt', 'gravel', 'paving']);
/** What may lie right beside a lot: whoever goes around a house has room to. */
const PASSABLE = new Set([...FREE, ...STREET]);

/**
 * So many cells of street for each house, and no more houses than this: each one is drawn. A town of
 * two and a half thousand cells of street had forty, and whoever stood on its square saw five.
 */
const STREET_PER_HOME = 13;
const MOST = 84;
/** And with the rows between them so many. More would be drawn at once than a page in a browser can. */
const MOST_IN_ROWS = 112;
/** How much the ground of a lot may rise from one side to the other, in levels. */
const STEEPEST = 2;
/** The longest row of houses that stand side by side. */
const LONGEST_ROW = 5;

/**
 * Kinds of house: how wide and deep the lot is, how often they come, how many a town has at most,
 * and how many houses it must have for one of these to stand among them.
 */
const KINDS = [
    { kind: 'Buildings/House', wide: 3, deep: 3, often: 9, most: MOST, from: 0 },
    { kind: 'Buildings/House', wide: 4, deep: 3, often: 8, most: MOST, from: 0 },
    { kind: 'Buildings/TowerHouse', wide: 3, deep: 3, often: 2, most: 5, from: 8 },
    { kind: 'Buildings/Barn', wide: 4, deep: 4, often: 2, most: 5, from: 0 },
    { kind: 'Buildings/Shop', wide: 3, deep: 3, often: 2, most: 6, from: 10 },
    { kind: 'Buildings/Smithy', wide: 4, deep: 3, often: 1, most: 1, from: 14 },
    { kind: 'Buildings/Tavern', wide: 4, deep: 4, often: 1, most: 1, from: 18 },
    { kind: 'Buildings/Temple', wide: 3, deep: 4, often: 1, most: 1, from: 14 }
];
/** From a street cell to the lot behind it, and which way the door looks then. */
const SIDES = [{ dx: 0, dy: -1, door: 0 }, { dx: -1, dy: 0, door: 1 }, { dx: 0, dy: 1, door: 2 }, { dx: 1, dy: 0, door: 3 }];

/**
 * How far from its middle the old town reaches, in cells, by how large it is (`TownSizes.TOWN_TIERS`). Within that
 * houses stand wall to wall; beyond there are gardens. A village is all gardens.
 */
const OLD_TOWN: Record<string, number> = { small_town: 14, town: 30, large_town: 40, small_city: 56, city: 74, major_city: 96 };

/** How far out of the middle of a town each cell lies: 0 in its middle, 1 where its gardens begin, and more beyond. */
export const outOfTown = (map: MapInstance, templates: Map<string, Room>, layout: Layout): ((x: number, y: number) => number) => {
    const [instance] = map.rooms;
    const room = templates.get(instance?.roomTemplateId ?? '');
    const size = room?.tags?.find(tag => tag.startsWith('size:'))?.slice(5) ?? '';
    const reach = OLD_TOWN[size];
    if (!room || !reach) return () => 1;
    const middle = room.anchor ?? { x: room.dimensions.width / 2, y: room.dimensions.height / 2 };
    const mx = middle.x + instance.origin.x - layout.minX, my = middle.y + instance.origin.y - layout.minY;
    /* Towns are wider than they are deep. */
    return (x, y) => Math.hypot((x - mx) / 1.18, (y - my) * 1.18) / reach;
};

/** What the map knows of open places: the rects of its squares, graveyards and orchards, in cells of the stage. */
export const greensOf = (map: MapInstance, templates: Map<string, Room>, layout: Layout): Array<{ part: string; x: number; y: number; w: number; h: number }> => {
    const [instance] = map.rooms;
    const room = templates.get(instance?.roomTemplateId ?? '');
    return (room?.greens ?? []).map(({ part, at, width, height }) => ({
        part, x: at.x + instance.origin.x - layout.minX, y: at.y + instance.origin.y - layout.minY, w: width, h: height
    }));
};

/** Whether houses belong here: in the towns the world has, but not where the party builds its own. */
export const hasHomes = (map: MapInstance): boolean => map.id.startsWith('city_');

/**
 * The lots of a town. The same town always has the same ones, whoever is in it, so that a map can
 * show them too; what somebody is placed on, or something can be found at, stays free.
 */
export const homesOf = (map: MapInstance, templates: Map<string, Room>, layout: Layout): Home[] => {
    if (!hasHomes(map)) return [];
    const { width, height, kinds, heights } = layout;
    const level = (x: number, y: number): number => heights?.[y * width + x] ?? 0;
    const kindAt = (x: number, y: number): string => (x < 0 || y < 0 || x >= width || y >= height ? 'void' : kinds[y * width + x]);
    const taken = new Uint8Array(width * height);
    findPlacements(map, templates).forEach(({ position }: { position: Position }) => {
        const x = position.x - layout.minX, y = position.y - layout.minY;
        if (x >= 0 && y >= 0 && x < width && y < height) taken[y * width + x] = 1;
    });

    const streets: number[] = [];
    kinds.forEach((kind, at) => { if (STREET.has(kind)) streets.push(at); });
    const rng = createRng(hashSeed(`${map.id}:homes`));
    const wanted = Math.min(MOST, Math.round(streets.length / STREET_PER_HOME));
    const count = new Map<string, number>();
    const homes: Home[] = [];
    const close = (map.layout ?? 1) >= 3;

    const fits = (x: number, y: number, w: number, h: number): boolean => {
        let lowest = Infinity, highest = -Infinity;
        for (let cy = y - 1; cy <= y + h; cy++) {
            for (let cx = x - 1; cx <= x + w; cx++) {
                const beside = cy < y || cx < x || cy === y + h || cx === x + w;
                if (!(beside ? PASSABLE : FREE).has(kindAt(cx, cy))) return false;
                /* 1: something lies there. 2: a house. No two of those touch. */
                const here = taken[cy * width + cx];
                if (here === 2 || (here === 1 && !beside)) return false;
                lowest = Math.min(lowest, level(cx, cy));
                highest = Math.max(highest, level(cx, cy));
                /* And no ledge runs through it or around it: people walk around a house (`game-map/utils/Relief.ts`). */
                if (heights && ((cx > x - 1 && Math.abs(level(cx, cy) - level(cx - 1, cy)) > WALK_UP)
                    || (cy > y - 1 && Math.abs(level(cx, cy) - level(cx, cy - 1)) > WALK_UP))) return false;
            }
        }
        /* A house stands level: on a steep slope it would stand in a pit. */
        return highest - lowest <= STEEPEST;
    };

    /** A house with its front to a street cell, if there is room for one. What it took is taken then. */
    const build = (sx: number, sy: number, side: typeof SIDES[number]): Home | null => {
        const open = KINDS.filter(one => wanted >= one.from && (count.get(one.kind) ?? 0) < one.most);
        let draw = rng.next() * open.reduce((sum, one) => sum + one.often, 0);
        const { kind, wide, deep } = open.find(one => (draw -= one.often) < 0) ?? open[0];
        const w = side.dx === 0 ? wide : deep;
        const h = side.dx === 0 ? deep : wide;
        /* The street cell lies before the middle of the front. */
        const x = side.dx === 0 ? sx - Math.floor((w - 1) / 2) : side.dx < 0 ? sx - w : sx + 1;
        const y = side.dx === 0 ? (side.dy < 0 ? sy - h : sy + 1) : sy - Math.floor((h - 1) / 2);
        if (!STREET.has(kindAt(sx, sy)) || !fits(x, y, w, h)) return null;
        for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) taken[cy * width + cx] = 2;
        count.set(kind, (count.get(kind) ?? 0) + 1);
        const home = { kind, x, y, w, h, door: side.door, luck: rng.int(0, 99999) };
        homes.push(home);
        return home;
    };

    /* Tries in the order of chance, not every cell: a street keeps its gaps. */
    for (let tries = close ? 0 : streets.length * 3; tries > 0 && homes.length < wanted && streets.length > 0; tries--) {
        const at = streets[rng.int(0, streets.length - 1)];
        const side = SIDES[rng.int(0, 3)];
        let last = build(at % width, Math.floor(at / width), side);
        /* Where there is one, the next stands beside it along the same street, one step away. */
        for (let row = rng.int(1, LONGEST_ROW); last && row > 1 && homes.length < wanted; row--) {
            const before: Home = last;
            last = null;
            for (let gap = 1; gap <= 4 && !last; gap++) {
                last = side.dx === 0
                    ? build(before.x + before.w + gap + 1, side.dy < 0 ? before.y + before.h : before.y - 1, side)
                    : build(side.dx < 0 ? before.x + before.w : before.x - 1, before.y + before.h + gap + 1, side);
            }
        }
    }

    const ground = new Int16Array(width * height);
    taken.forEach((one, at) => { ground[at] = one === 2 ? 2 : one; });
    greensOf(map, templates, layout).forEach(one => {
        for (let y = one.y; y < one.y + one.h; y++) for (let x = one.x; x < one.x + one.w; x++) if (x >= 0 && y >= 0 && x < width && y < height) ground[y * width + x] = 1;
    });
    buildRows({
        width, height, level, taken: ground,
        free: (x, y) => FREE.has(kindAt(x, y)),
        street: (x, y) => STREET.has(kindAt(x, y)),
        passable: (x, y) => PASSABLE.has(kindAt(x, y)),
        out: outOfTown(map, templates, layout)
    }, homes, MOST_IN_ROWS, rng.derive('rows'));
    return homes;
};

/** The rooms of towns with their houses drawn in, by the room they were made from: a town does not change. */
const drawn = new WeakMap<Room, Room>();

/**
 * The same templates, but in the rooms of towns the houses stand as walls with a door, and the yards
 * and trees around them are there, for the maps in the corner and of the whole town. Only for drawing: the rules know the ground there as free.
 */
export const withHomes = (maps: MapInstance[], templates: Map<string, Room>): Map<string, Room> => {
    const towns = maps.filter(hasHomes);
    if (towns.length === 0) return templates;
    const all = new Map(templates);
    towns.forEach(map => {
        const [instance] = map.rooms;
        const room = instance && templates.get(instance.roomTemplateId);
        if (!room) return;
        let shown = drawn.get(room);
        if (!shown) {
            const layout = layoutOf(map, templates);
            const cells = room.cells.map(row => [...row]);
            const { homes, yards, earth } = townOf(map, templates, layout);
            earth.forEach(at => {
                const row = cells[Math.floor(at / layout.width) + layout.minY - instance.origin.y];
                const x = at % layout.width + layout.minX - instance.origin.x;
                if (row?.[x] && !row[x].placementType) row[x] = { ...row[x], type: 'dirt' };
            });
            yards.forEach((kind, at) => {
                const row = cells[Math.floor(at / layout.width) + layout.minY - instance.origin.y];
                const x = at % layout.width + layout.minX - instance.origin.x;
                if (row?.[x] && !row[x].placementType) row[x] = { ...row[x], type: drawnAs(kind) };
            });
            homes.forEach(({ x, y, w, h, door }) => {
                const middle = [Math.floor((w - 1) / 2), Math.floor((h - 1) / 2)];
                const [doorX, doorY] = [[middle[0], h - 1], [w - 1, middle[1]], [middle[0], 0], [0, middle[1]]][door];
                for (let dy = 0; dy < h; dy++) {
                    for (let dx = 0; dx < w; dx++) {
                        const row = cells[y + dy + layout.minY - instance.origin.y];
                        const at = x + dx + layout.minX - instance.origin.x;
                        if (!row?.[at]) continue;
                        const edge = dx === 0 || dy === 0 || dx === w - 1 || dy === h - 1;
                        row[at] = { ...row[at], type: dx === doorX && dy === doorY ? 'door' : edge ? 'wall' : 'floor' };
                    }
                }
            });
            shown = { ...room, cells };
            drawn.set(room, shown);
        }
        all.set(room.id, shown);
    });
    return all;
};
