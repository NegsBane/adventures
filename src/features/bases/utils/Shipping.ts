/**
 * Ports and shipping — the plan's *Ships between bases*.
 *
 * ## Ports
 *
 * A base on the coast or by a river (`portSite`: a tile it covers is Coast, has a river, or
 * meets the sea) can build a **dock** beside its water, and a base that has reached the sea
 * builds a **pier** out over the open water. Either is its port (`isPort`).
 *
 * ## Shipping routes
 *
 * A shipping route is a courier route sailed (`CourierRoute.by === 'ship'`): to another base,
 * these goods, keeping at least so many here. It wants a port at both ends, a boat given to it
 * (`Vehicles.ts`, kept at a dock), and **water the whole way** over the overland, by sea or
 * by river (`waterway`): without, it waits and says so.
 *
 * ## Voyages
 *
 * The way out takes the overland's rule: its length in tiles × the boat's pace ÷ 8, in days,
 * at least one (`voyageDays`); a voyage is there and back. Each carries what the boat's hold
 * takes, by weight (`HOLD_WEIGHT` a load), leaving what the route keeps, and always unloads at
 * the far end, even over capacity. The part of a voyage left over waits for the next
 * (`CourierRoute.voyageDays`). Raiders on the ground stop the ships as they stop all work.
 *
 * Pure, in the bases and the world's seed.
 */

import { Position } from '../../room-editor/types/Room';
import { Item } from '../../items/types/Item';
import { Biome } from '../../world/types/Biome';
import { conveyanceById, Conveyance } from '../../party/types/Conveyance';
import { Base, CourierRoute } from '../types/Base';
import { layersOf } from './BaseTiles';
import { goodsOf, takeItems } from './Goods';
import { overlandManager, tilesOf } from './Overland';
import { HOLD_WEIGHT } from './Vehicles';

/** Ground the overland's rule counts to a day's travel: a route's length × pace ÷ this. */
export const SAILING_DAY = 8;
/** Water tiles looked at for a way between two ports, before saying there is none. */
const WATERWAY_SEARCH = 40000;
/** How far round the two bases a way by water may go, in overland tiles. */
const WATERWAY_MARGIN = 48;
/** Nothing weighs less than this in a hold. */
const LEAST_WEIGHT = 0.1;

/** Whether a route is sailed. */
export const isShipRoute = (route: CourierRoute): boolean => route.by === 'ship';

/** Whether a base may build a port: a tile it covers is Coast, carries a river, or meets the sea. */
export const portSite = (base: Base): boolean => {
    if (base.worldSeed === undefined) return base.biome === Biome.Coast;
    const manager = overlandManager(base.worldSeed);
    return tilesOf(base).some(tile => {
        const here = manager.tileAt(tile);
        if (here.biome === Biome.Coast || here.river) return true;
        return [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => manager.biomeAt({ x: tile.x + dx, y: tile.y + dy }) === Biome.Ocean));
    });
};

/** Whether a base has a port: a whole dock or pier. */
export const isPort = (base: Base): boolean =>
    layersOf(base).some(layer => Object.values(layer.chunks).some(chunk => Object.values(chunk.tiles ?? {})
        .some(tile => tile.state === 'built' && (tile.recipe === 'dock' || tile.recipe === 'pier'))));

const keyOf = (at: Position) => `${at.x},${at.y}`;
const WATERWAYS = new Map<string, number | null>();

/**
 * How many overland tiles of water lie between two bases, by sea or by river, from water beside
 * one to water beside the other; `null` if there is no such way within reach.
 */
export const waterway = (from: Base, to: Base): number | null => {
    if (from.worldSeed === undefined || to.worldSeed !== from.worldSeed) return null;
    const ends = (base: Base) => tilesOf(base).map(keyOf).sort().join(';');
    const cacheKey = `${from.worldSeed}|${ends(from)}|${ends(to)}`;
    if (WATERWAYS.has(cacheKey)) return WATERWAYS.get(cacheKey)!;
    const manager = overlandManager(from.worldSeed);
    const wet = (at: Position) => manager.biomeAt(at) === Biome.Ocean || !!manager.tileAt(at).river;
    const around = (at: Position) => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => ({ x: at.x + dx, y: at.y + dy })));
    const goal = new Set(tilesOf(to).flatMap(around).filter(wet).map(keyOf));
    const starts = tilesOf(from).flatMap(around).filter(wet);
    /* No water at one end, no way: said at once, not after sailing the whole sea. */
    if (goal.size === 0 || starts.length === 0) {
        WATERWAYS.set(cacheKey, null);
        return null;
    }
    const all = [...tilesOf(from), ...tilesOf(to)];
    const box = {
        minX: Math.min(...all.map(at => at.x)) - WATERWAY_MARGIN, maxX: Math.max(...all.map(at => at.x)) + WATERWAY_MARGIN,
        minY: Math.min(...all.map(at => at.y)) - WATERWAY_MARGIN, maxY: Math.max(...all.map(at => at.y)) + WATERWAY_MARGIN
    };
    const inside = (at: Position) => at.x >= box.minX && at.x <= box.maxX && at.y >= box.minY && at.y <= box.maxY;
    const steps = new Map<string, number>(starts.map(at => [keyOf(at), 1]));
    const queue = [...starts];
    let found: number | null = null;
    while (queue.length > 0 && steps.size < WATERWAY_SEARCH) {
        const at = queue.shift()!;
        const here = steps.get(keyOf(at))!;
        if (goal.has(keyOf(at))) { found = here; break; }
        for (const next of around(at)) {
            const key = keyOf(next);
            if (steps.has(key) || !inside(next) || !wet(next)) continue;
            steps.set(key, here + 1);
            queue.push(next);
        }
    }
    WATERWAYS.set(cacheKey, found);
    if (WATERWAYS.size > 256) WATERWAYS.delete(WATERWAYS.keys().next().value as string);
    return found;
};

/** The days the way out takes: length × the boat's pace ÷ 8, at least one. */
export const voyageDays = (length: number, boat: Pick<Conveyance, 'pace'>): number =>
    Math.max(1, Math.ceil((length * boat.pace) / SAILING_DAY));

/** The boat given to a shipping route, if one is. */
export const boatOf = (base: Base, route: CourierRoute): Conveyance | null => {
    const given = (base.vehicles ?? []).find(one => one.task === 'shipping' && one.routeId === route.id);
    return given ? conveyanceById(given.conveyanceId) ?? null : null;
};

/** Why a shipping route waits, or `null` when it can sail. */
export const shippingRefusal = (base: Base, route: CourierRoute, bases: Base[]): string | null => {
    const to = bases.find(one => one.id === route.toBaseId);
    if (!to) return 'The base it goes to is gone.';
    if (!isPort(base)) return `${base.name} has no dock or pier to sail from.`;
    if (!isPort(to)) return `${to.name} has no dock or pier to sail to.`;
    if (!boatOf(base, route)) return 'No boat is given to the route.';
    if (route.goods.length === 0) return 'It names nothing to carry.';
    if (waterway(base, to) === null) return `No water runs the whole way from ${base.name} to ${to.name}.`;
    return null;
};

/** What one voyage carries, by weight: the boat's hold. */
export const shipLoad = (boat: Pick<Conveyance, 'hold'>): number => (boat.hold ?? 0) * HOLD_WEIGHT;

export interface ShippingRun {
    base: Base;
    /** What went where, by base id: item ids and counts. */
    deliveries: Map<string, Record<string, number>>;
    voyages: number;
}

/** The ships' voyages over the days from `from` to `to`, route by route (see the header). */
export const runShipping = (options: { base: Base; bases: Base[]; from: number; to: number; items: Item[] }): ShippingRun => {
    const { bases, items } = options;
    let base = options.base;
    const deliveries = new Map<string, Record<string, number>>();
    const routes = base.routes ?? [];
    if (!routes.some(isShipRoute)) return { base, deliveries, voyages: 0 };
    const weightOf = (id: string) => Math.max(LEAST_WEIGHT, items.find(item => item.id === id)?.weight ?? 1);
    const day = Math.floor(options.to);
    let voyages = 0;
    const updated: CourierRoute[] = routes.map(route => {
        if (!isShipRoute(route)) return route;
        const refused = shippingRefusal(base, route, bases);
        if (refused) return { ...route, note: refused, voyageDays: 0 };
        const boat = boatOf(base, route)!;
        const there = bases.find(one => one.id === route.toBaseId)!;
        const roundTrip = 2 * voyageDays(waterway(base, there)!, boat);
        const days = Math.max(0, options.to - options.from) + (route.voyageDays ?? 0);
        const trips = Math.floor(days / roundTrip);
        const carried: Record<string, number> = {};
        for (let trip = 0; trip < trips; trip++) {
            let room = shipLoad(boat);
            for (const good of route.goods) {
                if (room <= 0) break;
                const over = (goodsOf(base).items[good.itemId] ?? 0) - Math.max(0, good.keep);
                const count = Math.min(over, Math.floor(room / weightOf(good.itemId)));
                if (count <= 0) continue;
                const out = takeItems(base, good.itemId, count);
                base = out.base;
                room -= out.taken * weightOf(good.itemId);
                carried[good.itemId] = (carried[good.itemId] ?? 0) + out.taken;
                const into = deliveries.get(route.toBaseId) ?? {};
                into[good.itemId] = (into[good.itemId] ?? 0) + out.taken;
                deliveries.set(route.toBaseId, into);
            }
        }
        voyages += trips;
        return {
            ...route,
            note: null,
            voyageDays: days - trips * roundTrip,
            ...(Object.keys(carried).length > 0 ? { lastTrip: { day, carried } } : {})
        };
    });
    return { base: { ...base, routes: updated }, deliveries, voyages };
};
