/**
 * A chest that was smashed is a chest that was opened.
 *
 * Reported from the live world: a character broke a chest, and afterwards it still offered
 * "E  Open the chest". Breaking one now gives what it held, once, spends its marker as opening
 * does, and says what was gained over the chest (`utils/Gains.ts`).
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance, MapEntity } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { Item } from '../../../items/types/Item';
import { makeCharacter } from '../../../../test/characterFactory';
import { GainNews, listenForGains } from '../../utils/Gains';
import { layoutOf, spotsOf } from '../../../live-world/utils/Places';

const ROOM_ID = 'room_vault';
const MAP_ID = 'map_vault';
const SIZE = 8;
const CHEST = { x: 4, y: 3 };
const LOCK = 'lock_chest';

const room = (locked: boolean): Room => ({
    id: ROOM_ID,
    name: 'Vault',
    description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x): RoomCell => {
            if (x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1) return { type: 'wall', walkable: false };
            if (x === CHEST.x && y === CHEST.y) {
                return { type: 'floor', walkable: true, placementType: 'treasure_chest', ...(locked ? { properties: { circuit: LOCK, lock: 14 } } : {}) };
            }
            return { type: 'floor', walkable: true };
        })),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 1
});

const CATALOG: Item[] = [
    { id: 'sabatons', name: 'Sabatons', weight: 4, category: 'Armor' },
    { id: 'rope', name: 'Rope', weight: 5, category: 'General Gear' },
    { id: 'bread', name: 'Bread', weight: 1, category: 'Food' },
    { id: 'draught', name: 'Healing draught', weight: 1, category: 'Food' }
];

const HERO: MapEntity = { id: 'entity_hero', characterId: 'hero', position: { x: 2, y: 3 }, roomInstanceId: 'inst_r0', faction: 'party' };

const start = (locked = false) => {
    const hero: Character = { ...makeCharacter({ name: 'Wren' }), id: 'hero' };
    const map: MapInstance = {
        id: MAP_ID, locationId: 'loc', name: 'Vault', level: 1, seed: 1,
        rooms: [{ instanceId: 'inst_r0', roomTemplateId: ROOM_ID, origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [],
        entities: [HERO]
    };
    let session: GameSession = {
        ...createGameSession({ partyId: 'party', seed: 77, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map],
        currentMapInstanceId: MAP_ID,
        currentLocationId: 'loc'
    };
    const templates = new Map([[ROOM_ID, room(locked)]]);
    const saved = new Map<string, Character>([['hero', hero]]);
    const view = renderHook(
        (props: { session: GameSession }) => usePlaySession({
            session: props.session,
            templates,
            charactersById: new Map(saved),
            items: CATALOG,
            onSessionChange: next => { session = next; },
            onCharacterChange: character => { saved.set(character.id, character); }
        }),
        { initialProps: { session } }
    );
    const heard: GainNews[] = [];
    const stop = listenForGains(news => heard.push(news));
    const again = () => view.rerender({ session });
    const carried = () => (saved.get('hero')?.inventory.items ?? []).reduce((total, slot) => total + slot.quantity, 0);
    const mapNow = () => session.mapInstances.find(one => one.id === MAP_ID)!;
    const log = () => view.result.current.log.map(line => line.text);
    return { view, heard, stop, again, carried, mapNow, log, templates };
};

describe('a chest that somebody has smashed', () => {
    it('gives what it held, spends its marker, and says so over the chest', () => {
        const game = start();
        const before = game.carried();
        expect(spotsOf(game.mapNow(), game.templates, false).map(one => one.label)).toContain('Open the chest');

        act(() => game.view.result.current.breakOpen(CHEST));
        game.again();
        game.stop();

        expect(game.log().join('\n')).toMatch(/The chest breaks open\.\nYou find: /);
        expect(game.heard).toHaveLength(1);
        expect(game.heard[0].where).toEqual({ cell: CHEST });
        expect(game.heard[0].lines.length).toBeGreaterThan(0);
        const goods = game.heard[0].lines.filter(one => one.tone === 'item')
            .reduce((total, one) => total + Number(one.text.slice(1, one.text.indexOf(' '))), 0);
        expect(game.carried() - before).toBe(goods);

        /* No prompt is left, and the live world shows it open from now on. */
        expect(spotsOf(game.mapNow(), game.templates, false)).toEqual([]);
        const layout = layoutOf(game.mapNow(), game.templates);
        expect(layout.kinds[CHEST.y * layout.width + CHEST.x]).toBe('open_chest');
    });

    it('gives nothing more when it is broken again', () => {
        const game = start();
        act(() => game.view.result.current.breakOpen(CHEST));
        game.again();
        const after = game.carried();
        const lines = game.log().length;

        act(() => game.view.result.current.breakOpen(CHEST));
        game.again();
        game.stop();

        expect(game.carried()).toBe(after);
        expect(game.log()).toHaveLength(lines);
        expect(game.heard).toHaveLength(1);
    });

    it('gives nothing when it had been opened before it broke', () => {
        const game = start();
        act(() => game.view.result.current.searchHere(CHEST));
        game.again();
        const after = game.carried();
        expect(game.heard).toHaveLength(1);
        expect(game.heard[0].where).toEqual({ cell: CHEST });

        act(() => game.view.result.current.breakOpen(CHEST));
        game.again();
        game.stop();

        expect(game.carried()).toBe(after);
        expect(game.heard).toHaveLength(1);
        expect(game.log().join('\n')).not.toMatch(/breaks open/);
    });

    it('gives the same as opening it would have', () => {
        const opened = start();
        act(() => opened.view.result.current.searchHere(CHEST));
        opened.stop();
        const broken = start();
        act(() => broken.view.result.current.breakOpen(CHEST));
        broken.stop();
        expect(broken.heard[0].lines).toEqual(opened.heard[0].lines);
    });

    it('gets past a lock: opening is refused, breaking is not', () => {
        const game = start(true);
        act(() => game.view.result.current.searchHere(CHEST));
        game.again();
        expect(game.log().join('\n')).toMatch(/It is locked/);
        expect(game.heard).toHaveLength(0);

        act(() => game.view.result.current.breakOpen(CHEST));
        game.again();
        game.stop();
        expect(game.heard).toHaveLength(1);
        expect(spotsOf(game.mapNow(), game.templates, false)).toEqual([]);
    });

    it('is nothing where no chest stands', () => {
        const game = start();
        act(() => game.view.result.current.breakOpen({ x: 2, y: 2 }));
        game.stop();
        expect(game.heard).toEqual([]);
    });
});
