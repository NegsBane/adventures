/**
 * Waypoints and Couriers: local waypoints within a base, base waypoints between bases (the links
 * between locations), courier routes and their trips, and the catch-up that runs them.
 */

import {
    localWaypoints, baseWaypointOf, waypointBeside, localWaypointAt, baseWaypointAt, waypointLinks, linkedBases, waypointName
} from '../utils/Waypoints';
import { runCouriers, courierLoad, routeRefusal, addRoute, removeRoute, goodsSaid, COURIER_TRIP_DAYS } from '../utils/Couriers';
import { catchUp, reportLines } from '../utils/CatchUp';
import { roleSlots } from '../utils/Roles';
import { openLayerBelow } from '../utils/Layers';
import { goodsOf, storeItems } from '../utils/Goods';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile, CourierRoute } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (id: string, name: string, x = 40): Base => ({
    ...createBase({ partyId: 'p', position: { x, y: -12 }, biome: Biome.Hills, worldSeed: 12345, day: 3, bases: [] }),
    id, name
});
const built = (recipe: string): BaseTile => {
    const choice = materialChoice(tileRecipe(recipe)!, 'stone')!;
    return { state: 'built', built: choice.cell, recipe, variant: 'stone' };
};
const put = (base: Base, at: Position, recipe: string, depth = 0): Base => setTile(base, depth, at, built(recipe));
const withWaypoint = (base: Base): Base => put(base, { x: 10, y: 10 }, 'base_waypoint');
const person = (id: string): Character => ({
    ...makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) }), currentHealth: 20, maxHealth: 20
});
const staffed = (base: Base, ...stations: Array<[string, string | null]>): Base => ({
    ...base,
    stationed: stations.map(([characterId, role]): BaseStation => ({ characterId, since: 3, at: { x: 2, y: 2 }, role }))
});
const ITEMS = [
    { id: 'ore', name: 'Ore', weight: 5 },
    { id: 'stone', name: 'Stone', weight: 2 },
    { id: 'feather', name: 'Feather', weight: 0 }
] as unknown as Item[];
const route = (toBaseId: string, goods: Array<[string, number]>, id = 'r1'): CourierRoute =>
    ({ id, toBaseId, goods: goods.map(([itemId, keep]) => ({ itemId, keep })) });

describe('Waypoints', () => {
    it('are found only when whole (not broken), on every layer, and named by where they stand', () => {
        let base = put(put(openLayerBelow(founded('a', 'Alpha'), 0, { x: 15, y: 15 }, 'stairs'), { x: 4, y: 9 }, 'local_waypoint'), { x: 7, y: 2 }, 'local_waypoint', 1);
        base = setTile(base, 0, { x: 12, y: 12 }, { ...built('local_waypoint'), state: 'broken' });
        const found = localWaypoints(base);
        expect(found).toHaveLength(2);
        expect(found.map(one => one.depth).sort()).toEqual([0, 1]);
        expect(waypointName(found.find(one => one.depth === 0)!)).toContain('4, 9');
        expect(localWaypointAt(base, 0, { x: 4, y: 9 })).not.toBeNull();
        expect(localWaypointAt(base, 0, { x: 12, y: 12 })).toBeNull();
        expect(baseWaypointOf(base)).toBeNull();
    });

    it('are used from beside them, on their own layer', () => {
        const base = put(withWaypoint(founded('a', 'Alpha')), { x: 4, y: 9 }, 'local_waypoint');
        expect(waypointBeside(base, 0, [{ x: 5, y: 10 }], 'local')).not.toBeNull();
        expect(waypointBeside(base, 0, [{ x: 6, y: 10 }], 'local')).toBeNull();
        expect(waypointBeside(base, 1, [{ x: 5, y: 10 }], 'local')).toBeNull();
        expect(waypointBeside(base, 0, [{ x: 9, y: 9 }], 'base')).not.toBeNull();
        expect(baseWaypointAt(base, 0, { x: 10, y: 10 })).not.toBeNull();
    });

    it('link every pair of bases that both have a base waypoint, and none other', () => {
        const a = withWaypoint(founded('a', 'Alpha'));
        const b = withWaypoint(founded('b', 'Beta', 90));
        const c = founded('c', 'Gamma', 140);
        const d = withWaypoint(founded('d', 'Delta', 190));
        expect(waypointLinks([a, b, c, d])).toEqual([{ from: 'a', to: 'b' }, { from: 'a', to: 'd' }, { from: 'b', to: 'd' }]);
        expect(linkedBases([a, b, c, d], a).map(one => one.id)).toEqual(['b', 'd']);
        expect(linkedBases([a, b, c, d], c)).toEqual([]);
    });

    it('give a Courier two places at each base waypoint', () => {
        const base = founded('a', 'Alpha');
        expect(roleSlots(base, 'courier')).toBe(0);
        expect(roleSlots(withWaypoint(base), 'courier')).toBe(2);
    });
});

describe('Couriers', () => {
    const people = new Map([['cy', person('cy')], ['di', person('di')]]);
    const pair = (goods: Array<[string, number]>, stock: Record<string, number>, couriers: string[] = ['cy']) => {
        let from = staffed(withWaypoint(founded('a', 'Alpha')), ...couriers.map((id): [string, string] => [id, 'courier']));
        for (const [itemId, count] of Object.entries(stock)) from = storeItems(from, itemId, count);
        from = addRoute(from, { toBaseId: 'b', goods: goods.map(([itemId, keep]) => ({ itemId, keep })) }, 'r1');
        const to = withWaypoint(founded('b', 'Beta', 90));
        return { from, to };
    };

    it('make a trip every few days, keeping the part of a trip left over', () => {
        const { from, to } = pair([['stone', 0]], { stone: 3 });
        const once = runCouriers({ base: from, bases: [from, to], from: 3, to: 3 + COURIER_TRIP_DAYS + 1, people, items: ITEMS });
        expect(once.trips).toBe(1);
        expect(once.base.courierDays).toBe(1);
        expect(once.deliveries.get('b')).toEqual({ stone: 3 });
        expect(goodsOf(once.base).items.stone ?? 0).toBe(0);
        expect(once.base.routes![0].lastTrip).toEqual({ day: 3 + COURIER_TRIP_DAYS + 1, carried: { stone: 3 } });
        expect(once.base.routes![0].note).toBeNull();
        /* The day left over makes the next trip after one more. */
        const next = runCouriers({ base: once.base, bases: [once.base, to], from: 6, to: 7, people, items: ITEMS });
        expect(next.trips).toBe(1);
        expect(next.base.courierDays).toBe(0);
    });

    it('keep at least what the route says', () => {
        const { from, to } = pair([['stone', 5]], { stone: 8 });
        const run = runCouriers({ base: from, bases: [from, to], from: 3, to: 3 + COURIER_TRIP_DAYS * 3, people, items: ITEMS });
        expect(run.deliveries.get('b')).toEqual({ stone: 3 });
        expect(goodsOf(run.base).items.stone).toBe(5);
    });

    it('carry no more than they can, by weight, over trips; and more with more Couriers', () => {
        const one = courierLoad([person('cy')], ITEMS);
        const stock = Math.ceil(one / 5) * 3;
        const { from, to } = pair([['ore', 0]], { ore: stock });
        const trip = runCouriers({ base: from, bases: [from, to], from: 3, to: 3 + COURIER_TRIP_DAYS, people, items: ITEMS });
        expect(trip.deliveries.get('b')!.ore).toBe(Math.floor(one / 5));
        const two = runCouriers({ base: from, bases: [from, to], from: 3, to: 3 + COURIER_TRIP_DAYS, people, items: ITEMS });
        expect(two.deliveries.get('b')!.ore).toBe(trip.deliveries.get('b')!.ore);
        const both = pair([['ore', 0]], { ore: stock }, ['cy', 'di']);
        const doubled = runCouriers({ base: both.from, bases: [both.from, both.to], from: 3, to: 3 + COURIER_TRIP_DAYS, people, items: ITEMS });
        expect(doubled.deliveries.get('b')!.ore).toBe(Math.min(stock, Math.floor(courierLoad([person('cy'), person('di')], ITEMS) / 5)));
        /* Even something weighing nothing has a little weight: a load is never endless. */
        const light = pair([['feather', 0]], { feather: 100000 });
        const feathers = runCouriers({ base: light.from, bases: [light.from, light.to], from: 3, to: 3 + COURIER_TRIP_DAYS, people, items: ITEMS });
        expect(feathers.deliveries.get('b')!.feather).toBeLessThan(100000);
    });

    it('wait, and say why, without a base waypoint at both ends or a Courier', () => {
        const { from, to } = pair([['stone', 0]], { stone: 3 });
        const bare = founded('b', 'Beta', 90);
        expect(routeRefusal(from, from.routes![0], [from, bare], 1)).toContain('Beta has no base waypoint');
        expect(routeRefusal(from, from.routes![0], [from, to], 0)).toBe('No Courier works the route.');
        expect(routeRefusal(from, route('gone', [['stone', 0]]), [from, to], 1)).toContain('gone');
        const waits = runCouriers({ base: from, bases: [from, bare], from: 3, to: 9, people, items: ITEMS });
        expect(waits.deliveries.size).toBe(0);
        expect(waits.base.routes![0].note).toContain('no base waypoint');
        const nobody = runCouriers({ base: staffed(from), bases: [from, to], from: 3, to: 9, people, items: ITEMS });
        expect(nobody.trips).toBe(0);
        expect(nobody.base.routes![0].note).toBe('No Courier works the route.');
    });

    it('are set and taken off from the overview, never to the base itself', () => {
        const base = founded('a', 'Alpha');
        expect(addRoute(base, { toBaseId: 'a', goods: [] }, 'x')).toBe(base);
        const one = addRoute(base, { toBaseId: 'b', goods: [{ itemId: 'stone', keep: 2 }] }, 'x');
        expect(one.routes).toHaveLength(1);
        expect(removeRoute(one, 'x').routes).toEqual([]);
        expect(goodsSaid({ stone: 12, ore: 3 }, ITEMS)).toBe('12 × Stone, 3 × Ore');
    });

    it('run in the catch-up, and say what went where; not while raiders hold the ground', () => {
        const { from, to } = pair([['stone', 0]], { stone: 4 });
        const caught = catchUp({ base: { ...from, workedDay: 3 }, today: 3 + COURIER_TRIP_DAYS, people, items: ITEMS, bases: [from, to], encountersOff: true });
        expect(caught.report?.deliveries?.get('b')).toEqual({ stone: 4 });
        expect(reportLines(caught.base, caught.report!, ITEMS, [from, to]).join(' ')).toContain('carry 4 × Stone to Beta');
        const held = { ...from, workedDay: 3, raid: { status: 'left_over' } } as unknown as Base;
        const stopped = catchUp({ base: held, today: 3 + COURIER_TRIP_DAYS, people, items: ITEMS, bases: [held, to], encountersOff: true });
        expect(stopped.report?.deliveries?.get('b')).toBeUndefined();
    });
});
