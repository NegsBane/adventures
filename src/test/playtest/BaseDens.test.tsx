/**
 * A den at a base, through the real game session on its real (in-memory) saving.
 *
 * The party clears the last tile before a hidden den; the den opens, its creatures are saved and
 * put on the base's map as hostiles. The party leaves and comes back, and they are still there.
 * Once none of them is standing, the den is cleared: its ground is the base's, and what it held is
 * in the store.
 */

import { shelf, resetShelf } from './Storage';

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

import { act, renderHook, waitFor } from '@testing-library/react';
import { wholeCatalogue } from './Harness';
import { useGameSession } from '../../features/game-map/hooks/useGameSession';
import { setTile, layerOf, chunkOf, tileKey } from '../../features/bases/utils/BaseTiles';
import { baseLocation } from '../../features/bases/utils/BaseLocation';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { createSoloParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { baseMapId, baseDenSite } from '../../features/bases/data/BaseMap';
import { Base } from '../../features/bases/types/Base';
import { ALL_ITEMS } from '../../features/items/data';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;

const foundingTile = (): Position => {
    const ground = createChunkManager(WORLD_SEED);
    for (let ring = 4; ring < 60; ring++) {
        for (let x = -ring; x <= ring; x++) {
            const at = { x, y: ring };
            if (foundingRefusal({ position: at, ground, worldSeed: WORLD_SEED, bases: [] }) === null) return at;
        }
    }
    throw new Error('nowhere to found a base');
};

const pause = (ms: number) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)); });

it('opens a den by clearing into it, keeps its creatures between visits, and clears it once they are down', async () => {
    const tile = foundingTile();
    const tools = ['Hatchet', 'Pickaxe / Mattock', 'Shovel (folding or full-sized)', 'Crowbar']
        .map(name => ALL_ITEMS.find(item => item.name === name)!.id);
    const hero = {
        ...CharacterStorage.createBaseCharacter('Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'),
        id: 'hero'
    };
    hero.inventory = { ...hero.inventory, items: tools.map(itemId => ({ itemId, quantity: 1 })) };
    resetShelf(wholeCatalogue());
    shelf.characters.set(hero.id, hero);
    const party = createSoloParty(hero.id, "Wren's Journey");
    const world = createWorld({ seed: WORLD_SEED });
    const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile });
    shelf.parties.set(party.id, party);
    shelf.worlds.set(world.id, world);
    shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });

    /* A base whose seed puts a den with creatures in the chunk east of the camp. */
    const plain = createBase({
        partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: 0, bases: []
    });
    let founded: Base = plain;
    for (let seed = 1; ; seed++) {
        const tried = { ...plain, seed };
        const site = baseDenSite(tried, 0, 1, 0);
        if (site && (site.type === 'den' || site.type === 'lair')) { founded = tried; break; }
    }
    const site = baseDenSite(founded, 0, 1, 0)!;

    /* Cleared ground east from the camp along the den's row, up to two tiles short of it. */
    const west = [...site.tiles].sort((a, b) => a.x - b.x || a.y - b.y)[0];
    const last = { x: west.x - 1, y: west.y };
    const stand = { x: west.x - 2, y: west.y };
    let prepared = founded;
    for (let x = 16; x <= stand.x; x++) prepared = setTile(prepared, 0, { x, y: west.y }, { state: 'cleared' });
    shelf.bases.set(prepared.id, prepared);

    const view = renderHook(() => useGameSession());
    await waitFor(() => expect(view.result.current.loading).toBe(false), { timeout: 10_000 });
    await waitFor(() => expect(view.result.current.bases).toHaveLength(1));
    act(() => view.result.current.enterLocation(baseLocation(prepared)));
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(prepared.id));

    /* Walked to beside the last tile: put there, as the clearing job's own steps would. */
    const mapId = baseMapId(prepared.id);
    const mapOf = () => view.result.current.session!.mapInstances.find(one => one.id === mapId)!;
    await act(async () => {
        const session = view.result.current.session!;
        const { cx, cy } = chunkOf(stand);
        await view.result.current.saveSession({
            ...session,
            mapInstances: session.mapInstances.map(map => map.id !== mapId ? map : {
                ...map,
                entities: map.entities.map(one => one.characterId === 'hero'
                    ? { ...one, position: stand, roomInstanceId: `${mapId}_c${cx}_${cy}` } : one)
            })
        } as GameSession);
    });

    /* Cleared, an action at a time, and the den opens. */
    let status = '';
    for (let tries = 0; tries < 200 && status !== 'cleared'; tries++) {
        await act(async () => { status = view.result.current.workBaseTile(last).status; });
        if (status === 'refused' || status === 'away') throw new Error(`clearing was ${status}`);
    }
    await pause(300);

    const record = () => shelf.bases.get(prepared.id)!;
    const den = record().dens?.[site.id];
    expect(den?.state).toBe('held');
    site.tiles.forEach(at => expect(layerOf(record(), 0)!.chunks['1,0'].tiles?.[tileKey({ x: at.x - 16, y: at.y })]?.state).toBe('cleared'));

    const foes = () => mapOf().entities.filter(one => one.faction === 'hostile');
    expect(foes().map(one => one.characterId).sort()).toEqual([...den!.monsters].sort());
    foes().forEach(one => expect(site.tiles.some(at => tileKey(at) === tileKey(one.position))).toBe(true));
    den!.monsters.forEach(id => expect(shelf.characters.get(id)?.controlType).toBe('monster'));

    /* The party goes and comes back: what was in the den is still there. */
    const where = foes().map(one => ({ id: one.characterId, at: one.position }));
    act(() => view.result.current.leaveLocation());
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBeNull());
    act(() => view.result.current.enterLocation(baseLocation(record())));
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(prepared.id));
    await pause(300);
    expect(foes().map(one => ({ id: one.characterId, at: one.position }))).toEqual(where);
    expect(record().dens?.[site.id].state).toBe('held');

    /* All of them down: the den is cleared, and its ground and what it held are the base's. */
    await act(async () => {
        const session = view.result.current.session!;
        await view.result.current.saveSession({
            ...session,
            mapInstances: session.mapInstances.map(map => map.id !== mapId ? map : {
                ...map,
                entities: map.entities.map(one => one.faction === 'hostile' ? { ...one, incapacitated: true } : one)
            })
        } as GameSession);
    });
    for (let waited = 0; waited < 5_000 && record().dens?.[site.id].state !== 'cleared'; waited += 100) await pause(100);
    expect(record().dens?.[site.id].state).toBe('cleared');
    expect(Object.values(record().goods?.items ?? {}).reduce((sum, count) => sum + count, 0)).toBeGreaterThan(0);
    view.unmount();
});
