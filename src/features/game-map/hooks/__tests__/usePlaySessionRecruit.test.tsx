/**
 * Somebody joins the party when they are asked, and once.
 *
 * Reported: *"Finished talking to Hild, keeper of the chapel — he joined the party, which was
 * unexpected. I did not invite him. I spoke to him again and another Hild joined."* Talking
 * handed the companion over unasked, and the guard against twice was the marker being spent,
 * which a shopkeeper's never is.
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';
import { createRng } from '../../../../shared/utils/Rng';
import { describeNpc, RECRUIT_CHANCE } from '../../data/TownNpcs';
import { hasDeparted } from '../../utils/Spawning';

const ROOM_ID = 'room_square';
const MAP_ID = 'map_town';
const MARKER = 'inst_r0:4,4';
const SIZE = 9;

const room = (role?: string): Room => ({
    id: ROOM_ID,
    name: 'Square',
    description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x): RoomCell => {
            if (x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1) return { type: 'wall', walkable: false };
            if (x === 4 && y === 4) {
                return { type: 'floor', walkable: true, placementType: 'npc_location', properties: role ? { role } : {} };
            }
            return { type: 'floor', walkable: true };
        })),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 1
});

/** A session seed whose person at the marker would join — about one in twenty-five. */
const seedThatRecruits = (role?: string): number => {
    for (let seed = 1; seed < 20_000; seed++) {
        const npc = describeNpc(createRng(seed).derive(`marker:${MARKER}`), { role, recruitChance: RECRUIT_CHANCE });
        if (npc.recruitable) return seed;
    }
    throw new Error('no recruiting seed');
};

const session = (seed: number, departed: string[] = []): GameSession => {
    const map: MapInstance = {
        id: MAP_ID, locationId: 'loc_city_1_1', name: 'Square', level: 0, seed: 1,
        rooms: [{
            instanceId: 'inst_r0', roomTemplateId: ROOM_ID, origin: { x: 0, y: 0 },
            exploredCells: [], consumedPlacements: [], departedPlacements: departed
        }],
        connections: [],
        entities: [{
            id: 'entity_hero', characterId: 'hero', position: { x: 4, y: 4 },
            roomInstanceId: 'inst_r0', faction: 'party'
        }]
    };
    return {
        ...createGameSession({ partyId: 'party', seed, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map],
        currentMapInstanceId: MAP_ID,
        currentLocationId: 'loc_city_1_1'
    };
};

const mount = (start: GameSession, role?: string) => {
    const hero: Character = makeCharacter({ id: 'hero', name: 'Wren' });
    const onRecruit = jest.fn((_companion: Character, _alongside?: (s: GameSession) => GameSession) => true);
    const view = renderHook(() => usePlaySession({
        session: start,
        templates: new Map([[ROOM_ID, room(role)]]),
        charactersById: new Map([['hero', hero]]),
        items: [],
        onSessionChange: jest.fn(),
        onCharacterChange: jest.fn(),
        onRecruit
    }));
    return { view, onRecruit };
};

it('offers, and does not join, until asked', () => {
    const seed = seedThatRecruits();
    const { view, onRecruit } = mount(session(seed));

    act(() => view.result.current.searchHere());

    expect(onRecruit).not.toHaveBeenCalled();
    expect(view.result.current.conversation?.recruit).toBeDefined();
});

it('joins once asked, and leaves the map in the same save', () => {
    const seed = seedThatRecruits();
    const start = session(seed);
    const { view, onRecruit } = mount(start);

    act(() => view.result.current.searchHere());
    act(() => view.result.current.acceptRecruit());

    expect(onRecruit).toHaveBeenCalledTimes(1);
    const [companion, alongside] = onRecruit.mock.calls[0];
    expect(companion.name).toBe(view.result.current.log.find(line => / joins you\.$/.test(line.text))?.text.split(' the ')[0]);
    expect(alongside).toBeDefined();
    expect(hasDeparted(alongside!(start).mapInstances[0], MARKER)).toBe(true);
    expect(view.result.current.conversation).toBeNull();
});

it('makes no second offer once they have gone with the party', () => {
    const seed = seedThatRecruits();
    const { view, onRecruit } = mount(session(seed, [MARKER]));

    act(() => view.result.current.searchHere());

    expect(view.result.current.conversation?.recruit).toBeUndefined();
    expect(onRecruit).not.toHaveBeenCalled();
});

it('never takes the keeper of the chapel away from the chapel, however often spoken to', () => {
    const seed = seedThatRecruits('cleric');
    const { view, onRecruit } = mount(session(seed), 'cleric');

    act(() => view.result.current.searchHere());
    expect(view.result.current.conversation?.recruit).toBeUndefined();
    act(() => view.result.current.endConversation());
    act(() => view.result.current.searchHere());

    expect(view.result.current.conversation?.recruit).toBeUndefined();
    expect(onRecruit).not.toHaveBeenCalled();
});
