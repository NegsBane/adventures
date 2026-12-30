/**
 * A day in a town: the calendar goes on with the dawn, people have something of their own to say,
 * and the board opens instead of filling the log.
 */

import { act, renderHook } from '@testing-library/react';
import { makeCharacter } from '../../../../test/characterFactory';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { MapInstance } from '../../../world/types/World';
import { createGameSession, GameSession } from '../../types/GameSession';
import { Moment } from '../../utils/Greeting';
import { TOWN_DAY, TOWN_WATCH } from '../../utils/Light';
import { usePlaySession } from '../usePlaySession';

const SIZE = 9;
const PEOPLE = [{ x: 3, y: 2 }, { x: 5, y: 2 }, { x: 7, y: 2 }];
const room: Room = {
    id: 'square', name: 'Square', description: '', dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (_, x): RoomCell => {
        if (x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1) return { type: 'wall', walkable: false };
        if (x === 4 && y === 5) return { type: 'sign', walkable: false };
        return PEOPLE.some(one => one.x === x && one.y === y)
            ? { type: 'floor', walkable: true, placementType: 'npc_location', properties: {} } : { type: 'floor', walkable: true };
    })),
    createdAt: new Date(), updatedAt: new Date(), tags: [], difficulty: 1
};
const moment: Moment = { town: 'Whitemarch', season: 'winter', weather: 'snow', hour: 'day', population: 900, lately: {} };

const mount = (townClock: number) => {
    const map: MapInstance = {
        id: 'city_a', locationId: 'loc_city_1_1', name: 'Whitemarch', level: 0, seed: 1,
        rooms: [{ instanceId: 'r0', roomTemplateId: 'square', origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [],
        entities: [{ id: 'e', characterId: 'hero', position: { x: 4, y: 4 }, roomInstanceId: 'r0', faction: 'party' }]
    };
    const start: GameSession = {
        ...createGameSession({ partyId: 'p', seed: 3, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map], currentMapInstanceId: 'city_a', currentLocationId: 'loc_city_1_1', dayNumber: 22, townClock,
        currentLocation: { id: 'loc_city_1_1', name: 'Whitemarch', kind: 'city', seed: 1, difficulty: 1 }
    };
    const saved = jest.fn();
    const view = renderHook(() => usePlaySession({
        session: start, templates: new Map([['square', room]]), charactersById: new Map([['hero', makeCharacter({ id: 'hero', name: 'Wren' })]]),
        items: [], onSessionChange: saved, onCharacterChange: jest.fn(), moment
    }));
    return { view, saved };
};
const last = (saved: jest.Mock): GameSession => saved.mock.calls[saved.mock.calls.length - 1][0];

it('begins a new day on the calendar at dawn, and says which', () => {
    const { view, saved } = mount(TOWN_DAY - 1);
    act(() => view.result.current.moveTo({ x: 4, y: 3 }));
    expect([last(saved).townClock, last(saved).dayNumber]).toEqual([TOWN_DAY, 23]);
    expect(view.result.current.log.some(line => /^Dawn\..* It is 24 Hollowfrost\.$/.test(line.text))).toBe(true);
});

it('counts no day at dusk, nor at any other hour', () => {
    [TOWN_WATCH - 1, 5].forEach(clock => {
        const { view, saved } = mount(clock);
        act(() => view.result.current.moveTo({ x: 4, y: 3 }));
        expect([last(saved).townClock, last(saved).dayNumber]).toEqual([clock + 1, 22]);
    });
});

it('has neighbors say different things, and each something new the next time', () => {
    const { view } = mount(5);
    const said = PEOPLE.map(at => {
        act(() => view.result.current.searchHere(at));
        return view.result.current.conversation!.line;
    });
    act(() => view.result.current.searchHere(PEOPLE[0]));
    said.push(view.result.current.conversation!.line);
    expect(new Set(said).size).toBe(4);
});

it('opens the board, and leaves the log alone', () => {
    const { view } = mount(5);
    const lines = view.result.current.log.length;
    act(() => { expect(view.result.current.readBoardAt({ x: 4, y: 5 })).toBe(true); });
    expect(view.result.current.board).toEqual({ x: 4, y: 5 });
    expect(view.result.current.log.length).toBe(lines);
    act(() => view.result.current.closeBoard());
    expect(view.result.current.board).toBeNull();
});
