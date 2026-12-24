/**
 * Waypoints and Couriers, played through the whole game on screen.
 *
 * Two bases, Alpha and Beta, each with a base waypoint; Alpha with two local waypoints and a
 * Courier. From the overland: a courier route set in the overview. Inside Alpha: across the
 * base by a local waypoint, then to Beta by the base waypoint, a day later. From Beta, back by
 * the overview's waypoint button; and by then the Courier has carried Alpha's stone to Beta.
 */

import { shelf } from './Storage';

jest.mock('../../features/character-builder/utils/CharacterStorage', () => {
    const actual = jest.requireActual('../../features/character-builder/utils/CharacterStorage');
    const mem = jest.requireActual('./Storage');
    return {
        CharacterStorage: {
            ...mem.characterShelf,
            createBaseCharacter: actual.CharacterStorage.createBaseCharacter.bind(actual.CharacterStorage)
        }
    };
});
jest.mock('../../features/party/utils/PartyStorage', () => ({
    PartyStorage: jest.requireActual('./Storage').partyShelf
}));
jest.mock('../../features/game-map/utils/SessionStorage', () => ({
    SessionStorage: jest.requireActual('./Storage').sessionShelf
}));
jest.mock('../../features/world/utils/WorldStorage', () => ({
    WorldStorage: jest.requireActual('./Storage').worldShelf
}));
jest.mock('../../features/items/utils/EnhancedItemStorage', () => ({
    EnhancedItemStorage: jest.requireActual('./Storage').itemShelf
}));
jest.mock('../../features/bases/utils/BaseStorage', () => ({
    BaseStorage: jest.requireActual('./Storage').baseShelf
}));

import { act, screen, fireEvent, waitFor } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { setTile } from '../../features/bases/utils/BaseTiles';
import { goodsOf, storeItems } from '../../features/bases/utils/Goods';
import { Base, BaseTile } from '../../features/bases/types/Base';
import { ALL_ITEMS } from '../../features/items/data';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;
const STONE = ALL_ITEMS.find(item => item.name === 'Stone')!.id;

/** Two tiles, well apart, where a base may be founded. */
const twoTiles = (): [Position, Position] => {
    const ground = createChunkManager(WORLD_SEED);
    const found: Position[] = [];
    for (let ring = 4; ring < 80 && found.length < 2; ring++) {
        for (let x = -ring; x <= ring && found.length < 2; x++) {
            const at = { x, y: ring };
            if (found.some(one => Math.abs(one.x - at.x) + Math.abs(one.y - at.y) < 12)) continue;
            if (foundingRefusal({ position: at, ground, worldSeed: WORLD_SEED, bases: [] }) === null) found.push(at);
        }
    }
    return [found[0], found[1]];
};

const person = (id: string, name: string): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id };
};
const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };
const hero = () => {
    const session = latestSession();
    return session.mapInstances.find(map => map.id === session.currentMapInstanceId)?.entities.find(one => one.characterId === 'hero');
};
const stride = (a: Position, b: Position) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const waystone = (recipe: 'local_waypoint' | 'base_waypoint'): BaseTile =>
    ({ state: 'built', built: recipe === 'local_waypoint' ? 'local_waystone' : 'base_waystone', recipe, variant: 'stone' });

/*
 * The grid on screen is a window on the one leading, and a walk plays out a step at a time: so
 * a click waits for the party to stand still, as saved, before it finds its cell.
 */
const standStill = async () => {
    let last = '';
    for (let quiet = 0, tries = 0; quiet < 4 && tries < 60; tries++) {
        await act(async () => { await new Promise(resolve => setTimeout(resolve, 150)); });
        const now = JSON.stringify(hero()?.position);
        quiet = now === last ? quiet + 1 : 0;
        last = now;
    }
};
const clickCell = async (at: Position): Promise<boolean> => {
    await standStill();
    const grid = document.querySelector<HTMLElement>('.dungeon-grid');
    const columns = Number(grid?.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
    const cells = grid ? [...grid.querySelectorAll<HTMLElement>('.dungeon-cell')] : [];
    const mine = cells.findIndex(cell => cell.classList.contains('active-entity'));
    const me = hero()?.position;
    if (!grid || columns === 0 || mine < 0 || !me) return false;
    const left = me.x - (mine % columns);
    const top = me.y - Math.floor(mine / columns);
    const cell = cells[(at.y - top) * columns + (at.x - left)];
    if (!cell) return false;
    await act(async () => { cell.click(); await Promise.resolve(); });
    return true;
};

/** The waypoint's chooser, open: the shared `Modal`, which has no dialog role of its own. */
const chooserOpen = () => [...document.querySelectorAll('.modal-title')].some(one => one.textContent === 'Through the waypoint');

/** Clicked until the chooser opens: walked towards from afar, asked from beside it. */
const openWaypoint = async (at: Position) => {
    for (let tries = 0; tries < 8 && !chooserOpen(); tries++) {
        expect(await clickCell(at)).toBe(true);
    }
    await waitFor(() => expect(chooserOpen()).toBe(true));
};

it('sets a courier route, crosses a base by waypoint, goes between bases by waypoint, and the couriers carry', async () => {
    const made: { alpha?: Base; beta?: Base } = {};
    const [alphaTile, betaTile] = twoTiles();
    const table = await sitDown({
        characters: [person('hero', 'Wren'), person('bryn', 'Bryn')],
        prepare: () => {
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: alphaTile });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            const found = (at: Position, bases: Base[]) =>
                createBase({ partyId: party.id, position: at, biome: createChunkManager(WORLD_SEED).biomeAt(at), worldSeed: WORLD_SEED, day: 0, bases });
            let alpha = found(alphaTile, []);
            alpha = setTile(alpha, 0, { x: 13, y: 13 }, waystone('local_waypoint'));
            alpha = setTile(alpha, 0, { x: 4, y: 4 }, waystone('local_waypoint'));
            alpha = setTile(alpha, 0, { x: 6, y: 3 }, waystone('base_waypoint'));
            alpha = storeItems(alpha, STONE, 6);
            made.alpha = { ...alpha, name: 'Alpha', stationed: [{ characterId: 'bryn', since: 0, at: { x: 7, y: 4 }, role: 'courier' }] };
            let beta = found(betaTile, [made.alpha]);
            beta = setTile(beta, 0, { x: 10, y: 5 }, waystone('base_waypoint'));
            made.beta = { ...beta, name: 'Beta' };
            shelf.bases.set(made.alpha.id, made.alpha);
            shelf.bases.set(made.beta.id, made.beta);
        }
    });
    const alpha = () => shelf.bases.get(made.alpha!.id)!;
    const beta = () => shelf.bases.get(made.beta!.id)!;

    /* ---- A courier route, set in the overview ---- */
    await table.settle(/Show your bases/, 10_000);
    expect(await table.press(/Show your bases/, 'open the overview')).toBe(true);
    await table.settle(/Routes/, 5_000);
    expect(table.shows(/No routes\./)).toBe(true);
    act(() => { fireEvent.change(screen.getByLabelText('Where couriers from Alpha carry to'), { target: { value: made.beta!.id } }); });
    act(() => { fireEvent.change(screen.getByLabelText('What couriers from Alpha carry'), { target: { value: STONE } }); });
    act(() => { fireEvent.change(screen.getByLabelText('How many to keep here'), { target: { value: '2' } }); });
    expect(await table.press(/^Add to route$/, 'add the route')).toBe(true);
    await waitFor(() => expect(alpha().routes?.[0]).toMatchObject({ toBaseId: made.beta!.id, goods: [{ itemId: STONE, keep: 2 }] }));
    expect(table.shows(/To Beta/)).toBe(true);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(document.querySelector('.base-overview')).toBeNull());

    /* ---- Inside Alpha: across the base by a local waypoint ---- */
    await table.settle(/Enter Alpha/, 10_000);
    expect(await table.press(/Enter Alpha/, 'enter')).toBe(true);
    await table.settle(/Show the base map/, 10_000);
    const dayIn = latestSession().dayNumber;
    await openWaypoint({ x: 13, y: 13 });
    expect(await table.press(/To the waypoint on .*at 4, 4/, 'cross the base')).toBe(true);
    await waitFor(() => expect(stride(hero()!.position, { x: 4, y: 4 })).toBeLessThanOrEqual(2));
    expect(await table.settle(/steps through the waypoint and out on .*at 4, 4/, 5_000)).toBe(true);

    /* ---- To Beta, by the base waypoint, a day later ---- */
    await openWaypoint({ x: 6, y: 3 });
    expect(await table.press(/To Beta: a day/, 'go to Beta')).toBe(true);
    await waitFor(() => expect(latestSession().currentLocationId).toBe(made.beta!.id), { timeout: 10_000 });
    expect(latestSession().worldPosition).toEqual(betaTile);
    expect(latestSession().dayNumber).toBe(dayIn + 1);
    await waitFor(() => expect(stride(hero()!.position, { x: 10, y: 5 })).toBeLessThanOrEqual(2));

    /* ---- Back by the overview's waypoint button, from beside Beta's ---- */
    expect(await table.press(/Show your bases/, 'open the overview at Beta')).toBe(true);
    expect(await table.settle(/Your bases/, 5_000)).toBe(true);
    expect(await table.press(/^Alpha.*(alert|all well)/, 'pick Alpha')).toBe(true);
    expect(await table.settle(/By waypoint · 1 day/, 5_000)).toBe(true);
    expect(await table.press(/By waypoint · 1 day/, 'back to Alpha')).toBe(true);
    await waitFor(() => expect(latestSession().currentLocationId).toBe(made.alpha!.id), { timeout: 10_000 });
    expect(latestSession().dayNumber).toBe(dayIn + 2);

    /* Two days on: one trip, and Alpha keeps the two it was told to. */
    await waitFor(() => expect(goodsOf(alpha()).items[STONE]).toBe(2), { timeout: 10_000 });
    await waitFor(() => expect(goodsOf(beta()).items[STONE]).toBe(4), { timeout: 10_000 });
    expect(alpha().routes?.[0].lastTrip?.carried).toEqual({ [STONE]: 4 });
});
