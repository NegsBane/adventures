/**
 * Roads and rails, and vehicles: a road's cheaper step on the base map, in a fight's movement
 * and on the clock's account; haulage from production to a store by road, track, rail and lift;
 * and horses and carts given to a base's Couriers and hauling.
 */

import { stepCostsOf, haulOf, ROAD_STEP, ROAD_HAUL, CART_TRACK_HAUL, RAIL_HAUL, BARE_RAIL_HAUL, BESIDE_HAUL } from '../utils/Haulage';
import { assignRefusal, assignVehicle, releaseRefusal, releaseVehicle, keepingRoom, courierPace, courierExtraLoad, haulCart, HOLD_WEIGHT } from '../utils/Vehicles';
import { runCouriers, addRoute, courierLoad, COURIER_TRIP_DAYS } from '../utils/Couriers';
import { dailyRate } from '../utils/Production';
import { storeItems } from '../utils/Goods';
import { openLayerBelow } from '../utils/Layers';
import { createBase } from '../utils/Founding';
import { setTile, startingLayout } from '../utils/BaseTiles';
import { buildBaseMap } from '../data/BaseMap';
import { PRODUCERS } from '../data/Producers';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { getReachableCells, findPath, withinBudget, pathCost } from '../../game-map/utils/Movement';
import { conveyanceById } from '../../party/types/Conveyance';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (id = 'a', name = 'Alpha', x = 40): Base => ({
    ...createBase({ partyId: 'p', position: { x, y: -12 }, biome: Biome.Hills, worldSeed: 12345, day: 3, bases: [] }),
    id, name
});
const built = (recipe: string, variant?: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    const choice = variant ? materialChoice(def, variant)! : def.materials[0];
    return { state: 'built', built: choice.cell, recipe, variant: choice.id };
};
const line = (base: Base, from: Position, to: Position, tile: BaseTile, depth = 0): Base => {
    let out = base;
    const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    for (let i = 0; i <= steps; i++) {
        const at = { x: from.x + Math.sign(to.x - from.x) * Math.min(i, Math.abs(to.x - from.x)), y: from.y + Math.sign(to.y - from.y) * Math.min(i, Math.abs(to.y - from.y)) };
        out = setTile(out, depth, at, tile);
    }
    return out;
};
const gridOf = (base: Base, depth = 0) => {
    const map = buildBaseMap(base, depth);
    return buildMapGrid(map.instance, new Map(map.rooms.map(room => [room.id, room])));
};
const CHEST = startingLayout().chest;
/* A quarry six tiles west of the camp's chest, on the same row. */
const QUARRY = { x: CHEST.x - 6, y: CHEST.y };
const withQuarry = (base: Base): Base => setTile(base, 0, QUARRY, built('quarry'));
/* A way from beside the quarry to beside the chest. */
const way = (base: Base, tile: BaseTile): Base => line(base, { x: QUARRY.x + 1, y: QUARRY.y }, { x: CHEST.x - 1, y: CHEST.y }, tile);
const withVehicles = (base: Base, ...vehicles: Array<[string, 'couriers' | 'hauling']>): Base =>
    vehicles.reduce((out, [id, task]) => assignVehicle(out, id, task, 3), base);

describe('Roads', () => {
    it('cost less to step along, better roads less, and nothing else does', () => {
        let base = setTile(founded(), 0, { x: 3, y: 3 }, built('road', 'dirt'));
        base = setTile(setTile(base, 0, { x: 4, y: 3 }, built('road', 'gravel')), 0, { x: 5, y: 3 }, built('road', 'cobblestone'));
        base = setTile(base, 0, { x: 6, y: 3 }, built('floor', 'dirt'));
        expect(stepCostsOf(base, 0)).toEqual({ '3,3': ROAD_STEP.dirt, '4,3': ROAD_STEP.gravel, '5,3': ROAD_STEP.cobblestone });
        expect(ROAD_STEP.dirt).toBeLessThan(1);
        expect(ROAD_STEP.cobblestone).toBeLessThan(ROAD_STEP.gravel);
        expect(ROAD_STEP.gravel).toBeLessThan(ROAD_STEP.dirt);
        /* On the map, and the grid reads it. A dirt road is drawn as a road, a dirt floor as earth. */
        expect(buildBaseMap(base).instance.stepCosts).toEqual(stepCostsOf(base, 0));
        const grid = gridOf(base);
        expect(grid.costed).toBe(true);
        expect(grid.stepCost!({ x: 5, y: 3 })).toBe(ROAD_STEP.cobblestone);
        expect(grid.stepCost!({ x: 6, y: 3 })).toBe(1);
        expect(grid.cellAt({ x: 3, y: 3 })?.type).toBe('dirt_road');
        expect(grid.cellAt({ x: 6, y: 3 })?.type).toBe('dirt');
    });

    it('take a fighter further on the same budget, by the cheapest way', () => {
        const start = { x: 2, y: 15 };
        const base = line(founded(), { x: 3, y: 15 }, { x: 12, y: 15 }, built('road', 'cobblestone'));
        const grid = gridOf(base);
        const reach = getReachableCells(grid, start, 3, undefined);
        /* Off a road three cells; along cobbles five (0.6 a step). */
        expect(reach.some(one => one.position.x === 7 && one.position.y === 15)).toBe(true);
        /* The same ground with no road: three cells is as far as it goes. */
        expect(getReachableCells(gridOf(founded()), start, 3).some(one => one.position.x === 7 && one.position.y === 15)).toBe(false);
        const path = findPath(grid, start, { x: 7, y: 15 }, 3)!;
        expect(path).toHaveLength(5);
        expect(pathCost(grid, path)).toBeCloseTo(3);
        /* As much of a walk as a budget pays for. */
        expect(withinBudget(grid, path, 1.3)).toHaveLength(2);
        /* Without roads, as before: a cell a step. */
        const plain = gridOf(founded());
        expect(plain.costed).toBe(false);
        expect(getReachableCells(plain, start, 2).every(one => Number.isInteger(one.cost))).toBe(true);
    });
});

describe('Haulage', () => {
    it('is nothing with no way to a store, and as good as the way at its worst', () => {
        const base = withQuarry(founded());
        expect(haulOf(base, { depth: 0, position: QUARRY })).toEqual({ rate: 1, by: null });
        expect(haulOf(way(base, built('road', 'dirt')), { depth: 0, position: QUARRY }).rate).toBe(ROAD_HAUL.dirt);
        const cobbled = way(base, built('road', 'cobblestone'));
        expect(haulOf(cobbled, { depth: 0, position: QUARRY })).toEqual({ rate: ROAD_HAUL.cobblestone, by: 'cobblestone road' });
        /* One dirt stretch in the cobbles, and that is the haul. */
        const patched = setTile(cobbled, 0, { x: QUARRY.x + 3, y: QUARRY.y }, built('road', 'dirt'));
        expect(haulOf(patched, { depth: 0, position: QUARRY })).toEqual({ rate: ROAD_HAUL.dirt, by: 'dirt road' });
        /* A gap, and nothing. */
        const broken = setTile(cobbled, 0, { x: QUARRY.x + 3, y: QUARRY.y }, null);
        expect(haulOf(broken, { depth: 0, position: QUARRY }).rate).toBe(1);
        /* A store right beside it needs no road. */
        const crate = setTile(base, 0, { x: QUARRY.x, y: QUARRY.y - 1 }, built('stockpile'));
        expect(haulOf(crate, { depth: 0, position: QUARRY })).toEqual({ rate: BESIDE_HAUL, by: 'a store beside it' });
    });

    it('goes further by cart track with a cart, and by rail with a minecart on it', () => {
        const base = withQuarry(founded());
        const tracked = way(base, built('cart_track'));
        expect(haulOf(tracked, { depth: 0, position: QUARRY }).rate).toBe(ROAD_HAUL.gravel);
        expect(haulOf(withVehicles(tracked, ['hand_cart', 'hauling']), { depth: 0, position: QUARRY }).rate).toBe(CART_TRACK_HAUL);
        /* A wagon wants a team. */
        expect(haulOf(withVehicles(tracked, ['covered_wagon', 'hauling']), { depth: 0, position: QUARRY }).rate).toBe(ROAD_HAUL.gravel);
        const teamed = withVehicles(tracked, ['covered_wagon', 'hauling'], ['pack_mules', 'hauling']);
        expect(haulOf(teamed, { depth: 0, position: QUARRY }).rate).toBeCloseTo(1 + (CART_TRACK_HAUL - 1) / conveyanceById('pack_mules')!.pace);

        const railed = way(base, built('rail'));
        expect(haulOf(railed, { depth: 0, position: QUARRY })).toEqual({ rate: BARE_RAIL_HAUL, by: 'rail with no minecart' });
        const carted = setTile(railed, 0, { x: QUARRY.x + 2, y: QUARRY.y }, built('minecart'));
        expect(haulOf(carted, { depth: 0, position: QUARRY })).toEqual({ rate: RAIL_HAUL, by: 'minecart rail' });
        /* A horse does not push minecarts. */
        expect(haulOf(withVehicles(carted, ['riding_horse', 'hauling']), { depth: 0, position: QUARRY }).rate).toBe(RAIL_HAUL);
    });

    it('comes up from below by a winch over a mine shaft, and not without one', () => {
        const shaft = { x: CHEST.x - 3, y: CHEST.y + 4 };
        let base = setTile(founded(), 0, shaft, { state: 'built', built: 'hatch_down', recipe: 'mine_shaft', variant: 'shaft' } as BaseTile);
        base = openLayerBelow(base, 0, shaft, 'shaft');
        const mine = { x: shaft.x - 1, y: shaft.y + 3 };
        base = setTile(base, 1, mine, built('mine'));
        /* Below: rails from beside the mine to beside the shaft's foot, a minecart on them. */
        base = line(base, { x: mine.x, y: mine.y - 1 }, { x: shaft.x, y: shaft.y + 1 }, built('rail'), 1);
        base = setTile(base, 1, { x: mine.x, y: mine.y - 1 }, built('minecart'));
        /* Above: rails from beside the shaft to beside the chest. */
        base = line(base, { x: shaft.x + 1, y: shaft.y - 1 }, { x: CHEST.x, y: CHEST.y + 1 }, built('rail'));
        expect(haulOf(base, { depth: 1, position: mine }).rate).toBe(1);
        const lifted = setTile(base, 0, { x: shaft.x - 1, y: shaft.y }, built('winch'));
        expect(haulOf(lifted, { depth: 1, position: mine })).toEqual({ rate: RAIL_HAUL, by: 'minecart rail' });
    });

    it('makes production make more', () => {
        const def = PRODUCERS.quarry;
        const crew = [{ ...makeCharacter({ id: 'w', name: 'W' }), currentHealth: 20, maxHealth: 20 }] as Character[];
        const base = founded();
        const plain = dailyRate({ base, def, crew, day: 3, over: false });
        expect(dailyRate({ base, def, crew, day: 3, over: false, haul: RAIL_HAUL })).toBeCloseTo(plain * RAIL_HAUL);
    });
});

describe('Vehicles', () => {
    const stable = (base: Base, at = { x: 3, y: 3 }) => setTile(base, 0, at, built('stable'));
    const shed = (base: Base, at = { x: 3, y: 5 }) => setTile(base, 0, at, built('cart_shed'));

    it('are given at the base, owned, kept, one of a kind to a task, and never a boat yet', () => {
        const base = stable(founded());
        const ask = (over: Partial<Parameters<typeof assignRefusal>[0]>) =>
            assignRefusal({ base, owned: ['riding_horse', 'hand_cart', 'fishing_boat'], conveyanceId: 'riding_horse', task: 'couriers', here: true, ...over });
        expect(ask({})).toBeNull();
        expect(ask({ owned: [] })).toContain('no riding horses');
        expect(ask({ here: false })).toContain('brought to Alpha');
        expect(ask({ conveyanceId: 'fishing_boat' })).toContain('shipping route');
        expect(ask({ conveyanceId: 'hand_cart' })).toContain('cart shed');
        expect(ask({ base: founded() })).toContain('stable');
        const given = assignVehicle(base, 'riding_horse', 'couriers', 3);
        expect(keepingRoom(given, 'mount')).toBe(0);
        expect(assignRefusal({ base: stable(given, { x: 3, y: 7 }), owned: ['pack_mules'], conveyanceId: 'pack_mules', task: 'couriers', here: true }))
            .toContain('already work the Couriers');
        expect(assignRefusal({ base: stable(given, { x: 3, y: 7 }), owned: ['pack_mules'], conveyanceId: 'pack_mules', task: 'hauling', here: true })).toBeNull();
    });

    it('come back to the party at the base, unless it has one like it already', () => {
        const base = assignVehicle(shed(founded()), 'hand_cart', 'hauling', 3);
        expect(haulCart(base)?.id).toBe('hand_cart');
        expect(releaseRefusal({ base, owned: [], conveyanceId: 'hand_cart', here: false })).toContain('at Alpha');
        expect(releaseRefusal({ base, owned: ['hand_cart'], conveyanceId: 'hand_cart', here: true })).toContain('already');
        expect(releaseRefusal({ base, owned: [], conveyanceId: 'hand_cart', here: true })).toBeNull();
        expect(releaseVehicle(base, 'hand_cart').vehicles).toEqual([]);
    });

    it('make the Couriers quicker and carry more', () => {
        const people = new Map([['cy', { ...makeCharacter({ id: 'cy', name: 'Cy' }), currentHealth: 20, maxHealth: 20 } as Character]]);
        const ITEMS = [{ id: 'ore', name: 'Ore', weight: 5 }] as unknown as Item[];
        const waystone = (base: Base) => setTile(base, 0, { x: 10, y: 6 }, { state: 'built', built: 'base_waystone', recipe: 'base_waypoint', variant: 'stone' });
        let from = waystone(founded());
        from = { ...from, stationed: [{ characterId: 'cy', since: 3, at: { x: 2, y: 2 }, role: 'courier' } as BaseStation] };
        from = addRoute(storeItems(from, 'ore', 1000), { toBaseId: 'b', goods: [{ itemId: 'ore', keep: 0 }] }, 'r1');
        const to = waystone(founded('b', 'Beta', 90));
        const run = (base: Base, days: number) => runCouriers({ base, bases: [base, to], from: 3, to: 3 + days, people, items: ITEMS, });
        const own = Math.floor(courierLoad([...people.values()], ITEMS) / 5);
        expect(run(from, COURIER_TRIP_DAYS).deliveries.get('b')!.ore).toBe(own);
        /* Riding horses: twice the trips, and their load each trip. */
        const horsed = withVehicles(from, ['riding_horse', 'couriers']);
        expect(courierPace(horsed)).toBe(0.5);
        const ridden = run(horsed, COURIER_TRIP_DAYS);
        expect(ridden.trips).toBe(2);
        expect(ridden.deliveries.get('b')!.ore).toBe(2 * Math.floor((courierLoad([...people.values()], ITEMS) + conveyanceById('riding_horse')!.load!) / 5));
        /* A hand cart: its hold, by weight. */
        const carted = withVehicles(from, ['hand_cart', 'couriers']);
        expect(courierExtraLoad(carted)).toBe(conveyanceById('hand_cart')!.hold! * HOLD_WEIGHT);
    });
});
