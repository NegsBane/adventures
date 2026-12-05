/**
 * The generator builds from the player's library, not from code.
 *
 * This is the test that holds the whole arrangement up. The designs live in the Room Editor's
 * storage as ordinary rooms; if the generator quietly fell back to a built-in list, everything
 * about editing and adding elements would silently stop working and nothing would say so.
 */

import { generateCityLevel, BUILT_IN_LIBRARY } from '../CityGeneration';
import { buildElementLibrary } from '../../../room-editor/utils/Elements';
import { BUILT_IN_ELEMENTS } from '../town/BuiltInElements';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { createRng } from '../../../../shared/utils/Rng';

/** A deliberately recognisable design: one glyph nothing else in the game uses. */
const marked = (id: string, partId: string, width = 7, height = 5): Room => {
    const cells: RoomCell[][] = Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_, x): RoomCell => {
            const onEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
            if (onEdge) return { type: 'wall', walkable: false };
            return { type: 'flowers', walkable: true };
        })
    );

    // A door, so it is not a sealed box, and somebody to mind it.
    cells[height - 1][Math.floor(width / 2)] = { type: 'door', walkable: true };
    cells[1][1] = { type: 'floor', walkable: true, placementType: 'npc_location' };

    return {
        id,
        name: id,
        description: '',
        dimensions: { width, height },
        cells,
        createdAt: new Date(),
        updatedAt: new Date(),
        element: { partId, scope: 'town', weight: 1 }
    };
};

const town = (library: ReturnType<typeof buildElementLibrary>, seed = 'lib') =>
    generateCityLevel({
        rng: createRng(seed), name: 'Ashford', difficulty: 6, sizeId: 'town', library
    });

describe('generating from a library', () => {
    it('builds a town out of whatever designs it is given', () => {
        const library = buildElementLibrary(
            ['house', 'yard', 'well'].map(part => marked(`custom_${part}`, part)),
            'town'
        );

        const { parts } = town(library);

        expect(parts.length).toBeGreaterThan(0);
        parts.forEach(placed => expect(placed.design.room.id).toMatch(/^custom_/));
    });

    /** A design a player drew this afternoon is in the next town they walk into. */
    it('puts a player-drawn design on the map', () => {
        const library = buildElementLibrary([marked('custom_house', 'house')], 'town');
        const { room } = town(library);

        const flowers = room.cells.flat().filter(cell => cell.type === 'flowers').length;
        expect(flowers).toBeGreaterThan(0);
    });

    /** Delete every inn and a town stops having one, rather than falling back to a built-in. */
    it('stops building a kind whose designs have all been deleted', () => {
        const withoutInns = buildElementLibrary(
            BUILT_IN_ELEMENTS.filter(element => element.element?.partId !== 'inn'),
            'town'
        );

        const ids = town(withoutInns).parts.map(placed => placed.part.id);
        expect(ids).not.toContain('inn');
        // And the rest of the town is unaffected.
        expect(ids).toContain('house');
    });

    it('builds nothing at all from an empty library, rather than throwing', () => {
        const { parts, room } = town(buildElementLibrary([], 'town'));

        expect(parts).toEqual([]);
        // Still a walkable settlement: ground, a square, a way in and out.
        expect(room.cells.flat().some(cell => cell.walkable)).toBe(true);
    });

    it('ignores designs scoped to dungeons', () => {
        const dungeonOnly = buildElementLibrary(
            BUILT_IN_ELEMENTS.map(element => ({
                ...element,
                element: { ...element.element!, scope: 'dungeon' as const }
            })),
            'town'
        );

        expect(town(dungeonOnly).parts).toEqual([]);
    });

    it('uses designs a player has added for a kind the game never shipped', () => {
        const library = buildElementLibrary(
            [...BUILT_IN_ELEMENTS, marked('custom_beacon', 'beacon_tower')],
            'town'
        );

        /*
         * The catalogue has no `beacon_tower`, so nothing places it — but the library carries
         * it happily, which is what a part added to the catalogue would then draw on.
         *
         * It used to say `lighthouse`, which stopped being a kind the game never shipped the
         * day the lighthouse was drawn as the second owner of the tower family. A test whose
         * premise is 'this does not exist' has to be re-pointed when it starts existing.
         */
        expect(library.allFor('beacon_tower')).toHaveLength(1);
        expect(town(library).parts.length).toBeGreaterThan(0);
    });

    /**
     * Seeded reproducibility still holds — it is now the seed *and* the library.
     *
     * That is the honest cost of authorable content, and it is the version worth having: two
     * runs against the same library are identical, and editing a design changes the towns that
     * use it, which is the entire point.
     */
    it('is reproducible for a given seed and library', () => {
        const library = buildElementLibrary(BUILT_IN_ELEMENTS, 'town');
        const shape = () => town(library, 'fixed').room.cells.map(r => r.map(c => c.type));

        expect(shape()).toEqual(shape());
    });

    it('lays out a different town when the library changes', () => {
        const full = buildElementLibrary(BUILT_IN_ELEMENTS, 'town');
        const trimmed = buildElementLibrary(
            BUILT_IN_ELEMENTS.filter(element => !element.id.startsWith('element_house_')),
            'town'
        );

        expect(town(full, 'same').room.cells.map(r => r.map(c => c.type)))
            .not.toEqual(town(trimmed, 'same').room.cells.map(r => r.map(c => c.type)));
    });

    /** The default exists so nothing is ever left with no buildings by accident. */
    it('falls back to the shipped designs when no library is given', () => {
        expect(BUILT_IN_LIBRARY.size).toBe(BUILT_IN_ELEMENTS.length);

        const { parts } = generateCityLevel({
            rng: createRng('default'), name: 'Ashford', difficulty: 6, sizeId: 'town'
        });
        expect(parts.length).toBeGreaterThan(0);
    });
});
