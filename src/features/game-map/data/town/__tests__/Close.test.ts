import { buildCityInstance, CityOptions, generateCityLevel, quarterOf, quartersOf } from '../../CityGeneration';
import { Biome } from '../../../../world/types/Biome';
import { createRng, hashSeed } from '../../../../../shared/utils/Rng';
import { drawnTogether } from '../Close';
import { streamPlots } from '../PlotStream';

const town = (seed: number, population: number, layout: number, more: Partial<CityOptions> = {}) =>
    buildCityInstance({ rng: createRng(seed), name: 'Testing', population, biome: Biome.Grassland, locationId: `loc_${seed}`, layout, ...more });
const level = (seed: number, population: number, layout: number, quarter = 0) =>
    generateCityLevel({ rng: createRng(seed), name: 'Testing', population, biome: Biome.Grassland, layout, quarter });

/** What a lean-to against the town wall may be: how many fit there depends on the wall, and not on what the town decided. */
const BY_THE_WALL = new Set(['tenement', 'cottage', 'house', 'watch_post', 'guardhouse', 'worker_housing', 'warehouse', 'smithy']);
const builtIn = (seed: number, population: number, layout: number): string[] => {
    const first = level(seed, population, layout);
    return [first, ...Array.from({ length: first.quarters - 1 }, (_, at) => level(seed, population, layout, at + 1))]
        .flatMap(one => one.parts.map(({ part }) => part.id)).filter(id => !BY_THE_WALL.has(id)).sort();
};

describe('sites drawn in toward the middle', () => {
    it('are the same sites, on less than half the ground, and still apart', () => {
        const wide = streamPlots(11, 60, 2);
        const close = drawnTogether(wide);
        expect(close.map(({ index, width, height, ring }) => [index, width, height, ring])).toEqual(wide.map(({ index, width, height, ring }) => [index, width, height, ring]));
        const area = (sites: typeof wide): number => (Math.max(...sites.map(one => one.x + one.width)) - Math.min(...sites.map(one => one.x)))
            * (Math.max(...sites.map(one => one.y + one.height)) - Math.min(...sites.map(one => one.y)));
        expect(area(close)).toBeLessThan(area(wide) * 0.5);
        close.forEach((a, i) => close.slice(i + 1).forEach(b => {
            const apart = Math.max(a.x - b.x - b.width, b.x - a.x - a.width, a.y - b.y - b.height, b.y - a.y - a.height);
            expect(apart).toBeGreaterThanOrEqual(2);
        }));
    });

    it('do not know how large the town becomes: it still contains the village it was', () => {
        const village = drawnTogether(streamPlots(12, 14, 2));
        expect(drawnTogether(streamPlots(12, 70, 2)).slice(0, 14)).toEqual(village);
    });
});

describe('a town that stands close', () => {
    it('has the same in it as it had', () => {
        ([[21, 200], [22, 900], [23, 2600]] as const).forEach(([seed, population]) =>
            expect(builtIn(seed, population, 3)).toEqual(builtIn(seed, population, 2)));
    }, 30000);

    it('has a street near all of its open ground', () => {
        [31, 32, 33].forEach(seed => {
            const { room } = level(seed, 900, 3);
            const { width, height } = room.dimensions;
            /* From every street over the grass: how many steps to the last blade of it. */
            const far = new Map<number, number>();
            const queue: number[] = [];
            room.cells.forEach((row, y) => row.forEach((cell, x) => { if (cell.type === 'path' || cell.type === 'steps') { far.set(y * width + x, 0); queue.push(y * width + x); } }));
            for (let k = 0; k < queue.length; k++) {
                [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
                    const x = queue[k] % width + dx, y = Math.floor(queue[k] / width) + dy, next = y * width + x;
                    if (x < 0 || y < 0 || x >= width || y >= height || far.has(next) || room.cells[y][x].type !== 'grass') return;
                    far.set(next, far.get(queue[k])! + 1);
                    queue.push(next);
                });
            }
            expect(Math.max(...far.values())).toBeLessThanOrEqual(6);
        });
    });

    /** Two quarters across, their seam ran through the middle: the square was cut off from the core, and filled in with wall. */
    it('has its square in its core, where one can walk, however many quarters there are', () => {
        [41, 42, 43, 44, 45, 46].forEach(seed => {
            const core = level(seed, 2400, 3);
            expect(core.quarters).toBeGreaterThan(1);
            const { x, y, width, height } = core.plaza;
            const cells = core.room.cells.slice(y, y + height).flatMap(row => row.slice(x, x + width));
            expect(cells.filter(cell => cell.walkable).length).toBeGreaterThan(width * height * 0.5);
        });
    }, 30000);

    it('puts the first site into the core', () => {
        const sites = drawnTogether(streamPlots(13, 160, 2));
        const tiles = quartersOf(sites, true);
        expect(tiles.length).toBeGreaterThan(1);
        expect(quarterOf(sites, 0, tiles)).toBe(0);
    });
});

/**
 * Towns are made again from their seed whenever they are loaded: one that a party has been in must
 * come out cell for cell as it was. These are the second layout's, as the generator made them
 * before there was a third (2026-12-31). If the shipped designs are changed the numbers change too.
 */
it('leaves a town of the second layout as it was, to the last cell', () => {
    const made = (seed: number, population: number, biome: Biome): number =>
        hashSeed(JSON.stringify(town(seed, population, 2, { biome }).rooms.map(room => [room.cells, room.heights, room.landmarks])));
    expect(made(4, 90, Biome.Forest)).toBe(2224045482);
    expect(made(5, 800, Biome.Coast)).toBe(324716356);
    expect(made(7, 2600, Biome.Grassland)).toBe(1374409343);
});
