/**
 * Dungeons are built from the player's library, not from code.
 *
 * The same test that holds the town side up, pointed underground. If the generator quietly
 * fell back to a built-in list, everything about editing and adding chambers would stop
 * working and nothing would say so.
 */

import { generateDungeonLevel, BUILT_IN_DUNGEON_LIBRARY } from '../DungeonGeneration';
import { buildElementLibrary } from '../../../room-editor/utils/Elements';
import { BUILT_IN_DUNGEON_ELEMENTS } from '../dungeon/BuiltInDungeonElements';
import { BUILT_IN_ELEMENTS } from '../town/BuiltInElements';
import {
    SLOT_WIDTH, SLOT_HEIGHT, SIDES, STEP, doorPositions, doorsFor, doorsOf
} from '../elements/Slots';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { buildMapGrid } from '../../utils/MapGrid';
import { getReachableCells } from '../../utils/Movement';
import { recordFound, secretsOn } from '../../utils/Secrets';
import { withCircuitsWorked } from '../../utils/Mechanisms';
import { MapInstance } from '../../../world/types/World';
import { createRng } from '../../../../shared/utils/Rng';

/**
 * A recognisable chamber: one glyph nothing the game ships with uses underground, and
 * doorways where the contract says.
 */
const marked = (id: string, partId: string, width = SLOT_WIDTH, height = SLOT_HEIGHT): Room => {
    const cells: RoomCell[][] = Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_, x): RoomCell => {
            const onEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
            return onEdge
                ? { type: 'wall', walkable: false }
                : { type: 'flowers', walkable: true };
        })
    );

    const doors = doorPositions(width, height);
    SIDES.forEach(side => {
        const at = doors[side];
        if (cells[at.y]?.[at.x]) cells[at.y][at.x] = { type: 'door', walkable: true };
    });

    return {
        id,
        name: id,
        description: '',
        dimensions: { width, height },
        cells,
        createdAt: new Date(),
        updatedAt: new Date(),
        element: { partId, scope: 'dungeon', weight: 1 }
    };
};

const level = (library: ReturnType<typeof buildElementLibrary>, seed = 'lib', difficulty = 6) =>
    generateDungeonLevel({ rng: createRng(seed), name: 'The Hollow', difficulty, library });


/**
 * The same grid, with every secret door already found and every gate already lifted.
 *
 * A secret door is walkable and unreachable until somebody notices it — see  —
 * so a flood that did not know about them would report a hole in a floor that has none. This
 * opens them all, which is what makes the reachability assertion below about the thing it is
 * meant to protect.
 *
 * A portcullis is the same fact in the other direction: it sits on walkable ground and
 * shuts it until a lever is pulled. What the floor guarantees is that nothing is stranded
 * once the gates are worked, so the flood is asked the same question.
 */
const openGridFor = (room: Room) => {
    const instance: MapInstance = {
        id: 'i', locationId: 'l', name: room.name, level: 1, seed: 1,
        rooms: [{
            instanceId: 'i_r0', roomTemplateId: room.id,
            origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: []
        }],
        connections: [], entities: []
    };
    const templates = new Map([[room.id, room]]);
    return buildMapGrid(
        withCircuitsWorked(
            recordFound(instance, templates, secretsOn(instance, templates)),
            templates
        ),
        templates
    );
};

describe('generating a level from a library', () => {
    it('builds out of whatever designs it is given', () => {
        const library = buildElementLibrary(
            ['hall', 'passage', 'crypt'].map(part => marked(`custom_${part}`, part)),
            'dungeon'
        );

        const { placements } = level(library);
        expect(placements.length).toBeGreaterThan(0);
        placements.forEach(placed => expect(placed.design.room.id).toMatch(/^custom_/));
    });

    /** A chamber drawn this afternoon is in the next ruin the party walks into. */
    it('puts a player-drawn chamber on the map', () => {
        const library = buildElementLibrary([marked('custom_hall', 'hall')], 'dungeon');
        const { room } = level(library);

        const drawn = room.cells.flat().filter(cell => cell.type === 'flowers').length;
        expect(drawn).toBeGreaterThan(0);
    });

    it('stops building a kind whose designs have all been deleted', () => {
        const withoutCrypts = buildElementLibrary(
            BUILT_IN_DUNGEON_ELEMENTS.filter(room => room.element?.partId !== 'crypt'),
            'dungeon'
        );

        const ids = level(withoutCrypts, 'nocrypt', 12).placements.map(placed => placed.part.id);
        expect(ids).not.toContain('crypt');
        expect(ids.length).toBeGreaterThan(0);
    });

    /**
     * Solid rock, rather than the `wall` this used to look for.
     *
     * Stale since Step 2 and only noticed now. The material pass rewrites the structural cells
     * after the floor is stamped — `wall` becomes rock, hewn stone, dressed masonry or something
     * wrong, depending on the construction level — so an ungenerated floor is full of `rock` and
     * contains no `wall` at all.
     *
     * Asking about **walkability** rather than about a particular cell type is the durable
     * question anyway, and it is the one this test means: an empty library must leave the floor
     * solid, not leave the party standing in an open void with nothing in it.
     *
     * Not *entirely* solid, though, and the exception is the point of the test rather than an
     * allowance made for it. The party still has to arrive somewhere, so the entry is cut
     * whatever the library holds — which is the charter's no-hard-fail rule doing its job: a
     * player who deletes every design in the game gets a dungeon with nothing in it, not a crash
     * and not a floor they are standing inside the rock of.
     */
    it('builds nothing at all from an empty library, rather than throwing', () => {
        const { placements, room } = level(buildElementLibrary([], 'dungeon'));
        const cells = room.cells.flat();
        const open = cells.filter(cell => cell.walkable).length;

        expect(placements).toEqual([]);
        expect(open).toBeGreaterThan(0);
        expect(open / cells.length).toBeLessThan(0.02);
    });

    /** Any size is fair game now, which is what stopped floors reading as a lattice. */
    it('places a design that is not the recommended size', () => {
        const library = buildElementLibrary([marked('custom_small', 'hall', 7, 5)], 'dungeon');
        const { placements } = level(library);

        expect(placements.length).toBeGreaterThan(0);
        placements.forEach(placed => expect(placed.rect.width).toBe(7));
    });

    /**
     * A design with no inside cannot be used.
     *
     * Free placement removed the fixed-size rule, so this is all that is left of it: below
     * three cells on a side the four doorway midpoints collide and there is nowhere to stand.
     */
    it('ignores a design too small to have an inside', () => {
        const library = buildElementLibrary([marked('custom_tiny', 'hall', 2, 2)], 'dungeon');
        expect(level(library).placements).toEqual([]);
    });

    it('ignores designs scoped to towns', () => {
        const townOnly = buildElementLibrary(BUILT_IN_ELEMENTS, 'dungeon');
        expect(level(townOnly).placements).toEqual([]);
    });

    it('is reproducible for a given seed and library', () => {
        const library = buildElementLibrary(BUILT_IN_DUNGEON_ELEMENTS, 'dungeon');
        const shape = () => level(library, 'fixed').room.cells.map(r => r.map(c => c.type));

        expect(shape()).toEqual(shape());
    });

    it('lays out a different level when the library changes', () => {
        const full = buildElementLibrary(BUILT_IN_DUNGEON_ELEMENTS, 'dungeon');
        const trimmed = buildElementLibrary(
            BUILT_IN_DUNGEON_ELEMENTS.filter(room => !room.id.startsWith('element_d_hall_')),
            'dungeon'
        );

        expect(level(full, 'same').room.cells.map(r => r.map(c => c.type)))
            .not.toEqual(level(trimmed, 'same').room.cells.map(r => r.map(c => c.type)));
    });

    it('falls back to the shipped designs when no library is given', () => {
        expect(BUILT_IN_DUNGEON_LIBRARY.size).toBe(BUILT_IN_DUNGEON_ELEMENTS.length);
        expect(generateDungeonLevel({
            rng: createRng('default'), name: 'x', difficulty: 6
        }).placements.length).toBeGreaterThan(0);
    });
});

/**
 * What the element scheme buys, checked on the assembled level rather than on one element.
 */
describe('a level assembled from elements', () => {
    const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f'];

    /**
     * A used doorway is open, and so is the corridor cell outside it.
     *
     * Nothing is shared between elements now — they sit in rock at their own positions — so a
     * door the level claims to use is only half an opening until something was dug up to it.
     */
    it('digs a corridor up to every doorway it uses', () => {
        const { room, placements } = level(BUILT_IN_DUNGEON_LIBRARY, 'join', 9);

        placements.forEach(placed => {
            const doors = doorsFor(placed.design.room);
            placed.doors.forEach(side => {
                const at = {
                    x: placed.rect.x + doors[side].x,
                    y: placed.rect.y + doors[side].y
                };
                const outside = { x: at.x + STEP[side].dx, y: at.y + STEP[side].dy };

                expect(room.cells[at.y][at.x].walkable).toBe(true);
                expect(room.cells[outside.y]?.[outside.x]?.walkable).toBe(true);
            });
        });
    });

    /** The complaint that prompted free placement: a floor of identical boxes on a lattice. */
    it('lays out rooms of more than one size, off any grid', () => {
        const placements = SEEDS.flatMap(seed =>
            level(BUILT_IN_DUNGEON_LIBRARY, seed, 9).placements);

        const sizes = new Set(placements.map(placed =>
            placed.rect.width + 'x' + placed.rect.height));
        const columns = new Set(placements.map(placed => placed.rect.x));

        expect(sizes.size).toBeGreaterThan(1);
        expect(columns.size).toBeGreaterThan(SEEDS.length);
    });

    /**
     * The charter's hard rule, with the one exception the charter itself allows.
     *
     * Every walkable cell has to be reachable from the entry — that is the rule, and it is the
     * reason the generator floods and seals. A **secret door** is a deliberate hole in it: the
     * room behind one is walkable and unreachable until somebody notices the door, which is the
     * whole of what makes it a secret.
     *
     * So the assertion is made with the secrets **open**. That keeps what the rule is actually
     * protecting — no room is cut off by accident, no stairway is stranded, no part of a floor
     * is unreachable for a reason nobody chose — while allowing the one that was chosen. A
     * floor that failed this with the doors open would be a floor with a genuine hole in it.
     *
     * `Secrets.ts` carries the other half of the guarantee: a door is only ever hidden on an
     * element with exactly one way in, never on the entry element, and never on one holding a
     * way down.
     */
    it('keeps every cell reachable from the entry, on every seed and depth', () => {
        SEEDS.forEach(seed => {
            [1, 2, 4].forEach(depth => {
                const { room, entry } = generateDungeonLevel({
                    rng: createRng(seed), name: 'x', difficulty: 8, depth, deepest: depth === 4
                });

                const walkable = room.cells.flat().filter(cell => cell.walkable).length;
                const reached = getReachableCells(openGridFor(room), entry, 30_000).length + 1;

                expect(reached).toBe(walkable);
            });
        });
    });

    it('builds a bigger floor for a more dangerous place', () => {
        const dug = (difficulty: number) =>
            SEEDS.reduce((total, seed) =>
                total + level(BUILT_IN_DUNGEON_LIBRARY, seed, difficulty).placements.length, 0);

        expect(dug(10)).toBeGreaterThan(dug(1));
    });

    /** Rooms *and* ways between them, which is the whole reason halls are elements. */
    it('uses both chambers and passages', () => {
        const kinds = new Set(
            SEEDS.flatMap(seed =>
                level(BUILT_IN_DUNGEON_LIBRARY, seed, 9).placements.map(p => p.part.kind))
        );

        expect(kinds).toContain('chamber');
        expect(kinds).toContain('hall');
    });

    it('draws on many different designs rather than repeating one', () => {
        const designs = new Set(
            SEEDS.flatMap(seed =>
                level(BUILT_IN_DUNGEON_LIBRARY, seed, 9).placements.map(p => p.design.room.id))
        );

        expect(designs.size).toBeGreaterThan(12);
    });

    /**
     * The older places are the deeper ones, which is the Archive's own claim about the world.
     */
    it('changes what it builds as the party descends', () => {
        const atDepth = (depth: number) =>
            SEEDS.flatMap(seed => generateDungeonLevel({
                rng: createRng(seed), name: 'x', difficulty: 9, depth, deepest: false
            }).placements.map(placed => placed.part.id));

        const crypts = (depth: number) => atDepth(depth).filter(id => id === 'crypt').length;
        const barracks = (depth: number) => atDepth(depth).filter(id => id === 'barracks').length;

        expect(crypts(4)).toBeGreaterThanOrEqual(crypts(1));
        expect(barracks(1)).toBeGreaterThanOrEqual(barracks(4));
    });

    it('seals the doorways a level does not use', () => {
        const { room, placements } = level(BUILT_IN_DUNGEON_LIBRARY, 'seal', 4);

        placements.forEach(placed => {
            const doors = doorsFor(placed.design.room);
            SIDES.filter(side => !placed.doors.has(side)).forEach(side => {
                const at = {
                    x: placed.rect.x + doors[side].x,
                    y: placed.rect.y + doors[side].y
                };
                expect(room.cells[at.y][at.x].walkable).toBe(false);
            });
        });
    });

    it('describes a floor by what is actually in it', () => {
        const descriptions = new Set(
            SEEDS.map(seed => level(BUILT_IN_DUNGEON_LIBRARY, seed, 9).room.description)
        );
        expect(descriptions.size).toBeGreaterThan(1);
    });

    /** Every shipped design is usable: all four doorways present. */
    it('ships nothing the generator cannot place', () => {
        BUILT_IN_DUNGEON_ELEMENTS.forEach(room => {
            expect(doorsOf(room).size).toBe(4);
        });
    });
});
