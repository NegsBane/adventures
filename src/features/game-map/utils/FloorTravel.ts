/**
 * From one floor of a dungeon to another that the party has been on, without the walk between them.
 *
 * Only to floors that were seen, so nothing is skipped that nobody has passed: every one of them was reached on
 * foot. They come out where the walk would have ended: down at the stairs up, up at the stairs that lead down
 * again, and on the first floor at the way out, for that is what one goes back there for. It takes no days, as
 * walking there takes none.
 */

import { Position, Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { GameSession, getCurrentMap, isOnOverworld, updateMapInstance } from '../types/GameSession';
import { partOf } from './MapLabel';

export interface KnownFloor { id: string; label: string; here: boolean }

const roomOf = (map: MapInstance): string => map.rooms[0]?.roomTemplateId ?? '';
const wasSeen = (map: MapInstance): boolean => map.rooms.some(room => (room.exploredCells?.length ?? 0) > 0);

/**
 * The floors of the dungeon they are in that they know, from the top down; none where there is no other to go to.
 * Outside there are none: the last floor stays the current map after they have left.
 */
export const knownFloors = (session: GameSession | null): KnownFloor[] => {
    const here = session && !isOnOverworld(session) ? getCurrentMap(session) : null;
    if (!session || !here || !here.locationId.startsWith('loc_') || here.locationId.startsWith('loc_city')) return [];
    const floors = session.mapInstances
        .filter(map => map.locationId === here.locationId && map.rooms.length === 1 && (map.id === here.id || wasSeen(map)))
        .sort((a, b) => a.level - b.level || a.id.localeCompare(b.id));
    if (floors.length < 2) return [];
    return floors.map(map => ({ id: map.id, label: partOf(map.name) ?? `level ${map.level}`, here: map.id === here.id }));
};

/** Where they come out. */
const arrivalOn = (to: MapInstance, from: MapInstance, session: GameSession, templates: Map<string, Room>): Position | null => {
    const room = roomOf(to);
    const cells = templates.get(room)?.cells ?? [];
    const way = (types: RegExp): Position | null => {
        for (let y = 0; y < cells.length; y++) {
            const x = cells[y].findIndex(cell => types.test(cell.type));
            if (x >= 0) return { x, y };
        }
        return null;
    };
    const levelOf = (other: string): number | undefined => session.mapInstances.find(map => map.locationId === to.locationId && roomOf(map) === other)?.level;
    /* Its ends on this floor, and the level each of them leads to. */
    const ways = to.connections.filter(one => !one.returnOnly && one.fromRoomId !== one.toRoomId).map(one => (one.fromRoomId === room
        ? { at: one.fromCell, level: levelOf(one.toRoomId) } : { at: one.toCell, level: levelOf(one.fromRoomId) }));
    const toward = (fits: (level: number) => boolean): Position | null => ways.find(one => one.level !== undefined && fits(one.level))?.at ?? null;
    const up = toward(level => level < to.level);
    const down = toward(level => level > to.level);
    const out = way(/^(exit|entrance)$/);
    if (to.level === from.level) return toward(level => level === to.level) ?? up ?? out;
    return to.level < from.level ? out ?? down ?? up : up ?? out ?? down;
};

/** The game with the party on that floor; null where they cannot go there: in a fight by turns, or to a floor nobody has seen. */
export const travelToFloor = (session: GameSession, id: string, templates: Map<string, Room>): GameSession | null => {
    const from = getCurrentMap(session);
    const to = session.mapInstances.find(map => map.id === id);
    if (!from || !to || from.id === to.id || session.turnState || !knownFloors(session).some(floor => floor.id === id)) return null;
    const at = arrivalOn(to, from, session, templates);
    if (!at) return null;

    /* All of them, whoever is down as well: nobody is left behind. */
    const party = from.entities.filter(one => one.faction === 'party');
    const ids = new Set(party.map(one => one.id));
    const left = updateMapInstance(session, { ...from, entities: from.entities.filter(one => !ids.has(one.id)) });
    return {
        ...updateMapInstance(left, {
            ...to,
            entities: [
                ...to.entities.filter(one => !ids.has(one.id)),
                ...party.map(one => ({ ...one, position: at, roomInstanceId: to.rooms[0].instanceId }))
            ]
        }),
        currentMapInstanceId: to.id
    };
};
