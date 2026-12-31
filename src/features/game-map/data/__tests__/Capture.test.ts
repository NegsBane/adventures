/**
 * Waking in the gaol, and still being able to see it.
 *
 * The charter's firmest rule is that a wipe is capture rather than a game over: the party
 * wakes in a cell, keeps every piece of gear, and walks out. That promise depends on the
 * escape map actually being on screen.
 */

import {
    buildPrisonInstance,
    buildGaol,
    buildAllPrisonRooms,
    prisonRoomById,
    prisonExits,
    prisonEntry,
    GAOL_SKETCHES,
    PRISON_WIDTH,
    PRISON_HEIGHT,
    GAOLER_RACES,
    GAOL_WAKES_TITLE
} from '../PrisonMaps';
import { buildEncounter, rebuildEncounterRoom, isEncounterInstance } from '../WildernessMaps';
import { buildMapGrid } from '../../utils/MapGrid';
import { spawnHostiles } from '../../utils/Spawning';
import { placePartyOnMap, findEntryCell } from '../../utils/MapEntry';
import { getReachableCells } from '../../utils/Movement';
import { Biome } from '../../../world/types/Biome';
import { Room, Position } from '../../../room-editor/types/Room';
import { createRng } from '../../../../shared/utils/Rng';
import { MapInstance } from '../../../world/types/World';

const gaol = () => buildPrisonInstance({
    rng: createRng('gaol'),
    worldPosition: { x: 4, y: -2 }
});

const withTemplate = (instance: MapInstance) => {
    const id = instance.rooms[0].roomTemplateId;
    return buildMapGrid(instance, new Map([[id, prisonRoomById(id)!]]));
};

/** The gaol a given instance is actually in — there are three of them now. */
const roomOf = (instance: MapInstance) => prisonRoomById(instance.rooms[0].roomTemplateId)!;

/**
 * The reported bug, reduced to its mechanism.
 *
 * A generated map has two halves in different places (ADR-004): the `MapInstance` is saved
 * with the session, the `Room` template is derived and lives only in React state. Anything
 * that rebuilds state from storage — a reload, a hot reload, a remount — brings back the
 * instance without the template, and `buildMapGrid` drops a room it cannot resolve. The
 * bounds then collapse to a single cell, every lookup returns null, and the renderer paints
 * one void tile over the whole panel. A black rectangle where the gaol should be.
 */
describe('a map with no template', () => {
    it('collapses to nothing, which is what draws as black', () => {
        const grid = buildMapGrid(gaol().instance, new Map());

        expect(grid.bounds()).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
        expect(grid.cellAt(prisonEntry(roomOf(gaol().instance)))).toBeNull();
    });

    it('is a real map as soon as the template is there', () => {
        const grid = withTemplate(gaol().instance);

        expect(grid.bounds()).toEqual({
            minX: 0, minY: 0, maxX: PRISON_WIDTH - 1, maxY: PRISON_HEIGHT - 1
        });
        expect(grid.cellAt(prisonEntry(roomOf(gaol().instance)))).not.toBeNull();
    });
});

/**
 * Every gaol is a place, and every place is escapable.
 *
 * There were three structural promises in `PrisonMaps` and only one of them was checked.
 * The unchecked ones were both false: **both guards in the shipped gaol stood in rooms
 * nothing could reach**, eighteen of its open cells walled off — so *guards are avoidable*
 * held only because the guards were unreachable, and every escape was uncontested. The old
 * test asked whether an exit could be walked to, it could, and nothing asked about anything
 * else on the map.
 *
 * So these walk every sketch and assert every marker, which is the shape the fault had.
 */
describe('the gaols', () => {
    const roomsById = new Map(buildAllPrisonRooms().map(room => [room.id, room]));

    const gridFor = (room: Room) => {
        const base = gaol().instance;
        return buildMapGrid(
            { ...base, rooms: [{ ...base.rooms[0], roomTemplateId: room.id }] },
            roomsById
        );
    };

    const reachedFrom = (room: Room, from: Position) =>
        new Set(getReachableCells(gridFor(room), from, 10_000)
            .map(cell => `${cell.position.x},${cell.position.y}`));

    const markersIn = (room: Room, placement: string): Position[] =>
        room.cells.flatMap((row, y) => row
            .map((cell, x) => ({ cell, position: { x, y } }))
            .filter(entry => entry.cell.placementType === placement)
            .map(entry => entry.position));

    it('offers more than one, so a capture is not a corridor you have memorised', () => {
        expect(GAOL_SKETCHES.length).toBeGreaterThan(1);
        expect(new Set(GAOL_SKETCHES.map(one => one.id)).size).toBe(GAOL_SKETCHES.length);
    });

    /** The party wakes here, at the one moment they are least inclined to explore. */
    it('draws every one of them at a size that fits a screen', () => {
        buildAllPrisonRooms().forEach(room => {
            expect(room.dimensions).toEqual({ width: PRISON_WIDTH, height: PRISON_HEIGHT });
            expect(room.cells).toHaveLength(PRISON_HEIGHT);
            room.cells.forEach(row => expect(row).toHaveLength(PRISON_WIDTH));
        });
    });

    it('wakes the party somewhere, in every one of them', () => {
        buildAllPrisonRooms().forEach(room => {
            const entry = prisonEntry(room);
            expect(room.cells[entry.y][entry.x]).toMatchObject({ type: 'floor', walkable: true });
            expect(findEntryCell(room)).toEqual(entry);
        });
    });

    /**
     * Charter: a capture must never brick a run — and never *merely probably* not brick one.
     * The route out passes through nothing locked, so escaping never waits on a contest.
     */
    it('always has a way out that can be walked to without opening anything', () => {
        buildAllPrisonRooms().forEach(room => {
            const reached = reachedFrom(room, prisonEntry(room));
            const exits = prisonExits(room);

            expect(exits.length).toBeGreaterThan(0);
            expect(exits.some(exit => reached.has(`${exit.x},${exit.y}`))).toBe(true);
        });
    });

    /**
     * The promise that was false. A gaoler in a sealed room is not an avoidable guard, it is
     * no guard at all.
     */
    it('puts every guard somewhere the party could actually meet them', () => {
        buildAllPrisonRooms().forEach(room => {
            const guards = markersIn(room, 'spawn_point');
            expect(guards.length).toBeGreaterThan(0);

            const reached = reachedFrom(room, prisonEntry(room));
            guards.forEach(guard =>
                expect(reached.has(`${guard.x},${guard.y}`)).toBe(true));
        });
    });

    /** And they stand off the way out, which is what makes sneaking past a real choice. */
    it('keeps them off the threshold of the exit', () => {
        buildAllPrisonRooms().forEach(room => {
            markersIn(room, 'spawn_point').forEach(guard => {
                prisonExits(room).forEach(exit => {
                    const distance = Math.abs(guard.x - exit.x) + Math.abs(guard.y - exit.y);
                    expect(distance).toBeGreaterThan(2);
                });
            });
        });
    });

    describe('what is behind a lock', () => {
        const locked = (room: Room) => markersIn(room, 'locked_door');

        it('is a lock, in every gaol', () => {
            buildAllPrisonRooms().forEach(room =>
                expect(locked(room).length).toBeGreaterThan(0));
        });

        it('names a circuit and a difficulty, or it is not a lock at all', () => {
            buildAllPrisonRooms().forEach(room => {
                locked(room).forEach(at => {
                    const cell = room.cells[at.y][at.x];
                    expect(typeof cell.properties?.lock).toBe('number');
                    expect(typeof cell.properties?.circuit).toBe('string');
                });
            });
        });

        /** No two doors share one, or picking here would open there. */
        it('gives no two of them the same circuit', () => {
            const circuits = buildAllPrisonRooms().flatMap(room =>
                locked(room).map(at => room.cells[at.y][at.x].properties?.circuit));

            expect(new Set(circuits).size).toBe(circuits.length);
        });

        /**
         * A lock guards something, or it is a door that wastes a contest — and it never
         * guards the way out, which is the other half of the escapability promise.
         */
        it('shuts something away, and never the exit', () => {
            buildAllPrisonRooms().forEach(room => {
                const free = reachedFrom(room, prisonEntry(room));
                const open = room.cells.flat().filter(cell => cell.walkable).length;

                expect(free.size).toBeLessThan(open);
                prisonExits(room).forEach(exit =>
                    expect(free.has(`${exit.x},${exit.y}`)).toBe(true));
            });
        });
    });

    it('points its instance at whichever one it built', () => {
        const { room, instance } = gaol();

        expect(instance.rooms[0].roomTemplateId).toBe(room.id);
        expect(roomsById.has(room.id)).toBe(true);
    });

    /**
     * ADR-004: the instance is saved and the template is derived, so a reload mid-escape has
     * to rebuild *the gaol the party is standing in* rather than a gaol.
     */
    it('is recoverable from nothing but the id on the instance', () => {
        GAOL_SKETCHES.forEach(sketch => {
            const room = buildGaol(sketch);
            const again = prisonRoomById(room.id);

            expect(again).not.toBeNull();
            expect(again!.cells).toEqual(room.cells);
        });
    });

    it('builds the same gaol twice from the same capture', () => {
        const where = { x: 4, y: -2 };
        const once = buildPrisonInstance({ rng: createRng('gaol'), worldPosition: where });
        const twice = buildPrisonInstance({ rng: createRng('gaol'), worldPosition: where });

        expect(twice.room.id).toBe(once.room.id);
    });

    it('does not always build the same one', () => {
        const seen = new Set(Array.from({ length: 30 }, (_, at) =>
            buildPrisonInstance({
                rng: createRng(`capture-${at}`), worldPosition: { x: 0, y: 0 }
            }).room.id));

        expect(seen.size).toBeGreaterThan(1);
    });

    /**
     * Where the party actually stands when they wake.
     *
     * `recoverFromDefeat` used to step a fixed 2×n block out from the entry cell, which
     * walks straight into the cell block's south wall — in a party of five or six the last
     * two were placed *inside* masonry, unable to move and hidden under the wall tile. It
     * goes through `placePartyOnMap` now, like every other map.
     */
    describe('waking up', () => {
        const wake = (size: number, room: Room) => {
            const base = gaol().instance;
            const instance = {
                ...base,
                rooms: [{ ...base.rooms[0], roomTemplateId: room.id }]
            };
            const ids = Array.from({ length: size }, (_, at) => `member_${at}`);

            return { placed: placePartyOnMap(instance, roomsById, ids), ids };
        };

        it('gives everyone a cell to stand on, in every gaol and at every party size', () => {
            buildAllPrisonRooms().forEach(room => {
                for (let size = 1; size <= 6; size++) {
                    const { placed, ids } = wake(size, room);
                    expect(placed.entities.filter(one => one.faction === 'party'))
                        .toHaveLength(ids.length);
                }
            });
        });

        it('never buries anybody in a wall', () => {
            buildAllPrisonRooms().forEach(room => {
                for (let size = 1; size <= 6; size++) {
                    wake(size, room).placed.entities
                        .filter(entity => entity.faction === 'party')
                        .forEach(entity => {
                            expect(room.cells[entity.position.y][entity.position.x].walkable)
                                .toBe(true);
                        });
                }
            });
        });

        it('never stacks two of them on one cell', () => {
            buildAllPrisonRooms().forEach(room => {
                const keys = wake(6, room).placed.entities
                    .map(one => `${one.position.x},${one.position.y}`);
                expect(new Set(keys).size).toBe(keys.length);
            });
        });

        it('wakes them together, near the cell rather than across the gaol', () => {
            buildAllPrisonRooms().forEach(room => {
                const entry = prisonEntry(room);

                wake(4, room).placed.entities
                    .filter(entity => entity.faction === 'party')
                    .forEach(entity => {
                        const distance = Math.abs(entity.position.x - entry.x)
                            + Math.abs(entity.position.y - entry.y);
                        expect(distance).toBeLessThanOrEqual(6);
                    });
            });
        });

        /**
         * Every member wakes on ground that connects to a way out.
         *
         * Measured against the terrain, with nobody standing on it. Occupancy is checked
         * separately above and is not the same question: six people packed into a cell
         * block do box each other in for an instant, and they move one at a time. What must
         * never happen is somebody waking somewhere the gaol does not lead out of.
         */
        it('wakes everyone on ground that leads to the way out', () => {
            buildAllPrisonRooms().forEach(room => {
                const exits = prisonExits(room).map(exit => `${exit.x},${exit.y}`);

                wake(6, room).placed.entities
                    .filter(entity => entity.faction === 'party')
                    .forEach(entity => {
                        const reached = reachedFrom(room, entity.position);
                        expect(exits.some(exit => reached.has(exit))).toBe(true);
                    });
            });
        });
    });
});

/**
 * The same gap, on the other map that is not a location.
 *
 * An ambush happens on the open road, so there is no `WorldLocation` to regenerate it from
 * — but everything needed is already on the instance.
 */
describe('rebuildEncounterRoom', () => {
    const ambush = (seed = 'amb', biome = Biome.Forest) =>
        buildEncounter({
            biome,
            rng: createRng(seed),
            memberIds: ['hero'],
            worldPosition: { x: 7, y: -3 },
            difficulty: 2
        });

    it('reproduces the battlefield exactly', () => {
        const { room, instance } = ambush();
        const rebuilt = rebuildEncounterRoom(instance);

        expect(rebuilt).not.toBeNull();
        expect(rebuilt!.id).toBe(room.id);
        expect(rebuilt!.cells.map(r => r.map(c => c.type)))
            .toEqual(room.cells.map(r => r.map(c => c.type)));
    });

    it('does it for every biome', () => {
        Object.values(Biome).forEach(biome => {
            const { room, instance } = ambush(`b-${biome}`, biome);
            expect(rebuildEncounterRoom(instance)?.id).toBe(room.id);
        });
    });

    it('makes the map real again rather than void', () => {
        const { instance } = ambush();
        const rebuilt = rebuildEncounterRoom(instance)!;
        const grid = buildMapGrid(instance, new Map([[rebuilt.id, rebuilt]]));

        expect(grid.bounds().maxX).toBeGreaterThan(0);
        instance.entities.forEach(entity =>
            expect(grid.cellAt(entity.position)).not.toBeNull());
    });

    /**
     * A *different* battlefield under the party's feet mid-fight — walls where there were
     * none — would be worse than a black screen, so a mismatch refuses rather than guesses.
     */
    it('refuses rather than substituting a different map', () => {
        const { instance } = ambush();
        const tampered: MapInstance = { ...instance, seed: instance.seed + 1 };
        expect(rebuildEncounterRoom(tampered)).toBeNull();
    });

    it('has nothing to say about a map that is not an ambush', () => {
        expect(rebuildEncounterRoom(gaol().instance)).toBeNull();
    });

    it('tells the two apart', () => {
        expect(isEncounterInstance(ambush().instance)).toBe(true);
        expect(isEncounterInstance(gaol().instance)).toBe(false);
    });
});

/*
 * A gaol is kept by gaolers.
 *
 * Its guards came from the ordinary spawner, which draws any race: a playtest woke twice beside a
 * Grave Moss and an Insect Swarm, and the swarm took the party to two health on the way out.
 */
describe('who keeps the gaol', () => {
    it('only ever posts a gaoler, in every gaol', () => {
        GAOL_SKETCHES.forEach((sketch, at) => {
            const room = buildGaol(sketch);
            const instance: MapInstance = {
                id: `gaol_${at}`, locationId: 'gaol', name: room.name, level: 0, seed: at,
                rooms: [{
                    instanceId: 'r0', roomTemplateId: room.id, origin: { x: 0, y: 0 },
                    exploredCells: [], consumedPlacements: []
                }],
                connections: [], entities: []
            };
            for (let draw = 0; draw < 10; draw++) {
                const spawn = spawnHostiles({
                    instance, templates: new Map([[room.id, room]]), rng: createRng(`guards-${at}-${draw}`), difficulty: 2
                });
                spawn.monsters.forEach(guard => expect(GAOLER_RACES).toContain(guard.race.id));
            }
        });
    });
});

describe('the cell a party wakes in', () => {
    /* It had a stair in it, barred above: in three dimensions five steps in the middle of the cell that led nowhere. */
    it('has no stair that leads nowhere, in any gaol', () => {
        buildAllPrisonRooms().forEach(room =>
            expect(room.cells.flat().filter(cell => /stairs|hatch/.test(cell.type))).toEqual([]));
    });

    it('says what it is, and that the way out is the exit', () => {
        buildAllPrisonRooms().forEach(room => {
            const at = prisonEntry(room);
            expect(room.cells[at.y][at.x].properties?.title).toBe(GAOL_WAKES_TITLE);
        });
        expect(GAOL_WAKES_TITLE).toMatch(/cell/);
        expect(GAOL_WAKES_TITLE).toMatch(/exit/);
    });

    /* Whoever opens their eyes there sees it: bars before them, and straw on the floor. */
    it('is a cell to look at: a gate of bars, and straw within two steps', () => {
        buildAllPrisonRooms().forEach(room => {
            const at = prisonEntry(room);
            const near = room.cells.flatMap((row, y) => row.filter((_, x) => Math.max(Math.abs(x - at.x), Math.abs(y - at.y)) <= 2));
            expect(near.some(cell => cell.type === 'gate')).toBe(true);
            expect(near.some(cell => cell.properties?.look === 'straw_mats')).toBe(true);
        });
    });
});
