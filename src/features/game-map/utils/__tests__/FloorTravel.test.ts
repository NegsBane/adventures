import { createRng } from '../../../../shared/utils/Rng';
import { buildDungeonInstance } from '../../data/DungeonGeneration';
import { MapEntity, MapInstance } from '../../../world/types/World';
import { GameSession, getCurrentMap } from '../../types/GameSession';
import { knownFloors, travelToFloor } from '../FloorTravel';

/* A dungeon with a level that is split, as the Black Gaol is. */
const built = (() => {
    for (let seed = 1; seed < 80; seed++) {
        const made = buildDungeonInstance({ rng: createRng(seed * 7919), locationId: 'loc_dungeon_1_1', name: 'The Black Gaol', difficulty: 2 });
        if (made.instances.length >= 5 && made.instances.length < 14 && made.instances.some(one => one.level === 3 && /far side/.test(one.name))) return made;
    }
    throw new Error('no such dungeon');
})();
const templates = new Map(built.rooms.map(room => [room.id, room]));
const mapOf = (level: number, far = false): MapInstance => built.instances.find(one => one.level === level && /far side/.test(one.name) === far)!;
const who = (id: string, faction: 'party' | 'hostile'): MapEntity =>
    ({ id, characterId: id, faction, position: { x: 2, y: 2 }, roomInstanceId: 'r', ...(id === 'b' ? { incapacitated: true } : {}) }) as MapEntity;

const on = (here: MapInstance, seen: MapInstance[], more: Partial<GameSession> = {}): GameSession => ({
    id: 's', currentMapInstanceId: here.id, currentLocationId: 'loc_dungeon_1_1', turnState: null,
    mapInstances: built.instances.map(one => ({
        ...one,
        entities: one.id === here.id ? [who('a', 'party'), who('b', 'party'), who('rat', 'hostile')] : [],
        rooms: one.rooms.map(room => ({ ...room, exploredCells: seen.includes(one) || one.id === here.id ? ['1,1'] : [] }))
    })),
    ...more
}) as unknown as GameSession;
const seenAll = [mapOf(1), mapOf(2), mapOf(3), mapOf(3, true)];
const cellUnder = (session: GameSession): string => {
    const map = getCurrentMap(session)!;
    const { x, y } = map.entities.find(one => one.id === 'a')!.position;
    return templates.get(map.rooms[0].roomTemplateId)!.cells[y][x].type;
};

describe('the floors one can go to at once', () => {
    it('are those the party has been on, from the top down, with their names', () => {
        expect(knownFloors(on(mapOf(3), seenAll)).map(one => [one.label, one.here])).toEqual([
            ['level 1', false], ['level 2', false], ['level 3', true], ['level 3, the far side', false]
        ]);
        expect(knownFloors(on(mapOf(1), [mapOf(1)]))).toEqual([]);
        expect(knownFloors(null)).toEqual([]);
        /* Out on the road again: the game still knows which floor they were on last. */
        const outside = on(mapOf(3), seenAll, { currentLocationId: null });
        expect(knownFloors(outside)).toEqual([]);
        expect(travelToFloor(outside, mapOf(1).id, templates)).toBeNull();
    });

    it('takes all of them, whoever is down as well, and leaves the foes where they are', () => {
        const there = travelToFloor(on(mapOf(3), seenAll), mapOf(1).id, templates)!;
        expect(there.currentMapInstanceId).toBe(mapOf(1).id);
        expect(getCurrentMap(there)!.entities.map(one => one.id)).toEqual(['a', 'b']);
        expect(there.mapInstances.find(one => one.id === mapOf(3).id)!.entities.map(one => one.id)).toEqual(['rat']);
    });

    it('comes out where the walk would have ended', () => {
        expect(cellUnder(travelToFloor(on(mapOf(3), seenAll), mapOf(1).id, templates)!)).toMatch(/exit|entrance/);
        expect(cellUnder(travelToFloor(on(mapOf(3), seenAll), mapOf(2).id, templates)!)).toBe('stairs_down');
        expect(cellUnder(travelToFloor(on(mapOf(1), seenAll), mapOf(3).id, templates)!)).toBe('stairs_up');
        expect(cellUnder(travelToFloor(on(mapOf(3), seenAll), mapOf(3, true).id, templates)!)).toBe('tunnel');
    });

    it('goes nowhere they have not been, nor out of a fight', () => {
        expect(travelToFloor(on(mapOf(3), seenAll), mapOf(4).id, templates)).toBeNull();
        expect(travelToFloor(on(mapOf(3), seenAll, { turnState: {} } as unknown as Partial<GameSession>), mapOf(1).id, templates)).toBeNull();
        expect(travelToFloor(on(mapOf(3), seenAll), mapOf(3).id, templates)).toBeNull();
    });
});
