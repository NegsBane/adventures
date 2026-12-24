/**
 * Underground layers, played: down a base's stairway to the first layer, a reload part way down,
 * and back up — through the real session, and then on screen.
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
import { sitDown, wholeCatalogue } from './Harness';
import { useGameSession } from '../../features/game-map/hooks/useGameSession';
import { baseLocation } from '../../features/bases/utils/BaseLocation';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { getCurrentMap } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { setTile, startingLayout } from '../../features/bases/utils/BaseTiles';
import { openLayerBelow } from '../../features/bases/utils/Layers';
import { baseMapId } from '../../features/bases/data/BaseMap';
import { isUnderground } from '../../features/game-map/utils/Light';
import { Base } from '../../features/bases/types/Base';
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

/** The stairway, beside the way in, already dug: the first layer down is open below it. */
const { exit } = startingLayout();
const STAIRS = { x: exit.x + 1, y: exit.y + 1 };

/** A run with Wren and Bryn standing on the overland at a base with a stairway already dug. */
const fillRun = (): Base => {
    const tile = foundingTile();
    const party = createParty({ name: "Wren's Journey", memberIds: ['hero', 'bryn'] });
    const world = createWorld({ seed: WORLD_SEED });
    const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile });
    shelf.parties.set(party.id, party);
    shelf.worlds.set(world.id, world);
    shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
    const founded = createBase({
        partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: 0, bases: []
    });
    const dug = openLayerBelow(
        setTile(founded, 0, STAIRS, { state: 'built', built: 'stairs_down', recipe: 'stairway', variant: 'stone' }), 0, STAIRS, 'stairs');
    shelf.bases.set(dug.id, dug);
    return dug;
};

it('goes down a stairway to the first layer, survives a reload down there, and climbs back up', async () => {
    resetShelf(wholeCatalogue());
    [person('hero', 'Wren'), person('bryn', 'Bryn')].forEach(one => shelf.characters.set(one.id, one));
    const base = fillRun();
    const open = async () => {
        const view = renderHook(() => useGameSession());
        await waitFor(() => expect(view.result.current.loading).toBe(false), { timeout: 10_000 });
        await waitFor(() => expect(view.result.current.bases).toHaveLength(1));
        return view;
    };
    let view = await open();
    act(() => view.result.current.enterLocation(baseLocation(base)));
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(base.id));
    expect(view.result.current.stairsLabelAt(STAIRS)).toBe('Down to the first layer down');

    let said = '';
    act(() => { said = view.result.current.takeBaseStairs(STAIRS); });
    expect(said).toMatch(/goes down to the first layer down/);
    await waitFor(() => expect(view.result.current.session?.currentMapInstanceId).toBe(baseMapId(base.id, 1)));
    const below = getCurrentMap(view.result.current.session!)!;
    expect(isUnderground(below)).toBe(true);
    expect(below.entities.filter(one => one.faction === 'party')).toHaveLength(2);
    expect(view.result.current.session!.mapInstances.find(one => one.id === baseMapId(base.id))!
        .entities.some(one => one.faction === 'party')).toBe(false);
    expect(view.result.current.stairsLabelAt(STAIRS)).toBe('Up to the surface');

    /* A reload down here: the layer is rebuilt under the party, and the way up still works. */
    await pause(400);
    view.unmount();
    view = await open();
    await waitFor(() => expect(view.result.current.session?.currentMapInstanceId).toBe(baseMapId(base.id, 1)));
    const reloaded = getCurrentMap(view.result.current.session!)!;
    expect(reloaded.rooms.every(room => view.result.current.templates.has(room.roomTemplateId))).toBe(true);
    act(() => { said = view.result.current.takeBaseStairs(STAIRS); });
    expect(said).toMatch(/climbs back up to the surface/);
    await waitFor(() => expect(view.result.current.session?.currentMapInstanceId).toBe(baseMapId(base.id)));
    view.unmount();
});

it('on screen: offers the way down beside the stairway, and the way back up below', async () => {
    const made: { base?: Base } = {};
    const table = await sitDown({
        characters: [person('hero', 'Wren'), person('bryn', 'Bryn')],
        prepare: () => { made.base = fillRun(); }
    });
    const base = made.base!;
    await table.settle(new RegExp(`Enter ${base.name}`), 10_000);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter the base')).toBe(true);
    await table.settle(/⬇ Down to the first layer down/, 10_000);
    expect(await table.press(/⬇ Down to the first layer down/, 'go down')).toBe(true);
    await table.settle(/goes down to the first layer down/, 5_000);
    await table.settle(/⬆ Up to the surface/, 5_000);
    expect(await table.press(/⬆ Up to the surface/, 'go up')).toBe(true);
    await table.settle(/climbs back up to the surface/, 5_000);
    await pause(300);
    expect([...shelf.sessions.values()].pop()!.currentMapInstanceId).toBe(baseMapId(base.id));
});
