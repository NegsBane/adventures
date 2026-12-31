/**
 * Vehicles at a base — the plan's *Vehicle assignment*.
 *
 * The party owns its conveyances as a set, one of each kind (`party/types/Conveyance.ts`).
 * Giving one to a base moves it out of the party's set and into the base's
 * (`Base.vehicles`): the party loses its use, and can buy or build another. Taken back, it comes
 * home to the party's set, unless the party has one like it already.
 *
 * ## Tasks
 *
 * A vehicle works one task at a time, and a task takes one of each kind:
 *
 * - **Couriers** (`Couriers.ts`): a mount makes each trip take its pace of the days (riding
 *   horses, half), and carries its `load`. A cart adds its hold to what a trip carries, by
 *   weight (`HOLD_WEIGHT` a load).
 * - **Hauling** (`Haulage.ts`): a cart makes a cart track a cart track; a mount makes a road's
 *   haul go further, by its pace.
 *
 * A wagon needs something to pull it: a mount on the same task. A boat has one task, a shipping
 * route (`Shipping.ts`), one boat to a route.
 *
 * ## Kept
 *
 * Each is kept at the base: a mount in a stable, a cart in a cart shed, a boat at a dock, one
 * to each (`KEPT_IN`). Without room, it cannot be given. Assigning and taking back is done at
 * the base, where the vehicle is.
 *
 * Pure.
 */

import { withArticle } from '../../../shared/utils/Words';
import { Conveyance, ConveyanceKind, conveyanceById } from '../../party/types/Conveyance';
import { Base, VehicleAssignment, VehicleTask } from '../types/Base';
import { layersOf } from './BaseTiles';

/** What a trade load weighs, for a cart's hold on a courier's trip. A placeholder. */
export const HOLD_WEIGHT = 10;

/** Where each kind is kept, by tile recipe. */
export const KEPT_IN: Record<ConveyanceKind, { recipe: string; name: string }> = {
    mount: { recipe: 'stable', name: 'stable' },
    cart: { recipe: 'cart_shed', name: 'cart shed' },
    boat: { recipe: 'dock', name: 'dock' }
};

export const TASK_NAMES: Record<VehicleTask, string> = { couriers: 'the Couriers', hauling: 'hauling', shipping: 'a shipping route' };

/** Whole tiles of a recipe at a base, on every layer. */
const countBuilt = (base: Base, recipe: string): number =>
    layersOf(base).reduce((sum, layer) => sum + Object.values(layer.chunks)
        .reduce((inner, chunk) => inner + Object.values(chunk.tiles ?? {})
            .filter(tile => tile.state === 'built' && tile.recipe === recipe).length, 0), 0);

/** The vehicles a base has, with what they are. */
export const vehiclesOf = (base: Base): Array<VehicleAssignment & { conveyance: Conveyance }> =>
    (base.vehicles ?? []).flatMap(one => {
        const conveyance = conveyanceById(one.conveyanceId);
        return conveyance ? [{ ...one, conveyance }] : [];
    });

/** Room left to keep one more of a kind: its keeping tiles less what is kept there. */
export const keepingRoom = (base: Base, kind: ConveyanceKind): number =>
    countBuilt(base, KEPT_IN[kind].recipe) - vehiclesOf(base).filter(one => one.conveyance.kind === kind).length;

/** The vehicle of a kind on a task, if one is. */
const onTask = (base: Base, task: VehicleTask, kind: ConveyanceKind): Conveyance | null =>
    vehiclesOf(base).find(one => one.task === task && one.conveyance.kind === kind)?.conveyance ?? null;

/** A cart on a task that can be used: a wagon wants a mount on it too. */
const usableCart = (base: Base, task: VehicleTask): Conveyance | null => {
    const cart = onTask(base, task, 'cart');
    if (!cart) return null;
    return cart.pulledBy === 'mount' && !onTask(base, task, 'mount') ? null : cart;
};

/** Why a conveyance cannot be given to a base's task, or `null` if it can. */
export const assignRefusal = (options: { base: Base; owned: string[]; conveyanceId: string; task: VehicleTask; here: boolean; routeId?: string }): string | null => {
    const { base, owned, conveyanceId, task, here, routeId } = options;
    const what = conveyanceById(conveyanceId);
    if (!what) return 'There is no such vehicle.';
    if (!owned.includes(conveyanceId)) return `The party has no ${what.name.toLowerCase()} to give.`;
    if (!here) return `The ${what.name.toLowerCase()} has to be brought to ${base.name} first.`;
    /* A boat sails a shipping route, and nothing else does (`Shipping.ts`). */
    if (what.kind === 'boat' && task !== 'shipping') return 'A boat works a shipping route.';
    if (what.kind !== 'boat' && task === 'shipping') return `${what.name} cannot sail a shipping route.`;
    if (keepingRoom(base, what.kind) <= 0) return `${base.name} needs ${withArticle(KEPT_IN[what.kind].name)} with room to keep it.`;
    if (task === 'shipping') {
        const route = (base.routes ?? []).find(one => one.id === routeId);
        if (!route || route.by !== 'ship') return 'There is no such shipping route.';
        if ((base.vehicles ?? []).some(one => one.task === 'shipping' && one.routeId === route.id)) return 'A boat already sails that route.';
        return null;
    }
    const already = onTask(base, task, what.kind);
    if (already) return `${already.name} already work${already.name.endsWith('s') ? '' : 's'} ${TASK_NAMES[task]} here.`;
    return null;
};

/** A conveyance given to a base's task: in its record. The party's set loses it (the caller's part). */
export const assignVehicle = (base: Base, conveyanceId: string, task: VehicleTask, day: number, routeId?: string): Base =>
    ({ ...base, vehicles: [...(base.vehicles ?? []), { conveyanceId, task, since: day, ...(routeId ? { routeId } : {}) }] });

/** Why a vehicle cannot be taken back to the party, or `null` if it can. */
export const releaseRefusal = (options: { base: Base; owned: string[]; conveyanceId: string; here: boolean }): string | null => {
    const what = conveyanceById(options.conveyanceId);
    if (!what || !(options.base.vehicles ?? []).some(one => one.conveyanceId === options.conveyanceId)) return 'That vehicle is not here.';
    if (!options.here) return `The party has to be at ${options.base.name} to take it back.`;
    if (options.owned.includes(options.conveyanceId)) return `The party has ${what.name.toLowerCase()} already.`;
    return null;
};

/** A vehicle taken off its task. The party's set gets it back (the caller's part). */
export const releaseVehicle = (base: Base, conveyanceId: string): Base =>
    ({ ...base, vehicles: (base.vehicles ?? []).filter(one => one.conveyanceId !== conveyanceId) });

/* ---- On their tasks ---- */

/** What a trip's days are multiplied by: a mount's pace on the Couriers, else 1. */
export const courierPace = (base: Base): number => onTask(base, 'couriers', 'mount')?.pace ?? 1;

/** Weight a courier trip carries beyond the Couriers' own: a mount's load and a cart's hold. */
export const courierExtraLoad = (base: Base): number =>
    (onTask(base, 'couriers', 'mount')?.load ?? 0) + (usableCart(base, 'couriers')?.hold ?? 0) * HOLD_WEIGHT;

/** The cart hauling at a base, if one is and can be used. */
export const haulCart = (base: Base): Conveyance | null => usableCart(base, 'hauling');

/** What a mount hauling at a base does for a road: its pace, else 1. */
export const haulPace = (base: Base): number => onTask(base, 'hauling', 'mount')?.pace ?? 1;
