/**
 * The minimap's marks over its pixels. The colours themselves are `utils/LocalMap.ts`'s, tested
 * there; jsdom has no canvas, so what is checked here is what is laid over it.
 */

import { render } from '@testing-library/react';
import { LocalMap } from '../LocalMap';
import { buildCityInstance } from '../../data/CityGeneration';
import { crossingsOn, exitsOn } from '../../utils/LocalMap';
import { createRng } from '../../../../shared/utils/Rng';

const city = buildCityInstance({
    rng: createRng('townmap'), locationId: 'loc_city_0_0', name: 'Bigtown', difficulty: 3, sizeId: 'city'
});
const templates = new Map(city.rooms.map(room => [room.id, room]));

describe('LocalMap', () => {
    /* No 2D context, said quietly: the component already bails without one. */
    beforeEach(() => {
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    });
    afterAll(() => jest.restoreAllMocks());

    it('puts a magenta dot on every street into the next quarter', () => {
        const quarter = city.instances[0];
        const expected = crossingsOn(quarter, quarter.rooms[0].roomTemplateId);
        expect(expected.length).toBeGreaterThan(0);

        const { container } = render(<LocalMap instance={quarter} templates={templates} />);
        expect(container.querySelectorAll('.local-map-crossing')).toHaveLength(expected.length);
        expect(container.querySelector('canvas')?.getAttribute('title')).toMatch(/Magenta/);
    });

    it('puts none on a map that is the whole place', () => {
        const village = buildCityInstance({
            rng: createRng('hamlet'), locationId: 'loc_city_1_1', name: 'Wick', difficulty: 1, sizeId: 'village'
        });
        const { container } = render(<LocalMap
            instance={village.instances[0]}
            templates={new Map(village.rooms.map(room => [room.id, room]))}
        />);
        expect(container.querySelectorAll('.local-map-crossing')).toHaveLength(0);
        expect(container.querySelector('canvas')?.getAttribute('title')).not.toMatch(/Magenta/);
    });

    it('hides a crossing on ground nobody has seen', () => {
        const quarter = city.instances[0];
        const { container } = render(
            <LocalMap instance={quarter} templates={templates} explored={new Set()} />);
        expect(container.querySelectorAll('.local-map-crossing')).toHaveLength(0);
    });

    /* Asked for 2026-10-30: a green circle on a town's ways out, as the crossings are magenta. */
    describe('the ways out of town', () => {
        const village = buildCityInstance({
            rng: createRng('hamlet'), locationId: 'loc_city_1_1', name: 'Wick', difficulty: 1, sizeId: 'village'
        });
        const room = village.rooms[0];
        const villageTemplates = new Map(village.rooms.map(one => [one.id, one]));

        it('puts one green dot on each gate, however many cells wide it is', () => {
            const gates = exitsOn(room.cells);
            expect(gates.length).toBeGreaterThan(0);
            gates.forEach(gate => {
                expect(room.cells[gate.at.y][gate.at.x].type).toBe('exit');
                expect(gate.cells).toContainEqual(gate.at);
            });
            const exitCells = room.cells.flat().filter(cell => cell.type === 'exit').length;
            expect(gates.reduce((sum, gate) => sum + gate.cells.length, 0)).toBe(exitCells);

            const { container } = render(<LocalMap instance={village.instances[0]} templates={villageTemplates} />);
            expect(container.querySelectorAll('.local-map-exit')).toHaveLength(gates.length);
            expect(container.querySelector('canvas')?.getAttribute('title')).toMatch(/Green dot/);
        });

        it('hides a gate nobody has seen', () => {
            const { container } = render(
                <LocalMap instance={village.instances[0]} templates={villageTemplates} explored={new Set()} />);
            expect(container.querySelectorAll('.local-map-exit')).toHaveLength(0);
        });

        it('marks none outside a town', () => {
            const elsewhere = { ...village.instances[0], locationId: 'loc_dungeon_1_1' };
            const { container } = render(<LocalMap instance={elsewhere} templates={villageTemplates} />);
            expect(container.querySelectorAll('.local-map-exit')).toHaveLength(0);
        });
    });
});
