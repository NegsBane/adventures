/**
 * Building blocks as editable content.
 *
 * The town generator's designs used to be ASCII constants in the game-map feature, which made
 * them readable and unreachable: a player could not open an inn and move the bar, and adding a
 * kind of building meant editing code. They are rooms now — the same objects the Room Editor
 * draws — and the generator reads its whole library out of storage.
 */

import { buildElementLibrary, isElement, inScope, EMPTY_LIBRARY } from '../utils/Elements';
import { Room, RoomCell, RoomElement, ELEMENT_SCOPES } from '../types/Room';
import { BUILT_IN_ELEMENTS, missingBuiltIns, allBuiltIns } from '../../game-map/data/town/BuiltInElements';
import { TOWN_PARTS, designQuery } from '../../game-map/data/TownElements';

const room = (
    id: string,
    width: number,
    height: number,
    element?: RoomElement
): Room => ({
    id,
    name: id,
    description: '',
    dimensions: { width, height },
    cells: Array.from({ length: height }, () =>
        Array.from({ length: width }, (): RoomCell => ({ type: 'floor', walkable: true }))),
    createdAt: new Date(),
    updatedAt: new Date(),
    element
});

const inn = (id: string, width = 9, height = 6) =>
    room(id, width, height, { partId: 'inn', scope: 'town', weight: 1 });

describe('isElement', () => {
    it('recognises a room marked as a building block', () => {
        expect(isElement(inn('a'))).toBe(true);
    });

    /** A room without the mark is a *map* — the starter town, the gaol — and stays one. */
    it('leaves an ordinary map alone', () => {
        expect(isElement(room('plain', 5, 5))).toBe(false);
    });

    it('ignores a mark with no kind on it', () => {
        expect(isElement(room('blank', 5, 5, { partId: '', scope: 'town' }))).toBe(false);
    });
});

describe('inScope', () => {
    const design = (scope: 'town' | 'dungeon' | 'both') => ({
        room: inn('x'), partId: 'inn', scope, width: 9, height: 6, weight: 1
    });

    it('keeps a town element out of a dungeon', () => {
        expect(inScope(design('town'), 'town')).toBe(true);
        expect(inScope(design('town'), 'dungeon')).toBe(false);
    });

    it('keeps a dungeon element out of a town', () => {
        expect(inScope(design('dungeon'), 'dungeon')).toBe(true);
        expect(inScope(design('dungeon'), 'town')).toBe(false);
    });

    it('lets a general one be used either way', () => {
        expect(inScope(design('both'), 'town')).toBe(true);
        expect(inScope(design('both'), 'dungeon')).toBe(true);
    });

    it('offers all three choices in the editor', () => {
        expect(ELEMENT_SCOPES).toEqual(['town', 'dungeon', 'both']);
    });
});

describe('buildElementLibrary', () => {
    it('indexes elements by the kind they are a design for', () => {
        const library = buildElementLibrary([inn('a'), inn('b'), room('map', 4, 4)], 'town');

        expect(library.size).toBe(2);
        expect(library.parts()).toEqual(['inn']);
        expect(library.allFor('inn')).toHaveLength(2);
    });

    it('offers only designs that fit the plot', () => {
        const library = buildElementLibrary([inn('small', 6, 4), inn('big', 18, 10)], 'town');

        expect(library.designsFor('inn', 8, 6).map(d => d.room.id)).toEqual(['small']);
        expect(library.designsFor('inn', 20, 12)).toHaveLength(2);
        expect(library.designsFor('inn', 2, 2)).toEqual([]);
    });

    it('has nothing to say about a kind it has never heard of', () => {
        const library = buildElementLibrary([inn('a')], 'town');
        expect(library.allFor('lighthouse')).toEqual([]);
        expect(library.designsFor('lighthouse', 20, 20)).toEqual([]);
    });

    it('excludes anything out of scope', () => {
        const library = buildElementLibrary([
            room('t', 5, 5, { partId: 'inn', scope: 'town' }),
            room('d', 5, 5, { partId: 'inn', scope: 'dungeon' }),
            room('e', 5, 5, { partId: 'inn', scope: 'both' })
        ], 'dungeon');

        expect(library.allFor('inn').map(design => design.room.id)).toEqual(['d', 'e']);
    });

    /** Zero means never. A design a player has turned off must not be drawn. */
    it('excludes a design weighted to nothing', () => {
        const library = buildElementLibrary([
            room('on', 5, 5, { partId: 'inn', scope: 'town', weight: 1 }),
            room('off', 5, 5, { partId: 'inn', scope: 'town', weight: 0 })
        ], 'town');

        expect(library.allFor('inn').map(design => design.room.id)).toEqual(['on']);
    });

    it('treats a design with no weight as an ordinary one', () => {
        const library = buildElementLibrary([
            room('x', 5, 5, { partId: 'inn', scope: 'town' })
        ], 'town');

        expect(library.allFor('inn')[0].weight).toBe(1);
    });

    /**
     * The whole of the determinism story.
     *
     * Generation is seeded and must reproduce a town exactly (ADR-005). IndexedDB promises no
     * order, so without sorting, the same seed and the same library could lay out two
     * different towns depending on what order storage felt like returning things in.
     */
    it('orders designs the same way however storage returned them', () => {
        const rooms = [inn('c'), inn('a'), inn('b')];
        const forwards = buildElementLibrary(rooms, 'town');
        const backwards = buildElementLibrary([...rooms].reverse(), 'town');

        expect(forwards.allFor('inn').map(d => d.room.id))
            .toEqual(backwards.allFor('inn').map(d => d.room.id));
        expect(forwards.allFor('inn').map(d => d.room.id)).toEqual(['a', 'b', 'c']);
    });

    it('copes with an empty library', () => {
        expect(EMPTY_LIBRARY.size).toBe(0);
        expect(EMPTY_LIBRARY.parts()).toEqual([]);
        expect(EMPTY_LIBRARY.designsFor('inn', 20, 20)).toEqual([]);
    });
});

/**
 * The designs the game ships with, and how they get into a player's library.
 */
describe('built-in elements', () => {
    /**
     * Every part the catalogue names can be built.
     *
     * Not every part *owns* a design any more — Step 4 of the town plan lets a part draw from
     * its family instead, so a manor is built from drawings made for houses and terraces. This
     * asks the question that still matters: can the generator find something to stamp?
     */
    it('can build every part the catalogue names', () => {
        const library = buildElementLibrary(BUILT_IN_ELEMENTS, 'town');

        TOWN_PARTS.forEach(part => {
            expect(library.allFor(part.id, designQuery(part)).length).toBeGreaterThan(0);
        });
    });

    /** And the parts that do own drawings still ship them. */
    it('ships the drawings of every part that has its own', () => {
        const shipped = new Set(BUILT_IN_ELEMENTS.map(element => element.element!.partId));
        TOWN_PARTS.filter(part => part.family === undefined)
            .forEach(part => expect(shipped).toContain(part.id));
    });

    it('marks every one of them as a town element', () => {
        BUILT_IN_ELEMENTS.forEach(element => {
            expect(element.element?.scope).toBe('town');
            expect(element.element?.builtIn).toBe(true);
        });
    });

    /** Derived ids are what make re-seeding idempotent across runs and across builds. */
    it('gives every one a stable id', () => {
        BUILT_IN_ELEMENTS.forEach(element => expect(element.id).toMatch(/^element_/));
        expect(new Set(BUILT_IN_ELEMENTS.map(e => e.id)).size).toBe(BUILT_IN_ELEMENTS.length);
    });

    /**
     * A void cell is a hole in the element's own outline — what makes a building L-shaped
     * rather than square when it is stamped onto a map.
     */
    it('carves shapes out with void cells rather than filling a rectangle', () => {
        const irregular = BUILT_IN_ELEMENTS.filter(element =>
            element.cells.some(row => row.some(cell => cell.type === 'void')));

        expect(irregular.length).toBeGreaterThan(10);
    });

    it('keeps the occupant trade on the design, so it can be seen and changed', () => {
        const withRole = BUILT_IN_ELEMENTS.filter(element =>
            element.cells.some(row => row.some(cell =>
                typeof cell.properties?.role === 'string')));

        expect(withRole.length).toBeGreaterThan(50);
    });

    describe('seeding a library', () => {
        it('writes everything into an empty library', () => {
            expect(missingBuiltIns([])).toHaveLength(BUILT_IN_ELEMENTS.length);
        });

        it('writes nothing into a complete one', () => {
            expect(missingBuiltIns(BUILT_IN_ELEMENTS)).toEqual([]);
        });

        /** The point: an edited inn is still the same inn, and must not be replaced. */
        it('leaves an edited design alone', () => {
            const edited = { ...BUILT_IN_ELEMENTS[0], name: 'My Inn' };
            const rest = BUILT_IN_ELEMENTS.slice(1);

            expect(missingBuiltIns([edited, ...rest])).toEqual([]);
        });

        it('puts back only what is missing', () => {
            const short = BUILT_IN_ELEMENTS.slice(2);
            const missing = missingBuiltIns(short);

            expect(missing).toHaveLength(2);
            expect(missing.map(room => room.id))
                .toEqual(BUILT_IN_ELEMENTS.slice(0, 2).map(room => room.id));
        });

        it('ignores rooms that are not elements at all', () => {
            expect(missingBuiltIns([room('a-map', 5, 5)])).toHaveLength(BUILT_IN_ELEMENTS.length);
        });
    });

    describe('restoring them', () => {
        it('hands back every design, for putting a library back as it came', () => {
            expect(allBuiltIns()).toHaveLength(BUILT_IN_ELEMENTS.length);
        });

        /** Copies, or restoring a library would edit the designs every other run shares. */
        it('hands back copies rather than the originals', () => {
            const before = BUILT_IN_ELEMENTS[0].cells[0][0].type;

            const restored = allBuiltIns()[0];
            restored.cells[0][0] = { type: 'flowers', walkable: true };

            expect(BUILT_IN_ELEMENTS[0].cells[0][0].type).toBe(before);
            expect(before).not.toBe('flowers');
        });
    });
});
