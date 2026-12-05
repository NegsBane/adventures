/**
 * Three things on a floor are not what they look like, and a trap is the newest of them.
 *
 * It used to be drawn with its warning ring from the moment the cell was visible, on the
 * reasoning — still right — that *a hazard you cannot see is a gotcha*. The cost was that
 * every trap in the game was free: you walked round it, and it never cost more than a step.
 * A trap that is always visible is scenery.
 *
 * So it is noticed by the same roll as a secret door, and the properties worth pinning are
 * that it **is** found that way, that being unfound does **not** make the cell impassable
 * (which is the whole difference between a trap and a door), and that a look is one look per
 * day rather than a re-roll for walking back and forth.
 */

import { Room, RoomCell } from '../../../room-editor/types/Room';
import { MapInstance } from '../../../world/types/World';
import { isSecret, secretsOn, noticeSecrets, recordFound, foundSecrets } from '../Secrets';
import { buildMapGrid } from '../MapGrid';
import { makeCharacter } from '../../../../test/characterFactory';

const floor = (): RoomCell => ({ type: 'floor', walkable: true });

/**
 * A short corridor: floor everywhere, with a trap at (2,1) and a secret door at (4,1).
 */
const room = (): Room => {
    const cells: RoomCell[][] = Array.from({ length: 3 }, () =>
        Array.from({ length: 6 }, floor));

    cells[1][2] = { type: 'floor', walkable: true, placementType: 'trap' };
    cells[1][4] = { type: 'secret_door', walkable: true };

    return {
        id: 'corridor',
        name: 'A corridor',
        description: '',
        dimensions: { width: 6, height: 3 },
        cells,
        createdAt: new Date('2026-09-24'),
        updatedAt: new Date('2026-09-24')
    };
};

const instance = (): MapInstance => ({
    id: 'map', locationId: 'loc_dungeon_1_1', name: 'A floor', level: 1, seed: 7,
    rooms: [{
        instanceId: 'r1', roomTemplateId: 'corridor', origin: { x: 0, y: 0 },
        exploredCells: [], consumedPlacements: []
    }],
    connections: [],
    entities: []
});

const templates = () => new Map([['corridor', room()]]);

/** Somebody who will notice anything, so the roll is not what is under test. */
const sharpEyed = () => {
    const who = makeCharacter({ name: 'Wren', attributes: { intuition: 20 } });
    who.skills = { ...who.skills, perception: { level: 20, bonus: 20, experience: 0 } } as never;
    return who;
};

describe('what has to be noticed', () => {
    it('counts a trap alongside a secret door and a hidden cache', () => {
        expect(isSecret({ type: 'floor', walkable: true, placementType: 'trap' })).toBe(true);
        expect(isSecret({ type: 'secret_door', walkable: true })).toBe(true);
        expect(isSecret({ type: 'floor', walkable: true, placementType: 'hidden_cache' }))
            .toBe(true);
    });

    it('leaves ordinary ground alone', () => {
        expect(isSecret(floor())).toBe(false);
        expect(isSecret({ type: 'floor', walkable: true, placementType: 'treasure_chest' }))
            .toBe(false);
    });

    it('finds both of the hidden things on the floor', () => {
        const found = secretsOn(instance(), templates());
        expect(found).toEqual(
            expect.arrayContaining([{ x: 2, y: 1 }, { x: 4, y: 1 }])
        );
    });
});

/**
 * The difference between a trap and a door, and the reason a trap is worth having.
 *
 * `MapGrid.hidden` asks about `secret_door` specifically, so an unnoticed door reads as wall
 * and an unnoticed trap is ordinary ground you can walk straight onto. Which is what a trap
 * is.
 */
describe('an unnoticed trap is still walkable', () => {
    it('lets the party step onto a trap they have not seen', () => {
        const grid = buildMapGrid(instance(), templates());
        expect(grid.isWalkable({ x: 2, y: 1 })).toBe(true);
    });

    it('and still refuses a secret door they have not seen', () => {
        const grid = buildMapGrid(instance(), templates());
        expect(grid.isWalkable({ x: 4, y: 1 })).toBe(false);
    });

    it('opens the door once it has been found', () => {
        const after = recordFound(instance(), templates(), [{ x: 4, y: 1 }]);
        expect(buildMapGrid(after, templates()).isWalkable({ x: 4, y: 1 })).toBe(true);
    });
});

describe('noticing one', () => {
    const look = (from: { x: number; y: number }, day = 1, on = instance()) =>
        noticeSecrets({
            instance: on, templates: templates(), party: [sharpEyed()],
            from, depth: 1, seed: 42, day
        });

    it('reports a trap as a trap, so the log can say which', () => {
        const spotted = look({ x: 2, y: 1 });
        expect(spotted.map(one => one.what)).toContain('trap');
    });

    it('reports a door as a door', () => {
        expect(look({ x: 4, y: 1 }).map(one => one.what)).toContain('door');
    });

    /** Adjacent, or the cell you are standing on — you do not spot a trap across a room. */
    it('notices nothing from the far end of the corridor', () => {
        expect(look({ x: 0, y: 1 })).toEqual([]);
    });

    it('says who spotted it and what they rolled against', () => {
        const [first] = look({ x: 2, y: 1 });
        expect(first.who).toBe('Wren');
        expect(first.rolled).toBeGreaterThanOrEqual(first.needed);
    });

    /**
     * Seeded on the day, so walking back and forth over the same cell is not a re-roll — a
     * party who wants another look has to come back tomorrow. That is what makes *thorough*
     * mean something other than *patient with the mouse*.
     */
    it('gives the same answer twice on the same day', () => {
        expect(look({ x: 2, y: 1 }, 5)).toEqual(look({ x: 2, y: 1 }, 5));
    });

    it('stops reporting one that has already been found', () => {
        const after = recordFound(instance(), templates(), [{ x: 2, y: 1 }]);

        expect(foundSecrets(after).has('2,1')).toBe(true);
        expect(look({ x: 2, y: 1 }, 1, after).map(one => one.what)).not.toContain('trap');
    });
});
