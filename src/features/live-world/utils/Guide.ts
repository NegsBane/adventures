/**
 * The way that is shown in the world: one at a time, whoever asked for it.
 *
 * The Work card leads to the place of a job, the town map to a person. Both ask here, so that
 * there is only ever one light to follow, and whoever asked last is the one who is followed. The
 * stage draws it (`guide` in `native/README.md`) and says when the leader has got there.
 *
 * A way belongs to a ground: the open country, or one map. It is kept while the party is
 * elsewhere, and shown again when they come back to that ground.
 */

import { Position } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { Order } from '../types';

/** The ground of a way over open country. Any other ground is the id of a map. */
export const OPEN_COUNTRY = 'land';

export interface Way {
    ground: string;
    /** The tile of the world, or the cell of the map as the game counts it. */
    to: Position;
    /** What is there, in a word or two: shown at the edge of the picture. */
    label: string;
    /** It is a building: whoever is in any room of it is there. */
    inside?: boolean;
    /** Who asked: a switch only takes back the way it asked for itself. */
    by: string;
}

let way: Way | null = null;
const watchers = new Set<() => void>();

const become = (next: Way | null): void => {
    if (next === way) return;
    way = next;
    watchers.forEach(watcher => watcher());
};

export const wayNow = (): Way | null => way;

export const watchWay = (watcher: () => void): (() => void) => {
    watchers.add(watcher);
    return () => { watchers.delete(watcher); };
};

/** Shows this way, in place of any other. */
export const showWay = (next: Way): void => {
    if (way && way.ground === next.ground && way.to.x === next.to.x && way.to.y === next.to.y
        && way.label === next.label && way.by === next.by && !way.inside === !next.inside) return;
    become(next);
};

/** No way any more. With `by`: only if it was theirs. */
export const endWay = (by?: string): void => {
    if (way && (by === undefined || way.by === by)) become(null);
};

/** What the stage is told: the way there, or that there is none. */
export const wayOrder = (shown: Way | null, at: (to: Position) => [number, number]): Order =>
    (shown ? { do: 'guide', to: at(shown.to), label: shown.label, ...(shown.inside && { inside: true }) } : { do: 'guide' });

/**
 * Where to go on this map to get to a cell of another one: the crossing that is the first step of
 * the shortest way there, by streets and stairs. The cell itself if it is on this map; null if no
 * way is known. A town of several quarters is several maps, and the stage has only one of them up.
 */
export const legTo = (
    maps: MapInstance[], fromMapId: string, goal: { mapId: string; at: Position }
): Position | null => {
    if (goal.mapId === fromMapId) return goal.at;
    /* A connection names its ends by the rooms' templates, as `LocalMap.crossingsOn` reads them. */
    const mapOf = new Map(maps.flatMap(map => map.rooms.map(room => [room.roomTemplateId, map.id] as const)));
    const ways = maps.flatMap(map => map.connections).filter(one => !one.hidden && one.kind !== 'exit').flatMap(one => {
        const from = mapOf.get(one.fromRoomId);
        const to = mapOf.get(one.toRoomId);
        if (!from || !to || from === to) return [];
        return [
            { from, to, at: one.fromCell },
            ...(one.oneWay ? [] : [{ from: to, to: from, at: one.toCell }])
        ];
    });

    const seen = new Set([fromMapId]);
    let edge = ways.filter(one => one.from === fromMapId).map(one => ({ map: one.to, first: one.at }));
    while (edge.length > 0) {
        const there = edge.find(one => one.map === goal.mapId);
        if (there) return there.first;
        const next: typeof edge = [];
        edge.forEach(({ map, first }) => {
            if (seen.has(map)) return;
            seen.add(map);
            ways.filter(one => one.from === map && !seen.has(one.to)).forEach(one => next.push({ map: one.to, first }));
        });
        edge = next;
    }
    return null;
};
