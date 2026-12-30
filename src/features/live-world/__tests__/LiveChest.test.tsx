/**
 * A chest in the live world, from what the stage says to what the game does and tells it back:
 * smashed, it counts as opened (`broke`), its prompt goes, it is shown open, and what it held
 * rises over it (`float`). Opened with E it does the same. The engine is not here: a stand-in
 * stage keeps the orders and says what an engine would.
 */

import React, { useState } from 'react';
import { act, render } from '@testing-library/react';
import { usePlaySession } from '../../game-map/hooks/usePlaySession';
import { GameSession, createGameSession } from '../../game-map/types/GameSession';
import { MapInstance } from '../../world/types/World';
import { Room, RoomCell } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { makeCharacter } from '../../../test/characterFactory';
import { Order, Report } from '../types';
import { LivePlace } from '../components/LivePlace';

const mockOrders: Order[] = [];
const mockListeners = new Set<(report: Report) => void>();
jest.mock('../utils/Stage', () => ({
    liveWorldSupported: () => Promise.resolve(true),
    stage: {
        state: 'ready',
        hidden: false,
        show: () => () => undefined,
        tell: (...orders: Order[]) => { mockOrders.push(...orders); },
        listen: (listener: (report: Report) => void) => { mockListeners.add(listener); return () => { mockListeners.delete(listener); }; },
        watch: () => () => undefined,
        watchCurtain: () => () => undefined,
        focus: () => undefined
    }
}));

const ROOM_ID = 'room_vault';
const MAP_ID = 'map_vault';
const SIZE = 8;
const CHEST = { x: 4, y: 3 };

const room: Room = {
    id: ROOM_ID, name: 'Vault', description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (_, x): RoomCell => {
        if (x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1) return { type: 'wall', walkable: false };
        if (x === CHEST.x && y === CHEST.y) return { type: 'floor', walkable: true, placementType: 'treasure_chest' };
        return { type: 'floor', walkable: true };
    })),
    createdAt: new Date(), updatedAt: new Date(), tags: [], difficulty: 1
};
const templates = new Map([[ROOM_ID, room]]);

const CATALOG: Item[] = [
    { id: 'sabatons', name: 'Sabatons', weight: 4, category: 'Armor' },
    { id: 'rope', name: 'Rope', weight: 5, category: 'General Gear' },
    { id: 'bread', name: 'Bread', weight: 1, category: 'Food' }
];

const firstSession = (): GameSession => {
    const map: MapInstance = {
        id: MAP_ID, locationId: 'loc', name: 'Vault', level: 1, seed: 1,
        rooms: [{ instanceId: 'inst_r0', roomTemplateId: ROOM_ID, origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [],
        entities: [{ id: 'entity_hero', characterId: 'hero', position: { x: 2, y: 3 }, roomInstanceId: 'inst_r0', faction: 'party' }]
    };
    return {
        ...createGameSession({ partyId: 'party', seed: 77, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map], currentMapInstanceId: MAP_ID, currentLocationId: 'loc'
    };
};

let carried = 0;
const Game: React.FC = () => {
    const [session, setSession] = useState(firstSession);
    const [people, setPeople] = useState(() => new Map<string, Character>([['hero', { ...makeCharacter({ name: 'Wren' }), id: 'hero' }]]));
    const play = usePlaySession({
        session, templates, charactersById: people, items: CATALOG,
        onSessionChange: setSession,
        onCharacterChange: who => setPeople(before => new Map(before).set(who.id, who))
    });
    carried = (people.get('hero')?.inventory.items ?? []).reduce((total, slot) => total + slot.quantity, 0);
    return play.map
        ? <LivePlace play={play} map={play.map} templates={templates} charactersById={people} items={CATALOG} chosen={{}} onChange={() => undefined} />
        : null;
};

const hear = (report: Report) => act(() => { [...mockListeners].forEach(listener => listener(report)); });
const told = (what: string) => mockOrders.filter(one => one.do === what);

const setUp = () => {
    mockOrders.length = 0;
    const view = render(<Game />);
    expect(told('place')).toHaveLength(1);
    hear({ say: 'stands' });
    expect(told('spot').map(one => one.label)).toContain('Open the chest');
    mockOrders.length = 0;
    return view;
};

describe('a chest in the live world', () => {
    it('is opened when the stage says that somebody smashed it', () => {
        const view = setUp();
        const before = carried;

        hear({ say: 'broke', x: CHEST.x, y: CHEST.y, kind: 'chest' });

        /* What it held rises over it, a line for each kind of thing, and is in the pack. */
        const words = told('float');
        expect(words.length).toBeGreaterThan(0);
        words.forEach(one => {
            expect(one.at).toEqual([CHEST.x, CHEST.y]);
            expect(String(one.text)).toMatch(/^\+\d+ \S/);
        });
        expect(carried).toBeGreaterThan(before);
        /* No prompt is left, and the place knows it as an open chest from now on. */
        expect(told('unspot').map(one => one.id)).toContain(`mark:${CHEST.x},${CHEST.y}`);
        expect(told('cell')).toEqual([{ do: 'cell', x: CHEST.x, y: CHEST.y, kind: 'open_chest' }]);

        /* Said again, or opened afterwards: nothing more. */
        const after = carried;
        mockOrders.length = 0;
        hear({ say: 'broke', x: CHEST.x, y: CHEST.y, kind: 'chest' });
        hear({ say: 'use', what: `spot:mark:${CHEST.x},${CHEST.y}` });
        expect(told('float')).toEqual([]);
        expect(carried).toBe(after);
        view.unmount();
    });

    it('gives nothing more when it is smashed after it was opened', () => {
        const view = setUp();
        hear({ say: 'use', what: `spot:mark:${CHEST.x},${CHEST.y}` });
        expect(told('float').length).toBeGreaterThan(0);
        expect(told('float')[0].at).toEqual([CHEST.x, CHEST.y]);
        const after = carried;
        mockOrders.length = 0;

        hear({ say: 'broke', x: CHEST.x, y: CHEST.y, kind: 'chest' });
        expect(told('float')).toEqual([]);
        expect(carried).toBe(after);
        view.unmount();
    });

    it('takes no notice of anything else that broke, or of a cell without a chest', () => {
        const view = setUp();
        hear({ say: 'broke', x: CHEST.x, y: CHEST.y, kind: 'crate' });
        hear({ say: 'broke', x: 2, y: 2, kind: 'chest' });
        expect(told('float')).toEqual([]);
        expect(told('cell')).toEqual([]);
        view.unmount();
    });
});
