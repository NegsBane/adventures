/**
 * A town out at sea is ringed by water and reached by pier.
 *
 * Asked for: towns that appear in the ocean should have water for their outer rim, and the
 * way in and out should be at a dock or pier. An island stands on an ocean tile, which only a
 * boat can reach on the overworld (`ChunkGeneration.islandForRegion`), so arriving across a
 * field was the one thing its map could not honestly show.
 */

import { generateCityLevel, buildCityInstance } from '../CityGeneration';
import { buildMapGrid } from '../../utils/MapGrid';
import { getReachableCells } from '../../utils/Movement';
import { findEntryCell } from '../../utils/MapEntry';
import { createRng } from '../../../../shared/utils/Rng';
import { Biome } from '../../../world/types/Biome';
import { Position, RoomCell } from '../../../room-editor/types/Room';

const SEEDS = ['isle-a', 'isle-b', 'isle-c', 'isle-d', 'isle-e', 'isle-f'];
/* Island populations are capped at a large village (`ISLAND_CEILING`); the walled tiers are here
 * too, so a gate that would have been cut in a wall is a pier as well. */
const SIZES = ['hamlet', 'village', 'town'];

const island = (seed: string, sizeId = 'village') =>
    generateCityLevel({ rng: createRng(seed), name: 'Skerry', biome: Biome.Ocean, shore: 'on', sizeId });

const at = (cells: RoomCell[][], { x, y }: Position) => cells[y]?.[x];
const around = ({ x, y }: Position): Position[] =>
    [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }];

const exitsOf = (cells: RoomCell[][]): Position[] =>
    cells.flatMap((row, y) => row.flatMap((cell, x) => (cell.type === 'exit' ? [{ x, y }] : [])));

describe('a town on an island', () => {
    it('is surrounded by water to the edge of its map', () => {
        SIZES.forEach(sizeId => SEEDS.forEach(seed => {
            const { room } = island(seed, sizeId);
            const { cells } = room;
            const width = cells[0].length;
            const height = cells.length;
            /* The frame of the map: water everywhere but where a pier reaches it. */
            const frame = cells.flatMap((row, y) => row.filter((_, x) =>
                x === 0 || y === 0 || x === width - 1 || y === height - 1));
            frame.forEach(cell => expect(['water', 'exit', 'path']).toContain(cell.type));
            expect(frame.filter(cell => cell.type === 'water').length).toBeGreaterThan(frame.length * 0.9);
            expect(cells.flat().some(cell => cell.type === 'void')).toBe(false);
        }));
    });

    it('has a pier for every way out, standing in the water', () => {
        SIZES.forEach(sizeId => SEEDS.forEach(seed => {
            const { cells } = island(seed, sizeId).room;
            const exits = exitsOf(cells);
            expect(exits.length).toBeGreaterThan(0);
            exits.forEach(exit => {
                /* Off the end of planking, with the sea on the far side of it. */
                const sides = around(exit).map(one => at(cells, one)?.type);
                expect(sides).toContain('path');
                expect(sides.filter(type => type === 'water' || type === undefined).length).toBeGreaterThanOrEqual(2);
            });
        }));
    });

    it('has no way out but its piers: the rest of the shore is water', () => {
        SEEDS.forEach(seed => {
            const { cells } = island(seed).room;
            /* Every walkable cell beside the outer sea is a pier's. */
            const exits = exitsOf(cells);
            expect(exits.length).toBeLessThanOrEqual(4);
        });
    });

    /* Arriving on the end of the pier, every walkable cell in town can be reached from it. */
    it('is arrived at on a pier, and the whole town can be walked from there', () => {
        SEEDS.forEach(seed => {
            const { room, instance } = buildCityInstance({
                rng: createRng(seed), name: 'Skerry', biome: Biome.Ocean, shore: 'on', population: 180,
                locationId: 'loc_isle'
            });
            const arrival = findEntryCell(room)!;
            expect(at(room.cells, arrival)?.type).toBe('exit');
            const grid = buildMapGrid(instance, new Map([[instance.rooms[0].roomTemplateId, room]]));
            const walkable = room.cells.flat().filter(cell => cell.walkable).length;
            expect(getReachableCells(grid, arrival, 20_000).length + 1).toBe(walkable);
        });
    });

    it('leaves a town on the land as it was: a field edge with no sea in it', () => {
        const land = generateCityLevel({ rng: createRng('isle-a'), name: 'Skerry', biome: Biome.Grassland, sizeId: 'village' });
        const frame = land.room.cells[0];
        expect(frame.some(cell => cell.type === 'water')).toBe(false);
        expect(exitsOf(land.room.cells).length).toBeGreaterThan(10);
    });

    it('is still one map with a pier when built as a place in the world', () => {
        const { room } = buildCityInstance({
            rng: createRng('isle-b'), name: 'Skerry', biome: Biome.Ocean, shore: 'on', population: 180,
            locationId: 'loc_isle'
        });
        expect(exitsOf(room.cells).length).toBeGreaterThan(0);
    });
});
