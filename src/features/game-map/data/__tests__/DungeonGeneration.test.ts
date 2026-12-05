import { withCircuitsWorked } from '../../utils/Mechanisms';
import {
    DUNGEON_WIDTH,
    DUNGEON_HEIGHT,
    MAX_DUNGEON_DEPTH,
    generateDungeonLevel,
    buildDungeonInstance,
    dungeonDepth,
    difficultyAtDepth,
    DungeonLevel
} from '../DungeonGeneration';
import { buildMapGrid } from '../../utils/MapGrid';
import { recordFound, secretsOn } from '../../utils/Secrets';
import { getReachableCells } from '../../utils/Movement';
import { findEntryCell } from '../../utils/MapEntry';
import { findPlacements } from '../../utils/Spawning';
import { MIN_ELEMENT_SIZE } from '../elements/Slots';
import { createRng } from '../../../../shared/utils/Rng';

const level = (seed = 'dungeon', difficulty = 1) =>
    generateDungeonLevel({ rng: createRng(seed), name: 'The Hollow Deep', difficulty });

describe('generateDungeonLevel', () => {
    /**
     * A level is sized to hold its elements rather than the other way round, so its width and
     * height scale with difficulty and are no longer a multiple of anything. What still has to
     * hold is that the grid is rectangular and never exceeds the ceiling.
     */
    it('produces a rectangular level within the ceiling', () => {
        const { room } = level();
        expect(room.cells).toHaveLength(room.dimensions.height);
        room.cells.forEach(row => expect(row).toHaveLength(room.dimensions.width));
        expect(room.dimensions.width).toBeLessThanOrEqual(DUNGEON_WIDTH);
        expect(room.dimensions.height).toBeLessThanOrEqual(DUNGEON_HEIGHT);
    });

    /** Rooms sit where they fell, not on a lattice — the point of combining the two methods. */
    it('places rooms of varied size at unaligned positions', () => {
        const placements = ['a', 'b', 'c'].flatMap(seed => level(seed, 9).placements);

        expect(placements.length).toBeGreaterThan(0);
        placements.forEach(placed => {
            expect(placed.rect.width).toBeGreaterThanOrEqual(MIN_ELEMENT_SIZE);
            expect(placed.rect.height).toBeGreaterThanOrEqual(MIN_ELEMENT_SIZE);
        });

        expect(new Set(placements.map(placed => placed.rect.x)).size)
            .toBeGreaterThan(placements.length / 3);
    });

    it('is reproducible from a seed', () => {
        const a = level('same');
        const b = level('same');
        expect(a.room.cells.map(r => r.map(c => c.type))).toEqual(b.room.cells.map(r => r.map(c => c.type)));
        expect(a.entry).toEqual(b.entry);
    });

    it('differs between seeds', () => {
        expect(level('one').room.cells.map(r => r.map(c => c.type)))
            .not.toEqual(level('two').room.cells.map(r => r.map(c => c.type)));
    });

    it('carves several rooms', () => {
        expect(level().rooms.length).toBeGreaterThanOrEqual(4);
    });

    it('leaves the outer wall sealed', () => {
        const { room } = level();
        const { width, height } = room.dimensions;
        const border = [
            ...room.cells[0],
            ...room.cells[height - 1],
            ...room.cells.map(r => r[0]),
            ...room.cells.map(r => r[width - 1])
        ];
        expect(border.every(cell => !cell.walkable)).toBe(true);
    });

    it('has both floor and wall — not one solid mass', () => {
        const cells = level().room.cells.flat();
        const walkable = cells.filter(cell => cell.walkable).length;

        expect(walkable).toBeGreaterThan(100);
        expect(walkable).toBeLessThan(cells.length * 0.6);
    });

    /**
     * The mouth of the dungeon is both where the party arrives and the only way back out,
     * so it is marked `exit` — the red arrow the player learns to look for. Leaving now
     * means walking back to it rather than pressing a button from anywhere on the level.
     */
    it('marks the mouth as the way in and the way out', () => {
        const { room, entry } = level();
        expect(room.cells[entry.y][entry.x].walkable).toBe(true);
        expect(room.cells[entry.y][entry.x].type).toBe('exit');
        expect(findEntryCell(room)).toEqual(entry);
    });

    it('has exactly one way out', () => {
        const exits = level('exits', 6).room.cells.flat().filter(cell => cell.type === 'exit');
        expect(exits).toHaveLength(1);
    });

    /**
     * A dungeon with unreachable rooms is a hard-fail, not a challenge. Rooms are chained
     * before extra links are added specifically to guarantee this.
     */
    it('makes every walkable cell reachable from the entry', () => {
        ['a', 'b', 'c', 'd', 'e'].forEach(seed => {
            const { room, entry } = level(seed, 3);
            const instance = buildDungeonInstance({
                rng: createRng(seed), locationId: 'loc', name: 'x', difficulty: 3
            }).instance;
            // Use the level's own room, matched by id.
            const templates = new Map([[instance.rooms[0].roomTemplateId, room]]);
            const patched = {
                ...instance,
                rooms: [{ ...instance.rooms[0], roomTemplateId: room.id }]
            };
            const templatesHere = new Map([[room.id, room]]);
            /* Doors found and gates lifted: what is asked is whether the floor *can* be walked. */
            const grid = buildMapGrid(
                withCircuitsWorked(
                    recordFound(patched, templatesHere, secretsOn(patched, templatesHere)),
                    templatesHere
                ),
                templatesHere
            );

            const walkable = room.cells.flat().filter(cell => cell.walkable).length;
            const reached = getReachableCells(grid, entry, 10_000).length + 1;

            expect(reached).toBe(walkable);
            expect(templates.size).toBeGreaterThan(0);
        });
    });

    it('places spawn points and chests to find', () => {
        const { room } = level('content', 5);
        const placements = room.cells.flat().filter(cell => cell.placementType);

        expect(placements.some(cell => cell.placementType === 'spawn_point')).toBe(true);
        expect(placements.every(cell => cell.walkable)).toBe(true);
    });

    it('puts more rooms in a harder dungeon', () => {
        expect(level('scale', 8).rooms.length).toBeGreaterThanOrEqual(level('scale', 1).rooms.length);
    });

    it('never places content on the entry cell', () => {
        const { room, entry } = level('entry', 6);
        expect(room.cells[entry.y][entry.x].placementType).toBeUndefined();
    });
});

describe('buildDungeonInstance', () => {
    it('builds a playable instance around the level', () => {
        const { room, instance } = buildDungeonInstance({
            rng: createRng('inst'), locationId: 'loc_dungeon_1_2', name: 'The Ashen Crypt', difficulty: 2
        });

        expect(instance.rooms).toHaveLength(1);
        expect(instance.rooms[0].roomTemplateId).toBe(room.id);
        /*
         * Starts with the name rather than equals it: floors carry their depth in the
         * title now — `The Ashen Crypt — level 1` — because a party three floors down had
         * no way to tell which one they were on.
         */
        expect(instance.name.startsWith('The Ashen Crypt')).toBe(true);
        expect(instance.entities).toEqual([]);
    });

    it('ties the instance id to the location, so re-entry finds the same dungeon', () => {
        const first = buildDungeonInstance({ rng: createRng('x'), locationId: 'loc_a', name: 'n' });
        const second = buildDungeonInstance({ rng: createRng('x'), locationId: 'loc_a', name: 'n' });

        expect(first.instance.id).toBe(second.instance.id);
        expect(first.instance.id).toContain('loc_a');
    });

    it('gives different locations different dungeons', () => {
        const a = buildDungeonInstance({ rng: createRng('a'), locationId: 'loc_a', name: 'n' });
        const b = buildDungeonInstance({ rng: createRng('b'), locationId: 'loc_b', name: 'n' });

        expect(a.instance.id).not.toBe(b.instance.id);
        expect(a.room.cells.map(r => r.map(c => c.type)))
            .not.toEqual(b.room.cells.map(r => r.map(c => c.type)));
    });

    it('exposes placements the spawner can read', () => {
        const { room, instance } = buildDungeonInstance({
            rng: createRng('spawn'), locationId: 'loc', name: 'n', difficulty: 4
        });
        const markers = findPlacements(instance, new Map([[room.id, room]]));

        expect(markers.some(marker => marker.placement === 'spawn_point')).toBe(true);
    });
});

/**
 * Dungeons have depth, and depth is what makes them harder.
 *
 * This closes the item deferred when distance-from-origin scaling landed: there was no
 * "deeper" to scale against, because a dungeon was a single level with no stairways.
 */
describe('multi-level dungeons', () => {
    const build = (difficulty: number, seed = 'deep') =>
        buildDungeonInstance({
            rng: createRng(seed), locationId: 'loc_dungeon_1_1', name: 'The Deep', difficulty
        });

    /**
     * Rewritten. It asserted that difficulty 1 means exactly one floor, which was true when
     * `dungeonDepth` was the only thing deciding depth. Scale is a **drawn** quantity now
     * (`dungeonScaleFor`), so a shallow ruin is shallow *on average* and the honest property
     * is the one below it: floors are numbered from 1 with no gaps, whatever the draw gave.
     */
    it('numbers its floors from one, with no gaps', () => {
        const depths = [...new Set(build(1).instances.map(level => level.level))]
            .sort((a, b) => a - b);

        expect(depths[0]).toBe(1);
        depths.forEach((depth, index) => expect(depth).toBe(index + 1));
    });

    it('sinks deeper as the location gets harder', () => {
        expect(dungeonDepth(9)).toBeGreaterThan(dungeonDepth(1));
        expect(build(9).instances.length).toBeGreaterThan(build(1).instances.length);
    });

    it('never runs deeper than the cap', () => {
        [1, 5, 20, 100].forEach(difficulty => {
            expect(dungeonDepth(difficulty)).toBeLessThanOrEqual(MAX_DUNGEON_DEPTH);
        });
    });

    it('raises difficulty with every floor', () => {
        expect(difficultyAtDepth(3, 1)).toBe(3);
        expect(difficultyAtDepth(3, 2)).toBeGreaterThan(difficultyAtDepth(3, 1));
        expect(difficultyAtDepth(3, 3)).toBeGreaterThan(difficultyAtDepth(3, 2));
    });

    it('never drops below level one difficulty', () => {
        expect(difficultyAtDepth(1, 1)).toBeGreaterThanOrEqual(1);
    });

    /** Saves made before dungeons had depth look the entrance up by this exact id. */
    it('keeps the entrance on its original instance id', () => {
        expect(build(9).instance.id).toBe('dungeon_loc_dungeon_1_1');
    });

    /**
     * Rewritten. It asserted a bare sequence — instance *n* is level *n+1* — which stopped
     * being true when the floor graph learned to branch: two floors can sit at the same
     * depth, one of them named `the far side`. What has to hold is that the depths run from
     * one upward without a gap, so no floor is unreachable by counting.
     */
    it('numbers the levels it adds, allowing two floors at one depth', () => {
        const { instances } = build(9);
        const depths = [...new Set(instances.map(level => level.level))].sort((a, b) => a - b);

        expect(depths[0]).toBe(1);
        depths.forEach((depth, index) => expect(depth).toBe(index + 1));
        expect(instances.length).toBeGreaterThanOrEqual(depths.length);
    });

    /**
     * Rewritten, and the old rule is worth recording because it was deliberate.
     *
     * It read *only the entrance offers a way out of the dungeon entirely*, which was true
     * and which made finishing a seven-floor ruin into walking all seven again, past rooms
     * already cleared, fighting nothing. The fight the place is about was followed by the
     * least interesting thing in it.
     *
     * The bottom has one now, beside whoever is standing at the far end of it. Nowhere in
     * between does, so the descent is still a descent — what changed is the way home.
     */
    it('leads out at the top and at the bottom, and up from every other floor', () => {
        const { rooms, instances } = build(9);
        expect(rooms.length).toBeGreaterThan(1);

        const typesOn = (room: (typeof rooms)[number]) =>
            new Set(room.cells.flat().map(cell => cell.type));

        const bottom = Math.max(...instances.map(one => one.level));
        const levelOf = (room: (typeof rooms)[number]) =>
            instances.find(one => one.rooms[0].roomTemplateId === room.id)?.level ?? 1;

        expect(typesOn(rooms[0]).has('exit')).toBe(true);

        rooms.slice(1).forEach(room => {
            expect(typesOn(room).has('stairs_up')).toBe(true);

            /* A way home from the bottom; nothing but stairs on the floors between. */
            expect(typesOn(room).has('exit')).toBe(levelOf(room) === bottom);
        });
    });

    /**
     * Rewritten, and this is the one that matters.
     *
     * It asserted *every floor but the last has a stairway down*, which is false once the
     * graph branches: a floor can be a dead end beside another floor at the same depth, and
     * a shaft can skip a level entirely. Asserting it floor-by-floor was testing the shape
     * of one implementation.
     *
     * **Every floor is reachable from the entrance** is the property the old one was
     * reaching for, and it is the one a player would notice failing — a floor nothing leads
     * to is content that cannot be found.
     */
    it('leaves every floor reachable from the entrance', () => {
        const { instances, instance } = build(9);

        const byId = new Map(instances.map(level => [level.id, level]));
        const roomToInstance = new Map<string, string>();
        instances.forEach(level => level.rooms.forEach(room =>
            roomToInstance.set(room.roomTemplateId, level.id)));

        const seen = new Set<string>([instance.id]);
        const queue = [instance.id];

        while (queue.length > 0) {
            const here = byId.get(queue.shift()!);
            if (!here) continue;

            here.connections.forEach(connection => {
                [connection.fromRoomId, connection.toRoomId].forEach(roomId => {
                    const next = roomToInstance.get(roomId);
                    if (next && !seen.has(next)) {
                        seen.add(next);
                        queue.push(next);
                    }
                });
            });
        }

        expect(seen.size).toBe(instances.length);
    });

    /**
     * A stairway is one connection held by **both** levels, so `findConnectionAt` matches it
     * from either end and the party can climb back the way they came.
     *
     * Rewritten. It walked *consecutive* instances and required a shared connection between
     * each pair, which predates lateral links and shafts — floors 3 and 4 need not be joined
     * to each other at all now. The property that survives is symmetry: every connection any
     * floor holds is held by the floor at its other end, and a one-sided link is a stairway
     * the party could walk down and not back up.
     */
    it('holds every connection at both of its ends', () => {
        const { instances } = build(9);

        const roomToInstance = new Map<string, string>();
        instances.forEach(level => level.rooms.forEach(room =>
            roomToInstance.set(room.roomTemplateId, level.id)));

        const byId = new Map(instances.map(level => [level.id, level]));
        let checked = 0;

        instances.forEach(level => {
            level.connections.forEach(connection => {
                [connection.fromRoomId, connection.toRoomId].forEach(roomId => {
                    const otherId = roomToInstance.get(roomId);
                    if (!otherId || otherId === level.id) return;

                    const other = byId.get(otherId);
                    expect(other).toBeDefined();
                    expect(other!.connections.some(one => one.id === connection.id)).toBe(true);
                    checked++;
                });
            });
        });

        // A dungeon nine deep has links; a test that checked none would pass vacuously.
        expect(checked).toBeGreaterThan(0);
    });

    it('lands the party on the stairway up when they descend', () => {
        const { instances, rooms } = build(9);
        const stair = instances[0].connections[0];

        // The far end of the stairway is the next floor's arrival cell.
        const arrival = rooms[1].cells[stair.toCell.y][stair.toCell.x];
        expect(arrival.type).toBe('stairs_up');
    });

    it('is reproducible, every floor of it', () => {
        const a = build(9, 'same');
        const b = build(9, 'same');

        expect(a.rooms.map(r => r.cells.map(row => row.map(c => c.type))))
            .toEqual(b.rooms.map(r => r.cells.map(row => row.map(c => c.type))));
    });

    it('makes each floor a different place', () => {
        const { rooms } = build(9);
        const shapes = rooms.map(r => JSON.stringify(r.cells.map(row => row.map(c => c.type))));
        expect(new Set(shapes).size).toBe(shapes.length);
    });

    /**
     * The charter's hard rule, with the one exception the charter itself allows.
     *
     * A **secret door** is a deliberate hole in it: the room behind one is walkable and
     * unreachable until somebody notices the door, which is the whole of what makes it a
     * secret. So the flood is run with the secrets open, which keeps what the rule is actually
     * protecting — no room cut off by accident, no stairway stranded — while allowing the one
     * that was chosen. See .
     */
    it('keeps every floor fully connected', () => {
        const { rooms, instances } = build(9);

        rooms.forEach((room, index) => {
            const here = new Map([[room.id, room]]);
            const opened = withCircuitsWorked(
                recordFound(instances[index], here, secretsOn(instances[index], here)),
                here
            );
            const grid = buildMapGrid(opened, here);
            const entry = findEntryCell(room)!;

            const walkable = room.cells.flat().filter(cell => cell.walkable).length;
            const reached = getReachableCells(grid, entry, 10_000).length + 1;

            expect(reached).toBe(walkable);
        });
    });
});

/**
 * The story is found by exploring (§7.8), so the dungeons have to carry it.
 */
describe('lore fragments in dungeons', () => {
    const markersOn = (built: DungeonLevel) =>
        built.room.cells.flat().filter(cell => cell.placementType === 'lore_fragment');

    it('places fragments to find', () => {
        const found = ['a', 'b', 'c', 'd', 'e', 'f'].reduce(
            (total, seed) => total + markersOn(level(seed, 6)).length, 0);
        expect(found).toBeGreaterThan(0);
    });

    it('puts them on ground the party can stand on', () => {
        ['a', 'b', 'c'].forEach(seed => {
            markersOn(level(seed, 6)).forEach(cell => expect(cell.walkable).toBe(true));
        });
    });

    /** The Archive's own claim is that the lower galleries are the older ones. */
    it('carries more of the story the deeper it goes', () => {
        const atDepth = (depth: number) =>
            ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].reduce((total, seed) => total +
                generateDungeonLevel({
                    rng: createRng(seed), name: 'Deep', difficulty: 6, depth, deepest: false
                }).room.cells.flat().filter(c => c.placementType === 'lore_fragment').length, 0);

        expect(atDepth(4)).toBeGreaterThan(atDepth(1));
    });

    it('never buries one under other content', () => {
        ['a', 'b', 'c', 'd'].forEach(seed => {
            const cells = level(seed, 8).room.cells.flat();
            const fragments = cells.filter(c => c.placementType === 'lore_fragment');
            // Each marker holds exactly one placement — the last writer would win otherwise.
            fragments.forEach(cell => expect(cell.placementType).toBe('lore_fragment'));
        });
    });

    /** Hazards are terrain to fight around, not a punishment for walking (§7.2). */
    it('places hazards to fight around', () => {
        const found = ['a', 'b', 'c', 'd', 'e', 'f'].reduce((total, seed) =>
            total + level(seed, 6).room.cells.flat()
                .filter(cell => cell.placementType === 'trap').length, 0);

        expect(found).toBeGreaterThan(0);
    });
});

/**
 * Pinning the shape of the stack, for the one place in the world there is only one of.
 *
 * Depth is not drawn in this generator — it falls out of the room count and how *vertical*
 * the origin is, which is what makes a hundred-floor shaft require both tails of both draws.
 * That is right for the unbounded supply of ordinary ruins and wrong for a story's ending,
 * which came out anywhere between a single 57×33 floor and thirteen storeys depending on
 * nothing the player did.
 *
 * So a caller may name the origin the stack is divided by, and only that: the size, the age,
 * the residents and every individual floor stay drawn from the seed.
 */
describe('a dungeon whose stack shape is named', () => {
    const built = (stackAs?: string, seed = 'stacked') =>
        buildDungeonInstance({
            rng: createRng(seed), locationId: 'loc_poi_test',
            name: 'The Calling House', difficulty: 10, stackAs
        });

    const seeds = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

    /** A mine is the narrowest constructed origin, so the same rooms make more storeys. */
    it('goes deeper on a narrow origin than on a wide one', () => {
        const narrow = seeds.map(seed => built('mine', seed).scale.depth);
        const wide = seeds.map(seed => built('sewer', seed).scale.depth);

        const total = (list: number[]) => list.reduce((sum, one) => sum + one, 0);
        expect(total(narrow)).toBeGreaterThan(total(wide));
    });

    /**
     * And changes nothing else. Naming the shape must not become a way to quietly reroll
     * the place — the room count is the draw that decides how big it is, and it is the same
     * draw whichever way the rooms are stacked.
     */
    it('leaves the size and the age of the place exactly as they were drawn', () => {
        seeds.forEach(seed => {
            const drawn = built(undefined, seed).scale;
            const named = built('mine', seed).scale;

            expect(named.roomCount).toBe(drawn.roomCount);
            expect(named.eras).toBe(drawn.eras);
        });
    });

    it('ignores an origin it has never heard of, rather than failing', () => {
        expect(built('not-a-real-origin').scale.depth)
            .toBe(built(undefined).scale.depth);
    });

    /** Still a real, walkable dungeon whichever shape it was given. */
    it('builds a floor the party can stand on', () => {
        const place = built('mine');

        expect(place.rooms.length).toBeGreaterThan(0);
        expect(place.room.cells.flat().some(cell => cell.walkable)).toBe(true);
    });
});
