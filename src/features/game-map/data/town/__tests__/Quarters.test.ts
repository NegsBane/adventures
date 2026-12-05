/**
 * A settlement that is more than one map.
 *
 * Step 8 of `docs/Town-Generation-Plan.md`, and the step that changes what a settlement *is* to
 * the rest of the game. The five bullets under its **Verification** heading are here.
 *
 * The thing worth stating first, because everything else follows from it: a city is split for
 * *rendering only*. The plot stream, the pressure model, the guarantee and the upgrades all run
 * over the whole settlement exactly as they do for a hamlet, and then the result is cut into maps.
 * A city has one temple, not one per quarter.
 */

import {
    generateCityLevel, buildCityInstance, quartersFor, BUILT_IN_LIBRARY
} from '../../CityGeneration';
import { RENDERABLE_POPULATION, MAX_TOWN_WIDTH, MAX_TOWN_HEIGHT } from '../../TownSizes';
import { ESSENTIAL_SERVICES, servicesOwed } from '../Pressure';
import { buildMapGrid } from '../../../utils/MapGrid';
import { getReachableCells } from '../../../utils/Movement';
import { findConnectionAt, traverseConnection, MapInstance } from '../../../../world/types/World';
import { createRng } from '../../../../../shared/utils/Rng';
import { Room } from '../../../../room-editor/types/Room';

const CITY = 10_000;

const settlement = (seed: string, population = CITY) => buildCityInstance({
    rng: createRng(seed), name: 'Ashford', difficulty: 10, population, locationId: `loc_${seed}`
});

const quartersOfTown = (seed: string, population = CITY) => {
    const first = generateCityLevel({
        rng: createRng(seed), name: 'x', difficulty: 10, population, quarter: 0
    });

    return Array.from({ length: first.quarters }, (_, quarter) => generateCityLevel({
        rng: createRng(seed), name: 'x', difficulty: 10, population, quarter
    }));
};

const gridFor = (room: Room) => buildMapGrid({
    id: 'i', locationId: 'l', name: room.name, level: 1, seed: 1,
    rooms: [{
        instanceId: 'r', roomTemplateId: room.id,
        origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: []
    }],
    connections: [], entities: []
} as MapInstance, new Map([[room.id, room]]));

describe('how many maps a settlement needs', () => {
    it('gives anything that fits on one map exactly one', () => {
        expect(quartersFor(1)).toBe(1);
        expect(quartersFor(RENDERABLE_POPULATION)).toBe(1);
    });

    it('splits a settlement that does not fit', () => {
        expect(quartersFor(RENDERABLE_POPULATION * 3)).toBeGreaterThan(1);
        expect(quartersFor(30_000)).toBeGreaterThan(quartersFor(5_000));
    });

    /** The bullet that matters most for everything built before Step 8. */
    it('still builds a town as a single map, unchanged', () => {
        const town = generateCityLevel({
            rng: createRng('one'), name: 'x', difficulty: 8, population: 900
        });

        expect(town.quarters).toBe(1);
        expect(town.quarter).toBe(0);
        expect(settlement('one', 900).rooms).toHaveLength(1);
    });
});

describe('a city cut into quarters', () => {
    it('builds a map for every quarter', () => {
        const city = settlement('c0');

        expect(city.rooms.length).toBeGreaterThan(1);
        expect(city.instances).toHaveLength(city.rooms.length);
        expect(new Set(city.rooms.map(room => room.id)).size).toBe(city.rooms.length);
    });

    /**
     * Every quarter is a map the game can draw.
     *
     * This is the whole reason for splitting, and the first attempt got it exactly backwards:
     * quarters were angular wedges, and the bounding box of a sixty-degree wedge of a city is
     * very nearly the bounding box of the city. Splitting made the maps *bigger*. Tiles cannot
     * do that, because a tile's bounding box is its area.
     */
    it('keeps every quarter inside the ceiling a map has', () => {
        ['c1', 'c2', 'c3'].forEach(seed => {
            settlement(seed).rooms.forEach(room => {
                expect({
                    seed,
                    size: `${room.dimensions.width}x${room.dimensions.height}`,
                    within: room.dimensions.width <= MAX_TOWN_WIDTH
                        && room.dimensions.height <= MAX_TOWN_HEIGHT
                }).toEqual({
                    seed,
                    size: `${room.dimensions.width}x${room.dimensions.height}`,
                    within: true
                });
            });
        });
    });

    it('is internally connected, every quarter', () => {
        quartersOfTown('c4').forEach(map => {
            const walkable = map.room.cells.flat().filter(cell => cell.walkable).length;
            const reached = getReachableCells(gridFor(map.room), map.entry, 80_000).length + 1;

            expect({ quarter: map.quarter, reached, walkable })
                .toEqual({ quarter: map.quarter, reached: walkable, walkable });
        });
    });

    it('gives every quarter something built on it', () => {
        quartersOfTown('c5').forEach(map => {
            expect({ quarter: map.quarter, built: map.parts.length > 0 })
                .toEqual({ quarter: map.quarter, built: true });
        });
    });
});

describe('walking between them', () => {
    it('joins every quarter to the rest of the settlement', () => {
        const city = settlement('w0');

        city.instances.forEach((instance, at) => {
            expect({ quarter: at, links: instance.connections.length > 0 })
                .toEqual({ quarter: at, links: true });
        });
    });

    /** The party can reach every quarter from the one it arrived in. */
    it('can be walked end to end from the quarter you arrive in', () => {
        const city = settlement('w1');
        const byRoom = new Map(city.instances.map(instance =>
            [instance.rooms[0].roomTemplateId, instance]));

        const seen = new Set<string>([city.instances[0].rooms[0].roomTemplateId]);
        const queue = [city.instances[0]];

        while (queue.length > 0) {
            const here = queue.pop()!;
            const roomId = here.rooms[0].roomTemplateId;

            here.connections.forEach(connection => {
                const far = connection.fromRoomId === roomId
                    ? connection.toRoomId
                    : connection.fromRoomId;

                if (seen.has(far)) return;
                seen.add(far);
                const next = byRoom.get(far);
                if (next) queue.push(next);
            });
        }

        expect(seen.size).toBe(city.instances.length);
    });

    /**
     * Both ends of a street are ground somebody can stand on.
     *
     * A connection whose far side is a wall is a door into rock — the party steps through and is
     * stuck, or worse, is placed outside the map.
     */
    it('puts both ends of every street on walkable ground', () => {
        const city = settlement('w2');
        const rooms = new Map(city.rooms.map(room => [room.id, room]));

        city.instances.forEach(instance => instance.connections.forEach(connection => {
            [[connection.fromRoomId, connection.fromCell],
             [connection.toRoomId, connection.toCell]].forEach(([id, cell]) => {
                const room = rooms.get(id as string);
                const at = cell as { x: number; y: number };
                const here = room?.cells[at.y]?.[at.x];

                expect({ id, at, walkable: here?.walkable === true })
                    .toEqual({ id, at, walkable: true });
            });
        }));
    });

    it('resolves the far side of a street from either end', () => {
        const city = settlement('w3');
        const connection = city.instances[0].connections[0];
        expect(connection).toBeDefined();

        const there = traverseConnection(connection, connection.fromRoomId, connection.fromCell);
        expect(there.roomId).toBe(connection.toRoomId);

        const back = traverseConnection(connection, connection.toRoomId, connection.toCell);
        expect(back.roomId).toBe(connection.fromRoomId);
    });

    it('is found by standing on it', () => {
        const city = settlement('w4');
        const instance = city.instances[0];
        const connection = instance.connections[0];

        expect(findConnectionAt(
            instance.connections, connection.fromRoomId, connection.fromCell
        )).toEqual(connection);
    });

    it('calls a street between quarters what it is', () => {
        settlement('w5').instances[0].connections.forEach(connection => {
            expect(connection.kind).toBe('district');
        });
    });
});

describe('the settlement is one place, not several towns', () => {
    /**
     * A city has one temple, not one per quarter.
     *
     * The split is for rendering. Everything that decides *what* a settlement contains runs over
     * the whole of it — which is why the promise below is kept across the quarters rather than in
     * each of them.
     */
    it('keeps its promise to the player across its quarters', () => {
        ['s0', 's1', 's2'].forEach(seed => {
            const ids = new Set(quartersOfTown(seed).flatMap(
                map => map.parts.map(placed => placed.part.id)));

            servicesOwed(CITY).forEach(service => {
                const kept = ESSENTIAL_SERVICES[service].providers.some(id => ids.has(id));
                expect({ seed, service, kept }).toEqual({ seed, service, kept: true });
            });
        });
    });

    it('never builds two of something unique, however many maps it has', () => {
        const tally = new Map<string, number>();

        quartersOfTown('s3').forEach(map => map.parts.forEach(placed => {
            if (!placed.part.unique) return;
            tally.set(placed.part.id, (tally.get(placed.part.id) ?? 0) + 1);
        }));

        tally.forEach((count, id) => expect({ id, count }).toEqual({ id, count: 1 }));
    });

    it('puts the square and the nucleus in the core and nowhere else', () => {
        const maps = quartersOfTown('s4');
        const hearts = maps.filter(map => map.parts.some(placed => placed.nucleus));

        expect(hearts).toHaveLength(1);
        expect(hearts[0].quarter).toBe(0);
    });

    it('reports the same map of tiles from every quarter', () => {
        const maps = quartersOfTown('s5');
        maps.forEach(map => expect(map.tiles).toEqual(maps[0].tiles));
    });

    it('is reproducible from a seed', () => {
        const shape = () => settlement('s6').rooms.map(room =>
            `${room.id}:${room.dimensions.width}x${room.dimensions.height}`);

        expect(shape()).toEqual(shape());
    });

    it('builds from the library it is given', () => {
        expect(BUILT_IN_LIBRARY.size).toBeGreaterThan(0);
        expect(settlement('s7').rooms.length).toBeGreaterThan(1);
    });
});
