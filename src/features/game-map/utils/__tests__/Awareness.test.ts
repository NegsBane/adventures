import { hasLineOfSight, visibleOpponents, isAwareOfParty, isEngaged, combatantsFor, SIGHT_RANGE } from '../Awareness';
import { buildMapGrid } from '../MapGrid';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { MapInstance, MapEntity } from '../../../world/types/World';

const SIZE = 24;

/**
 * Two rooms either side of a solid wall, joined by nothing. Cells are floor unless the
 * column is the dividing wall at x = 12.
 */
const dividedRoom = (): Room => ({
    id: 'room',
    name: 'Divided',
    description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x): RoomCell => {
            const onWall = x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1 || x === 12;
            return onWall
                ? { type: 'wall', walkable: false }
                : { type: 'floor', walkable: true };
        })
    ),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 1
});

const entity = (
    id: string,
    faction: MapEntity['faction'],
    x: number,
    y: number,
    incapacitated = false
): MapEntity => ({
    id, characterId: `c_${id}`, position: { x, y }, roomInstanceId: 'ri', faction, incapacitated });

const gridWith = (entities: MapEntity[]) => {
    const instance: MapInstance = {
        id: 'm', locationId: 'loc', name: 'Divided', level: 1, seed: 1,
        rooms: [{
            instanceId: 'ri', roomTemplateId: 'room',
            origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: []
        }],
        connections: [],
        entities
    };
    return buildMapGrid(instance, new Map([['room', dividedRoom()]]));
};

describe('hasLineOfSight', () => {
    const grid = gridWith([]);

    it('sees a cell it is standing on', () => {
        expect(hasLineOfSight(grid, { x: 5, y: 5 }, { x: 5, y: 5 })).toBe(true);
    });

    it('sees straight down an open room', () => {
        expect(hasLineOfSight(grid, { x: 2, y: 5 }, { x: 8, y: 5 })).toBe(true);
    });

    it('sees diagonally across open floor', () => {
        expect(hasLineOfSight(grid, { x: 2, y: 2 }, { x: 7, y: 7 })).toBe(true);
    });

    /** The whole point: a wall partitions a level into rooms without any room metadata. */
    it('cannot see through a wall', () => {
        expect(hasLineOfSight(grid, { x: 8, y: 5 }, { x: 16, y: 5 }, 20)).toBe(false);
    });

    it('cannot see past its range, even down an open corridor', () => {
        expect(hasLineOfSight(grid, { x: 1, y: 1 }, { x: 11, y: 1 }, 4)).toBe(false);
        expect(hasLineOfSight(grid, { x: 1, y: 1 }, { x: 4, y: 1 }, 4)).toBe(true);
    });

    it('is symmetric', () => {
        const a = { x: 3, y: 4 };
        const b = { x: 9, y: 8 };
        expect(hasLineOfSight(grid, a, b)).toBe(hasLineOfSight(grid, b, a));
    });

    it('terminates for any pair of cells, walls or not', () => {
        for (let x = 1; x < SIZE - 1; x += 3) {
            for (let y = 1; y < SIZE - 1; y += 3) {
                expect(() => hasLineOfSight(grid, { x: 1, y: 1 }, { x, y }, 40)).not.toThrow();
            }
        }
    });

    /*
     * From play: a hero at (1,3) shot a boss at (2,1) round a wall at (2,2), and the boss
     * never noticed. The walk one way passes (1,2), the other way (2,2).
     */
    it('is the same both ways when a wall sits on only one of the stepped lines', () => {
        const walls = new Set(['2,2']);
        const corner = { isWalkable: (cell: { x: number; y: number }) => !walls.has(`${cell.x},${cell.y}`) };
        const hero = { x: 1, y: 3 };
        const boss = { x: 2, y: 1 };

        expect(hasLineOfSight(corner as never, hero, boss)).toBe(true);
        expect(hasLineOfSight(corner as never, boss, hero)).toBe(true);
    });

    it('is symmetric for every pair of cells round a scatter of walls', () => {
        const walls = new Set(['2,2', '4,1', '3,5', '6,3', '5,6', '1,4']);
        const scatter = { isWalkable: (cell: { x: number; y: number }) => !walls.has(`${cell.x},${cell.y}`) };
        for (let ax = 0; ax < 8; ax++) for (let ay = 0; ay < 8; ay++) {
            for (let bx = 0; bx < 8; bx++) for (let by = 0; by < 8; by++) {
                const a = { x: ax, y: ay };
                const b = { x: bx, y: by };
                expect(hasLineOfSight(scatter as never, a, b)).toBe(hasLineOfSight(scatter as never, b, a));
            }
        }
    });
});

describe('visibleOpponents', () => {
    it('finds an enemy in the same room', () => {
        const monster = entity('m', 'hostile', 4, 4);
        const hero = entity('h', 'party', 7, 4);
        const grid = gridWith([monster, hero]);

        expect(visibleOpponents(monster, [monster, hero], grid).map(e => e.id)).toEqual(['h']);
    });

    it('ignores an enemy behind a wall', () => {
        const monster = entity('m', 'hostile', 4, 4);
        const hero = entity('h', 'party', 18, 4);
        const grid = gridWith([monster, hero]);

        expect(visibleOpponents(monster, [monster, hero], grid, 40)).toEqual([]);
    });

    it('ignores its own side', () => {
        const monster = entity('m', 'hostile', 4, 4);
        const other = entity('m2', 'hostile', 5, 4);
        const grid = gridWith([monster, other]);

        expect(visibleOpponents(monster, [monster, other], grid)).toEqual([]);
    });

    /** No reason to cross a level for someone already on the floor. */
    it('ignores a downed opponent', () => {
        const monster = entity('m', 'hostile', 4, 4);
        const downed = entity('h', 'party', 6, 4, true);
        const grid = gridWith([monster, downed]);

        expect(visibleOpponents(monster, [monster, downed], grid)).toEqual([]);
    });
});

describe('isAwareOfParty', () => {
    it('is true when a party member is in sight', () => {
        const monster = entity('m', 'hostile', 4, 4);
        const hero = entity('h', 'party', 6, 6);
        expect(isAwareOfParty(monster, [monster, hero], gridWith([monster, hero]))).toBe(true);
    });

    it('is false across the dividing wall', () => {
        const monster = entity('m', 'hostile', 4, 4);
        const hero = entity('h', 'party', 20, 4);
        expect(isAwareOfParty(monster, [monster, hero], gridWith([monster, hero]), 40)).toBe(false);
    });

    it('is false for a party far beyond sight', () => {
        const monster = entity('m', 'hostile', 1, 1);
        const hero = entity('h', 'party', 1, 1 + SIGHT_RANGE + 4);
        expect(isAwareOfParty(monster, [monster, hero], gridWith([monster, hero]))).toBe(false);
    });
});

describe('isEngaged', () => {
    it('is false when nothing has reached the party', () => {
        expect(isEngaged([entity('h', 'party', 2, 2), entity('m', 'hostile', 9, 9)])).toBe(false);
    });

    it('is true once a hostile is adjacent', () => {
        expect(isEngaged([entity('h', 'party', 2, 2), entity('m', 'hostile', 3, 2)])).toBe(true);
    });

    it('counts a diagonal as adjacent', () => {
        expect(isEngaged([entity('h', 'party', 2, 2), entity('m', 'hostile', 3, 3)])).toBe(true);
    });

    it('ignores a downed hostile lying next to the party', () => {
        expect(isEngaged([entity('h', 'party', 2, 2), entity('m', 'hostile', 3, 2, true)])).toBe(false);
    });

    it('ignores a downed party member a hostile is standing over', () => {
        expect(isEngaged([entity('h', 'party', 2, 2, true), entity('m', 'hostile', 3, 2)])).toBe(false);
    });

    it('is false with nobody on the map', () => {
        expect(isEngaged([])).toBe(false);
    });
});

describe('combatantsFor', () => {
    it('takes the party and whatever living has seen them, never the dead', () => {
        const hero = entity('h', 'party', 6, 6);
        const living = entity('m', 'hostile', 4, 4);
        const corpse = entity('d', 'hostile', 5, 4, true);
        const all = [hero, living, corpse];
        expect(combatantsFor(all, gridWith(all)).map(one => one.id)).toEqual(['h', 'm']);
    });
});
