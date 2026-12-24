/**
 * Roles and the workers' catch-up, through the real game session on its real (in-memory) saving.
 *
 * - **A Builder** left at a base finishes the granary the party started, while the party is away
 *   and the days go by. The base remembers the day it was worked to, and the party hears what was
 *   done when it comes back.
 * - **A role needs its building:** a Quartermaster without a storehouse is refused, and says so.
 * - **A Healer** in the base's infirmary sees the party off whole.
 * - **A reload** keeps the roles, and does not work the same days twice.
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
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { setTile, layerOf, storedTile, startingLayout } from '../../features/bases/utils/BaseTiles';
import { assignPurpose } from '../../features/bases/utils/Buildings';
import { storeItems } from '../../features/bases/utils/Goods';
import { Base, BaseTile } from '../../features/bases/types/Base';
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
const person = (id: string, name: string): Character => ({
    ...CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'),
    id
});
const idOf = (name: string) => ALL_ITEMS.find(item => item.name === name)!.id;
const built = (cell: string, recipe = cell, variant = 'plain'): BaseTile => ({ state: 'built', built: cell, recipe, variant });

/**
 * A base with a workbench by the camp, Timber and Stone in the store, and an infirmary in its
 * north-west corner: timber walls round (1,1) to (5,5), a door on the south side, a bed inside.
 */
const furnished = (base: Base): Base => {
    let out = setTile(base, 0, { x: 11, y: 10 }, built('workbench', 'workbench', 'plain'));
    for (let x = 1; x <= 5; x++) {
        for (let y = 1; y <= 5; y++) {
            if (x !== 1 && x !== 5 && y !== 1 && y !== 5) continue;
            out = setTile(out, 0, { x, y }, x === 3 && y === 5 ? built('door', 'door', 'wood') : built('timber_wall', 'wall', 'timber'));
        }
    }
    out = setTile(out, 0, { x: 2, y: 2 }, built('bed', 'bed', 'wood'));
    out = assignPurpose(out, '2,2', 'infirmary');
    return storeItems(storeItems(out, idOf('Timber'), 4), idOf('Stone'), 4);
};

it('a Builder finishes what the party started while it is away; a Healer sees it off whole', async () => {
    const tile = foundingTile();
    resetShelf(wholeCatalogue());
    [person('hero', 'Wren'), person('bryn', 'Bryn'), person('cass', 'Cass')].forEach(one => shelf.characters.set(one.id, one));
    const party = createParty({ name: "Wren's Journey", memberIds: ['hero', 'bryn', 'cass'] });
    const world = createWorld({ seed: WORLD_SEED });
    const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile });
    shelf.parties.set(party.id, party);
    shelf.worlds.set(world.id, world);
    shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null, dayNumber: 0 });
    /* At an Outpost, where every role may be taken up (`bases/utils/Prestige.ts`). */
    const base = { ...furnished(createBase({
        partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: 0, bases: []
    })), prestige: 15 };
    shelf.bases.set(base.id, base);

    const open = async () => {
        const view = renderHook(() => useGameSession());
        await waitFor(() => expect(view.result.current.loading).toBe(false), { timeout: 10_000 });
        await waitFor(() => expect(view.result.current.bases).toHaveLength(1));
        return view;
    };
    let view = await open();
    act(() => view.result.current.enterLocation(baseLocation(base)));
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(base.id));
    await waitFor(() => expect(view.result.current.session!.mapInstances.find(one => one.id === view.result.current.session!.currentMapInstanceId)
        ?.entities.filter(one => one.faction === 'party')).toHaveLength(3));

    /* Bryn stays as a Builder; a Quartermaster needs a storehouse; Cass stays as a Healer. */
    let said = '';
    act(() => { said = view.result.current.stationAtBase('bryn'); });
    act(() => { said = view.result.current.stationAtBase('cass'); });
    await waitFor(() => expect(view.result.current.stationedHere).toHaveLength(2));
    act(() => { said = view.result.current.setStationRole('bryn', 'quartermaster'); });
    expect(said).toMatch(/works in a storehouse/);
    act(() => { said = view.result.current.setStationRole('bryn', 'builder'); });
    expect(said).toBe(`Bryn is now one of ${base.name}'s builders.`);
    act(() => { said = view.result.current.setStationRole('cass', 'healer'); });
    expect(said).toBe(`Cass is now one of ${base.name}'s healers.`);
    await waitFor(() => expect(shelf.bases.get(base.id)!.stationed?.map(one => one.role)).toEqual(['builder', 'healer']));

    /* Wren starts a granary beside the way in: one action of work, far from done. */
    const granary = { x: startingLayout().exit.x + 1, y: startingLayout().exit.y + 1 };
    let step = '';
    act(() => { step = view.result.current.workBuildTile(granary, 'granary', 'wood').status; });
    expect(step).toBe('working');
    const granaryNow = () => storedTile(layerOf(shelf.bases.get(base.id)!, 0)!, granary);
    await waitFor(() => expect(granaryNow()?.plan?.recipe).toBe('granary'));

    /* Wren is hurt; the Healer sees her off whole on the way out. */
    await act(async () => { await view.result.current.saveCharacter({ ...view.result.current.members[0], currentHealth: 2 }); });
    act(() => view.result.current.leaveLocation());
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBeNull());
    await waitFor(() => expect(view.result.current.members[0].currentHealth).toBe(view.result.current.members[0].maxHealth));
    expect(view.result.current.awards.map(one => one.text ?? one).join(' ')).toMatch(/Cass sees the party off whole/);

    /* Ten days pass on the road. The base catches up, and keeps what it did for the party. */
    await act(async () => {
        await view.result.current.saveSession({ ...(view.result.current.session as GameSession), dayNumber: 10 });
    });
    await waitFor(() => expect(granaryNow()?.built).toBe('granary'));
    const caughtUp = shelf.bases.get(base.id)!;
    expect(caughtUp.workedDay).toBe(10);
    expect(caughtUp.news?.join(' ')).toMatch(/builders at .* finish granary/);
    expect(caughtUp.workNote).toMatch(/nothing to finish/);

    /* A reload keeps the roles, and does not work the days again. */
    await pause(400);
    view.unmount();
    view = await open();
    expect(view.result.current.bases[0].stationed?.map(one => one.role)).toEqual(['builder', 'healer']);
    expect(view.result.current.bases[0].workedDay).toBe(10);

    /* And coming back, the party hears it, once. */
    act(() => view.result.current.enterLocation(baseLocation(view.result.current.bases[0])));
    await waitFor(() => expect(view.result.current.awards.map(one => one.text ?? one).join(' ')).toMatch(/builders at .* finish granary/));
    await waitFor(() => expect(shelf.bases.get(base.id)!.news).toEqual([]));
    view.unmount();
});
