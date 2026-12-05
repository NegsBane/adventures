import { buildMapGrid } from '../MapGrid';
import {
    MOVEMENT,
    getMovementBudget,
    getReachableCells,
    findPath,
    isAdjacent,
    manhattanDistance,
    stepDistance,
    canStepTo
} from '../Movement';
import { Room, RoomCell, CellType } from '../../../room-editor/types/Room';
import { MapInstance } from '../../../world/types/World';
import { makeCharacter, makeItem } from '../../../../test/characterFactory';

/**
 * Builds a room from an ASCII sketch: '#' wall, '.' floor, '+' door.
 * Far easier to read than nested cell arrays.
 */
const roomFromSketch = (id: string, sketch: string[]): Room => {
    const cells: RoomCell[][] = sketch.map(row =>
        [...row].map(char => {
            const type: CellType = char === '#' ? 'wall' : char === '+' ? 'door' : 'floor';
            return { type, walkable: char !== '#' };
        })
    );
    return {
        id,
        name: id,
        description: '',
        dimensions: { width: sketch[0].length, height: sketch.length },
        cells,
        createdAt: new Date(),
        updatedAt: new Date()
    };
};

const OPEN_ROOM = roomFromSketch('room_a', [
    '#####',
    '#...#',
    '#...#',
    '#...#',
    '#####'
]);

const WALLED_ROOM = roomFromSketch('room_w', [
    '#####',
    '#.#.#',
    '#.#.#',
    '#.#.#',
    '#####'
]);

const instanceWith = (templateId: string, entities: MapInstance['entities'] = []): MapInstance => ({
    id: 'map_1',
    locationId: 'loc_1',
    name: 'Test Map',
    level: 0,
    seed: 1,
    rooms: [{
        instanceId: 'ri_1',
        roomTemplateId: templateId,
        origin: { x: 0, y: 0 },
        exploredCells: [],
        consumedPlacements: []
    }],
    connections: [],
    entities
});

const gridFor = (room: Room, entities: MapInstance['entities'] = []) =>
    buildMapGrid(instanceWith(room.id, entities), new Map([[room.id, room]]));

describe('MapGrid', () => {
    it('resolves cells and walkability in map space', () => {
        const grid = gridFor(OPEN_ROOM);

        expect(grid.cellAt({ x: 1, y: 1 })?.type).toBe('floor');
        expect(grid.isWalkable({ x: 1, y: 1 })).toBe(true);
        expect(grid.isWalkable({ x: 0, y: 0 })).toBe(false);
    });

    it('returns null outside every placed room', () => {
        const grid = gridFor(OPEN_ROOM);
        expect(grid.cellAt({ x: 99, y: 99 })).toBeNull();
        expect(grid.isWalkable({ x: 99, y: 99 })).toBe(false);
    });

    it('applies the room origin offset', () => {
        const instance = instanceWith(OPEN_ROOM.id);
        instance.rooms[0].origin = { x: 10, y: 20 };
        const grid = buildMapGrid(instance, new Map([[OPEN_ROOM.id, OPEN_ROOM]]));

        expect(grid.isWalkable({ x: 11, y: 21 })).toBe(true);
        expect(grid.isWalkable({ x: 1, y: 1 })).toBe(false);
    });

    it('ignores rooms whose template is missing rather than throwing', () => {
        const grid = buildMapGrid(instanceWith('nonexistent'), new Map());
        expect(grid.cellAt({ x: 1, y: 1 })).toBeNull();
        expect(grid.bounds()).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
    });

    it('reports bounds covering the placed rooms', () => {
        expect(gridFor(OPEN_ROOM).bounds()).toEqual({ minX: 0, minY: 0, maxX: 4, maxY: 4 });
    });

    describe('occupancy', () => {
        const occupant = {
            id: 'e1', characterId: 'c1', position: { x: 2, y: 2 },
            roomInstanceId: 'ri_1', faction: 'hostile' as const
        };

        it('treats a living entity as blocking', () => {
            const grid = gridFor(OPEN_ROOM, [occupant]);
            expect(grid.entityAt({ x: 2, y: 2 })?.id).toBe('e1');
            expect(grid.isEnterable({ x: 2, y: 2 })).toBe(false);
        });

        it('lets an entity re-enter its own cell', () => {
            const grid = gridFor(OPEN_ROOM, [occupant]);
            expect(grid.isEnterable({ x: 2, y: 2 }, 'e1')).toBe(true);
        });

        it('does not let a downed entity block movement', () => {
            const grid = gridFor(OPEN_ROOM, [{ ...occupant, incapacitated: true }]);
            expect(grid.entityAt({ x: 2, y: 2 })).toBeNull();
            expect(grid.isEnterable({ x: 2, y: 2 })).toBe(true);
        });
    });
});

describe('getMovementBudget', () => {
    it('uses race.speed when unencumbered', () => {
        const character = makeCharacter();            // human, speed 6
        expect(getMovementBudget(character, [])).toBe(6);
    });

    it('reduces speed under a heavy load', () => {
        // strength 2 -> capacity 80 + 10 = 90; 70 lbs is over the 70% light threshold
        const character = makeCharacter({
            attributes: { strength: 2 },
            inventoryItems: [{ itemId: 'load', quantity: 1 }]
        });
        expect(getMovementBudget(character, [makeItem('load', 70)]))
            .toBe(6 - MOVEMENT.HEAVY_LOAD_SPEED_PENALTY);
    });

    it('reduces speed further when overburdened', () => {
        const character = makeCharacter({
            attributes: { strength: 2 },
            inventoryItems: [{ itemId: 'load', quantity: 1 }]
        });
        expect(getMovementBudget(character, [makeItem('load', 200)]))
            .toBe(6 - MOVEMENT.OVERBURDENED_SPEED_PENALTY);
    });

    // ADR-001: encumbrance modifies, never prevents.
    it('never drops below the minimum speed', () => {
        const slow = makeCharacter({
            attributes: { strength: 10 },
            inventoryItems: [{ itemId: 'load', quantity: 1 }]
        });
        slow.race = { ...slow.race, speed: 1 };
        expect(getMovementBudget(slow, [makeItem('load', 500)])).toBe(MOVEMENT.MIN_SPEED);
    });
});

describe('getReachableCells', () => {
    it('finds only cells within the budget', () => {
        const reachable = getReachableCells(gridFor(OPEN_ROOM), { x: 1, y: 1 }, 1);
        // Diagonals included: from a corner of the 3x3 floor that is E, S and SE.
        expect(reachable.map(r => r.position).sort((a, b) => a.x - b.x || a.y - b.y))
            .toEqual([{ x: 1, y: 2 }, { x: 2, y: 1 }, { x: 2, y: 2 }]);
    });

    it('reaches the whole open room with enough budget', () => {
        const reachable = getReachableCells(gridFor(OPEN_ROOM), { x: 1, y: 1 }, 10);
        expect(reachable).toHaveLength(8); // 9 floor cells minus the origin
    });

    it('records the true step cost for each cell', () => {
        const reachable = getReachableCells(gridFor(OPEN_ROOM), { x: 1, y: 1 }, 10);
        const corner = reachable.find(r => r.position.x === 3 && r.position.y === 3);
        // Two diagonal steps, not four cardinal ones.
        expect(corner?.cost).toBe(2);
    });

    it('does not pass through walls', () => {
        const reachable = getReachableCells(gridFor(WALLED_ROOM), { x: 1, y: 1 }, 10);
        expect(reachable.every(r => r.position.x === 1)).toBe(true);
    });

    it('returns nothing for a zero or negative budget', () => {
        expect(getReachableCells(gridFor(OPEN_ROOM), { x: 1, y: 1 }, 0)).toEqual([]);
        expect(getReachableCells(gridFor(OPEN_ROOM), { x: 1, y: 1 }, -3)).toEqual([]);
    });

    it('routes around a blocking entity', () => {
        const blocker = {
            id: 'e1', characterId: 'c1', position: { x: 2, y: 1 },
            roomInstanceId: 'ri_1', faction: 'hostile' as const
        };
        const reachable = getReachableCells(gridFor(OPEN_ROOM, [blocker]), { x: 1, y: 1 }, 1);
        const positions = reachable.map(r => r.position);
        // The occupied cell is excluded, but the diagonal past it is still open.
        expect(positions).not.toContainEqual({ x: 2, y: 1 });
        expect(positions).toContainEqual({ x: 1, y: 2 });
        expect(positions).toContainEqual({ x: 2, y: 2 });
    });
});

describe('findPath', () => {
    it('finds the shortest path, excluding the start', () => {
        const path = findPath(gridFor(OPEN_ROOM), { x: 1, y: 1 }, { x: 3, y: 1 });
        expect(path).toEqual([{ x: 2, y: 1 }, { x: 3, y: 1 }]);
    });

    it('returns an empty path when already at the goal', () => {
        expect(findPath(gridFor(OPEN_ROOM), { x: 1, y: 1 }, { x: 1, y: 1 })).toEqual([]);
    });

    it('returns null for an unreachable goal', () => {
        expect(findPath(gridFor(WALLED_ROOM), { x: 1, y: 1 }, { x: 3, y: 1 })).toBeNull();
    });

    it('returns null when the goal is a wall', () => {
        expect(findPath(gridFor(OPEN_ROOM), { x: 1, y: 1 }, { x: 0, y: 0 })).toBeNull();
    });

    it('respects a movement budget', () => {
        const grid = gridFor(OPEN_ROOM);
        expect(findPath(grid, { x: 1, y: 1 }, { x: 3, y: 3 }, 1)).toBeNull();
        expect(findPath(grid, { x: 1, y: 1 }, { x: 3, y: 3 }, 2)).toHaveLength(2);
    });

    it('produces a path of contiguous single steps', () => {
        const path = findPath(gridFor(OPEN_ROOM), { x: 1, y: 1 }, { x: 3, y: 3 })!;
        let previous = { x: 1, y: 1 };
        path.forEach(step => {
            // Chebyshev, since a diagonal is one step.
            expect(stepDistance(previous, step)).toBe(1);
            previous = step;
        });
    });
});

describe('position helpers', () => {
    it('detects adjacency in all eight directions', () => {
        expect(isAdjacent({ x: 1, y: 1 }, { x: 1, y: 2 })).toBe(true);
        expect(isAdjacent({ x: 1, y: 1 }, { x: 2, y: 2 })).toBe(true);  // diagonal
        expect(isAdjacent({ x: 1, y: 1 }, { x: 1, y: 1 })).toBe(false); // self
        expect(isAdjacent({ x: 1, y: 1 }, { x: 3, y: 1 })).toBe(false); // too far
    });

    it('measures manhattan distance', () => {
        expect(manhattanDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(7);
    });
});

describe('diagonal movement', () => {
    const DIAGONAL_ROOM = roomFromSketch('diag', [
        '#####',
        '#...#',
        '#...#',
        '#...#',
        '#####'
    ]);

    /** Two walls meeting at a corner; the gap between them must not be passable. */
    const CORNER_ROOM = roomFromSketch('corner', [
        '#####',
        '#.#.#',
        '##..#',
        '#...#',
        '#####'
    ]);

    it('treats diagonals as adjacent', () => {
        expect(isAdjacent({ x: 1, y: 1 }, { x: 2, y: 2 })).toBe(true);
        expect(isAdjacent({ x: 1, y: 1 }, { x: 3, y: 3 })).toBe(false);
        expect(isAdjacent({ x: 1, y: 1 }, { x: 1, y: 1 })).toBe(false);
    });

    it('measures step distance by Chebyshev, not Manhattan', () => {
        expect(stepDistance({ x: 0, y: 0 }, { x: 3, y: 3 })).toBe(3);
        expect(manhattanDistance({ x: 0, y: 0 }, { x: 3, y: 3 })).toBe(6);
    });

    it('reaches diagonal neighbours in one step', () => {
        const reachable = getReachableCells(gridFor(DIAGONAL_ROOM), { x: 2, y: 2 }, 1);
        expect(reachable).toHaveLength(8);
        expect(reachable.map(r => r.position)).toContainEqual({ x: 1, y: 1 });
        expect(reachable.map(r => r.position)).toContainEqual({ x: 3, y: 3 });
    });

    it('paths diagonally, so corner-to-corner is shorter than before', () => {
        const path = findPath(gridFor(DIAGONAL_ROOM), { x: 1, y: 1 }, { x: 3, y: 3 });
        expect(path).toHaveLength(2);
    });

    it('allows a legal single step', () => {
        const grid = gridFor(DIAGONAL_ROOM);
        expect(canStepTo(grid, { x: 2, y: 2 }, { x: 3, y: 3 })).toBe(true);
        expect(canStepTo(grid, { x: 2, y: 2 }, { x: 2, y: 1 })).toBe(true);
    });

    it('rejects a step further than one cell', () => {
        expect(canStepTo(gridFor(DIAGONAL_ROOM), { x: 1, y: 1 }, { x: 3, y: 3 })).toBe(false);
    });

    it('rejects a step into a wall', () => {
        expect(canStepTo(gridFor(DIAGONAL_ROOM), { x: 1, y: 1 }, { x: 0, y: 0 })).toBe(false);
    });

    // Without this, a character could slip between two walls touching at a corner.
    it('refuses to cut a corner between two walls', () => {
        const grid = gridFor(CORNER_ROOM);
        // (1,1) and (3,1) are separated by a wall at (2,1); (1,2) is wall too.
        expect(canStepTo(grid, { x: 1, y: 1 }, { x: 2, y: 2 })).toBe(false);
    });

    it('does not path through a blocked corner either', () => {
        const reachable = getReachableCells(gridFor(CORNER_ROOM), { x: 1, y: 1 }, 1);
        expect(reachable.map(r => r.position)).not.toContainEqual({ x: 2, y: 2 });
    });
});
