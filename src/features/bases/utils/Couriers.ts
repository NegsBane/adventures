/**
 * Couriers — the plan's *Moving goods*.
 *
 * ## Routes
 *
 * A base's routes (`Base.routes`) say what its Couriers carry where: to another of the party's
 * bases, these goods, keeping at least so many of each here (*"all the ore to Home, keeping 20
 * Stone"*). Set from the base overview, from anywhere (`addRoute`, `removeRoute`).
 *
 * ## Trips
 *
 * Couriers work at the base's waypoint (`data/Roles.ts`). Over the days the base is caught up
 * (`CatchUp.ts`), every `COURIER_TRIP_DAYS` makes one trip, there and back, for all its routes
 * in order (`runCouriers`). A trip carries as much as the Couriers can between them: their
 * carrying capacity, by weight (`WeightSystem.carryingCapacityOf`). A load limit only means
 * more trips: it never refuses goods. What is carried goes out of this base's store and always
 * into the far base's, even over its capacity.
 *
 * A route waits, and says why, without a whole base waypoint at both ends (`Waypoints.ts`) or
 * without a Courier working. Raiders on the ground stop Couriers as they stop all work.
 *
 * Pure.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { carryingCapacityOf } from '../../character-builder/utils/WeightSystem';
import { Base, CourierRoute } from '../types/Base';
import { goodsOf, takeItems } from './Goods';
import { staffOf } from './Roles';
import { baseWaypointOf } from './Waypoints';
import { courierExtraLoad, courierPace } from './Vehicles';

/** Days a trip takes, there and back. A placeholder for balancing. */
export const COURIER_TRIP_DAYS = 2;

/** What an item weighs on a courier's back: nothing weighs less than this. */
const LEAST_WEIGHT = 0.1;

/** How much weight a trip carries: the Couriers' carrying capacity between them. */
export const courierLoad = (couriers: Character[], items: Item[]): number =>
    couriers.reduce((sum, one) => sum + carryingCapacityOf(one, items), 0);

/** Why a route waits, or `null` when it can run. */
export const routeRefusal = (base: Base, route: CourierRoute, bases: Base[], couriers: number): string | null => {
    const to = bases.find(one => one.id === route.toBaseId);
    if (!to) return 'The base it goes to is gone.';
    if (!baseWaypointOf(base)) return `${base.name} has no base waypoint to send from.`;
    if (!baseWaypointOf(to)) return `${to.name} has no base waypoint to send to.`;
    if (couriers === 0) return 'No Courier works the route.';
    if (route.goods.length === 0) return 'It names nothing to carry.';
    return null;
};

export interface CourierRun {
    base: Base;
    /** What went where, by base id: item ids and counts. */
    deliveries: Map<string, Record<string, number>>;
    trips: number;
}

/**
 * The Couriers' trips over the days from `from` to `to`: a trip each `COURIER_TRIP_DAYS`, the
 * part of a trip left over kept for next time (`Base.courierDays`). Each trip carries, route by
 * route and good by good, what is over its keep-at-least amount, until the load is full.
 */
export const runCouriers = (options: {
    base: Base;
    bases: Base[];
    from: number;
    to: number;
    people: Map<string, Character>;
    items: Item[];
}): CourierRun => {
    const { bases, people, items } = options;
    let base = options.base;
    const deliveries = new Map<string, Record<string, number>>();
    /* The ships' routes are sailed, not carried (`Shipping.ts`). */
    const routes = (base.routes ?? []).filter(one => one.by !== 'ship');
    if (routes.length === 0) return { base, deliveries, trips: 0 };

    const couriers = staffOf(base, 'courier', people);
    /* A mount on the route makes each trip quicker, and it and a cart carry more (`Vehicles.ts`). */
    const tripDays = COURIER_TRIP_DAYS * courierPace(base);
    const days = Math.max(0, options.to - options.from) + (base.courierDays ?? 0);
    const trips = couriers.length > 0 ? Math.floor(days / tripDays + 1e-9) : 0;
    const left = couriers.length > 0 ? Math.max(0, days - trips * tripDays) : 0;
    const load = courierLoad(couriers, items) + courierExtraLoad(base);
    const weightOf = (id: string) => Math.max(LEAST_WEIGHT, items.find(item => item.id === id)?.weight ?? 1);

    const notes = new Map<string, string | null>();
    const carried = new Map<string, Record<string, number>>();
    for (let trip = 0; trip < trips; trip++) {
        let room = load;
        for (const route of routes) {
            const refused = routeRefusal(base, route, bases, couriers.length);
            notes.set(route.id, refused);
            if (refused) continue;
            for (const good of route.goods) {
                if (room <= 0) break;
                const over = (goodsOf(base).items[good.itemId] ?? 0) - Math.max(0, good.keep);
                const fits = Math.floor(room / weightOf(good.itemId));
                const count = Math.min(over, fits);
                if (count <= 0) continue;
                const out = takeItems(base, good.itemId, count);
                base = out.base;
                room -= out.taken * weightOf(good.itemId);
                const there = deliveries.get(route.toBaseId) ?? {};
                there[good.itemId] = (there[good.itemId] ?? 0) + out.taken;
                deliveries.set(route.toBaseId, there);
                const mine = carried.get(route.id) ?? {};
                mine[good.itemId] = (mine[good.itemId] ?? 0) + out.taken;
                carried.set(route.id, mine);
            }
        }
    }
    /* What each route last did, or why it waits. */
    const day = Math.floor(options.to);
    const updated = (base.routes ?? []).map(route => {
        if (route.by === 'ship') return route;
        const refused = notes.has(route.id) ? notes.get(route.id)! : routeRefusal(base, route, bases, couriers.length);
        const moved = carried.get(route.id);
        return {
            ...route,
            note: refused,
            ...(moved ? { lastTrip: { day, carried: moved } } : {})
        };
    });
    return { base: { ...base, routes: updated, courierDays: left }, deliveries, trips };
};

/** A new route from a base, at the end of its list. Nothing to another base it is not, or to itself. */
export const addRoute = (base: Base, route: Omit<CourierRoute, 'id'>, id: string): Base =>
    route.toBaseId === base.id ? base : { ...base, routes: [...(base.routes ?? []), { ...route, id }] };

/** A route taken off a base. */
export const removeRoute = (base: Base, routeId: string): Base =>
    ({ ...base, routes: (base.routes ?? []).filter(one => one.id !== routeId) });

/** A list of goods for the log, by name: *12 × Stone, 3 × Iron Ore*. */
export const goodsSaid = (counts: Record<string, number>, items: Item[]): string =>
    Object.entries(counts).map(([id, count]) => `${count} × ${items.find(item => item.id === id)?.name ?? id}`).join(', ');
