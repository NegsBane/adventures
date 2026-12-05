/**
 * Waypoints — the plan's *Waypoints & goods transfer*.
 *
 * Two built tiles (`data/TileRecipes.ts`), and neither is the game's portal: a portal joins two
 * cells of one map and stays exactly as it is.
 *
 * - **A local waypoint** joins every other local waypoint at the same base, on any layer. From
 *   beside one, the party steps to any of the others for one action of the clock
 *   (`LOCAL_WAYPOINT_ACTIONS`): for a big base, or a deep mine.
 * - **A base waypoint** joins every other base the party has with one: the **links between
 *   locations** (`waypointLinks`). From beside one, the party goes to any linked base, from
 *   inside one to inside the other, in a day however far apart they are (`BASE_WAYPOINT_DAYS`):
 *   no journey in the game is free. Whatever the party carries goes with it. Couriers work at a
 *   base waypoint and move the base's goods along its links (`Couriers.ts`).
 *
 * Only whole tiles count: a broken waypoint (`Breaking.ts`) joins nothing until it is mended.
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { Base } from '../types/Base';
import { BASE_CHUNK_SIZE, layersOf, parseKey } from './BaseTiles';
import { layerName } from './Layers';

/** Actions of the clock a step through a local waypoint takes. */
export const LOCAL_WAYPOINT_ACTIONS = 1;

/** Days a journey through a base waypoint takes, at any distance. */
export const BASE_WAYPOINT_DAYS = 1;

export interface Waypoint {
    depth: number;
    position: Position;
}

/** Every whole tile of a recipe at a base, every layer: top layer first, top to bottom, left to right. */
const tilesOf = (base: Base, recipe: string): Waypoint[] =>
    layersOf(base).flatMap(layer => Object.entries(layer.chunks).flatMap(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        return Object.entries(chunk.tiles ?? {}).flatMap(([at, tile]) => {
            if (tile.state !== 'built' || tile.recipe !== recipe) return [];
            const local = parseKey(at);
            return [{ depth: layer.depth, position: { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y } }];
        });
    })).sort((a, b) => a.depth - b.depth || a.position.y - b.position.y || a.position.x - b.position.x);

/** Every whole local waypoint at a base. */
export const localWaypoints = (base: Base): Waypoint[] => tilesOf(base, 'local_waypoint');

/** A base's base waypoint, if it has a whole one: the first, where there are several. */
export const baseWaypointOf = (base: Base): Waypoint | null => tilesOf(base, 'base_waypoint')[0] ?? null;

/** How a waypoint is named: *on the surface, at 4, 9*. */
export const waypointName = (one: Waypoint): string =>
    `on ${layerName(one.depth)}, at ${one.position.x}, ${one.position.y}`;

const beside = (a: Position, b: Position): boolean => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;

/** The waypoint of a kind the party could use from where it stands: one it is beside on this layer. */
export const waypointBeside = (base: Base, depth: number, at: Position[], kind: 'local' | 'base'): Waypoint | null =>
    tilesOf(base, kind === 'local' ? 'local_waypoint' : 'base_waypoint')
        .find(one => one.depth === depth && at.some(where => beside(where, one.position))) ?? null;

/** The local waypoint at a tile, if one is there. */
export const localWaypointAt = (base: Base, depth: number, position: Position): Waypoint | null =>
    localWaypoints(base).find(one => one.depth === depth && one.position.x === position.x && one.position.y === position.y) ?? null;

/** The base waypoint at a tile, if one is there. */
export const baseWaypointAt = (base: Base, depth: number, position: Position): Waypoint | null =>
    tilesOf(base, 'base_waypoint').find(one => one.depth === depth && one.position.x === position.x && one.position.y === position.y) ?? null;

/**
 * The links between locations: every pair of the party's bases that both have a whole base
 * waypoint, each pair once.
 */
export const waypointLinks = (bases: Base[]): Array<{ from: string; to: string }> => {
    const linked = bases.filter(one => baseWaypointOf(one) !== null);
    return linked.flatMap((one, index) => linked.slice(index + 1).map(other => ({ from: one.id, to: other.id })));
};

/** The bases a base is linked to by its base waypoint, in the order given. Empty without one. */
export const linkedBases = (bases: Base[], base: Base): Base[] =>
    baseWaypointOf(base) ? bases.filter(one => one.id !== base.id && baseWaypointOf(one) !== null) : [];

/** Somewhere a clicked waypoint can take the party: another local waypoint here, or a linked base. */
export type WaypointChoice =
    | { kind: 'local'; depth: number; position: Position; label: string }
    | { kind: 'base'; baseId: string; label: string };
