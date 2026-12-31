/**
 * Two saves made from the same copy of the run, one after the other.
 *
 * The play session builds a save from the copy it was last drawn with. When two things happen
 * before it is drawn again, both build on that same copy, and the second save took the first with
 * it. A dungeon's boss was put on the bottom floor and, in the same moment, the live world gave
 * every lone creature its pack: the floor was saved again without her, while the log had already
 * said that she was down there. Two enemies felled by one blast were at risk of the same.
 *
 * So a save says which copy it was made from. What it changed since then is laid over the newest
 * save, and whatever it did not touch stays as the newest has it.
 */

import { MapEntity, MapInstance } from '../../world/types/World';
import { GameSession } from '../types/GameSession';

/** The fields of `mine` that differ from `base`, laid over `latest`. */
const layered = <T extends object>(base: T, latest: T, mine: T): T => {
    const result = { ...latest };
    (new Set([...Object.keys(base), ...Object.keys(mine)]) as Set<keyof T & string>).forEach(key => {
        if (mine[key] !== base[key]) result[key] = mine[key];
    });
    return result;
};

/**
 * The creatures of a floor, one by one: whoever either save added is there, whoever either save
 * took away is gone, and of one that both changed the changes of both are kept.
 */
const layeredEntities = (base: MapEntity[], latest: MapEntity[], mine: MapEntity[]): MapEntity[] => {
    const before = new Map(base.map(one => [one.id, one]));
    const newest = new Map(latest.map(one => [one.id, one]));
    const own = new Set(mine.map(one => one.id));

    const kept = mine.flatMap(one => {
        const was = before.get(one.id);
        const now = newest.get(one.id);
        if (!was) return [one];
        return now ? [one === was ? now : layered(was, now, one)] : [];
    });
    const added = latest.filter(one => !before.has(one.id) && !own.has(one.id));
    return added.length > 0 ? [...kept, ...added] : kept;
};

/** One floor, as `mine` changed it from `base`, on top of what `latest` has. */
export const rebaseMap = (base: MapInstance, latest: MapInstance, mine: MapInstance): MapInstance => {
    if (latest === base || mine === latest) return mine;
    if (mine === base) return latest;
    return {
        ...layered(base, latest, mine),
        entities: layeredEntities(base.entities, latest.entities, mine.entities)
    };
};

/**
 * A save made from `base`, on top of the newest one. Another game's save, or one made from the
 * newest copy, is returned as it is.
 */
export const rebaseSession = (
    base: GameSession, latest: GameSession | null, mine: GameSession
): GameSession => {
    if (!latest || latest === base || latest.id !== mine.id || base.id !== mine.id) return mine;

    const floors = (list: MapInstance[]) => new Map(list.map(one => [one.id, one]));
    const before = floors(base.mapInstances);
    const newest = floors(latest.mapInstances);
    const own = new Set(mine.mapInstances.map(one => one.id));

    return {
        ...layered(base, latest, mine),
        mapInstances: mine.mapInstances === base.mapInstances ? latest.mapInstances : [
            ...mine.mapInstances.flatMap(one => {
                const was = before.get(one.id);
                const now = newest.get(one.id);
                if (!was) return [one];
                return now ? [rebaseMap(was, now, one)] : [];
            }),
            ...latest.mapInstances.filter(one => !before.has(one.id) && !own.has(one.id))
        ]
    };
};
