/**
 * Floors under things. A furnished room showed grass and snow wherever something stood, because
 * furniture wanted bare ground, and a floor could not be laid over another one (found in play,
 * 2026-12-30). So: most things stand on any laid floor, which stays under them; a floor takes the
 * place of another, or goes under what stands there; and every rule that counts floors counts these.
 */

import { TILE_RECIPES, isLaid, materialChoice, standsOnFloor, tileRecipe } from '../data/TileRecipes';
import { buildRefusal, buildStep, takeDownTile } from '../utils/Construction';
import { cancelPlan, planRefusal, planTile, stampBlueprint, blueprintFrom } from '../utils/Blueprints';
import { catchUp } from '../utils/CatchUp';
import { comfortOf } from '../utils/Comfort';
import { detectBuildings, purposeRefusal } from '../utils/Buildings';
import { buildBaseMap } from '../data/BaseMap';
import { createBase } from '../utils/Founding';
import { layerOf, setTile, storedTile } from '../utils/BaseTiles';
import { goodsOf, storeItems } from '../utils/Goods';
import { Base, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { ALL_ITEMS } from '../../items/data';
import { Position } from '../../room-editor/types/Room';
import { makeCharacter } from '../../../test/characterFactory';
import { layoutChanges, layoutOf, placeOrder } from '../../live-world/utils/Places';

const idOf = (name: string) => ALL_ITEMS.find(item => item.name === name)!.id;
const pick = (id: string, variant: string) => materialChoice(tileRecipe(id)!, variant)!;
const tile = (id: string, variant: string, under?: BaseTile['under']): BaseTile =>
    ({ state: 'built', built: pick(id, variant).cell, recipe: id, variant, ...(under ? { under } : {}) });
const PLANKS = { built: 'planks', variant: 'plank', recipe: 'floor' };
const SPOT: Position = { x: 3, y: 3 };
const at = (base: Base, spot = SPOT) => storedTile(layerOf(base, 0)!, spot);

/** A base with every station about, and plenty of everything in its store. */
const founded = (): Base => {
    let base = createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Forest, worldSeed: 12345, day: 3, bases: [] });
    [['workbench', 1], ['kiln', 9], ['loom', 11]].forEach(([id, x]) => { base = setTile(base, 0, { x: x as number, y: 9 }, tile(id as string, 'plain')); });
    [3, 4].forEach(x => { base = setTile(base, 0, { x, y: 9 }, { ...tile('sawmill', 'plain'), anchor: '3,9' }); });
    [['Timber', 40], ['Stone', 40], ['Glass', 10], ['Wool', 10]].forEach(([name, count]) => { base = storeItems(base, idOf(name as string), count as number); });
    return base;
};
const wren = makeCharacter({ id: 'wren', name: 'Wren' });

/** Builds something to the end, and says what the log says. */
const build = (from: Base, id: string, variant: string, position = SPOT): { base: Base; entry: string } => {
    let base = from;
    for (let i = 0; i < 80; i++) {
        const step = buildStep({ base, depth: 0, position, recipe: tileRecipe(id)!, choice: pick(id, variant), members: [wren], items: ALL_ITEMS });
        if (step.status === 'refused') throw new Error(step.reason);
        base = step.base;
        if (step.status === 'built') return { base, entry: step.entry };
    }
    throw new Error('never done');
};
const refusal = (base: Base, id: string, variant: string, position = SPOT) =>
    buildRefusal({ base, depth: 0, position, recipe: tileRecipe(id)!, choice: pick(id, variant) });

describe('something on a floor', () => {
    it('keeps the floor under it, and gives it back when it is taken down', () => {
        const floored = setTile(founded(), 0, SPOT, tile('floor', 'plank'));
        const table = build(floored, 'table', 'wood').base;
        expect(at(table)).toEqual(tile('table', 'wood', PLANKS));
        const down = takeDownTile({ base: table, depth: 0, position: SPOT, items: ALL_ITEMS });
        expect(down.ok && at(down.base)).toEqual(tile('floor', 'plank'));
    });

    it('goes on every laid floor and road, whatever it is, and on bare ground as before', () => {
        [['floor', 'dirt'], ['floor', 'flagstone'], ['road', 'gravel'], ['road', 'cobblestone']].forEach(([id, variant]) => {
            const floored = setTile(founded(), 0, SPOT, tile(id, variant));
            expect(refusal(floored, 'bed', 'wood')).toBeNull();
            expect(refusal(floored, 'wall', 'timber')).toBeNull();
        });
        expect(refusal(founded(), 'bed', 'wood')).toBeNull();
        expect(build(founded(), 'table', 'wood').base && at(build(founded(), 'table', 'wood').base)).toEqual(tile('table', 'wood'));
        /* A floor holds one thing. */
        expect(refusal(setTile(founded(), 0, SPOT, tile('table', 'wood', PLANKS)), 'bed', 'wood')).toMatch(/built there already/);
    });

    it('a station of two tiles stands on two floors, of different kinds if need be', () => {
        const beside = { x: 4, y: 3 };
        const floored = setTile(setTile(founded(), 0, SPOT, tile('floor', 'plank')), 0, beside, tile('floor', 'dirt'));
        const mill = build(floored, 'sawmill', 'plain').base;
        expect(at(mill)!.under).toEqual(PLANKS);
        expect(at(mill, beside)!.under).toMatchObject({ built: 'dirt' });
        const down = takeDownTile({ base: mill, depth: 0, position: beside, items: ALL_ITEMS });
        expect(down.ok && [at(down.base)!.built, at(down.base, beside)!.built]).toEqual(['planks', 'dirt']);
    });

    it('but not what is dug into the earth: it says to take the floor up', () => {
        const floored = setTile(founded(), 0, SPOT, tile('floor', 'plank'));
        expect(refusal(floored, 'quarry', 'stone')).toBe('A quarry wants bare ground. Take the plank floor up first.');
        expect(refusal(floored, 'spike_pit', 'wood')).toMatch(/bare ground/);
        /* A stone wall still names the ground it has to stand on. */
        expect(refusal(floored, 'wall', 'stone')).toMatch(/has to stand on gravel, paving or cobblestones/);
        TILE_RECIPES.filter(one => one.category === 'furniture' || one.category === 'stations').forEach(one => expect(standsOnFloor(one)).toBe(true));
    });
});

describe('a floor over another one', () => {
    it('replaces it in one go, and what the old one gives back goes into the store', () => {
        const flagged = setTile(founded(), 0, SPOT, tile('floor', 'flagstone'));
        const stone = goodsOf(flagged).items[idOf('Stone')];
        const planked = build(flagged, 'floor', 'plank');
        expect(at(planked.base)).toEqual(tile('floor', 'plank'));
        expect(goodsOf(planked.base).items[idOf('Stone')]).toBe(stone + 1);
        expect(planked.entry).toBe('Wren finishes a plank floor. 1 Stone goes back into the store.');
        /* A road over a floor too, and a floor over a road. */
        expect(at(build(planked.base, 'road', 'gravel').base)).toEqual(tile('road', 'gravel'));
        expect(at(build(build(planked.base, 'road', 'gravel').base, 'floor', 'mosaic').base)).toEqual(tile('floor', 'mosaic'));
    });

    it('but the same kind again is refused, so that no work is lost', () => {
        const planked = setTile(founded(), 0, SPOT, tile('floor', 'plank'));
        expect(refusal(planked, 'floor', 'plank')).toBe('There is a plank floor there already.');
        expect(refusal(setTile(planked, 0, SPOT, tile('table', 'wood', PLANKS)), 'floor', 'plank')).toBe('There is a plank floor there already.');
    });

    it('goes under furniture that stands there: a room is floored without being emptied', () => {
        const table = setTile(founded(), 0, SPOT, tile('table', 'wood'));
        const floored = build(table, 'floor', 'plank').base;
        expect(at(floored)).toEqual(tile('table', 'wood', PLANKS));
        /* And another kind takes the place of that. */
        const mosaic = build(floored, 'floor', 'mosaic');
        expect(at(mosaic.base)!.under).toMatchObject({ built: 'mosaic' });
        expect(mosaic.entry).toMatch(/1 Timber goes back into the store/);
    });

    it('but not under a wall, a door, what is dug, or a stone wall that needs its gravel', () => {
        const over = (id: string, variant: string, under?: BaseTile['under']) =>
            refusal(setTile(founded(), 0, SPOT, tile(id, variant, under)), 'floor', 'plank');
        expect(over('wall', 'timber')).toMatch(/built there already/);
        expect(over('door', 'wood')).toMatch(/built there already/);
        expect(over('garden_plot', 'dug')).toMatch(/built there already/);
        expect(over('wall', 'stone', { built: 'gravel', recipe: 'road', variant: 'gravel' })).toMatch(/built there already/);
    });

    it('can be planned, cancelled without harm, and is finished by Builders', () => {
        const table = setTile(founded(), 0, SPOT, tile('table', 'wood'));
        const asked = { base: table, depth: 0, position: SPOT, recipe: tileRecipe('floor')!, choice: pick('floor', 'plank') };
        expect(planRefusal(asked)).toBeNull();
        const planned = planTile(asked);
        expect(at(cancelPlan(planned, 0, SPOT))).toEqual(tile('table', 'wood'));
        const finn = makeCharacter({ id: 'finn', name: 'Finn' });
        const staffed = { ...planned, workedDay: 3, stationed: [{ characterId: 'finn', since: 3, at: { x: 1, y: 1 }, role: 'builder' }] };
        const later = catchUp({ base: staffed, today: 6, people: new Map([['finn', finn]]), items: ALL_ITEMS, encountersOff: true });
        expect(at(later.base)).toEqual(tile('table', 'wood', PLANKS));
    });
});

describe('what counts floors', () => {
    /** A room from (2, 2) to (6, 6), nine tiles inside, a door in the south. */
    const room = (): Base => {
        let base = founded();
        for (let y = 2; y <= 6; y++) {
            for (let x = 2; x <= 6; x++) {
                if (x > 2 && x < 6 && y > 2 && y < 6) continue;
                base = setTile(base, 0, { x, y }, x === 4 && y === 6 ? tile('door', 'wood') : tile('wall', 'timber'));
            }
        }
        return base;
    };

    it('counts the one under a table for comfort, and the furniture on it for a purpose', () => {
        const bare = room();
        const [building] = detectBuildings(bare);
        const plain = comfortOf(setTile(bare, 0, SPOT, tile('table', 'wood')), 0, building).comfort;
        const floored = comfortOf(setTile(bare, 0, SPOT, tile('table', 'wood', PLANKS)), 0, building).comfort;
        expect(floored).toBe(plain + 1);
        const kitchen = setTile(setTile(bare, 0, SPOT, tile('table', 'wood', PLANKS)), 0, { x: 4, y: 3 }, tile('hearth', 'stone', PLANKS));
        expect(detectBuildings(kitchen)).toHaveLength(1);
        expect(purposeRefusal(kitchen, 0, detectBuildings(kitchen)[0], 'kitchen')).toBeNull();
    });

    it('is in a template, and a template stamped over another floor replaces it', () => {
        const furnished = setTile(room(), 0, SPOT, tile('table', 'wood', PLANKS));
        const blueprint = blueprintFrom({ base: furnished, building: detectBuildings(furnished)[0], name: 'Room', id: 'b' });
        expect(blueprint.tiles.find(one => one.recipe === 'table')?.under).toEqual({ recipe: 'floor', variant: 'plank' });
        const flagged = setTile(founded(), 0, SPOT, tile('floor', 'flagstone'));
        const stamped = stampBlueprint({ base: flagged, depth: 0, origin: { x: 2, y: 2 }, blueprint: { ...blueprint, tiles: blueprint.tiles.filter(one => one.recipe === 'table') } });
        expect(stamped.placed).toBe(1);
        expect(at(stamped.base)!.plan).toMatchObject({ recipe: 'floor', variant: 'plank', next: { recipe: 'table' } });
        /* Something else on it is no place for a table, whatever the floor. */
        const taken = stampBlueprint({ base: setTile(founded(), 0, SPOT, tile('bench', 'wood')), depth: 0, origin: { x: 2, y: 2 }, blueprint: { ...blueprint, tiles: blueprint.tiles.filter(one => one.recipe === 'table') } });
        expect(taken.placed).toBe(0);
    });
});

describe('what the live world is told', () => {
    const mapOf = (base: Base) => {
        const built = buildBaseMap(base);
        return { map: built.instance, templates: new Map(built.rooms.map(one => [one.id, one])) };
    };

    it('the floor under a thing, in the place and in every change; a save without one is told as before', () => {
        const plain = mapOf(setTile(founded(), 0, SPOT, tile('table', 'wood')));
        const before = layoutOf(plain.map, plain.templates);
        expect(before.unders!.size).toBe(0);
        expect(placeOrder(plain.map, before, SPOT, { hour: 9 }).under).toBeUndefined();

        const floored = mapOf(setTile(founded(), 0, SPOT, tile('table', 'wood', PLANKS)));
        const after = layoutOf(floored.map, floored.templates);
        const x = SPOT.x - after.minX, y = SPOT.y - after.minY;
        expect(layoutChanges(before, after)).toEqual([{ do: 'cell', x, y, kind: 'table', under: 'planks' }]);
        /* Taken away again: the order says nothing of it, and then there is none. */
        expect(layoutChanges(after, before)).toEqual([{ do: 'cell', x, y, kind: 'table' }]);

        const order = placeOrder(floored.map, after, SPOT, { hour: 9 });
        const spread = (runs: Array<number | [number, number]>) => runs.flatMap(one => (Array.isArray(one) ? Array<number>(one[1]).fill(one[0]) : [one]));
        const legend = order.legend as string[];
        const under = spread(order.under as Array<number | [number, number]>);
        expect(under).toHaveLength(after.width * after.height);
        expect(under.filter(one => one !== 0)).toHaveLength(1);
        expect(legend[under[y * after.width + x]]).toBe('planks');
        expect(legend[spread(order.cells as Array<number | [number, number]>)[y * after.width + x]]).toBe('table');
    });

    it('only floors and roads are laid', () => {
        expect(TILE_RECIPES.filter(isLaid).map(one => one.id)).toEqual(['floor', 'road']);
    });
});
