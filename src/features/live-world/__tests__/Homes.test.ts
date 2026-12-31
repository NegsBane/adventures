import { buildCityInstance } from '../../game-map/data/CityGeneration';
import { createRng } from '../../../shared/utils/Rng';
import { homesOf, withHomes } from '../utils/Homes';
import { layoutOf, placeOrder } from '../utils/Places';

const town = (seed: number, population: number) => {
    const built = buildCityInstance({ rng: createRng(seed), name: 'Testing', population, biome: 'grassland', locationId: `loc_${seed}` });
    const templates = new Map(built.rooms.map(room => [room.id, room]));
    const map = built.instances[0];
    return { map, templates, layout: layoutOf(map, templates) };
};

describe('houses on free ground', () => {
    it('stand on grass, in rows with open ground around each row, and with a street before the door', () => {
        for (const [seed, population] of [[1, 120], [3, 900]]) {
            const { map, templates, layout } = town(seed, population);
            const homes = homesOf(map, templates, layout);
            expect(homes.length).toBeGreaterThan(8);
            const doors = new Map<string, number>();
            homes.forEach(({ x, y, w, h, door }) => { for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) { expect(doors.has(`${cx},${cy}`)).toBe(false); doors.set(`${cx},${cy}`, door); } });
            const kindAt = (x: number, y: number) => layout.kinds[y * layout.width + x];
            homes.forEach(({ x, y, w, h, door }) => {
                for (let cy = y - 1; cy <= y + h; cy++) {
                    for (let cx = x - 1; cx <= x + w; cx++) {
                        const beside = cy < y || cx < x || cy === y + h || cx === x + w;
                        if (!beside) expect(['grass', 'flowers']).toContain(kindAt(cx, cy));
                        /* Wall to wall only with one of the same row, whose door looks the same way. */
                        else if (doors.has(`${cx},${cy}`)) expect(doors.get(`${cx},${cy}`)).toBe(door);
                        else expect(['grass', 'flowers', 'path']).toContain(kindAt(cx, cy));
                    }
                }
                const front = [[x + Math.floor((w - 1) / 2), y + h], [x + w, y + Math.floor((h - 1) / 2)], [x + Math.floor((w - 1) / 2), y - 1], [x - 1, y + Math.floor((h - 1) / 2)]][door];
                expect(kindAt(front[0], front[1])).toBe('path');
            });
        }
    });

    it('are the same ones each time, and only in towns', () => {
        const { map, templates, layout } = town(1, 120);
        expect(homesOf(map, templates, layout)).toEqual(homesOf(map, templates, layout));
        expect(homesOf({ ...map, id: 'base_1' }, templates, layout)).toEqual([]);
    });

    it('are said to the stage with the place', () => {
        const { map, templates, layout } = town(1, 120);
        const homes = homesOf(map, templates, layout);
        const order = placeOrder(map, layout, { x: 20, y: 20 }, { hour: 9 }, homes);
        expect(order.homes).toHaveLength(homes.length);
        expect(placeOrder(map, layout, { x: 20, y: 20 }, { hour: 9 }).homes).toBeUndefined();
    });

    it('are on the maps, and leave the rooms themselves alone', () => {
        const { map, templates, layout } = town(1, 120);
        const room = templates.get(map.rooms[0].roomTemplateId)!;
        const before = JSON.stringify(room.cells);
        const shown = withHomes([map], templates);
        const cells = shown.get(room.id)!.cells;
        homesOf(map, templates, layout).forEach(({ x, y, w, h }) => {
            const types: string[] = [];
            for (let cy = y; cy < y + h; cy++) {
                for (let cx = x; cx < x + w; cx++) types.push(cells[cy + layout.minY - map.rooms[0].origin.y][cx + layout.minX - map.rooms[0].origin.x].type);
            }
            expect(types.filter(type => type === 'door')).toHaveLength(1);
            expect(types.filter(type => type === 'wall')).toHaveLength(2 * (w + h) - 5);
        });
        expect(JSON.stringify(room.cells)).toBe(before);
        /* Drawn once: the maps ask at every step. */
        expect(withHomes([map], templates).get(room.id)).toBe(shown.get(room.id));
        expect(withHomes([{ ...map, id: 'base_1' }], templates)).toBe(templates);
    });
});
