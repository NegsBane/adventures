/**
 * A fallen party does not walk.
 *
 * Poison could drop a party member — as they walked, or at the start of their turn — and the
 * log said so, but their token stayed standing. (As they walk it no longer does: the last test.) The game went on steering whoever was first on
 * the map that was not marked down, so a party whose last member had fallen walked on, fought a
 * rat, and killed it, at no health.
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance, MapEntity } from '../../../world/types/World';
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

const hero = (health: number): Character => ({
    ...makeCharacter({ id: 'talonvor', name: 'Talonvor' }),
    currentHealth: health,
    maxHealth: 20,
    conditions: [{ id: 'poisoned', name: 'Poisoned', rounds: 5 }]
});

const session = (entity: Partial<MapEntity> = {}): GameSession => {
    const map: MapInstance = {
        id: MAP_ID, locationId: 'loc', name: 'Crypt', level: 1, seed: 1,
        rooms: [{
            instanceId: 'inst_r0', roomTemplateId: ROOM_ID, origin: { x: 0, y: 0 },
            exploredCells: [], consumedPlacements: []
        }],
        connections: [],
        entities: [{
            id: 'entity_talonvor', characterId: 'talonvor', position: { x: 4, y: 4 },
            roomInstanceId: 'inst_r0', faction: 'party', ...entity
        }]
    };
    return {
        ...createGameSession({ partyId: 'party', seed: 5, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map],
        currentMapInstanceId: MAP_ID,
        currentLocationId: 'loc'
    };
};

const mount = (who: Character, start: GameSession) => {
    let current = start;
    const view = renderHook(
        (props: { session: GameSession }) => usePlaySession({
            session: props.session,
            templates: new Map([[ROOM_ID, room()]]),
            charactersById: new Map([['talonvor', who]]),
            items: [],
            onSessionChange: next => { current = next; },
            onCharacterChange: jest.fn()
        }),
        { initialProps: { session: start } }
    );
    return { view, latest: () => current };
};

/**
 * A cleric won his first fight and died of its poison seconds later. Once the fight is over, what
 * is left of it hurts and puts nobody down, on the flat map as in the live world.
 */
it('leaves a poisoned walker at 1 health, on their feet and led', () => {
    const who = hero(3);
    const { view, latest } = mount(who, session());

    for (let step = 0; step < 4; step++) {
        act(() => view.result.current.moveTo({ x: step % 2 ? 4 : 5, y: 4 }));
        view.rerender({ session: latest() });
    }

    expect(who.currentHealth).toBe(1);
    expect(latest().mapInstances[0].entities[0].incapacitated).toBeFalsy();
    expect(view.result.current.activeEntityId).toBe('entity_talonvor');
});

/** A save already in that state — the character fallen, the token not — steers nobody too. */
it('never steers a character at no health, whatever the token says', () => {
    const { view } = mount(hero(0), session());
    expect(view.result.current.activeEntityId).toBeNull();
});
