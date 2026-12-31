/**
 * Puts things into the rooms of a dungeon, so that each says what it was or is (`Fittings.ts`).
 *
 * Measured over 200 dungeons before this: 45 rooms in 100 had nothing standing in them, and 12 had nothing at
 * all, no creature and nothing to find either. In the live world, where a cell is three meters wide, even
 * the others were a bench in the corner of a ballroom.
 *
 * A room is filled up to a share of its floor, whatever its drawing had already:
 *
 * 1. **What it is about**, in a large room: at its head, on its dais, or in its middle.
 * 2. **Pillars** in rows, where somebody built a hall that suits them.
 * 3. **Clusters** in the open: a table and its benches, a fire and the bedrolls around it.
 * 4. **Along the walls**, in runs of one kind with gaps between them, and in the corners.
 * 5. **On the floor**, what somebody left behind: people walk over it.
 *
 * And a few rooms that had nothing to find get something to read or to search.
 *
 * ## It cannot break the floor
 *
 * This runs over a finished floor. It keeps off everything that means something, off the cells before
 * doors and stairs, and off the steps and edges of raised ground. A thing is only put down where every
 * free cell beside it can still be reached from every other without it, by the cells around it: so all that was
 * joined stays joined, whatever is put down, and nobody has to walk the floor again to know.
 */

import { CellType, Position, RoomCell } from '../../../room-editor/types/Room';
import { Rng } from '../../../../shared/utils/Rng';
import { climbable, FOUR_WAYS, groundOf, STAIR_CELLS } from '../../utils/Relief';
import { DungeonNeed, Resident } from './Residents';
import type { Origin } from './Origin';
import type { RaisedPiece } from './Levels';
import { alongPassages, Cluster, fitted, FittingId, fittingOf, floorUnder, leftBy, NOT_IN_MASONRY, Theme, themeFor, themeOf } from './Fittings';

export interface DressRoom {
    x: number;
    y: number;
    width: number;
    height: number;
    part: string;
    family?: string;
    need?: DungeonNeed;
    kind: 'chamber' | 'hall' | 'lair';
    natural: boolean;
    ruined: boolean;
    abandoned: boolean;
    resident: Resident | null;
}

export interface FloorToDress {
    cells: RoomCell[][];
    heights: number[][] | null;
    pieces: RaisedPiece[];
    rooms: DressRoom[];
    origin: Origin;
    /** Where people come in, and every way out or between: ground with room around it. */
    ways: Position[];
    /** The hearts of lairs: the square around each stays clear for something four cells big. */
    hearts: Position[];
    rng: Rng;
}

/** How much of a room's floor has something on it at the end, small rooms first: what blocks, and what is walked over. */
const FILLED = { small: 0.3, large: 0.17 };
/** However much its drawing had: so much more of what is still free. */
const AT_LEAST = 0.14;
const STREWN = { small: 0.11, large: 0.08 };
/** From so many cells on a room is large: a hall of nine by nine. */
const LARGE = 80;
const FEWEST_FOR_FOCAL = 20;
/** Of the cells of passages. */
const ALONG_PASSAGES = 0.07;
/** Rooms with nothing in them to find or to fight: so often there is something to read, or to search. */
const SOMETHING_TO_FIND = 0.3;
/** One thing that burns for so many cells of a room, and so many at most: each costs the live world a light. */
const CELLS_FOR_A_FIRE = 55;
const MOST_FIRES = 4;

const WAY = /stairs|hatch|elevator|pit|entrance|exit|tunnel/;
const isDoor = (type: CellType): boolean => /door|gate|portcullis/.test(type);
/** Those who have no use for a fire. */
const LIGHTLESS = new Set(['nobody', 'beasts', 'fungal', 'aberrant']);
const SOLID = new Set<CellType>(['wall', 'rock', 'masonry', 'warped', 'void']);
const FIRES = new Set<CellType>(['brazier', 'campfire', 'hearth', 'forge', 'glow_crystal']);
/** Whatever is on the map as a chest takes up its cell in the live world, though the rules let people onto it. */
const FULL = new Set<string>(['treasure_chest', 'lever', 'portcullis', 'locked_door']);
const RING: Position[] = [{ x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 }];

const pickFrom = (draw: Rng, often: Partial<Record<FittingId, number>>): FittingId | null => {
    const all = Object.entries(often).filter(([, weight]) => (weight ?? 0) > 0);
    return all.length === 0 ? null : draw.pickWeighted(all.map(([value, weight]) => ({ value: value as FittingId, weight: weight as number })));
};
const joined = (a: Partial<Record<FittingId, number>>, b: Partial<Record<FittingId, number>>, share: number): Partial<Record<FittingId, number>> => {
    const sum = (one: Partial<Record<FittingId, number>>): number => Object.values(one).reduce((all, weight) => all + (weight ?? 0), 0) || 1;
    const both: Partial<Record<FittingId, number>> = {};
    (Object.entries(a) as Array<[FittingId, number]>).forEach(([id, weight]) => { both[id] = weight / sum(a) * (1 - share); });
    (Object.entries(b) as Array<[FittingId, number]>).forEach(([id, weight]) => { both[id] = (both[id] ?? 0) + weight / sum(b) * share; });
    return both;
};

/** Changes `cells`, and nothing else of the floor. */
export const dressFloor = (floor: FloorToDress): void => {
    const { cells, heights } = floor;
    const rng = floor.rng.derive('dressing');
    const ground = groundOf(cells, heights ?? undefined);
    const cellAt = (x: number, y: number): RoomCell | undefined => cells[y]?.[x];
    /** Asked of the floor as it was: a boulder in the middle of a room is no wall to put a shelf against. */
    const rock = cells.map(row => row.map(cell => SOLID.has(cell.type)));
    const isRock = (x: number, y: number): boolean => rock[y]?.[x] ?? true;

    /* ---- Ground that stays free ---- */
    const kept = cells.map(row => row.map(() => false));
    const keep = (x: number, y: number): void => { if (kept[y]?.[x] === false) kept[y][x] = true; };
    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (isDoor(cell.type) || cell.placementType === 'portcullis' || cell.placementType === 'locked_door') {
            keep(x, y);
            FOUR_WAYS.forEach(way => keep(x + way.x, y + way.y));
        } else if (WAY.test(cell.type) || STAIR_CELLS.has(cell.type)) RING.concat({ x: 0, y: 0 }).forEach(way => keep(x + way.x, y + way.y));
        else if (cell.placementType) keep(x, y);
    }));
    floor.ways.forEach(at => RING.concat({ x: 0, y: 0 }).forEach(way => keep(at.x + way.x, at.y + way.y)));
    floor.hearts.forEach(at => {
        for (let dy = -2; dy <= 3; dy++) for (let dx = -2; dx <= 3; dx++) keep(at.x + dx, at.y + dy);
    });

    /*
     * Whether the ground stays in one piece without this cell: from each free cell beside it one gets to the
     * next, around it. Asked twice, once with a chest as something in the way and once as ground.
     */
    const spares = (x: number, y: number): boolean => stays(x, y, true) && stays(x, y, false);
    const stays = (x: number, y: number, chestsStand: boolean): boolean => {
        const passable = (px: number, py: number): boolean => {
            const cell = cellAt(px, py);
            return !!cell?.walkable && !(chestsStand && cell.placementType && FULL.has(cell.placementType));
        };
        const sides = FOUR_WAYS.filter(way => passable(x + way.x, y + way.y)).length;
        /* The last free cell before a chest, or before nothing. */
        if (FOUR_WAYS.some(way => {
            const beside = cellAt(x + way.x, y + way.y);
            if (!beside?.walkable || passable(x + way.x, y + way.y)) return false;
            return !FOUR_WAYS.some(on => (on.x !== -way.x || on.y !== -way.y) && passable(x + way.x + on.x, y + way.y + on.y));
        })) return false;
        if (sides <= 1) return true;
        const near = (k: number): Position => ({ x: x + RING[k % 8].x, y: y + RING[k % 8].y });
        const goes = (k: number): boolean => {
            const a = near(k), b = near(k + 1);
            return passable(a.x, a.y) && passable(b.x, b.y) && (!heights || (climbable(ground, a, b) && climbable(ground, b, a)));
        };
        /* Around the ring, a piece ends wherever one cannot go on: with sides in one piece only, all is well. */
        let pieces = 0;
        for (let k = 0; k < 8; k++) if (!goes(k)) pieces++;
        if (pieces <= 1) return true;
        let start = 0;
        while (goes(start)) start++;
        let withSide = 0, has = false;
        for (let k = start + 1; k <= start + 8; k++) {
            const at = near(k);
            has = has || (k % 2 === 0 && passable(at.x, at.y));
            if (goes(k)) continue;
            if (has) withSide++;
            has = false;
        }
        return withSide <= 1;
    };
    /** An edge of raised ground: whoever stands there could be in the way of the stairs, and hangs over it. */
    const onEdge = (x: number, y: number): boolean => !!heights && FOUR_WAYS.some(way =>
        cellAt(x + way.x, y + way.y)?.walkable === true && Math.abs(heights[y][x] - heights[y + way.y][x + way.x]) > 1);
    const bare = (x: number, y: number): boolean => {
        const cell = cellAt(x, y);
        return !!cell && cell.walkable && !cell.placementType && !kept[y][x] && cell.properties?.look === undefined
            && !isDoor(cell.type) && !WAY.test(cell.type) && !STAIR_CELLS.has(cell.type);
    };
    const put = (x: number, y: number, id: FittingId): boolean => {
        if (!bare(x, y)) return false;
        const blocks = fittingOf(id).type !== undefined;
        if (blocks && (!spares(x, y) || onEdge(x, y))) return false;
        cells[y][x] = fitted(cells[y][x], id);
        return true;
    };

    /* ---- Room by room ---- */
    const inRoom = cells.map(row => row.map(() => false));
    floor.rooms.forEach((room, index) => {
        const draw = rng.derive(`room:${index}`);
        const inside: Position[] = [];
        for (let y = room.y; y < room.y + room.height; y++) {
            for (let x = room.x; x < room.x + room.width; x++) {
                if (inRoom[y]?.[x] === undefined) continue;
                inRoom[y][x] = true;
                if (!isRock(x, y)) inside.push({ x, y });
            }
        }
        const free = inside.filter(at => cellAt(at.x, at.y)?.walkable);
        if (free.length < 4) return;
        const large = inside.length >= LARGE;
        const theme: Theme = themeOf(themeFor(room));
        const left = leftBy(room.resident);
        const forsaken = room.ruined || room.abandoned;
        const share = Math.min(1, inside.length / LARGE);
        let standing = inside.length - free.length;
        const scale = room.kind === 'lair' ? 0.5 : room.kind === 'hall' ? 0.6 : 1;
        const wanted = Math.max(inside.length * (FILLED.small + (FILLED.large - FILLED.small) * share), standing + free.length * AT_LEAST) * scale;
        const mostFires = Math.min(MOST_FIRES, 1 + Math.floor(inside.length / CELLS_FOR_A_FIRE));
        let fires = inside.filter(at => FIRES.has(cells[at.y][at.x].type)).length;
        const set = (at: Position, wish: FittingId): boolean => {
            /* A fallen block is rock among ruins too; the rest belongs in a cave. */
            const id = room.natural || (wish === 'boulder' && (forsaken || room.need === 'mining')) ? wish : NOT_IN_MASONRY[wish] ?? wish;
            const burns = FIRES.has(fittingOf(id).type ?? 'floor');
            if (burns && fires >= mostFires) return false;
            if (!put(at.x, at.y, id)) return false;
            if (fittingOf(id).type) standing++;
            if (burns) fires++;
            return true;
        };
        const walls = (at: Position): number => FOUR_WAYS.filter(way => isRock(at.x + way.x, at.y + way.y)).length;
        const middle = { x: room.x + (room.width - 1) / 2, y: room.y + (room.height - 1) / 2 };
        const off = (at: Position, to: Position): number => Math.hypot(at.x - to.x, at.y - to.y);

        /* 1. What it is about, unless its drawing says that already. */
        const piece = floor.pieces.find(one => one.room === index && one.kind === 'dais');
        const said = inside.some(at => SAYS_IT.has(cells[at.y][at.x].type) && off(at, middle) < Math.min(room.width, room.height) / 3);
        const focal = free.length >= FEWEST_FOR_FOCAL && room.kind !== 'lair' && (!said || piece) ? pickFrom(draw, theme.focal) : null;
        if (focal) {
            const doors = inside.filter(at => isDoor(cells[at.y][at.x].type));
            const away = (at: Position): number => (doors.length === 0 ? 0 : Math.min(...doors.map(door => off(at, door))));
            const stage = piece ? inside.filter(at => at.x >= piece.area.x && at.x < piece.area.x + piece.area.width && at.y >= piece.area.y && at.y < piece.area.y + piece.area.height) : inside;
            const center = piece ? { x: piece.area.x + (piece.area.width - 1) / 2, y: piece.area.y + (piece.area.height - 1) / 2 } : middle;
            const backed = fittingOf(focal).wall === true;
            const spots = stage.filter(at => bare(at.x, at.y) && (!backed || walls(at) === 1))
                /* At the head of the room, in line with its middle; or in the middle of it. */
                .map(at => ({ at, worth: backed ? away(at) - Math.min(Math.abs(at.x - center.x), Math.abs(at.y - center.y)) * 1.5 : -off(at, center) }))
                .sort((a, b) => b.worth - a.worth).slice(0, 6);
            const spot = spots.find(one => set(one.at, focal));
            /* Lights to both sides of it. */
            if (spot && (piece || large) && !forsaken) {
                const across = Math.abs(spot.at.x - middle.x) < Math.abs(spot.at.y - middle.y) ? { x: 1, y: 0 } : { x: 0, y: 1 };
                const lights: FittingId = room.natural ? 'brazier' : draw.bool(0.6) ? 'candelabrum' : 'brazier';
                [-2, 2].forEach(k => set({ x: spot.at.x + across.x * k, y: spot.at.y + across.y * k }, lights));
            }
        }

        /* 2. Pillars, both rows the same: every fourth cell, as far from the middle on one side as on the other. */
        const inner = { width: room.width - 2, height: room.height - 2 };
        if (theme.pillars && !room.natural && room.kind === 'chamber' && inner.width >= 7 && inner.height >= 7 && standing < wanted * 0.7 && draw.bool(0.55)) {
            const alongX = inner.width >= inner.height;
            const long = alongX ? inner.width : inner.height, across = alongX ? inner.height : inner.width;
            const from = Math.max(2, Math.floor(across / 4));
            const count = Math.floor((long - 3) / 4) + 1, first = (long - 1 - (count - 1) * 4) / 2;
            for (let k = 0; k < count; k++) {
                const far = Math.floor(first) + k * 4;
                const pair = [from, across - 1 - from].map(side => (alongX ? { x: room.x + 1 + far, y: room.y + 1 + side } : { x: room.x + 1 + side, y: room.y + 1 + far }));
                if (!pair.every(at => bare(at.x, at.y) && spares(at.x, at.y) && !onEdge(at.x, at.y))) continue;
                pair.forEach(at => set(at, forsaken && draw.bool(0.4) ? 'broken_pillar' : 'pillar'));
            }
        }

        /* 3. In the open, with room to walk all around it. */
        const clusters: Cluster[] = [...theme.clusters, ...(forsaken || !left.clusters || !['living', 'sleep', 'guard', 'way', 'store'].includes(themeFor(room)) ? [] : left.clusters)];
        const most = room.kind === 'lair' ? 0 : Math.min(5, Math.floor(free.length / 26));
        const heads: Position[] = [];
        for (let k = 0, tries = 0; k < most && tries < 14 && standing < wanted; tries++) {
            const at = draw.pick(free);
            const open = RING.filter(way => bare(at.x + way.x, at.y + way.y)).length;
            if (open < 7 || heads.some(one => off(one, at) < 4)) continue;
            const cluster = draw.pick(clusters);
            if (!set(at, cluster.middle)) continue;
            heads.push(at);
            k++;
            let more = cluster.most;
            const sides = draw.shuffle(FOUR_WAYS);
            draw.shuffle(cluster.around).forEach((id, side) => {
                if (more <= 0 || side >= sides.length) return;
                if (set({ x: at.x + sides[side].x, y: at.y + sides[side].y }, id)) more--;
            });
        }

        /* A hall as large as that is dark in the middle: somebody lit it, or something glows there. */
        const light: FittingId = room.natural && LIGHTLESS.has(room.resident?.id ?? 'nobody') ? 'glow_crystal' : 'brazier';
        if (inside.length >= CELLS_FOR_A_FIRE && !forsaken) for (let tries = 0; tries < 60 && fires < mostFires; tries++) {
            const at = draw.pick(free);
            if (inside.some(one => FIRES.has(cells[one.y][one.x].type) && off(one, at) < 7)) continue;
            if (RING.filter(way => bare(at.x + way.x, at.y + way.y)).length >= 5) set(at, light);
        }

        /* 4. Along the walls. A run of one kind, a gap, the next: and never before a door. */
        const along = joined(theme.walls, left.walls, forsaken ? 0.5 : 0.25);
        const rim = draw.shuffle(free.filter(at => walls(at) >= 1 && walls(at) <= 2));
        const runs: Position[] = [];
        for (const start of rim) {
            if (standing >= wanted) break;
            if (!bare(start.x, start.y) || runs.some(one => off(one, start) < 1.5)) continue;
            const id = pickFrom(draw, along);
            if (!id) break;
            const wall = FOUR_WAYS.find(way => isRock(start.x + way.x, start.y + way.y))!;
            const step = { x: Math.abs(wall.y), y: Math.abs(wall.x) };
            const long = fittingOf(id).type === undefined ? 1 : draw.pickWeighted([{ value: 1, weight: 4 }, { value: 2, weight: 4 }, { value: 3, weight: large ? 3 : 1 }]);
            const single = ['throne', 'gong', 'idol', 'press', 'hearth', 'forge', 'trophy', 'pump', 'winch', 'brazier'].includes(id);
            for (let k = 0; k < (single ? 1 : long); k++) {
                const at = { x: start.x + step.x * k, y: start.y + step.y * k };
                if (!isRock(at.x + wall.x, at.y + wall.y) || standing >= wanted) break;
                /* The second of two bunks may be a trunk. */
                const next = k > 0 && draw.bool(0.3) ? pickFrom(draw, along) ?? id : id;
                if (!set(at, next)) break;
                runs.push(at);
            }
        }

        /* 5. And on the floor. */
        const about = joined(theme.floor, left.floor, forsaken ? 0.6 : 0.4);
        const strewn = Math.round(inside.length * (STREWN.small + (STREWN.large - STREWN.small) * share));
        const spots = draw.shuffle(free);
        for (let k = 0, done = 0, rugs = 0; k < spots.length && done < strewn; k++) {
            const drawn = pickFrom(draw, about);
            const id = drawn && !room.natural ? NOT_IN_MASONRY[drawn] ?? drawn : drawn;
            /* A web hangs in a corner, and a prop stands between two walls. */
            if (!id || (id === 'webs' && !inCorner(spots[k], isRock)) || (id === 'props' && walls(spots[k]) > 0 && !between(spots[k], isRock)) || (id === 'rug' && (walls(spots[k]) > 0 || rugs > 0))) continue;
            if (!put(spots[k].x, spots[k].y, id)) continue;
            done++;
            if (id === 'rug') rugs++;
        }

        /* 6. Something to find, where there was nothing at all. */
        const holds = inside.some(at => cells[at.y][at.x].placementType && cells[at.y][at.x].placementType !== 'trap');
        if (!holds && room.kind !== 'lair' && draw.bool(SOMETHING_TO_FIND)) {
            const spot = draw.shuffle(free).find(at => bare(at.x, at.y) && walls(at) <= 1);
            if (spot) cells[spot.y][spot.x] = { ...cells[spot.y][spot.x], placementType: draw.bool() ? 'lore_fragment' : 'random_item_spot' };
        }
    });

    /* ---- The passages ---- */
    const draw = rng.derive('passages');
    const cut = alongPassages(floor.origin, false), rough = alongPassages(floor.origin, true);
    const bareRock = (x: number, y: number): boolean => FOUR_WAYS.some(way => cellAt(x + way.x, y + way.y)?.type === 'rock');
    cells.forEach((row, y) => row.forEach((_, x) => {
        if (inRoom[y][x] || isRock(x, y) || !draw.derive(`${x},${y}`).bool(ALONG_PASSAGES)) return;
        const id = pickFrom(draw.derive(`what:${x},${y}`), bareRock(x, y) ? rough : cut);
        if (!id || (id === 'props' && !between({ x, y }, isRock)) || (id === 'webs' && !inCorner({ x, y }, isRock))) return;
        put(x, y, id);
    }));
    /* Rails down a straight piece of a mine, where it is level: a cart does not stand on a slope. */
    const even = (x: number, y: number): boolean => !heights
        || FOUR_WAYS.every(way => isRock(x + way.x, y + way.y) || heights[y + way.y][x + way.x] === heights[y][x]);
    if (floor.origin.id === 'mine') railsAlong(cells, draw.derive('rails'), (x, y) => !inRoom[y]?.[x] && bare(x, y) && even(x, y), (x, y) => between({ x, y }, isRock));

    /* Stairs and graves stand on the floor of their room: they brought slabs and a patch of grass with them. */
    cells.forEach((row, y) => row.forEach((cell, x) => {
        if ((!WAY.test(cell.type) && cell.type !== 'grave') || cell.properties?.under) return;
        const under = RING.map(way => cellAt(x + way.x, y + way.y)).map(one => (one?.walkable ? floorUnder(one.type) : undefined)).find(one => one !== undefined);
        if (under) row[x] = { ...cell, properties: { ...cell.properties, under } };
    }));
};

/** What a drawing put into the middle of a room to say what that is about. */
const SAYS_IT = new Set<CellType>(['altar', 'statue', 'hearth', 'machine']);

/** Whether two walls meet at a cell. */
const inCorner = (at: Position, isRock: (x: number, y: number) => boolean): boolean =>
    FOUR_WAYS.some((way, k) => isRock(at.x + way.x, at.y + way.y) && isRock(at.x + FOUR_WAYS[(k + 1) % 4].x, at.y + FOUR_WAYS[(k + 1) % 4].y));

/** Whether a cell lies in a passage one cell wide: rock on both sides, and none ahead. */
const between = (at: Position, isRock: (x: number, y: number) => boolean): boolean =>
    (isRock(at.x - 1, at.y) && isRock(at.x + 1, at.y) && !isRock(at.x, at.y - 1) && !isRock(at.x, at.y + 1))
    || (isRock(at.x, at.y - 1) && isRock(at.x, at.y + 1) && !isRock(at.x - 1, at.y) && !isRock(at.x + 1, at.y));

const RAILS_FROM = 4;
const railsAlong = (cells: RoomCell[][], draw: Rng, free: (x: number, y: number) => boolean, straight: (x: number, y: number) => boolean): void => {
    const lay = (run: Position[], label: string): void => {
        if (run.length < RAILS_FROM || !draw.derive(label).bool(0.6)) return;
        run.forEach(at => { cells[at.y][at.x] = { ...cells[at.y][at.x], type: 'rail', walkable: true }; });
        if (draw.derive(`cart:${label}`).bool(0.5)) {
            const end = run[run.length - 1];
            cells[end.y][end.x] = { ...cells[end.y][end.x], type: 'minecart', walkable: true };
        }
    };
    const height = cells.length, width = cells[0]?.length ?? 0;
    for (const down of [false, true]) {
        for (let a = 0; a < (down ? width : height); a++) {
            let run: Position[] = [];
            for (let b = 0; b <= (down ? height : width); b++) {
                const at = down ? { x: a, y: b } : { x: b, y: a };
                if (b < (down ? height : width) && free(at.x, at.y) && straight(at.x, at.y)) { run.push(at); continue; }
                lay(run, `${down}:${a}:${b}`);
                run = [];
            }
        }
    }
};
