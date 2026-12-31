/**
 * The second layout of a dungeon's floors: ground that goes up and down (`Levels.ts`), and rooms with
 * something in them (`Dressing.ts`). It is laid over a finished floor, so most of what is asked here is what it
 * may *not* do: move a wall, a door, a stair or a chest, or cut anything off.
 */

import { buildDungeonInstance, DUNGEON_LAYOUT } from '../../DungeonGeneration';
import { FITTINGS, fitted, FittingId, themeFor, THEMES } from '../Fittings';
import { climbable, groundOf, STAIR_CELLS } from '../../../utils/Relief';
import { refreshConnections } from '../../../utils/MapEntry';
import { fittingPictureAt } from '../../../utils/FittingPictures';
import { createRng } from '../../../../../shared/utils/Rng';
import { CELL_TYPES, Room, RoomCell } from '../../../../room-editor/types/Room';
import { Biome } from '../../../../world/types/Biome';

const LANDS = [Biome.Grassland, Biome.Mountains, Biome.Swamp, Biome.Tundra, Biome.Desert];
const dungeon = (seed: number, layout?: number | ((id: string) => number | undefined)) => buildDungeonInstance({
    rng: createRng(seed).derive('dungeon'), locationId: `loc_dungeon_${seed}`, name: 'The Pit',
    difficulty: 1 + seed % 12, biome: LANDS[seed % LANDS.length], ...(layout === undefined ? {} : { layout })
});
const SEEDS = Array.from({ length: 14 }, (_, i) => i + 1);
const pairs = SEEDS.map(seed => ({ seed, was: dungeon(seed, 1), now: dungeon(seed) }));
const floors = pairs.flatMap(({ was, now }) => was.rooms.map((room, k) => ({ was: room, now: now.rooms[k] })));

/** Faults are gathered and asked about once: a floor has five thousand cells. */
const none: string[] = [];
const each = (room: Room, visit: (cell: RoomCell, x: number, y: number) => void): void =>
    room.cells.forEach((row, y) => row.forEach((cell, x) => visit(cell, x, y)));
const ROCK = new Set(['wall', 'rock', 'masonry', 'warped']);
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** What one gets to from the way in, and whether a chest is something to walk around, as in the live world. */
const reached = (room: Room, chestsStand: boolean): Set<string> => {
    const ground = groundOf(room.cells, room.heights);
    let start = '';
    each(room, (cell, x, y) => { if (!start && (cell.type === 'exit' || cell.type === 'stairs_up')) start = `${x},${y}`; });
    const seen = new Set([start]);
    const queue = [start];
    for (const key of queue) {
        const [x, y] = key.split(',').map(Number);
        SIDES.forEach(([dx, dy]) => {
            const next = room.cells[y + dy]?.[x + dx];
            const id = `${x + dx},${y + dy}`;
            if (!next?.walkable || seen.has(id) || !climbable(ground, { x, y }, { x: x + dx, y: y + dy })) return;
            seen.add(id);
            if (!chestsStand || next.placementType !== 'treasure_chest') queue.push(id);
        });
    }
    return seen;
};

describe('the second layout of a dungeon', () => {
    it('keeps every wall, door, way and marker where it was, and the floors and what joins them', () => {
        pairs.forEach(({ was, now }) => {
            expect(now.instances.map(one => one.id)).toEqual(was.instances.map(one => one.id));
            expect(now.instances.map(one => one.connections)).toEqual(was.instances.map(one => one.connections));
        });
        const moved: string[] = [];
        floors.forEach(({ was, now }) => each(was, (cell, x, y) => {
            const then = now.cells[y][x];
            const same = (!ROCK.has(cell.type) && !/door|stairs|exit|tunnel|elevator/.test(cell.type)) || then.type === cell.type;
            const marked = !cell.placementType || (then.placementType === cell.placementType && then.walkable === cell.walkable);
            if (!same || !marked || (!cell.walkable && then.walkable)) moved.push(`${now.id} ${x},${y}: ${cell.type} is ${then.type}`);
        }));
        expect(moved).toEqual(none);
    });

    /* A stair one cannot get to is a dungeon that ends there. */
    it('cuts nothing off, over the ledges or past the furniture, on foot or around a chest', () => {
        floors.forEach(({ was, now }) => [false, true].forEach(chestsStand => {
            const before = reached(was, chestsStand), after = reached(now, chestsStand);
            before.forEach(key => {
                const [x, y] = key.split(',').map(Number);
                if (now.cells[y][x].walkable && !after.has(key)) throw new Error(`${now.id}: ${key} is cut off (${now.cells[y][x].type})`);
            });
        }));
    });

    it('leaves the ground before every door and stair free', () => {
        const shut: string[] = [];
        floors.forEach(({ was, now }) => each(was, (cell, x, y) => {
            if (!/door|stairs|exit/.test(cell.type)) return;
            SIDES.forEach(([dx, dy]) => {
                if (was.cells[y + dy]?.[x + dx]?.walkable && !now.cells[y + dy][x + dx].walkable) shut.push(`${now.id} ${x},${y}`);
            });
        }));
        expect(shut).toEqual(none);
    });

    it('goes up and down a little: on nearly every floor, and never by more than a flight or two', () => {
        const hilly = floors.filter(({ now }) => now.heights);
        expect(hilly.length).toBeGreaterThan(floors.length * 0.9);
        expect(Math.max(...hilly.map(({ now }) => Math.max(...now.heights!.map(row => Math.max(...row.map(Math.abs))))))).toBeLessThanOrEqual(6);
        const stairs = floors.reduce((sum, { now }) => sum + now.cells.flat().filter(cell => STAIR_CELLS.has(cell.type)).length, 0);
        expect(stairs).toBeGreaterThan(floors.length);
        /* No maze of stairs. */
        expect(stairs).toBeLessThan(floors.length * 9);
    });

    /* Two cells of a doorway at different heights, or a chest on a slope, would show at once in the live world. */
    it('keeps doors and the ways between floors level with the ground beside them', () => {
        const uneven: string[] = [];
        floors.forEach(({ now }) => each(now, (cell, x, y) => {
            if (!now.heights || !/door|stairs|exit|elevator|tunnel/.test(cell.type)) return;
            SIDES.forEach(([dx, dy]) => {
                if (now.cells[y + dy]?.[x + dx]?.walkable && Math.abs(now.heights![y + dy][x + dx] - now.heights![y][x]) > 1) uneven.push(`${now.id} ${x},${y}`);
            });
        }));
        expect(uneven).toEqual(none);
    });

    /* Measured over 200 dungeons: 45 rooms in 100 had nothing standing or lying in them. Now 1 in 100. */
    it('puts more into the rooms than their drawings had', () => {
        const things = (room: Room): number => room.cells.flat()
            .filter(cell => (!cell.walkable && !ROCK.has(cell.type)) || typeof cell.properties?.look === 'string').length;
        const before = floors.reduce((sum, { was }) => sum + things(was), 0);
        const after = floors.reduce((sum, { now }) => sum + things(now), 0);
        expect(after).toBeGreaterThan(before * 1.4);
        /* And finds stay rare: a few more, no flood. */
        const finds = (room: Room): number => room.cells.flat()
            .filter(cell => /random_item_spot|lore_fragment|treasure_chest/.test(cell.placementType ?? '')).length;
        const more = floors.reduce((sum, { was, now }) => sum + finds(now) - finds(was), 0);
        expect(more).toBeGreaterThan(0);
        expect(more).toBeLessThan(floors.length * 2);
    });

    it('is the same every time', () => {
        const seed = [...pairs].sort((a, b) => a.now.rooms.length - b.now.rooms.length)[0].seed;
        const told = (room: Room): string => JSON.stringify([room.cells, room.heights]);
        expect(dungeon(seed).rooms.map(told)).toEqual(pairs[seed - 1].now.rooms.map(told));
    });
});

describe('a floor somebody has been on', () => {
    it('is drawn as it was first made, and those below it by the newest', () => {
        const seed = [...pairs].sort((a, b) => a.now.rooms.length - b.now.rooms.length).find(({ now }) => now.rooms.length > 1)!.seed;
        const mixed = dungeon(seed, id => (id === `dungeon_loc_dungeon_${seed}` ? 1 : undefined));
        const { was, now } = pairs[seed - 1];
        expect(mixed.rooms[0].cells).toEqual(was.rooms[0].cells);
        expect(mixed.rooms[0].heights).toBeUndefined();
        expect(mixed.rooms[1].cells).toEqual(now.rooms[1].cells);
        expect(mixed.instances.map(one => one.layout)).toEqual([1, ...mixed.instances.slice(1).map(() => DUNGEON_LAYOUT)]);
    });

    /* A save from before says nothing: from the load on it does, or the next load would draw that floor anew. */
    it('is told by its map from then on', () => {
        const { was } = pairs[0];
        const saved = was.instances.map(({ layout: _layout, ...rest }) => { void _layout; return rest; });
        expect(refreshConnections(saved, was.instances).map(one => one.layout)).toEqual(was.instances.map(() => 1));
        expect(refreshConnections(was.instances, was.instances)).toBe(was.instances);
    });
});

describe('what the rooms of a dungeon can have in them', () => {
    it('blocks where the cell says so, and is a floor with something on it otherwise', () => {
        (Object.keys(FITTINGS) as FittingId[]).forEach(id => {
            const { type, look, title } = FITTINGS[id] as { type?: keyof typeof CELL_TYPES; look?: string; title?: string };
            if (type) expect(CELL_TYPES[type].walkable).toBe(false);
            /* What only the live world has a word for says in words what it is. */
            else expect(look && title).toBeTruthy();
            const cell = fitted({ type: 'silt', walkable: true }, id);
            expect(cell.walkable).toBe(!type);
            if (!type) expect(cell.type).toBe('silt');
        });
    });

    /* The flat map has to show what is walked over, or the room looks as empty there as before. */
    it('is drawn on the flat map where its cell has no picture of its own', () => {
        (Object.keys(FITTINGS) as FittingId[]).filter(id => !(FITTINGS[id] as { type?: string }).type).forEach(id =>
            expect(fittingPictureAt(fitted({ type: 'floor', walkable: true }, id))).toMatch(/^url\(/));
        expect(fittingPictureAt({ properties: { look: 'meadow' } })).toBeNull();
        expect(fittingPictureAt(null)).toBeNull();
    });

    it('fits what the room is', () => {
        expect(themeFor({ part: 'barracks', family: 'chamber', need: 'sleep', natural: false })).toBe('sleep');
        expect(themeFor({ part: 'throne_room', family: 'chamber', need: 'leadership', natural: false })).toBe('leader');
        expect(themeFor({ part: 'cavern', family: 'hollow', need: 'shelter', natural: true })).toBe('cave');
        /* A hollow that was faced with stone later has no stalagmites in it. */
        expect(themeFor({ part: 'cavern', family: 'hollow', need: 'shelter', natural: false })).toBe('living');
        expect(themeFor({ part: 'hall', family: 'chamber', need: 'shelter', natural: false, ruined: true })).toBe('ruin');
        Object.values(THEMES).forEach(theme => {
            expect(Object.keys(theme.walls).length).toBeGreaterThanOrEqual(4);
            expect(Object.keys(theme.floor).length).toBeGreaterThanOrEqual(3);
        });
    });
});
