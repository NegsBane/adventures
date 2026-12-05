/**
 * An ambush is a fight, in the dev build too.
 *
 * Reported from a playtest: a Bog Sprite ambushed the camp, landed its blow, and then stood
 * beside the party while the header read *Walking*; the fight began only when the player moved
 * or struck, and the log then said *"You strike first"*. React's StrictMode runs mount effects
 * twice, and the second run of the map-change reset cleared the fight the ambush had just
 * started — which, being once per map, did not start it again. Rendered here under StrictMode
 * for exactly that reason.
 */

import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';
import { monsterRoster } from '../../../character-builder/data/Roster';

const clearing = (): Room => ({
    id: 'wild', name: 'Clearing', description: '', dimensions: { width: 12, height: 9 },
    cells: Array.from({ length: 9 }, () =>
        Array.from({ length: 12 }, (): RoomCell => ({ type: 'floor', walkable: true }))),
    createdAt: new Date(), updatedAt: new Date(), tags: ['wilderness'], difficulty: 1
});

it.each(['bog_sprite', 'goblin_sapper', 'goblin'])('keeps the party in the fight a %s ambush starts', raceId => {
    const race = monsterRoster().find(one => one.id === raceId)!;
    const hero: Character = makeCharacter({ id: 'hero', name: 'Wren' });
    const foe = { ...makeCharacter({ id: 'foe', name: race.name }), race, controlType: 'monster' } as Character;

    const map: MapInstance = {
        id: 'encounter_map', locationId: 'encounter', name: 'Clearing', level: 0, seed: 1,
        rooms: [{
            instanceId: 'r', roomTemplateId: 'wild', origin: { x: 0, y: 0 },
            exploredCells: [], consumedPlacements: []
        }],
        connections: [],
        entities: [
            { id: 'e_hero', characterId: 'hero', position: { x: 5, y: 4 }, roomInstanceId: 'r', faction: 'party' },
            { id: 'e_foe', characterId: 'foe', position: { x: 6, y: 4 }, roomInstanceId: 'r', faction: 'hostile' }
        ]
    };
    let current: GameSession = {
        ...createGameSession({ partyId: 'p', seed: 3, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map],
        currentMapInstanceId: map.id,
        currentLocationId: 'encounter'
    };

    const view = renderHook(
        (props: { session: GameSession }) => usePlaySession({
            session: props.session,
            templates: new Map([['wild', clearing()]]),
            charactersById: new Map([['hero', hero], ['foe', foe]]),
            items: [],
            onSessionChange: next => { current = next; },
            onCharacterChange: () => undefined
        }),
        { initialProps: { session: current }, wrapper: React.StrictMode }
    );
    for (let i = 0; i < 3; i++) act(() => view.rerender({ session: current }));

    expect(view.result.current.log.some(line => line.text.startsWith('Ambush!'))).toBe(true);
    expect(view.result.current.inCombat).toBe(true);
});
