/**
 * Somebody who builds boats, in a town on the water.
 *
 * Reported: in a well-explored world one town stood on the coast, it was too small for the
 * factor's warehouse, and there was nowhere to buy a boat.
 */

import { generateCityLevel, buildCityInstance, keepsBoatwright, BOATWRIGHT_BESIDE_COAST } from '../CityGeneration';
import { createRng } from '../../../../shared/utils/Rng';
import { Room } from '../../../room-editor/types/Room';

const boatwrights = (room: Room) => room.cells.flat()
    .filter(cell => cell.placementType === 'npc_location' && cell.properties?.role === 'boatwright');

const level = (seed: string, shore?: 'on' | 'beside', sizeId = 'hamlet') =>
    generateCityLevel({ rng: createRng(seed), name: 'Saltby', difficulty: 2, sizeId, biome: 'coast', shore });

describe('the boatwright', () => {
    it('stands in every town on the coast, however small', () => {
        ['hamlet', 'village', 'small_town', 'town'].forEach(sizeId => {
            ['a', 'b', 'c'].forEach(seed => {
                expect(boatwrights(level(seed, 'on', sizeId).room)).toHaveLength(1);
            });
        });
    });

    it('stands in about half the towns beside it', () => {
        const seeds = Array.from({ length: 200 }, (_, at) => `beside${at}`);
        const kept = seeds.filter(seed => keepsBoatwright(createRng(seed), 'beside')).length;
        expect(kept / seeds.length).toBeGreaterThan(BOATWRIGHT_BESIDE_COAST - 0.1);
        expect(kept / seeds.length).toBeLessThan(BOATWRIGHT_BESIDE_COAST + 0.1);
    });

    it('is nowhere inland', () => {
        expect(boatwrights(level('a').room)).toHaveLength(0);
        expect(keepsBoatwright(createRng('a'))).toBe(false);
    });

    it('moves nobody else: the town is the same town with one more person in it', () => {
        const inland = level('a').room;
        const coastal = level('a', 'on').room;
        const changed = coastal.cells.flatMap((row, y) => row.flatMap((cell, x) =>
            JSON.stringify(cell) === JSON.stringify(inland.cells[y][x]) ? [] : [{ x, y }]));

        expect(changed).toHaveLength(1);
        const [at] = changed;
        expect(coastal.cells[at.y][at.x].type).toBe('path');
        expect(coastal.cells[at.y][at.x].properties?.role).toBe('boatwright');
    });

    it('stands once in a town of several quarters, in the one the party arrives in', () => {
        const city = buildCityInstance({
            rng: createRng('port'), locationId: 'loc_city_0_0', name: 'Port', difficulty: 3,
            sizeId: 'large_town', biome: 'coast', shore: 'on'
        });
        expect(city.rooms.length).toBeGreaterThan(1);
        expect(boatwrights(city.rooms[0])).toHaveLength(1);
        /* The one in the street; a boathouse in another quarter keeps its own, which is fine. */
        city.rooms.slice(1).forEach(room =>
            expect(boatwrights(room).filter(cell => cell.type === 'path')).toHaveLength(0));
    });
});
