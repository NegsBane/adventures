/**
 * The whole town on one map: every quarter laid where it lies, by the middle of town each
 * one records (`Room.anchor`).
 */

import { buildCityInstance } from '../../data/CityGeneration';
import { drawTownMap, peopleInTown, exitMarks, EXIT_SPACING } from '../TownMap';
import { colourAt, crossingsOn, OUT_COLOUR } from '../LocalMap';
import { createRng } from '../../../../shared/utils/Rng';

const city = () => buildCityInstance({
    rng: createRng('townmap'), locationId: 'loc_city_0_0', name: 'Bigtown', difficulty: 3, sizeId: 'city'
});

describe('drawTownMap', () => {
    it('lays every quarter of a city on one map, side by side rather than stacked', () => {
        const built = city();
        expect(built.instances.length).toBeGreaterThan(1);

        const drawing = drawTownMap(built.instances, new Map(built.rooms.map(room => [room.id, room])))!;
        expect(drawing.quarters).toHaveLength(built.instances.length);

        /* Wider and taller than any one quarter, which stacking at the origin would not be. */
        const widest = Math.max(...built.rooms.map(room => room.dimensions.width));
        const tallest = Math.max(...built.rooms.map(room => room.dimensions.height));
        expect(drawing.width).toBeGreaterThan(widest);
        expect(drawing.height).toBeGreaterThan(tallest);

        /* And no two quarters' labels land on the same place. */
        const centres = new Set(drawing.quarters.map(q => `${q.centre.x},${q.centre.y}`));
        expect(centres.size).toBe(drawing.quarters.length);
    });

    it('puts the party where it stands, shifted into the town', () => {
        const built = city();
        const templates = new Map(built.rooms.map(room => [room.id, room]));
        const core = built.instances[0];
        const anchor = built.rooms[0].anchor!;
        const withParty = [{
            ...core,
            entities: [{
                id: 'p', characterId: 'c', position: { ...anchor }, roomInstanceId: 'r', faction: 'party' as const
            }]
        }, ...built.instances.slice(1)];

        const drawing = drawTownMap(withParty, templates)!;
        expect(drawing.party).toHaveLength(1);

        /* Standing on the middle of town: the same spot on the town map as the core's label sits near. */
        const at = drawing.party[0];
        expect(at.x).toBeGreaterThanOrEqual(0);
        expect(at.y).toBeGreaterThanOrEqual(0);
        expect(at.x).toBeLessThan(drawing.width);
        expect(at.y).toBeLessThan(drawing.height);
    });

    /*
     * Regression: quarters' maps overlap a great deal, and splitting the overlap by the nearer
     * middle let one quarter's bare margin lie over its neighbour's buildings. Every building is
     * on exactly one map, so every floor of every building must show on the town map.
     */
    it('never covers a building with a neighbour\'s bare ground', () => {
        const built = city();
        const drawing = drawTownMap(built.instances, new Map(built.rooms.map(room => [room.id, room])))!;
        const minX = Math.min(...built.rooms.map(room => -room.anchor!.x));
        const minY = Math.min(...built.rooms.map(room => -room.anchor!.y));
        /*
         * Bare ground is what must never win over a building. Two quarters can each have a real
         * building on one town cell — a quarter builds against its own wall, and that wall can
         * lie inside its neighbour's ground — and either answer is right there.
         */
        const bare = new Set(['grass', 'sand', 'snow', 'rubble'].map(type =>
            colourAt({ type: type as 'grass', walkable: true }).toLowerCase()));
        const hex = (at: number) => '#' + [0, 1, 2]
            .map(k => drawing.pixels[at * 4 + k].toString(16).padStart(2, '0')).join('');

        let floors = 0;
        let hidden = 0;
        built.rooms.forEach(room => room.cells.forEach((row, y) => row.forEach((cell, x) => {
            if (cell.type !== 'floor') return;
            floors++;
            const at = (y - room.anchor!.y - minY) * drawing.width + (x - room.anchor!.x - minX);
            if (bare.has(hex(at).toLowerCase())) hidden++;
        })));

        expect(floors).toBeGreaterThan(0);
        expect(hidden).toBe(0);
    });

    /*
     * Regression: each quarter's ground was measured round its own buildings and never cut where
     * the next quarter began, so two maps claimed the same stretch of town — 40,786 shared cells
     * over six towns, walls standing in the next quarter's streets. Each quarter now has only
     * the ground it owns. What is left shared is the odd cell at a corner where three meet.
     */
    it('gives no two quarters the same ground', () => {
        const built = city();
        const claims = new Map<string, number>();
        let ground = 0;
        built.rooms.forEach(room => room.cells.forEach((row, y) => row.forEach((cell, x) => {
            if (cell.type === 'void') return;
            ground++;
            const key = `${x - room.anchor!.x},${y - room.anchor!.y}`;
            claims.set(key, (claims.get(key) ?? 0) + 1);
        })));
        const shared = [...claims.values()].filter(count => count > 1).length;

        expect(shared).toBeLessThan(ground * 0.005);
    });

    it('marks both ends of every street into the next quarter', () => {
        const built = city();
        const drawing = drawTownMap(built.instances, new Map(built.rooms.map(room => [room.id, room])))!;
        const streets = new Set(built.instances.flatMap(map => map.connections)
            .filter(street => street.kind === 'district')
            .map(street => street.id));

        expect(streets.size).toBeGreaterThan(0);
        expect(drawing.crossings).toHaveLength(streets.size * 2);
    });

    it('marks the ways out of a walled town, each on a way out', () => {
        const built = city();
        const drawing = drawTownMap(built.instances, new Map(built.rooms.map(room => [room.id, room])))!;
        expect(drawing.exits.length).toBeGreaterThan(0);

        const [r, g, b] = [1, 3, 5].map(at => parseInt(OUT_COLOUR.slice(at, at + 2), 16));
        drawing.exits.forEach(at => {
            const index = (at.y * drawing.width + at.x) * 4;
            expect([...drawing.pixels.slice(index, index + 3)]).toEqual([r, g, b]);
        });
    });

    it('gives the minimap the same crossings, one map at a time', () => {
        const built = city();
        const drawing = drawTownMap(built.instances, new Map(built.rooms.map(room => [room.id, room])))!;
        const each = built.instances.flatMap(map => crossingsOn(map, map.rooms[0].roomTemplateId));
        expect(each).toHaveLength(drawing.crossings.length);
        expect(crossingsOn(built.instances[0], 'somewhere else')).toEqual([]);
    });

    it('draws a one-map town as it is', () => {
        const built = buildCityInstance({
            rng: createRng('hamlet'), locationId: 'loc_city_1_1', name: 'Wick', difficulty: 1, sizeId: 'village'
        });
        const drawing = drawTownMap(built.instances, new Map(built.rooms.map(room => [room.id, room])))!;
        expect(drawing.width).toBe(built.room.dimensions.width);
        expect(drawing.height).toBe(built.room.dimensions.height);
    });
});

describe('exitMarks', () => {
    it('marks a gate once, in its middle', () => {
        expect(exitMarks([{ x: 4, y: 0 }, { x: 5, y: 0 }, { x: 6, y: 0 }])).toEqual([{ x: 5, y: 0 }]);
    });

    it('marks two gates apart', () => {
        expect(exitMarks([{ x: 0, y: 10 }, { x: 40, y: 10 }])).toHaveLength(2);
    });

    it('spaces marks along an open edge rather than covering it', () => {
        const edge = Array.from({ length: 100 }, (_, x) => ({ x, y: 0 }));
        const marks = exitMarks(edge);

        expect(marks.length).toBeGreaterThan(2);
        expect(marks.length).toBeLessThanOrEqual(Math.ceil(100 / EXIT_SPACING) + 1);
        marks.forEach((one, i) => marks.slice(i + 1).forEach(other =>
            expect(Math.abs(one.x - other.x)).toBeGreaterThanOrEqual(EXIT_SPACING)));
    });
});

describe('peopleInTown', () => {
    it('lists everybody standing about in every quarter, each once, with a trade to group by', () => {
        const built = city();
        const templates = new Map(built.rooms.map(room => [room.id, room]));
        const people = peopleInTown(built.instances, templates, 7);

        const markers = built.rooms.reduce((total, room) =>
            total + room.cells.flat().filter(cell => cell.placementType === 'npc_location').length, 0);
        expect(people).toHaveLength(markers);
        expect(new Set(people.map(person => person.id)).size).toBe(people.length);
        expect(new Set(people.map(person => person.mapId)).size).toBeGreaterThan(1);
        people.forEach(person => {
            expect(person.name.length).toBeGreaterThan(0);
            expect(person.trade).toMatch(/^[A-Z]/);
        });
    });

    it('never gives two people in one town the same name', () => {
        /* Six hundred-odd people; reported as two Gests, two Dains and two Yrsas in Yewdale. */
        const built = city();
        const templates = new Map(built.rooms.map(room => [room.id, room]));
        const names = peopleInTown(built.instances, templates, 7).map(person => person.name);
        expect(new Set(names).size).toBe(names.length);
    });

    it('names the same people the same way every time', () => {
        const built = city();
        const templates = new Map(built.rooms.map(room => [room.id, room]));
        expect(peopleInTown(built.instances, templates, 7).map(person => person.name))
            .toEqual(peopleInTown(built.instances, templates, 7).map(person => person.name));
    });
});
