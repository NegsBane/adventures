import { buildCityInstance } from '../../game-map/data/CityGeneration';
import { findPlacements } from '../../game-map/utils/Spawning';
import { createRng } from '../../../shared/utils/Rng';
import { CELL_TYPES, CellType } from '../../room-editor/types/Room';
import { layoutOf, placeOrder } from '../utils/Places';
import { drawnAs, townOf, withYards } from '../utils/Yards';
import { withHomes } from '../utils/Homes';

const town = (seed: number, population: number, biome = 'grassland') => {
    const built = buildCityInstance({ rng: createRng(seed), name: 'Testing', population, biome, locationId: `loc_${seed}` });
    const templates = new Map(built.rooms.map(room => [room.id, room]));
    const map = built.instances[0];
    const layout = layoutOf(map, templates);
    return { map, templates, layout, ...townOf(map, templates, layout) };
};
/** What bodies bump into on the stage, by the engine's word for it. */
const PASSED = new Set(['flowers', 'grain_field', 'vegetable_field', 'garden_plot', 'berry_bushes', 'vine_rows', 'herb_field', 'mushroom_bed', 'desert_orchard']);

describe('yards and streets', () => {
    const towns = [town(1, 40), town(2, 120), town(3, 900), town(4, 400, 'desert'), town(5, 2600)];

    it('fill a town: things all along its streets, and a house for every few steps of them', () => {
        const { yards, homes } = towns[2];
        expect(homes.length).toBeGreaterThan(55);
        expect(yards.size).toBeGreaterThan(350);
        expect([...yards.values()].filter(kind => kind === 'market_stall').length).toBeGreaterThan(1);
        /* And no more than a page in a browser can draw. */
        towns.forEach(one => expect([...one.yards.values()].filter(kind => !PASSED.has(kind)).length).toBeLessThanOrEqual(720));
    });

    it('leave everything reachable: whoever could be walked to still can, past every fence', () => {
        towns.forEach(({ layout, homes, yards }) => {
            const { width, height, kinds } = layout;
            const shut = new Uint8Array(width * height);
            kinds.forEach((kind, i) => { if (!CELL_TYPES[kind as CellType]?.walkable) shut[i] = 1; });
            homes.forEach(({ x, y, w, h }) => { for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) shut[cy * width + cx] = 1; });
            const reach = (closed: Uint8Array): Set<number> => {
                const from = kinds.findIndex((kind, i) => kind === 'path' && !closed[i]);
                const seen = new Set([from]);
                const queue = [from];
                for (let k = 0; k < queue.length; k++) {
                    const x = queue[k] % width;
                    [[-1, x > 0], [1, x < width - 1], [-width, true], [width, true]].forEach(([step, there]) => {
                        const next = queue[k] + (step as number);
                        if (!there || next < 0 || next >= width * height || closed[next] || seen.has(next)) return;
                        seen.add(next);
                        queue.push(next);
                    });
                }
                return seen;
            };
            const before = reach(shut);
            const closed = Uint8Array.from(shut);
            yards.forEach((kind, i) => { if (!PASSED.has(kind)) closed[i] = 1; });
            const after = reach(closed);
            before.forEach(i => { if (!closed[i]) expect(after.has(i)).toBe(true); });
        });
    });

    it('put nothing on a street but stalls and what belongs on a market, and nothing where somebody stands or a door opens', () => {
        towns.forEach(({ map, templates, layout, yards }) => {
            const { width, kinds } = layout;
            const people = new Set(findPlacements(map, templates).map(({ position }) => (position.y - layout.minY) * width + position.x - layout.minX));
            yards.forEach((kind, i) => {
                if (kinds[i] === 'path') expect(['market_stall', 'cart', 'wagon', 'sacks', 'barrel', 'crate', 'trough', 'haystack', 'lumber_yard']).toContain(kind);
                else expect(['grass', 'flowers', 'sand', 'snow', 'rubble', 'floor']).toContain(kinds[i]);
                expect(people.has(i)).toBe(false);
                [i - 1, i + 1, i - width, i + width].forEach(next => expect(['door', 'steps', 'exit']).not.toContain(kinds[next]));
            });
        });
    });

    it('are the same each time, in every season, and only the stage and the maps know them', () => {
        const { map, templates, layout, yards } = towns[1];
        const again = town(2, 120);
        expect([...again.yards]).toEqual([...yards]);
        const shown = withYards(map, templates, layout);
        const white = withYards(map, templates, layoutOf(map, templates, true), true);
        yards.forEach((kind, i) => {
            expect(shown.kinds[i]).toBe(kind);
            /* Snow lies on the beds; a fence stands in it. */
            expect(white.kinds[i]).toBe(PASSED.has(kind) ? 'snow' : kind);
        });
        const order = placeOrder(map, shown, { x: 20, y: 20 }, { hour: 9 });
        expect(order.legend).toEqual(expect.arrayContaining(['fence']));
        const room = templates.get(map.rooms[0].roomTemplateId)!;
        const drawn = withHomes([map], templates).get(room.id)!;
        const [i, kind] = [...yards].find(([at]) => layout.kinds[at] === 'grass')!;
        const [x, y] = [i % layout.width + layout.minX, Math.floor(i / layout.width) + layout.minY];
        expect(drawn.cells[y][x].type).toBe(drawnAs(kind));
        expect(room.cells[y][x].type).toBe('grass');
        yards.forEach(one => expect(CELL_TYPES[drawnAs(one)]).toBeDefined());
        /* A place that is no town has none. */
        expect(withYards({ ...map, id: 'base_1' }, templates, layout)).toBe(layout);
    });

    it('are there in the mountains too, whose ground is rubble on the map: a town had no house more than its shops there', () => {
        const { map, templates, layout, homes } = town(6, 400, 'mountains');
        expect(layout.kinds.filter(kind => kind === 'rubble').length).toBeGreaterThan(500);
        expect(homes.length).toBeGreaterThan(20);
        const shown = withYards(map, templates, layout);
        /* A heap here and there, and none in a kitchen. */
        expect(shown.kinds.filter(kind => kind === 'rubble').length).toBeLessThan(layout.kinds.filter(kind => kind === 'rubble').length / 6);
        homes.forEach(({ x, y }) => expect(shown.kinds[y * layout.width + x]).toBe('grass'));
    });

    it('stand in the sand of a desert as things do there', () => {
        const kinds = [...towns[3].yards.values()];
        expect(kinds).toEqual(expect.arrayContaining(['palm', 'stone_fence']));
        expect(kinds).not.toContain('grain_field');
    });
});
