/**
 * Where the party arrives in a base: on the way out by the camp when it comes in by the founding
 * tile, and at the nearest cleared ground on that part of the base when it comes in by a tile the
 * base has absorbed (see the plan's *Beyond the founding tile*).
 */

import { Position } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { MapGrid } from '../../game-map/utils/MapGrid';
import { Base } from '../types/Base';
import { clearedTiles, layerOf } from './BaseTiles';
import { covers, middleOf, overlandOffsetAt } from './Overland';

/**
 * The cleared tile to arrive on when entering from this overland tile, or `null` to arrive by
 * the camp as usual: the founding tile, a tile the base does not cover, or one with no cleared
 * ground to stand on.
 */
export const arrivalFor = (base: Base, from: Position, grid: MapGrid): Position | null => {
    if (from.x === base.position.x && from.y === base.position.y) return null;
    if (!covers(base, from)) return null;
    const offset = { x: from.x - base.position.x, y: from.y - base.position.y };
    const middle = middleOf(offset);
    const surface = layerOf(base, 0);
    if (!surface) return null;

    let best: Position | null = null;
    let bestDistance = Infinity;
    clearedTiles(surface).forEach(at => {
        const lies = overlandOffsetAt(base, at);
        if (lies.x !== offset.x || lies.y !== offset.y || !grid.isEnterable(at)) return;
        const distance = Math.max(Math.abs(at.x - middle.x), Math.abs(at.y - middle.y));
        if (distance < bestDistance) {
            best = at;
            bestDistance = distance;
        }
    });
    return best;
};

/** Stand the party round a cell, the first on it and the rest on the nearest open ground. */
export const gatherAt = (instance: MapInstance, grid: MapGrid, at: Position): MapInstance => {
    const party = instance.entities.filter(one => one.faction === 'party');
    const spots: Position[] = [];
    const seen = new Set<string>([`${at.x},${at.y}`]);
    const queue: Position[] = [at];
    while (queue.length > 0 && spots.length < party.length) {
        const here = queue.shift()!;
        if (grid.isWalkable(here)) spots.push(here);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
            const next = { x: here.x + dx, y: here.y + dy };
            const key = `${next.x},${next.y}`;
            if (seen.has(key) || !grid.isWalkable(next) || grid.climbs?.(here, next) === false) return;
            seen.add(key);
            queue.push(next);
        });
    }
    let index = 0;
    return {
        ...instance,
        entities: instance.entities.map(one => {
            if (one.faction !== 'party') return one;
            const spot = spots[index++] ?? one.position;
            const room = grid.roomAt(spot);
            return { ...one, position: spot, roomInstanceId: room?.instanceId ?? one.roomInstanceId };
        })
    };
};
