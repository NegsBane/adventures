/**
 * Whole houses on a town's free ground.
 *
 * The buildings a town is planned from, its inn and its shops, are rooms made of cells. Between
 * them lies grass, far more of it than a town has, so houses stand there on lots along the streets:
 * the engine takes any of its models that fits, with rooms, stairs and furniture of its own.
 */

import { Position, Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { findPlacements } from '../../game-map/utils/Spawning';
import { createRng, hashSeed } from '../../../shared/utils/Rng';
import { layoutOf, type Layout } from './Places';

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
const FREE = new Set(['grass', 'flowers', 'snow', 'sand']);
const STREET = new Set(['path', 'cobbles', 'dirt', 'gravel', 'paving']);
/** What may lie right beside a lot: whoever goes around a house has room to. */
const PASSABLE = new Set([...FREE, ...STREET]);

/** So many cells of street for each house, and no more houses than this: each one is drawn. */
const STREET_PER_HOME = 26;
const MOST = 40;

/**
 * Kinds of house: how wide and deep the lot is, how often they come, how many a town has at most,
 * and how many houses it must have for one of these to stand among them.
 */
const KINDS = [
    { kind: 'Buildings/House', wide: 3, deep: 3, often: 9, most: MOST, from: 0 },
    { kind: 'Buildings/House', wide: 4, deep: 3, often: 8, most: MOST, from: 0 },
    { kind: 'Buildings/TowerHouse', wide: 3, deep: 3, often: 2, most: 3, from: 8 },
    { kind: 'Buildings/Barn', wide: 4, deep: 4, often: 2, most: 3, from: 0 },
    { kind: 'Buildings/Shop', wide: 3, deep: 3, often: 2, most: 3, from: 10 },
    { kind: 'Buildings/Smithy', wide: 4, deep: 3, often: 1, most: 1, from: 14 },
    { kind: 'Buildings/Tavern', wide: 4, deep: 4, often: 1, most: 1, from: 18 },
    { kind: 'Buildings/Temple', wide: 3, deep: 4, often: 1, most: 1, from: 14 }
];
/** From a street cell to the lot behind it, and which way the door looks then. */
const SIDES = [{ dx: 0, dy: -1, door: 0 }, { dx: -1, dy: 0, door: 1 }, { dx: 0, dy: 1, door: 2 }, { dx: 1, dy: 0, door: 3 }];

/** Whether houses belong here: in the towns the world has, but not where the party builds its own. */
export const hasHomes = (map: MapInstance): boolean => map.id.startsWith('city_');

/**
 * The lots of a town. The same town always has the same ones, whoever is in it, so that a map can
 * show them too; what somebody is placed on, or something can be found at, stays free.
 */
export const homesOf = (map: MapInstance, templates: Map<string, Room>, layout: Layout): Home[] => {
    if (!hasHomes(map)) return [];
    const { width, height, kinds } = layout;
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

    const fits = (x: number, y: number, w: number, h: number): boolean => {
        for (let cy = y - 1; cy <= y + h; cy++) {
            for (let cx = x - 1; cx <= x + w; cx++) {
                const beside = cy < y || cx < x || cy === y + h || cx === x + w;
                if (!(beside ? PASSABLE : FREE).has(kindAt(cx, cy))) return false;
                /* 1: something lies there. 2: a house. No two of those touch. */
                const here = taken[cy * width + cx];
                if (here === 2 || (here === 1 && !beside)) return false;
            }
        }
        return true;
    };

    /* Tries in the order of chance, not every cell: a street keeps its gaps. */
    for (let tries = streets.length * 3; tries > 0 && homes.length < wanted && streets.length > 0; tries--) {
        const at = streets[rng.int(0, streets.length - 1)];
        const side = SIDES[rng.int(0, 3)];
        const open = KINDS.filter(one => wanted >= one.from && (count.get(one.kind) ?? 0) < one.most);
        let draw = rng.next() * open.reduce((sum, one) => sum + one.often, 0);
        const { kind, wide, deep } = open.find(one => (draw -= one.often) < 0) ?? open[0];
        const w = side.dx === 0 ? wide : deep;
        const h = side.dx === 0 ? deep : wide;
        /* The street cell lies before the middle of the front. */
        const sx = at % width, sy = Math.floor(at / width);
        const x = side.dx === 0 ? sx - Math.floor((w - 1) / 2) : side.dx < 0 ? sx - w : sx + 1;
        const y = side.dx === 0 ? (side.dy < 0 ? sy - h : sy + 1) : sy - Math.floor((h - 1) / 2);
        if (!fits(x, y, w, h)) continue;
        for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) taken[cy * width + cx] = 2;
        count.set(kind, (count.get(kind) ?? 0) + 1);
        homes.push({ kind, x, y, w, h, door: side.door, luck: rng.int(0, 99999) });
    }
    return homes;
};

/** The rooms of towns with their houses drawn in, by the room they were made from: a town does not change. */
const drawn = new WeakMap<Room, Room>();

/**
 * The same templates, but in the rooms of towns the houses stand as walls with a door, for the maps
 * in the corner and of the whole town. Only for drawing: the rules know the ground there as free.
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
            homesOf(map, templates, layout).forEach(({ x, y, w, h, door }) => {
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
