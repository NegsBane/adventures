/**
 * Bare ground does not count against a skill.
 *
 * `groundAt` answers `undefined` for bare ground and the check asked `!== null`, so every skill
 * attempt anywhere took the −2 for ground that is trying to hurt you.
 */

import { renderHook } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { makeCharacter } from '../../../../test/characterFactory';

const SIZE = 8;
const room: Room = {
    id: 'hall', name: 'Hall', description: '', dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, () =>
        Array.from({ length: SIZE }, (): RoomCell => ({ type: 'floor', walkable: true }))),
    createdAt: new Date(), updatedAt: new Date(), tags: [], difficulty: 1
};

const session = (ground?: MapInstance['ground']): GameSession => {
    const map: MapInstance = {
        id: 'm', locationId: 'loc', name: 'Hall', level: 1, seed: 1,
        rooms: [{ instanceId: 'r', roomTemplateId: 'hall', origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [],
        entities: [{ id: 'e', characterId: 'hero', position: { x: 3, y: 3 }, roomInstanceId: 'r', faction: 'party' }],
        ground
    };
    return {
        ...createGameSession({ partyId: 'p', seed: 1, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map], currentMapInstanceId: 'm', currentLocationId: 'loc'
    };
};

const reasons = (start: GameSession): string[] => renderHook(() => usePlaySession({
    session: start,
    templates: new Map([['hall', room]]),
    charactersById: new Map([['hero', makeCharacter({ id: 'hero' })]]),
    items: [],
    onSessionChange: jest.fn(),
    onCharacterChange: jest.fn()
})).result.current.circumstancesAt({ x: 3, y: 3 }, 'medicine').map(one => one.because);

it('takes nothing off for bare ground', () => {
    expect(reasons(session())).not.toContain('on ground that is trying to hurt you');
});

it('still takes it off on burning ground', () => {
    const burning = session([{ cell: '3,3', element: 'fire', rounds: 3 } as never]);
    expect(reasons(burning)).toContain('on ground that is trying to hurt you');
});
