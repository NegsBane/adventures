/**
 * The ground of a dungeon's floor goes up and down a little (`Room.heights`, `utils/Relief.ts`).
 *
 * Every floor was as flat as a table. Now some of its rooms lie half a meter to a meter and a half
 * higher or lower than the way to them, and the passage between climbs that by itself; and some have
 * a dais, a gallery along a wall, a sunken middle, a mound or a rough floor inside. **A little**: more
 * than half of the rooms stay as they were, and none has more than one of these.
 *
 * What a place was cut for says which. Rock that nobody shaped swells and dips, and everybody walks
 * over that. Where somebody built, a floor breaks off at a cut edge and stairs lead up.
 *
 * ## It cannot break the floor
 *
 * This runs last, over a finished floor, and changes nothing about where one can walk but turning a
 * few cells of floor into steps. Doors, stairs, chests, the ways between floors and water stand on level
 * ground. A room's own piece is taken back if any of the room could no longer be reached, and at the
 * end the whole floor is walked as people walk: if anything is cut off, it stays flat.
 */

import { CellType, Position, RoomCell } from '../../../room-editor/types/Room';
import { Rng } from '../../../../shared/utils/Rng';
import { climbable, FOUR_WAYS, groundOf, HighGround } from '../../utils/Relief';

export interface LevelRoom {
    x: number;
    y: number;
    width: number;
    height: number;
    /** Nobody shaped it: it has slopes, and no edges and stairs. */
    natural: boolean;
    /** Its stairs are of timber: a mine, a ship. */
    timber: boolean;
    /** Somebody is looked up to in it, or something: a throne, an altar. It more often has a dais. */
    grand: boolean;
    /** The den of something as big as four people. */
    lair: boolean;
}

export interface FloorGround {
    cells: RoomCell[][];
    rng: Rng;
    rooms: LevelRoom[];
    entry: Position;
    /** Cells that keep to the level of their room, with the ring around them: a lair's heart, the ways between floors. */
    calm: Position[];
}

/** What a room got, for whoever furnishes it: what stands on a dais is what the room is about. */
export interface RaisedPiece {
    room: number;
    kind: 'dais' | 'gallery' | 'sunken' | 'mound' | 'hollow' | 'rough';
    /** What was raised or lowered. */
    area: { x: number; y: number; width: number; height: number };
}

export interface FloorLevels {
    heights: number[][];
    pieces: RaisedPiece[];
}

/** How many rooms lie higher or lower as a whole, and how many have something inside. Together under half of them. */
const SHIFTED = 0.3;
const PIECED = 0.3;
const PIECED_GRAND = 0.65;
/** The least a room has to measure inside for a piece of its own. */
const ROOMY = 5;

const WAY = /stairs|hatch|elevator|pit|entrance|exit|tunnel/;
/** What takes up its cell in the live world, though the rules let people onto it. */
const FULL = new Set<string>(['treasure_chest', 'lever']);
const isDoor = (type: CellType): boolean => /door|gate|portcullis/.test(type);
/** What lies as flat as it is: water and everything else that fills a hollow. */
const FILLS = new Set<CellType>(['water', 'lava', 'ice']);

export const levelFloor = (floor: FloorGround): FloorLevels | null => {
    const { cells, rooms, entry } = floor;
    const height = cells.length, width = cells[0]?.length ?? 0, all = width * height;
    const rng = floor.rng.derive('levels');
    const at = (x: number, y: number): number => y * width + x;
    const cellAt = (x: number, y: number): RoomCell | undefined => cells[y]?.[x];
    const walkable = (x: number, y: number): boolean => cellAt(x, y)?.walkable === true;
    /** Ground, water and whatever stands on either: all that is not rock. */
    const open = (x: number, y: number): boolean => {
        const cell = cellAt(x, y);
        return !!cell && (cell.walkable || !SOLID.has(cell.type));
    };

    const flat = cells.map(row => [...row]);

    /* ---- Which room a cell belongs to: with its doors ---- */
    const roomOf = new Int16Array(all).fill(-1);
    rooms.forEach((room, index) => {
        for (let y = room.y; y < room.y + room.height; y++) {
            for (let x = room.x; x < room.x + room.width; x++) if (open(x, y)) roomOf[at(x, y)] = index;
        }
    });

    /*
     * ---- How high each room lies ----
     *
     * Where a room is fixed, everywhere else can be so many levels higher or lower as it is steps away:
     * a slope. Crossing another room takes none of that, since a room is level. Taken in turn, each room
     * finds room for its wish between what those before it allow, and so does every passage at the end.
     */
    const low = new Int16Array(all).fill(-99), high = new Int16Array(all).fill(99);
    const fix = (from: number[], level: number): void => {
        const far = new Int16Array(all).fill(999);
        const deques: number[][] = [from, []];
        from.forEach(one => { far[one] = 0; });
        for (let step = 0; deques[0].length > 0; step++) {
            const now = deques[0];
            for (let k = 0; k < now.length; k++) {
                const one = now[k];
                if (far[one] !== step) continue;
                if (level + step < high[one]) high[one] = level + step;
                if (level - step > low[one]) low[one] = level - step;
                const x = one % width, y = Math.floor(one / width);
                FOUR_WAYS.forEach(way => {
                    const nx = x + way.x, ny = y + way.y;
                    if (!open(nx, ny)) return;
                    const next = at(nx, ny);
                    const free = roomOf[one] >= 0 && roomOf[one] === roomOf[next];
                    if (far[next] <= step + (free ? 0 : 1)) return;
                    far[next] = step + (free ? 0 : 1);
                    (free ? now : deques[1]).push(next);
                });
            }
            deques.shift();
            deques.push([]);
        }
    };
    const own = rooms.map((_, index) => {
        const mine: number[] = [];
        roomOf.forEach((one, i) => { if (one === index) mine.push(i); });
        return mine;
    });
    const base = rooms.map(() => 0);
    const order = rooms.map((_, index) => index);
    const home = roomOf[at(entry.x, entry.y)];
    order.sort((a, b) => Number(b === home) - Number(a === home));
    order.forEach(index => {
        if (own[index].length === 0) return;
        const draw = rng.derive(`room:${index}`);
        const lifted = index !== home && draw.bool(SHIFTED);
        const wish = lifted ? draw.pick([-3, -2, -2, -1, 1, 2, 2, 3]) : 0;
        const first = own[index][0];
        let least = -99, most = 99;
        own[index].forEach(one => { least = Math.max(least, low[one]); most = Math.min(most, high[one]); });
        base[index] = least > most ? Math.round((low[first] + high[first]) / 2) : Math.max(least, Math.min(most, wish));
        fix(own[index], base[index]);
    });

    const heights = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
        const i = at(x, y);
        if (roomOf[i] >= 0) return base[roomOf[i]];
        return open(x, y) && high[i] < 99 ? Math.floor((low[i] + high[i]) / 2) : 0;
    }));
    const ground: HighGround = groundOf(cells, heights);

    /* ---- What some rooms have inside ---- */
    const calm = new Uint8Array(all);
    const quiet = (x: number, y: number, reach: number): void => {
        for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (cellAt(x + dx, y + dy)) calm[at(x + dx, y + dy)] = 1;
    };
    floor.calm.forEach(one => quiet(one.x, one.y, 1));
    cells.forEach((row, y) => row.forEach((cell, x) => { if (isDoor(cell.type) || WAY.test(cell.type)) quiet(x, y, 1); }));

    /**
     * How much ground one gets to, over the heights or as if there were none. Counted twice: a chest is
     * something people walk onto on the flat map, and something they walk around in the live world.
     */
    const reach = (from: Position, within: (x: number, y: number) => boolean, high: boolean): string =>
        `${flood(from, within, high, false)}/${flood(from, within, high, true)}`;
    const flood = (from: Position, within: (x: number, y: number) => boolean, high: boolean, chestsStand: boolean): number => {
        const seen = new Uint8Array(all);
        const queue = [at(from.x, from.y)];
        seen[queue[0]] = 1;
        for (let k = 0; k < queue.length; k++) {
            const x = queue[k] % width, y = Math.floor(queue[k] / width);
            FOUR_WAYS.forEach(way => {
                const nx = x + way.x, ny = y + way.y;
                if (!walkable(nx, ny) || !within(nx, ny) || seen[at(nx, ny)]) return;
                if (high && !climbable(ground, { x, y }, { x: nx, y: ny })) return;
                seen[at(nx, ny)] = 1;
                if (chestsStand && FULL.has(cells[ny][nx].placementType ?? '')) return;
                queue.push(at(nx, ny));
            });
        }
        return queue.length;
    };

    const pieces: RaisedPiece[] = [];
    rooms.forEach((room, index) => {
        const draw = rng.derive(`piece:${index}`);
        const inner = { x: room.x + 1, y: room.y + 1, width: room.width - 2, height: room.height - 2 };
        /* A room that lies elsewhere already has its share, but for a throne's. */
        const chance = room.grand ? PIECED_GRAND : base[index] !== 0 ? PIECED * 0.4 : PIECED;
        if (own[index].length === 0 || inner.width < ROOMY || inner.height < ROOMY || !draw.bool(chance)) return;
        const level = base[index];
        const before = own[index].map(one => ({ one, level: heights[Math.floor(one / width)][one % width], cell: cells[Math.floor(one / width)][one % width] }));
        const undo = (): void => before.forEach(({ one, level: was, cell }) => {
            heights[Math.floor(one / width)][one % width] = was;
            cells[Math.floor(one / width)][one % width] = cell;
        });
        const mine = (x: number, y: number): boolean => cellAt(x, y) !== undefined && roomOf[at(x, y)] === index;
        const from = before.find(({ cell }) => cell.walkable && !FULL.has(cell.placementType ?? ''));
        if (!from) return;
        const start = { x: from.one % width, y: Math.floor(from.one / width) };
        const whole = reach(start, mine, false);

        const kinds: Array<RaisedPiece['kind']> = room.lair ? ['mound']
            : room.natural ? ['rough', 'rough', 'mound', 'hollow']
                : room.grand ? ['dais', 'dais', 'dais', 'sunken']
                    : ['dais', 'gallery', 'sunken', 'sunken'];
        for (const kind of draw.shuffle(kinds)) {
            const area = PIECES[kind]({ room, inner, level, draw: draw.derive(kind), cells, heights, calm, width, mine, walkable, ground });
            if (area && reach(start, mine, true) === whole) {
                pieces.push({ room: index, kind, area });
                return;
            }
            undo();
        }
    });

    /* ---- What fills a hollow lies level, and rock is as high as the ground before it ---- */
    const pooled = new Uint8Array(all);
    for (let i = 0; i < all; i++) {
        if (pooled[i] || !FILLS.has(cells[Math.floor(i / width)][i % width].type)) continue;
        const pool = [i];
        pooled[i] = 1;
        let least = 99;
        for (let k = 0; k < pool.length; k++) {
            const x = pool[k] % width, y = Math.floor(pool[k] / width);
            least = Math.min(least, heights[y][x]);
            FOUR_WAYS.forEach(way => {
                const nx = x + way.x, ny = y + way.y;
                const next = cellAt(nx, ny);
                if (!next || !FILLS.has(next.type) || pooled[at(nx, ny)]) return;
                pooled[at(nx, ny)] = 1;
                pool.push(at(nx, ny));
            });
        }
        pool.forEach(one => { heights[Math.floor(one / width)][one % width] = least; });
    }
    cells.forEach((row, y) => row.forEach((_, x) => {
        if (open(x, y)) return;
        const near = [...FOUR_WAYS, { x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }].find(way => open(x + way.x, y + way.y));
        if (near) heights[y][x] = heights[y + near.y][x + near.x];
    }));

    if (!heights.some(row => row.some(one => one !== 0))) return null;
    const anywhere = (): boolean => true;
    if (reach(entry, anywhere, true) === reach(entry, anywhere, false)) return { heights, pieces };
    flat.forEach((row, y) => { cells[y] = row; });
    return null;
};

/** Rock and walls: nothing of the room is behind them. */
const SOLID = new Set<CellType>(['wall', 'rock', 'masonry', 'warped', 'void']);

interface Area { x: number; y: number; width: number; height: number }
interface Making {
    room: LevelRoom;
    inner: Area;
    level: number;
    draw: Rng;
    cells: RoomCell[][];
    heights: number[][];
    calm: Uint8Array;
    width: number;
    mine: (x: number, y: number) => boolean;
    walkable: (x: number, y: number) => boolean;
    ground: HighGround;
}

const each = (area: Area, visit: (x: number, y: number) => void): void => {
    for (let y = area.y; y < area.y + area.height; y++) for (let x = area.x; x < area.x + area.width; x++) visit(x, y);
};
/** Whether a piece can lie there: on nothing that has to stay level with the door, and on no rock. */
const free = (made: Making, area: Area): boolean => {
    let good = true;
    each(area, (x, y) => {
        good = good && made.mine(x, y) && made.calm[y * made.width + x] === 0;
    });
    return good;
};
/** Ground on which a flight of stairs can stand, with nothing beside its foot. */
const plain = (made: Making, x: number, y: number): boolean => {
    const cell = made.cells[y]?.[x];
    return !!cell && made.mine(x, y) && cell.walkable && !cell.placementType && !isDoor(cell.type) && !WAY.test(cell.type) && made.calm[y * made.width + x] === 0;
};
const build = (made: Making, x: number, y: number): void => {
    made.cells[y][x] = { ...made.cells[y][x], type: made.room.timber ? 'timber_steps' : 'steps', walkable: true };
};

/** Raises or lowers an area by more than a step, and puts stairs in the middle of the side that `way` leads up from or down to. */
const terrace = (made: Making, area: Area, rise: number, way: Position, broad: number): boolean => {
    const { level, heights } = made;
    each(area, (x, y) => { heights[y][x] = level + rise; });
    /* The cells on the lower side of that edge, from one end to the other. */
    const along = way.x === 0;
    const long = along ? area.width : area.height;
    const lower = (k: number): Position => {
        const edge = along
            ? { x: area.x + k, y: way.y > 0 ? area.y : area.y + area.height - 1 }
            : { x: way.x > 0 ? area.x : area.x + area.width - 1, y: area.y + k };
        return rise > 0 ? { x: edge.x - way.x, y: edge.y - way.y } : edge;
    };
    /** Up from there: to the raised cell, or out of the sunken one. */
    const up = rise > 0 ? way : { x: -way.x, y: -way.y };
    const fits = (k: number): boolean => {
        const foot = lower(k), before = { x: foot.x - up.x, y: foot.y - up.y }, top = { x: foot.x + up.x, y: foot.y + up.y };
        return plain(made, foot.x, foot.y) && made.walkable(before.x, before.y) && made.mine(before.x, before.y)
            && made.walkable(top.x, top.y) && made.mine(top.x, top.y);
    };
    const wanted = Math.min(broad, long);
    const middle = Math.floor((long - wanted) / 2);
    for (const off of [0, 1, -1, 2, -2, 3, -3]) {
        const cells = Array.from({ length: wanted }, (_, k) => middle + off + k);
        if (!cells.every(k => k >= 0 && k < long && fits(k))) continue;
        cells.forEach(k => { const foot = lower(k); build(made, foot.x, foot.y); });
        return true;
    }
    return false;
};

/** Where there is most room before it, away from the doors: a side of the room, as the way up to it. */
const sides = (draw: Rng): Position[] => draw.shuffle(FOUR_WAYS);

const PIECES: Record<RaisedPiece['kind'], (made: Making) => Area | null> = {
    /** A platform at the head of the room, a meter high, with a few broad steps before it. */
    dais: made => {
        const { inner, draw } = made;
        for (const way of sides(draw)) {
            const along = way.x === 0;
            const across = along ? inner.width : inner.height, deepest = along ? inner.height : inner.width;
            const deep = Math.min(3, deepest - 3);
            if (deep < 2) continue;
            for (const spare of draw.bool(0.4) ? [0, 1, 2] : [1, 2, 0]) {
                const wide = across - spare * 2;
                if (wide < 3) continue;
                const area: Area = along
                    ? { x: inner.x + spare, y: way.y < 0 ? inner.y : inner.y + inner.height - deep, width: wide, height: deep }
                    : { x: way.x < 0 ? inner.x : inner.x + inner.width - deep, y: inner.y + spare, width: deep, height: wide };
                if (!free(made, area)) continue;
                if (terrace(made, area, 2, way, wide >= 7 ? 3 : wide % 2 === 0 ? 2 : 1)) return area;
                each(area, (x, y) => { made.heights[y][x] = made.level; });
            }
        }
        return null;
    },
    /** A strip along a wall, a meter and a half up, with a flight at one of its ends. */
    gallery: made => {
        const { inner, draw } = made;
        for (const wall of sides(draw)) {
            const along = wall.x === 0;
            const long = along ? inner.width : inner.height, deepest = along ? inner.height : inner.width;
            if (long < 6 || deepest < 6) continue;
            const first = draw.bool();
            /* It ends two cells before one corner: there its stairs stand, and somebody gets to them. */
            const area: Area = along
                ? { x: inner.x + (first ? 2 : 0), y: wall.y < 0 ? inner.y : inner.y + inner.height - 2, width: long - 2, height: 2 }
                : { x: wall.x < 0 ? inner.x : inner.x + inner.width - 2, y: inner.y + (first ? 2 : 0), width: 2, height: long - 2 };
            if (!free(made, area)) continue;
            const way = along ? { x: first ? 1 : -1, y: 0 } : { x: 0, y: first ? 1 : -1 };
            if (terrace(made, area, 3, way, 1)) return area;
            each(area, (x, y) => { made.heights[y][x] = made.level; });
        }
        return null;
    },
    /** A sunken middle, a meter down, with steps on two sides. */
    sunken: made => {
        const { inner, draw } = made;
        const rim = Math.min(inner.width, inner.height) >= 9 ? 2 : 1;
        const area: Area = { x: inner.x + rim, y: inner.y + rim, width: inner.width - rim * 2, height: inner.height - rim * 2 };
        if (area.width < 3 || area.height < 3 || !free(made, area)) return null;
        const [way] = sides(draw);
        const opposite = { x: way.x === 0 ? 0 : -way.x, y: way.y === 0 ? 0 : -way.y };
        const broad = (way.x === 0 ? area.width : area.height) >= 6 ? 2 : 1;
        const one = terrace(made, area, -2, way, broad);
        const other = terrace(made, area, -2, opposite, broad);
        return one || other ? area : null;
    },
    /** Ground that swells in the middle, and everybody walks over it. */
    mound: made => swell(made, 1),
    /** Ground that dips in the middle. */
    hollow: made => swell(made, -1),
    /** Rock as water left it: up half a meter here, down there. */
    rough: made => {
        const { room, inner, draw, heights, level } = made;
        const waves = Array.from({ length: 3 }, () => ({
            x: draw.float(-0.9, 0.9), y: draw.float(-0.9, 0.9), phase: draw.float(0, 6.28)
        }));
        let touched = 0;
        each(inner, (x, y) => {
            if (!made.mine(x, y) || made.calm[y * made.width + x]) return;
            const wave = waves.reduce((sum, one) => sum + Math.sin((x - room.x) * one.x + (y - room.y) * one.y + one.phase), 0);
            const rise = wave > 0.75 ? 1 : wave < -1.4 ? -1 : 0;
            if (rise === 0) return;
            heights[y][x] = level + rise;
            touched++;
        });
        /* Never two levels between neighbors: a swell and a dip have level ground between them. */
        each(inner, (x, y) => {
            if (!made.mine(x, y) || heights[y][x] >= level) return;
            if (FOUR_WAYS.some(way => made.mine(x + way.x, y + way.y) && heights[y + way.y][x + way.x] > level)) heights[y][x] = level;
        });
        return touched >= 4 ? inner : null;
    }
};

const swell = (made: Making, way: 1 | -1): Area | null => {
    const { inner, heights, level, draw } = made;
    const middle = { x: inner.x + (inner.width - 1) / 2, y: inner.y + (inner.height - 1) / 2 };
    const reach = { x: Math.max(1.6, inner.width / 2 - 1), y: Math.max(1.6, inner.height / 2 - 1) };
    const top = Math.min(inner.width, inner.height) >= 9 && draw.bool(0.6) ? 2 : 1;
    const area = { x: inner.x + 1, y: inner.y + 1, width: inner.width - 2, height: inner.height - 2 };
    let touched = 0;
    each(area, (x, y) => {
        if (!made.mine(x, y) || (made.calm[y * made.width + x] && !made.room.lair)) return;
        const off = Math.hypot((x - middle.x) / reach.x, (y - middle.y) / reach.y);
        const rise = off < 0.45 ? top : off < 0.95 ? 1 : 0;
        if (rise === 0) return;
        heights[y][x] = level + rise * way;
        touched++;
    });
    /* Around what has to stay level the slope begins a cell later. */
    for (let again = 0; again < 3; again++) {
        each(inner, (x, y) => {
            if (!made.mine(x, y)) return;
            const off = Math.max(...FOUR_WAYS.map(one => (made.mine(x + one.x, y + one.y) ? Math.abs(heights[y][x] - heights[y + one.y][x + one.x]) : 0)));
            if (off > 1) heights[y][x] -= way;
        });
    }
    return touched >= 4 ? area : null;
};
