/**
 * Regression: entering a location left the party with no entity on the destination map,
 * so there was no active character and movement silently did nothing.
 */

import {
    findEntryCell, placePartyOnMap, addPartyMemberToMap, conformPartyOnMap, partyAsItIs, refreshConnections, dropLostQuarters
} from '../MapEntry';
import { buildMapGrid } from '../MapGrid';
import { defenderEntityId } from '../../../bases/utils/Defenders';
import { makeCharacter } from '../../../../test/characterFactory';
import { canStepTo, getReachableCells } from '../Movement';
import { STARTER_ROOMS, STARTER_DUNGEON, buildStarterSession } from '../../data/StarterMaps';
import { Room, RoomCell, CellType } from '../../../room-editor/types/Room';
import { MapInstance, MapEntity } from '../../../world/types/World';

const templates = new Map(STARTER_ROOMS.map(room => [room.id, room]));

const roomFromSketch = (id: string, sketch: string[]): Room => ({
    id,
    name: id,
    description: '',
    dimensions: { width: sketch[0].length, height: sketch.length },
    cells: sketch.map(row => [...row].map(char => {
        const type: CellType = char === '#' ? 'wall' : char === '<' ? 'stairs_up' : 'floor';
        return { type, walkable: char !== '#' } as RoomCell;
    })),
    createdAt: new Date(),
    updatedAt: new Date()
});

const undercroftInstance = (): MapInstance =>
    buildStarterSession({
        partyId: 'p', seed: 7, memberIds: ['hero'],
        worldId: 'w', worldPosition: { x: 0, y: 0 }
    }).mapInstances.find(map => map.level === 1)!;

describe('findEntryCell', () => {
    it('prefers an authored stairway', () => {
        const room = roomFromSketch('r', [
            '#####',
            '#...#',
            '#.<.#',
            '#...#',
            '#####'
        ]);
        expect(findEntryCell(room)).toEqual({ x: 2, y: 2 });
    });

    it('falls back to the walkable cell nearest the middle', () => {
        const room = roomFromSketch('r', [
            '#####',
            '#...#',
            '#...#',
            '#...#',
            '#####'
        ]);
        expect(findEntryCell(room)).toEqual({ x: 2, y: 2 });
    });

    it('returns null when nothing is walkable', () => {
        expect(findEntryCell(roomFromSketch('r', ['###', '###']))).toBeNull();
    });

    it('finds the undercroft stairway', () => {
        const entry = findEntryCell(STARTER_DUNGEON)!;
        expect(STARTER_DUNGEON.cells[entry.y][entry.x].walkable).toBe(true);
    });
});

describe('placePartyOnMap', () => {
    it('puts the party on the map', () => {
        const placed = placePartyOnMap(undercroftInstance(), templates, ['hero']);
        const party = placed.entities.filter(entity => entity.faction === 'party');

        expect(party).toHaveLength(1);
        expect(party[0].characterId).toBe('hero');
    });

    // The actual bug: no party entity meant no active character and no movement.
    it('leaves the party able to move', () => {
        const placed = placePartyOnMap(undercroftInstance(), templates, ['hero']);
        const grid = buildMapGrid(placed, templates);
        const party = placed.entities.find(entity => entity.faction === 'party')!;

        expect(grid.isWalkable(party.position)).toBe(true);
        const reachable = getReachableCells(grid, party.position, 1, party.id);
        expect(reachable.length).toBeGreaterThan(0);
        expect(canStepTo(grid, party.position, reachable[0].position, party.id)).toBe(true);
    });

    it('places every member on its own walkable cell', () => {
        const placed = placePartyOnMap(undercroftInstance(), templates, ['a', 'b', 'c', 'd']);
        const grid = buildMapGrid(placed, templates);
        const party = placed.entities.filter(entity => entity.faction === 'party');

        expect(party).toHaveLength(4);
        const keys = party.map(entity => `${entity.position.x},${entity.position.y}`);
        expect(new Set(keys).size).toBe(4);
        party.forEach(entity => expect(grid.isWalkable(entity.position)).toBe(true));
    });

    it('replaces party entities rather than duplicating them on re-entry', () => {
        const once = placePartyOnMap(undercroftInstance(), templates, ['hero']);
        const twice = placePartyOnMap(once, templates, ['hero']);

        expect(twice.entities.filter(entity => entity.faction === 'party')).toHaveLength(1);
    });

    it('does not place the party on top of a hostile', () => {
        const instance = undercroftInstance();
        const entry = findEntryCell(STARTER_DUNGEON)!;
        const occupied: MapInstance = {
            ...instance,
            entities: [{
                id: 'e_gob', characterId: 'gob',
                position: entry,
                roomInstanceId: instance.rooms[0].instanceId,
                faction: 'hostile'
            }]
        };

        const placed = placePartyOnMap(occupied, templates, ['hero']);
        const party = placed.entities.find(entity => entity.faction === 'party')!;

        expect(party.position).not.toEqual(entry);
        // And the hostile is still there.
        expect(placed.entities.some(entity => entity.faction === 'hostile')).toBe(true);
    });

    it('keeps hostiles untouched', () => {
        const instance = undercroftInstance();
        const withHostile: MapInstance = {
            ...instance,
            entities: [{
                id: 'e_gob', characterId: 'gob',
                position: { x: 3, y: 3 },
                roomInstanceId: instance.rooms[0].instanceId,
                faction: 'hostile'
            }]
        };

        const placed = placePartyOnMap(withHostile, templates, ['hero']);
        expect(placed.entities.filter(entity => entity.faction === 'hostile')).toHaveLength(1);
    });

    it('is a no-op with no members', () => {
        const instance = undercroftInstance();
        expect(placePartyOnMap(instance, templates, [])).toBe(instance);
    });

    it('is a no-op when the template is missing', () => {
        const instance = undercroftInstance();
        expect(placePartyOnMap(instance, new Map(), ['hero'])).toBe(instance);
    });

    /**
     * Reported from a screenshot: one of five arrived in the corridor outside the entry room.
     *
     * The spread searched through walls and took the nearest floor wherever it was, so the fifth
     * member went one wall away rather than further into the room they came in by.
     */
    describe('a party arriving in a small room beside a corridor', () => {
        /*
         * A long room entered at one end, with a corridor a wall's thickness away. Two steps to
         * the corridor through the wall; up to twelve to the far end of the room.
         */
        const room = roomFromSketch('cramped', [
            '###############',
            '#.............#',
            '###############',
            '#<............#',
            '#.............#',
            '###############'
        ]);
        const instance = (): MapInstance => ({
            ...undercroftInstance(),
            entities: [],
            rooms: [{ instanceId: 'r', roomTemplateId: 'cramped', origin: { x: 0, y: 0 } } as MapInstance['rooms'][0]]
        });
        const members = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];

        it('puts everybody in the room they came in by, not over the wall', () => {
            const placed = placePartyOnMap(instance(), new Map([['cramped', room]]), members);
            const party = placed.entities.filter(entity => entity.faction === 'party');
            expect(party).toHaveLength(members.length);
            party.forEach(member => expect(member.position.y).toBeGreaterThanOrEqual(3));
        });

        it('still places everybody when the room is too small to hold them', () => {
            const crowd = Array.from({ length: 30 }, (_, at) => `m${at}`);
            const placed = placePartyOnMap(instance(), new Map([['cramped', room]]), crowd);
            const party = placed.entities.filter(entity => entity.faction === 'party');
            expect(party).toHaveLength(crowd.length);
            /* The room holds 26; the rest overflow into the nearest ground there is. */
            expect(party.filter(member => member.position.y >= 3)).toHaveLength(26);
        });
    });

    it('applies the room origin offset', () => {
        const instance = undercroftInstance();
        instance.rooms[0].origin = { x: 50, y: 60 };

        const placed = placePartyOnMap(instance, templates, ['hero']);
        const party = placed.entities.find(entity => entity.faction === 'party')!;

        expect(party.position.x).toBeGreaterThanOrEqual(50);
        expect(party.position.y).toBeGreaterThanOrEqual(60);
    });
});

/**
 * Regression: a recruit or a hire joined the roster but never got a map entity.
 *
 * They appeared in the party card and nowhere else — no token on the map, and no place in
 * the single file the party walks in.
 */
describe('addPartyMemberToMap', () => {
    const leader = (): MapEntity => ({
        id: 'entity_lead',
        characterId: 'c_lead',
        position: { x: 4, y: 6 },
        roomInstanceId: 'ri_1',
        faction: 'party'
    });

    const mapWith = (entities: MapEntity[]): MapInstance => ({
        id: 'm1',
        locationId: 'loc',
        name: 'Somewhere',
        level: 0,
        seed: 1,
        rooms: [{
            instanceId: 'ri_1',
            roomTemplateId: 'template',
            origin: { x: 0, y: 0 },
            exploredCells: [],
            consumedPlacements: []
        }],
        connections: [],
        entities
    });

    it('gives the new member a token', () => {
        const updated = addPartyMemberToMap(mapWith([leader()]), 'c_new');
        expect(updated.entities.map(e => e.characterId)).toContain('c_new');
    });

    it('starts them on the leader, to fall into line on the next step', () => {
        const updated = addPartyMemberToMap(mapWith([leader()]), 'c_new');
        const joined = updated.entities.find(e => e.characterId === 'c_new')!;

        expect(joined.position).toEqual(leader().position);
        expect(joined.faction).toBe('party');
        expect(joined.roomInstanceId).toBe('ri_1');
    });

    it('uses the id shape the rest of the game expects', () => {
        const updated = addPartyMemberToMap(mapWith([leader()]), 'c_new');
        expect(updated.entities.some(e => e.id === 'entity_c_new')).toBe(true);
    });

    it('does not copy the leader\'s position object', () => {
        const map = mapWith([leader()]);
        const updated = addPartyMemberToMap(map, 'c_new');
        const joined = updated.entities.find(e => e.characterId === 'c_new')!;

        expect(joined.position).not.toBe(updated.entities[0].position);
    });

    it('adds nobody twice', () => {
        const once = addPartyMemberToMap(mapWith([leader()]), 'c_new');
        const twice = addPartyMemberToMap(once, 'c_new');

        expect(twice.entities.filter(e => e.characterId === 'c_new')).toHaveLength(1);
        expect(twice).toBe(once);
    });

    it('leaves the map alone when there is no party on it to join', () => {
        const empty = mapWith([]);
        expect(addPartyMemberToMap(empty, 'c_new')).toBe(empty);
    });

    it('follows an upright member rather than a downed one', () => {
        const downed: MapEntity = { ...leader(), id: 'entity_downed', characterId: 'c_downed', incapacitated: true, position: { x: 1, y: 1 } };
        const updated = addPartyMemberToMap(mapWith([downed, leader()]), 'c_new');
        const joined = updated.entities.find(e => e.characterId === 'c_new')!;

        expect(joined.position).toEqual(leader().position);
    });
});

/*
 * Moving somebody up the list on the left changed the list and not the line walking on the
 * map (2026-10-30, from a screenshot): who leads is read from the order of the tokens.
 */
describe('conformPartyOnMap, when the marching order changes', () => {
    const member = (id: string, x: number, more: Partial<MapEntity> = {}): MapEntity => ({
        id: `entity_${id}`, characterId: id, position: { x, y: 5 }, roomInstanceId: 'ri_1', faction: 'party', ...more
    });
    const foe: MapEntity = { ...member('wolf', 9), faction: 'hostile' };
    const map = (entities: MapEntity[]): MapInstance => ({
        id: 'm1', locationId: 'loc', name: 'Somewhere', level: 0, seed: 1, rooms: [], connections: [], entities
    });
    /* A line walking west: a at the front, then b, then c. */
    const line = () => map([member('a', 3), foe, member('b', 4), member('c', 5)]);
    const at = (instance: MapInstance, id: string) => instance.entities.find(one => one.characterId === id)!.position.x;

    it('puts the tokens in the new order, so the new first is the one who leads', () => {
        const moved = conformPartyOnMap(line(), ['b', 'a', 'c']);
        expect(moved.entities.filter(one => one.faction === 'party').map(one => one.characterId)).toEqual(['b', 'a', 'c']);
        expect(moved.entities[1]).toBe(foe);
    });

    it('hands the places on the line down in that order, out of a fight', () => {
        const moved = conformPartyOnMap(line(), ['c', 'a', 'b']);
        expect([at(moved, 'c'), at(moved, 'a'), at(moved, 'b')]).toEqual([3, 4, 5]);
    });

    it('moves nobody in a fight', () => {
        const moved = conformPartyOnMap(line(), ['c', 'a', 'b'], true);
        expect([at(moved, 'a'), at(moved, 'b'), at(moved, 'c')]).toEqual([3, 4, 5]);
        expect(moved.entities.filter(one => one.faction === 'party').map(one => one.characterId)).toEqual(['c', 'a', 'b']);
    });

    it('leaves the fallen where they fell', () => {
        const fallen = map([member('a', 3), member('b', 4, { incapacitated: true }), member('c', 5)]);
        const moved = conformPartyOnMap(fallen, ['c', 'b', 'a']);
        expect([at(moved, 'c'), at(moved, 'b'), at(moved, 'a')]).toEqual([3, 4, 5]);
    });

    it('is the same map when the order has not changed', () => {
        const same = line();
        expect(conformPartyOnMap(same, ['a', 'b', 'c'])).toBe(same);
    });
});

/*
 * Found at a base (2026-12-30): somebody stationed there went down in a raid, was taken back into the
 * party and slept until whole, and was missing among those who can act. The token they had as a
 * defender had been taken for one of the party's, and went when the defenders disbanded.
 */
describe('the party on a map where a base is defended', () => {
    const token = (id: string, x: number, more: Partial<MapEntity> = {}): MapEntity => ({
        id: `entity_${id}`, characterId: id, position: { x, y: 5 }, roomInstanceId: 'ri_1', faction: 'party', ...more
    });
    const defender = (id: string, x: number, more: Partial<MapEntity> = {}) => token(id, x, { id: defenderEntityId(id), ...more });
    const map = (entities: MapEntity[]): MapInstance => ({
        id: 'm1', locationId: 'loc', name: 'The base', level: 0, seed: 1, rooms: [], connections: [], entities
    });
    const ids = (instance: MapInstance) => instance.entities.map(one => one.id);

    it('gives a defender who is taken back a token of the party, where they lie', () => {
        const before = map([defender('bram', 9), defender('una', 7, { incapacitated: true }), token('a', 3)]);
        const joined = conformPartyOnMap(before, ['a', 'una']);
        expect(ids(joined)).toEqual(['defender_bram', 'entity_a', 'entity_una']);
        expect(joined.entities[2]).toMatchObject({ position: { x: 7 }, incapacitated: true });
        /* Those who only defend stay at their posts, and are nobody's leader. */
        expect(joined.entities[0]).toBe(before.entities[0]);
    });

    it('has everybody on their feet after a night, and gives a token to whoever a save has none for', () => {
        const people = new Map(['a', 'una', 'cole'].map(id => [id, { ...makeCharacter({ name: id }), id }]));
        people.get('cole')!.currentHealth = 0;
        const woken = partyAsItIs(map([token('a', 3), token('cole', 4, { incapacitated: true })]), ['a', 'una', 'cole'], people);
        expect(woken.entities.map(one => [one.characterId, !!one.incapacitated]).sort()).toEqual([['a', false], ['cole', true], ['una', false]]);
        const again = partyAsItIs(map([token('a', 3, { incapacitated: true })]), ['a'], people);
        expect(again.entities[0].incapacitated).toBe(false);
        expect(partyAsItIs(woken, ['a', 'una', 'cole'], people)).toBe(woken);
    });
});

/*
 * A town's quarters after the way it is divided changes (2026-10-09): a save remembered eight
 * quarters of a town now drawn as four, with the old names on the wrong maps.
 */
describe('a town whose quarters have changed', () => {
    const quarter = (id: string, roomId: string, name: string, locationId = 'loc_city_1_1'): MapInstance => ({
        id, locationId, name, level: 0, seed: 1,
        rooms: [{ instanceId: `${id}_r0`, roomTemplateId: roomId, origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [], entities: []
    });

    it('takes each quarter\'s name from the town as it is now', () => {
        const saved = [quarter('q1', 'room_q1', 'Ashford, the East Quarter')];
        const fresh = [quarter('q1', 'room_q1', 'Ashford, the Northwest Quarter')];
        expect(refreshConnections(saved, fresh)[0].name).toBe('Ashford, the Northwest Quarter');
    });

    it('forgets the quarters the town no longer has, and nothing else', () => {
        const saved = [
            quarter('q0', 'room_q0', 'Ashford'),
            quarter('q5', 'room_q5', 'Ashford, the Far Quarter'),
            quarter('d1', 'room_d1', 'A Deep', 'loc_dungeon_2_2'),
            quarter('o1', 'room_o1', 'Elsewhere', 'loc_city_9_9')
        ];
        const fresh = [quarter('q0', 'room_q0', 'Ashford')];

        expect(dropLostQuarters(saved, fresh, 'q0').map(map => map.id)).toEqual(['q0', 'd1', 'o1']);
    });

    it('never forgets the map the party is standing on', () => {
        const saved = [quarter('q0', 'room_q0', 'Ashford'), quarter('q5', 'room_q5', 'Far')];
        const fresh = [quarter('q0', 'room_q0', 'Ashford')];
        expect(dropLostQuarters(saved, fresh, 'q5').map(map => map.id)).toEqual(['q0', 'q5']);
    });
});
