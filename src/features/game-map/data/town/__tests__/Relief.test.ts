import { FactionId } from '../../../../factions/types/Faction';
import { buildCityInstance, CityLevel, generateCityLevel, TOWN_LAYOUT } from '../../CityGeneration';
import { createRng } from '../../../../../shared/utils/Rng';
import { climbable, groundOf, levelIn, STAIRS_MOST, WALK_UP, wayOf } from '../../../utils/Relief';
import { buildMapGrid } from '../../../utils/MapGrid';
import { findPath } from '../../../utils/Movement';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const make = (seed: number, population: number, more: Partial<Parameters<typeof generateCityLevel>[0]> = {}): CityLevel =>
    generateCityLevel({ rng: createRng(seed), name: 'Testing', population, biome: 'grassland', ...more });

/* Every size there is, on every kind of ground, held by whoever builds a keep, and an island. */
const towns: Array<[string, CityLevel]> = [];
beforeAll(() => {
    [30, 90, 300, 700, 1500].forEach(population => [1, 2, 3, 4].forEach(seed =>
        towns.push([`${population} people, seed ${seed}`, make(seed, population, { biome: ['grassland', 'desert', 'mountains', 'swamp'][seed - 1] })])));
    [5, 6].forEach(seed => towns.push([`a keep, seed ${seed}`, make(seed, 600, { faction: FactionId.Crown })]));
    [7, 8].forEach(seed => towns.push([`an island, seed ${seed}`, make(seed, 400, { biome: 'ocean' })]));
    [1, 2].forEach(quarter => towns.push([`a quarter of a city, ${quarter}`, make(9, 3000, { quarter })]));
}, 60000);

describe('the ground a town stands on', () => {
    it('rises in nearly every town, and many have terraces with stairs', () => {
        const high = towns.filter(([, town]) => Math.max(0, ...(town.room.heights ?? []).flat()) >= 3);
        expect(high.length).toBeGreaterThan(towns.length * 0.8);
        const stairs = towns.filter(([, town]) => town.room.cells.flat().some(cell => cell.type === 'steps'));
        expect(stairs.length).toBeGreaterThan(towns.length * 0.5);
    });

    it('can be walked everywhere from the way in, up slopes and stairs, and never over a ledge', () => {
        towns.forEach(([name, town]) => {
            const { cells, heights } = town.room;
            const ground = groundOf(cells, heights);
            const seen = new Set([`${town.entry.x},${town.entry.y}`]);
            const queue = [town.entry];
            while (queue.length > 0) {
                const at = queue.pop()!;
                SIDES.forEach(([dx, dy]) => {
                    const next = { x: at.x + dx, y: at.y + dy };
                    const key = `${next.x},${next.y}`;
                    if (seen.has(key) || !cells[next.y]?.[next.x]?.walkable || !climbable(ground, at, next)) return;
                    seen.add(key);
                    queue.push(next);
                });
            }
            const lost = cells.flatMap((row, y) => row.flatMap((cell, x) => (cell.walkable && !seen.has(`${x},${y}`) ? [`${name}: ${x},${y} ${cell.type}`] : [])));
            expect(lost).toEqual([]);
        });
    });

    it('is level under every building and on its doorsteps, and at the bottom at every way out', () => {
        towns.forEach(([, town]) => {
            const { cells, heights } = town.room;
            town.parts.forEach(({ rect }) => {
                const level = levelIn(heights, rect.x, rect.y);
                for (let y = rect.y; y < rect.y + rect.height; y++) for (let x = rect.x; x < rect.x + rect.width; x++) expect(levelIn(heights, x, y)).toBe(level);
            });
            cells.forEach((row, y) => row.forEach((cell, x) => {
                if (cell.type === 'exit' || cell.type === 'void') expect(levelIn(heights, x, y)).toBe(0);
                /* The sea is level, and so is every pond. */
                if (cell.type === 'water') SIDES.forEach(([dx, dy]) => {
                    if (cells[y + dy]?.[x + dx]?.type === 'water') expect(levelIn(heights, x + dx, y + dy)).toBe(levelIn(heights, x, y));
                });
                /* Whoever opens a door does not stand before a wall. */
                if (cell.type === 'door') SIDES.forEach(([dx, dy]) => {
                    if (cells[y + dy]?.[x + dx]?.walkable) expect(Math.abs(levelIn(heights, x + dx, y + dy) - levelIn(heights, x, y))).toBeLessThanOrEqual(WALK_UP);
                });
            }));
        });
    });

    it('has every stair lead somewhere, over no more than one flight takes', () => {
        towns.forEach(([, town]) => {
            const ground = groundOf(town.room.cells, town.room.heights);
            town.room.cells.forEach((row, y) => row.forEach((cell, x) => {
                if (cell.type !== 'steps') return;
                const way = wayOf(ground, { x, y });
                expect(way).toBeGreaterThanOrEqual(0);
                const top = { x: x + [0, 1, 0, -1][way], y: y + [-1, 0, 1, 0][way] };
                expect(ground.levelAt(top) - ground.levelAt({ x, y })).toBeGreaterThan(WALK_UP);
                expect(ground.levelAt(top) - ground.levelAt({ x, y })).toBeLessThanOrEqual(STAIRS_MOST);
                /* It was a street, and nobody and nothing stands on it. */
                expect(cell.walkable).toBe(true);
                expect(cell.placementType).toBeUndefined();
            }));
        });
    });

    it('changes nothing else: the town is the one it always was, with steps in its streets and more people on them', () => {
        const flat = make(2, 300, { layout: 1 });
        const now = make(2, 300, { layout: 2 });
        expect(flat.room.heights).toBeUndefined();
        expect(flat.room.cells.flat().some(cell => cell.type === 'steps')).toBe(false);
        expect(now.room.dimensions).toEqual(flat.room.dimensions);
        flat.room.cells.forEach((row, y) => row.forEach((cell, x) => {
            const after = now.room.cells[y][x];
            /* (Where rooms are let there are beds now: `Furnish.ts`.) */
            if (cell.type === 'floor' && ['bed', 'table', 'bench', 'hearth'].includes(after.type)) return;
            expect(after.walkable).toBe(cell.walkable);
            if (after.type !== 'steps') expect(after.type).toBe(cell.type);
        }));
        const people = (town: CityLevel) => town.room.cells.flat().filter(cell => cell.placementType === 'npc_location').length;
        expect(people(now)).toBeGreaterThan(people(flat) + 8);
        expect(make(2, 300, { layout: 2 }).room.heights).toEqual(now.room.heights);
    });

    it('is written down with the map, so that a town somebody has been in stays as it was', () => {
        const options = { rng: createRng(4), name: 'Testing', population: 2600, locationId: 'loc_4' };
        buildCityInstance(options).instances.forEach(map => expect(map.layout).toBe(TOWN_LAYOUT));
        const old = buildCityInstance({ ...options, layout: 1 });
        old.instances.forEach(map => expect(map.layout).toBe(1));
        old.rooms.forEach(room => expect(room.heights).toBeUndefined());
    });

    it('holds on the flat map too: a path goes by the stairs, and no step goes over a ledge', () => {
        const built = buildCityInstance({ rng: createRng(2), name: 'Testing', population: 300, biome: 'desert', locationId: 'loc_2' });
        const grid = buildMapGrid(built.instance, new Map(built.rooms.map(room => [room.id, room])));
        const { cells, heights } = built.room;
        const ledges: Array<[{ x: number; y: number }, { x: number; y: number }]> = [];
        cells.forEach((row, y) => row.forEach((cell, x) => {
            if (cell.type === 'path' && cells[y][x + 1]?.type === 'path' && Math.abs(levelIn(heights, x, y) - levelIn(heights, x + 1, y)) > WALK_UP) ledges.push([{ x, y }, { x: x + 1, y }]);
            if (cell.walkable && cells[y][x + 1]?.walkable && cell.type !== 'steps' && cells[y][x + 1].type !== 'steps'
                && Math.abs(levelIn(heights, x, y) - levelIn(heights, x + 1, y)) > WALK_UP) ledges.push([{ x, y }, { x: x + 1, y }]);
        }));
        expect(ledges.length).toBeGreaterThan(0);
        const [from, to] = ledges[Math.floor(ledges.length / 2)];
        const path = findPath(grid, from, to)!;
        expect(path.length).toBeGreaterThan(2);
        [from, ...path].forEach((step, i, all) => { if (i > 0) expect(grid.climbs!(all[i - 1], step)).toBe(true); });
    });
});
