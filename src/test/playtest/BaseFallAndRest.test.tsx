/**
 * Falling and sleeping at a base, through the real game session on its real (in-memory) saving.
 *
 * - **A wipe** at a base follows the run's `onDefeat` rule, as a wipe anywhere does, and counts
 *   only the active party: a member on the bench still standing does not prevent it.
 * - **Under the gaol rule** the party wakes in a cell and the base is untouched: its record, its
 *   store, and whatever hostiles stand on its map.
 * - **A bed at a base** gives the inn's rest for nothing, passes a day and wakes the party in the
 *   morning — but not with enemies close.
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
import { baseLocation } from '../../features/bases/utils/BaseLocation';
import { storeItems } from '../../features/bases/utils/Goods';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createSoloParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { baseMapId } from '../../features/bases/data/BaseMap';
import { Base } from '../../features/bases/types/Base';
import { fellAt } from '../../features/party/utils/HallOfFame';
import { morningAfter } from '../../features/game-map/utils/Light';
import { REST_CLEAR_OF } from '../../features/bases/utils/Rest';
import { ALL_ITEMS } from '../../features/items/data';
import { MapEntity } from '../../features/world/types/World';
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
const person = (id: string, name: string): Character => ({
    ...CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'),
    id
});

/** A party in its base, with a wolf standing at the far side of the camp, and a spare on the bench. */
const atBase = async () => {
    const tile = foundingTile();
    const hero = person('hero', 'Wren');
    const spare = person('spare', 'Alda');
    const wolf: Character = { ...CharacterStorage.createBaseCharacter('Wolf', 'monster', 'human', 'fighter', 'soldier', 'local_hero', 'monster_default'), id: 'wolf' };
    resetShelf(wholeCatalogue());
    [hero, spare, wolf].forEach(one => shelf.characters.set(one.id, one));
    const party = { ...createSoloParty(hero.id, "Wren's Journey"), reserveIds: [spare.id] };
    const world = createWorld({ seed: WORLD_SEED });
    const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile });
    shelf.parties.set(party.id, party);
    shelf.worlds.set(world.id, world);
    shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });

    const timber = ALL_ITEMS.find(item => item.name === 'Timber')!;
    const base: Base = storeItems(createBase({
        partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: 0, bases: []
    }), timber.id, 7);
    shelf.bases.set(base.id, base);

    const view = renderHook(() => useGameSession());
    await waitFor(() => expect(view.result.current.loading).toBe(false), { timeout: 10_000 });
    await waitFor(() => expect(view.result.current.bases).toHaveLength(1));
    act(() => view.result.current.enterLocation(baseLocation(base)));
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(base.id));

    const mapId = baseMapId(base.id);
    const putWolf = async (at: Position) => {
        const session = view.result.current.session!;
        const entity: MapEntity = { id: 'entity_wolf', characterId: 'wolf', position: at, roomInstanceId: `${mapId}_c0_0`, faction: 'hostile' };
        await act(async () => {
            await view.result.current.saveSession({
                ...session,
                mapInstances: session.mapInstances.map(map => map.id !== mapId ? map
                    : { ...map, entities: [...map.entities.filter(one => one.id !== entity.id), entity] })
            } as GameSession);
        });
    };
    const hurt = async (health: number) => {
        await act(async () => {
            await view.result.current.saveCharacter({ ...view.result.current.members[0], currentHealth: health });
        });
    };
    const mapOf = () => view.result.current.session!.mapInstances.find(one => one.id === mapId);
    return { view, base, mapId, putWolf, hurt, mapOf };
};

it('counts a wipe at a base from the active party only, and under the default rule ends the run there', async () => {
    const { view, base, hurt } = await atBase();
    expect(view.result.current.defeatRule).toBe('end');
    expect(view.result.current.partyDefeated).toBe(false);

    /* The hero falls; the spare on the bench is standing, and does not count. */
    await hurt(0);
    expect(view.result.current.reserveMembers.map(one => one.id)).toEqual(['spare']);
    expect(view.result.current.reserveMembers[0].currentHealth).toBeGreaterThan(0);
    await waitFor(() => expect(view.result.current.partyDefeated).toBe(true));
    expect(fellAt(view.result.current.session!)).toBe(`in ${base.name}`);

    await act(async () => { await view.result.current.endRun(); });
    await waitFor(() => expect(view.result.current.session?.ended).toBe(true));
    view.unmount();
});

it('under the gaol rule wakes the party in a cell and leaves the base exactly as it was', async () => {
    const { view, base, mapId, putWolf, hurt, mapOf } = await atBase();
    act(() => view.result.current.setDefeatRule('gaol'));
    await waitFor(() => expect(view.result.current.defeatRule).toBe('gaol'));
    await putWolf({ x: 2, y: 2 });
    await pause(300);
    const before = JSON.stringify(shelf.bases.get(base.id));

    await hurt(0);
    await waitFor(() => expect(view.result.current.partyDefeated).toBe(true));
    act(() => view.result.current.recoverFromDefeat());
    await waitFor(() => expect(view.result.current.session?.captured).toBe(true));
    await pause(300);

    expect(view.result.current.session?.currentLocation).toBeNull();
    expect(view.result.current.members[0].currentHealth).toBeGreaterThan(0);
    /* The base: its record and store, and the wolf still on its map. */
    expect(JSON.stringify(shelf.bases.get(base.id))).toBe(before);
    expect(mapOf()?.entities.find(one => one.id === 'entity_wolf')?.position).toEqual({ x: 2, y: 2 });
    expect(view.result.current.session?.currentMapInstanceId).not.toBe(mapId);
    view.unmount();
});

it('sleeps in the base\'s bedroll for nothing: everyone whole, a day gone, and morning — but not with a wolf close', async () => {
    const { view, putWolf, hurt } = await atBase();
    await hurt(3);
    const purse = JSON.stringify(view.result.current.purse);

    /* A wolf within reach keeps the party awake. */
    await putWolf({ x: 8 + REST_CLEAR_OF - 1, y: 10 });
    let said = '';
    act(() => { said = view.result.current.restAtBase(); });
    expect(said).toMatch(/enemies this close/);
    expect(view.result.current.members[0].currentHealth).toBe(3);

    /* Further off, and the night is had. */
    /* The far corner of the camp, more than REST_CLEAR_OF tiles from the party at the way in. */
    await putWolf({ x: 0, y: 0 });
    const day = view.result.current.session!.dayNumber;
    const clock = view.result.current.session!.townClock;
    act(() => { said = view.result.current.restAtBase(); });
    expect(said).toMatch(/sleeps at .*, and wakes to the morning, rested/);
    await waitFor(() => expect(view.result.current.members[0].currentHealth).toBe(view.result.current.members[0].maxHealth));
    expect(view.result.current.session!.dayNumber).toBe(day + 1);
    expect(view.result.current.session!.townClock).toBe(morningAfter(clock));
    expect(JSON.stringify(view.result.current.purse)).toBe(purse);
    expect(view.result.current.awards.map(one => one.text ?? one).join(' ')).toMatch(/wakes to the morning/);
    view.unmount();
});
