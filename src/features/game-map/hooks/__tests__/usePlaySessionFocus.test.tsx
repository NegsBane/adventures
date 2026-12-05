/**
 * Focus comes back a point a step, out of combat.
 *
 * Before, only resting or camping restored it, so a caster who emptied it in one fight walked
 * into the next with nothing.
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';
import { focusAfterStep, maxFocusOf, FOCUS_PER_STEP } from '../../../magic/utils/Casting';

const ROOM_ID = 'room_open';
const MAP_ID = 'map_1';
const SIZE = 10;

const room = (): Room => ({
    id: ROOM_ID,
    name: 'Hall',
    description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x): RoomCell =>
            x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1
                ? { type: 'wall', walkable: false }
                : { type: 'floor', walkable: true })),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 1
});

const session = (): GameSession => {
    const map: MapInstance = {
        id: MAP_ID, locationId: 'loc', name: 'Hall', level: 1, seed: 1,
        rooms: [{
            instanceId: 'inst_r0', roomTemplateId: ROOM_ID, origin: { x: 0, y: 0 },
            exploredCells: [], consumedPlacements: []
        }],
        connections: [],
        entities: [
            {
                id: 'entity_mage', characterId: 'mage', position: { x: 4, y: 4 },
                roomInstanceId: 'inst_r0', faction: 'party'
            },
            {
                id: 'entity_friend', characterId: 'friend', position: { x: 3, y: 4 },
                roomInstanceId: 'inst_r0', faction: 'party'
            }
        ]
    };
    return {
        ...createGameSession({ partyId: 'party', seed: 5, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map],
        currentMapInstanceId: MAP_ID,
        currentLocationId: 'loc'
    };
};

describe('focusAfterStep', () => {
    it('gives back a point, and never past the most', () => {
        const mage = makeCharacter({ id: 'mage' });
        const most = maxFocusOf(mage);

        expect(focusAfterStep({ ...mage, focus: 0 })).toBe(FOCUS_PER_STEP);
        expect(focusAfterStep({ ...mage, focus: most - 1 })).toBe(most);
        expect(focusAfterStep({ ...mage, focus: most })).toBeNull();
        expect(focusAfterStep({ ...mage, focus: undefined })).toBeNull();
    });

    it('gives nothing to somebody at no health', () => {
        expect(focusAfterStep({ ...makeCharacter({ id: 'down' }), currentHealth: 0, focus: 0 }))
            .toBeNull();
    });
});

it('gives the whole party a point of focus for each step walked out of combat', () => {
    const mage: Character = { ...makeCharacter({ id: 'mage', name: 'Mage' }), focus: 0 };
    const friend: Character = { ...makeCharacter({ id: 'friend', name: 'Friend' }), focus: 2 };
    const onCharacterChange = jest.fn();

    let current = session();
    const view = renderHook(
        (props: { session: GameSession }) => usePlaySession({
            session: props.session,
            templates: new Map([[ROOM_ID, room()]]),
            charactersById: new Map([['mage', mage], ['friend', friend]]),
            items: [],
            onSessionChange: next => { current = next; },
            onCharacterChange
        }),
        { initialProps: { session: current } }
    );

    act(() => view.result.current.moveTo({ x: 5, y: 4 }));
    view.rerender({ session: current });
    act(() => view.result.current.moveTo({ x: 6, y: 4 }));

    expect(mage.focus).toBe(2 * FOCUS_PER_STEP);
    expect(friend.focus).toBe(2 + 2 * FOCUS_PER_STEP);
    expect(onCharacterChange).toHaveBeenCalledWith(mage);
});
