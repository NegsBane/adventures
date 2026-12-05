/**
 * Somebody tended back to health gets up.
 *
 * The 2026-10-10 playtest: a companion fell to a Rat Swarm's poison, and *Tend them* brought her
 * back to 58% — and she stayed down. Not drawn on the map, not able to act, left behind when the
 * party walked, because her token's `incapacitated` was set when she fell and nothing cleared it.
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';

const ROOM_ID = 'room_open';
const MAP_ID = 'map_1';
const SIZE = 10;

const room = (): Room => ({
    id: ROOM_ID,
    name: 'Crypt',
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
        id: MAP_ID, locationId: 'loc', name: 'Crypt', level: 1, seed: 1,
        rooms: [{
            instanceId: 'inst_r0', roomTemplateId: ROOM_ID, origin: { x: 0, y: 0 },
            exploredCells: [], consumedPlacements: []
        }],
        connections: [],
        entities: [
            { id: 'entity_healer', characterId: 'healer', position: { x: 4, y: 4 },
                roomInstanceId: 'inst_r0', faction: 'party' },
            { id: 'entity_fallen', characterId: 'fallen', position: { x: 5, y: 4 },
                roomInstanceId: 'inst_r0', faction: 'party', incapacitated: true }
        ]
    };
    return {
        ...createGameSession({ partyId: 'party', seed: 5, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map],
        currentMapInstanceId: MAP_ID,
        currentLocationId: 'loc'
    };
};

it('stands a fallen companion up once Medicine has given them health back', () => {
    const healer: Character = { ...makeCharacter({ id: 'healer', name: 'Brannoc' }), currentHealth: 20, maxHealth: 20 };
    const fallen: Character = { ...makeCharacter({ id: 'fallen', name: 'Gwenllian' }), currentHealth: 0, maxHealth: 12 };

    let current = session();
    const view = renderHook(
        (props: { session: GameSession }) => usePlaySession({
            session: props.session,
            templates: new Map([[ROOM_ID, room()]]),
            charactersById: new Map([['healer', healer], ['fallen', fallen]]),
            items: [],
            onSessionChange: next => { current = next; },
            onCharacterChange: jest.fn()
        }),
        { initialProps: { session: current } }
    );

    /* Rolled, so tried until it takes; a failure changes nothing. */
    for (let tries = 0; tries < 60 && fallen.currentHealth <= 0; tries++) {
        act(() => view.result.current.attemptSkill('tend', 'medicine', { x: 5, y: 4 }));
        view.rerender({ session: current });
    }

    expect(fallen.currentHealth).toBeGreaterThan(0);
    const token = current.mapInstances[0].entities.find(one => one.id === 'entity_fallen');
    expect(token?.incapacitated).toBe(false);
});
