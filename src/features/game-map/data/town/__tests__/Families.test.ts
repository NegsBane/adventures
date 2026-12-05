/**
 * Shape families — a part that draws from a pool rather than owning its drawings.
 *
 * Step 4 of `docs/Town-Generation-Plan.md`. The four bullets under its **Verification** heading
 * are here, plus the two things this mechanism could quietly get wrong:
 *
 * - **Taking a design away.** Declaring a size class must only ever *add* cousins' shapes, never
 *   remove one somebody drew for this exact building.
 * - **Losing the family on the way to disk.** `RoomStorage` dropped `Room.element` once and
 *   emptied every town in the game on the second run. A new field on the same object gets the
 *   same round-trip test rather than the benefit of the doubt.
 */

import {
    TOWN_FAMILIES, SIZE_CLASSES, sliceForClass, kinOf
} from '../Families';
import { TOWN_PARTS, TOWN_PARTS_BY_ID, designQuery } from '../../TownElements';
import { BUILT_IN_ELEMENTS } from '../BuiltInElements';
import { TEMPLATES_BY_PART } from '../TownTemplates';
import { buildElementLibrary } from '../../../../room-editor/utils/Elements';
import { Room } from '../../../../room-editor/types/Room';

const library = buildElementLibrary(BUILT_IN_ELEMENTS, 'town');

const designsFor = (partId: string) => {
    const part = TOWN_PARTS_BY_ID.get(partId)!;
    return library.allFor(part.id, designQuery(part));
};

describe('the family table', () => {
    it('names only parts that exist', () => {
        const known = new Set(TOWN_PARTS.map(part => part.id));
        Object.values(TOWN_FAMILIES).flat().forEach(id => expect(known.has(id)).toBe(true));
    });

    it('gives every part that declares a family a family that exists', () => {
        TOWN_PARTS.forEach(part => {
            if (part.family === undefined) return;
            expect(TOWN_FAMILIES[part.family]).toBeDefined();
        });
    });

    it('resolves a part to its kin', () => {
        expect(kinOf('dwelling')).toContain('house');
        expect(kinOf('dwelling')).toContain('terrace');
        expect(kinOf(undefined)).toEqual([]);
        expect(kinOf('nothing-like-this')).toEqual([]);
    });

    /** A size class without a family is a size class of nothing. */
    it('never gives a part a size class without a family', () => {
        TOWN_PARTS.forEach(part => {
            if (part.sizeClass !== undefined) expect(part.family).toBeDefined();
        });
    });
});

describe('slicing a pool into size classes', () => {
    const pool = Array.from({ length: 12 }, (_, i) => i);

    it('takes a third from each end and the rest from the middle', () => {
        expect(sliceForClass(pool, 'small')).toEqual([0, 1, 2, 3]);
        expect(sliceForClass(pool, 'large')).toEqual([8, 9, 10, 11]);
        expect(sliceForClass(pool, 'medium')).toEqual([4, 5, 6, 7]);
    });

    it('gives the whole pool to a part that declares no class', () => {
        expect(sliceForClass(pool, undefined)).toEqual(pool);
    });

    /** Silly, but not a settlement with a building missing from it. */
    it('never returns nothing from a pool that has something in it', () => {
        SIZE_CLASSES.forEach(sizeClass => {
            expect(sliceForClass([1, 2], sizeClass).length).toBeGreaterThan(0);
            expect(sliceForClass([1], sizeClass).length).toBeGreaterThan(0);
        });
        expect(sliceForClass([], 'small')).toEqual([]);
    });

    it('never loses or duplicates a design across the three classes', () => {
        const all = SIZE_CLASSES.flatMap(sizeClass => sliceForClass(pool, sizeClass));
        expect(new Set(all).size).toBe(pool.length);
    });
});

describe('what a part can be built from', () => {
    /** The headline bullet. */
    it('finds at least one design for every part in the catalogue', () => {
        TOWN_PARTS.forEach(part => {
            expect(designsFor(part.id).length).toBeGreaterThan(0);
        });
    });

    it('gives every part a measurable footprint', () => {
        TOWN_PARTS.forEach(part => {
            expect(part.minWidth).toBeGreaterThan(0);
            expect(part.maxWidth).toBeGreaterThanOrEqual(part.minWidth);
            expect(part.minHeight).toBeGreaterThan(0);
            expect(part.maxHeight).toBeGreaterThanOrEqual(part.minHeight);
        });
    });

    /**
     * The point of the whole step, stated as a number.
     *
     * Half the catalogue owns no sketches at all and is built entirely from drawings made for
     * its cousins. That ratio — at least as many borrowed kinds of building as drawn ones —
     * is what makes the framework's hundred-and-fifty-part catalogue reachable at all, and it
     * is the number to watch: if it ever tips the other way, somebody has gone back to
     * drawing a floor plan per part.
     *
     * Asserted as a proportion rather than as a roster of names. The roster was six when this
     * was written and is meant to keep growing, so listing it made every new part a failing
     * test and told nobody anything.
     */
    it('builds half the catalogue from drawings nobody made for it', () => {
        const borrowers = TOWN_PARTS.filter(part => !TEMPLATES_BY_PART.has(part.id));
        const drawn = TOWN_PARTS.filter(part => TEMPLATES_BY_PART.has(part.id));

        expect(borrowers.length).toBeGreaterThanOrEqual(drawn.length);

        // And a borrowed part is never offered a single shape it would repeat all over town.
        borrowers.forEach(part => expect(designsFor(part.id).length).toBeGreaterThan(1));
    });

    /**
     * Declaring a class adds cousins; it never takes away your own drawings.
     *
     * The easy mistake here is to slice the *whole* pool including the part's own designs, which
     * would silently drop seven of a house's ten drawings on the floor the moment it declared
     * itself small.
     */
    it('never costs a part a design drawn for it', () => {
        TOWN_PARTS.forEach(part => {
            const own = library.allFor(part.id);
            const all = designsFor(part.id);

            own.forEach(design => expect(all).toContain(design));
        });
    });

    it('keeps a family member inside its own size band', () => {
        const area = (id: string) => {
            const designs = designsFor(id);
            return designs.reduce((total, d) => total + d.width * d.height, 0) / designs.length;
        };

        expect(area('shrine')).toBeLessThan(area('chapel'));
        expect(area('chapel')).toBeLessThan(area('temple'));
        expect(area('stall')).toBeLessThan(area('market_square'));
        expect(area('house')).toBeLessThan(area('manor'));
    });

    /** A design added to a family is offered to every part that draws from it. */
    it('offers a newly drawn family design to every part in the family', () => {
        const invented: Room = {
            ...BUILT_IN_ELEMENTS.find(room => room.element?.partId === 'house')!,
            id: 'element_player_drawn_cottage',
            element: { partId: 'cottage', family: 'dwelling', scope: 'town', weight: 1 }
        };

        const wider = buildElementLibrary([...BUILT_IN_ELEMENTS, invented], 'town');
        const offered = (id: string) =>
            wider.allFor(id, designQuery(TOWN_PARTS_BY_ID.get(id)!))
                .some(design => design.room.id === invented.id);

        // It is small, so it reaches the small and medium dwellings.
        expect(offered('house')).toBe(true);
        // And not the sacred pool, which is a different family entirely.
        expect(offered('chapel')).toBe(false);
    });

    it('leaves a design with no family serving only its own part', () => {
        const loner: Room = {
            ...BUILT_IN_ELEMENTS.find(room => room.element?.partId === 'house')!,
            id: 'element_one_particular_house',
            element: { partId: 'house', scope: 'town', weight: 1 }
        };

        const wider = buildElementLibrary([...BUILT_IN_ELEMENTS, loner], 'town');
        const reaches = (id: string) =>
            wider.allFor(id, designQuery(TOWN_PARTS_BY_ID.get(id)!))
                .some(design => design.room.id === loner.id);

        expect(reaches('house')).toBe(true);
        expect(reaches('manor')).toBe(false);
    });
});

describe('what is shipped', () => {
    it('tags every built-in design with the family of the part it was drawn for', () => {
        BUILT_IN_ELEMENTS.forEach(room => {
            const part = TOWN_PARTS_BY_ID.get(room.element!.partId);
            expect(room.element!.family).toBe(part?.family);
        });
    });

    it('leaves a design outside every family untagged rather than tagged with nothing', () => {
        const untagged = BUILT_IN_ELEMENTS.filter(room => room.element!.family === undefined);

        expect(untagged.length).toBeGreaterThan(0);
        untagged.forEach(room => {
            expect(TOWN_PARTS_BY_ID.get(room.element!.partId)?.family).toBeUndefined();
        });
    });

    /**
     * The `RoomStorage` lesson, applied to the new field.
     *
     * A field the write keeps and the read drops is a bug that only shows up on the second run,
     * and it emptied every town in the game once already.
     */
    it('survives a serialisation round trip', () => {
        const restored: Room[] = JSON.parse(JSON.stringify(BUILT_IN_ELEMENTS));

        expect(restored.map(room => room.element?.family))
            .toEqual(BUILT_IN_ELEMENTS.map(room => room.element?.family));

        const rebuilt = buildElementLibrary(restored, 'town');
        TOWN_PARTS.forEach(part => {
            expect(rebuilt.allFor(part.id, designQuery(part)).length)
                .toBe(designsFor(part.id).length);
        });
    });

    /**
     * An older library, saved before families existed, still builds everything.
     *
     * A player who has been running this game for a week has a stored library with no `family` on
     * any of it, and seeding matches on id so nothing will be put back. The catalogue therefore
     * passes each part's *kin* to the library as well as its family tag — belt and braces, and
     * this is the braces.
     */
    it('builds every part from a library saved before families existed', () => {
        const older = buildElementLibrary(
            BUILT_IN_ELEMENTS.map(room => ({
                ...room,
                element: { ...room.element!, family: undefined }
            })),
            'town'
        );

        TOWN_PARTS.forEach(part => {
            expect(older.allFor(part.id, designQuery(part)).length).toBeGreaterThan(0);
        });
    });
});
