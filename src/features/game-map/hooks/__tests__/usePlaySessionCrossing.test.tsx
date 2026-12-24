/**
 * The whole party crosses, not only whoever is being steered.
 *
 * A real bug, fixed without a test, and named in `Bugs.md` ever since. Stepping onto a doorway
 * moved `activeEntity` and nobody else, so every companion stayed behind on the far side.
 *
 * On a stairway it was survivable — the party were on a floor you could walk back to. A city
 * district made it plain: five of six members stayed in the quarter you had just left, and
 * **nothing on screen said so**. That is the shape of fault this file exists to catch: not a
 * crash, not an error in the log, just a party that is quietly smaller than it was.
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance, MapEntity, Connection } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';

const SIZE = 10;

const HERE_ROOM = 'room_here';
const THERE_ROOM = 'room_there';
const HERE_MAP = 'map_here';
const THERE_MAP = 'map_there';

/** The cell the party steps onto to cross, and the cell they arrive on. */
const DOORWAY = { x: 7, y: 5 };
const ARRIVAL = { x: 2, y: 5 };

const floor = (id: string, name: string): Room => ({
    id,
    name,
    description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x): RoomCell => {
            const onWall = x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1;
            return onWall
                ? { type: 'wall', walkable: false }
                : { type: 'floor', walkable: true };
        })
    ),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 1
});

const PARTY_IDS = ['c_lead', 'c_two', 'c_three', 'c_four'];

const members: Character[] = PARTY_IDS.map((id, index) => ({
    ...makeCharacter({ name: `Member ${index + 1}` }), id
}));

const partyEntity = (characterId: string, x: number, y: number): MapEntity => ({
    id: `entity_${characterId}`,
    characterId,
    position: { x, y },
    roomInstanceId: 'inst_here',
    faction: 'party'
});

/**
 * A doorway held by both sides.
 *
 * Both maps carry the same connection record, which is what lets `findConnectionAt` match it
 * from either end — the property the dungeon suite asserts of every generated link.
 */
const doorway = (): Connection => ({
    id: 'conn_doorway',
    fromRoomId: HERE_ROOM,
    fromCell: DOORWAY,
    toRoomId: THERE_ROOM,
    toCell: ARRIVAL,
    kind: 'district'
});

const here = (entities: MapEntity[]): MapInstance => ({
    id: HERE_MAP,
    locationId: 'loc',
    name: 'This Quarter',
    level: 0,
    seed: 1,
    rooms: [{
        instanceId: 'inst_here',
        roomTemplateId: HERE_ROOM,
        origin: { x: 0, y: 0 },
        exploredCells: [],
        consumedPlacements: []
    }],
    connections: [doorway()],
    entities
});

const there = (): MapInstance => ({
    id: THERE_MAP,
    locationId: 'loc',
    name: 'The Next Quarter',
    level: 0,
    seed: 2,
    rooms: [{
        instanceId: 'inst_there',
        roomTemplateId: THERE_ROOM,
        origin: { x: 0, y: 0 },
        exploredCells: [],
        consumedPlacements: []
    }],
    connections: [doorway()],
    entities: []
});

/** The party strung out behind the leader, which is how they actually walk. */
const strungOut = (): MapEntity[] => [
    partyEntity('c_lead', 6, 5),
    partyEntity('c_two', 5, 5),
    partyEntity('c_three', 4, 5),
    partyEntity('c_four', 3, 5)
];

const setup = () => {
    let session: GameSession = {
        ...createGameSession({
            partyId: 'party', seed: 7, worldId: 'w', worldPosition: { x: 0, y: 0 }
        }),
        mapInstances: [here(strungOut()), there()],
        currentMapInstanceId: HERE_MAP,
        currentLocationId: 'loc'
    };

    const onSessionChange = jest.fn((next: GameSession) => { session = next; });

    const templates = new Map([
        [HERE_ROOM, floor(HERE_ROOM, 'This Quarter')],
        [THERE_ROOM, floor(THERE_ROOM, 'The Next Quarter')]
    ]);

    const view = renderHook(
        (props: { session: GameSession }) => usePlaySession({
            session: props.session,
            templates,
            charactersById: new Map(members.map(one => [one.id, one])),
            items: [],
            onSessionChange,
            onCharacterChange: jest.fn()
        }),
        { initialProps: { session } }
    );

    const step = (to: { x: number; y: number }) => {
        act(() => view.result.current.moveTo(to));
        view.rerender({ session });
    };

    return { view, step, current: () => session };
};

describe('crossing a connection', () => {
    it('takes every member through, not only the one being steered', () => {
        const { view, step } = setup();

        step(DOORWAY);

        const arrived = view.result.current.map!;
        expect(arrived.name).toBe('The Next Quarter');

        const crossed = arrived.entities
            .filter(entity => entity.faction === 'party')
            .map(entity => entity.characterId)
            .sort();

        expect(crossed).toEqual([...PARTY_IDS].sort());
    });

    /**
     * The other half, and the half that made the original bug invisible: the map they left has
     * to be *empty* of them. A party duplicated across two maps looks fine from either one.
     */
    it('leaves nobody behind on the map they left', () => {
        const { step, current } = setup();

        step(DOORWAY);

        const left = current().mapInstances.find(map => map.id === HERE_MAP)!;
        expect(left.entities.filter(entity => entity.faction === 'party')).toHaveLength(0);
    });

    it('puts everyone somewhere they can stand', () => {
        const { view, step } = setup();

        step(DOORWAY);

        const arrived = view.result.current.map!;
        const template = floor(THERE_ROOM, 'The Next Quarter');

        arrived.entities
            .filter(entity => entity.faction === 'party')
            .forEach(entity => {
                const cell = template.cells[entity.position.y]?.[entity.position.x];
                expect(cell?.walkable).toBe(true);
            });
    });

    /**
     * They arrive **stacked**, and that is the design rather than a defect.
     *
     * `placePartyOnMap` does the same thing on first entry and the overworld does it after
     * a rescue: everyone lands on the leader and the file unspools as they walk. The first
     * version of this test asserted the opposite — one cell each on arrival — which was the
     * test inventing a rule the game had deliberately not adopted.
     *
     * What is worth asserting is that the stack **resolves**: a party permanently sharing
     * one cell would be four tokens the map can only draw one of.
     */
    it('arrives stacked and then unspools as they walk', () => {
        const { view, step } = setup();

        step(DOORWAY);

        const onArrival = view.result.current.map!.entities
            .filter(entity => entity.faction === 'party')
            .map(entity => `${entity.position.x},${entity.position.y}`);

        expect(new Set(onArrival).size).toBe(1);

        // Walk away from the doorway; the line forms behind the leader.
        step({ x: 3, y: 5 });
        step({ x: 4, y: 5 });
        step({ x: 5, y: 5 });

        const spread = view.result.current.map!.entities
            .filter(entity => entity.faction === 'party')
            .map(entity => `${entity.position.x},${entity.position.y}`);

        expect(new Set(spread).size).toBeGreaterThan(1);
    });

    it('lands the leader on the arrival cell', () => {
        const { view, step } = setup();

        step(DOORWAY);

        const leader = view.result.current.map!.entities
            .find(entity => entity.characterId === 'c_lead')!;

        expect(leader.position).toEqual(ARRIVAL);
    });

    /**
     * And back again, which is what makes a doorway a doorway rather than a one-way drop. The
     * same connection record is held by both maps, so it matches from either end.
     */
    it('brings the whole party back the way they came', () => {
        const { view, step, current } = setup();

        step(DOORWAY);
        expect(view.result.current.map!.name).toBe('The Next Quarter');

        /*
         * Off the arrival cell and back onto it.
         *
         * The party land *on* the doorway, and `moveTo` refuses a step to where you already
         * stand — so crossing back needs a step away first. That is not a quirk of the
         * test: it is why a doorway does not bounce the party back and forth the moment
         * they arrive.
         */
        step({ x: 3, y: 5 });
        step(ARRIVAL);

        expect(view.result.current.map!.name).toBe('This Quarter');

        const backHome = view.result.current.map!.entities
            .filter(entity => entity.faction === 'party')
            .map(entity => entity.characterId)
            .sort();

        expect(backHome).toEqual([...PARTY_IDS].sort());

        const emptied = current().mapInstances.find(map => map.id === THERE_MAP)!;
        expect(emptied.entities.filter(entity => entity.faction === 'party')).toHaveLength(0);
    });
});
