/**
 * Leaving a base while a tile is chosen to build: the Phase 4 playtest pressed Leave with pennants
 * chosen and stayed where it was, with nothing said.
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

import { act, waitFor } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { Base } from '../../features/bases/types/Base';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;

const person = (id: string, name: string): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id };
};

/** The first tile, walking out, where a base may be founded. */
const baseTile = (): Position => {
    const ground = createChunkManager(WORLD_SEED);
    for (let ring = 4; ring < 60; ring++) {
        for (let x = -ring; x <= ring; x++) {
            const at = { x, y: ring };
            if (foundingRefusal({ position: at, ground, worldSeed: WORLD_SEED, bases: [] }) === null) return at;
        }
    }
    throw new Error('nowhere to found a base');
};

it('leaves a base by its way out while a tile is chosen to build, as the Phase 4 playtest could not', async () => {
    const made: { base?: Base } = {};
    const table = await sitDown({
        characters: [person('hero', 'Wren'), person('m1', 'Radrun')],
        prepare: () => {
            const at = baseTile();
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero', 'm1'] });
            const world = createWorld({ seed: WORLD_SEED });
            const base: Base = { ...createBase({ partyId: party.id, position: at, biome: createChunkManager(WORLD_SEED).biomeAt(at), worldSeed: WORLD_SEED, day: 0, bases: [] }), name: 'Alpha' };
            made.base = base;
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: at });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            shelf.bases.set(base.id, base);
        }
    });
    const session = () => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };
    expect(await table.settle(/Enter Alpha/, 10_000)).toBe(true);
    expect(await table.press(/^Enter Alpha$/, 'enter')).toBe(true);
    await table.settle(/Show the base map/, 10_000);

    /* A dirt floor chosen to build: the map is in building. */
    expect(await table.press(/Build$/, 'open the build screen')).toBe(true);
    await table.settle(/Dirt floor/, 5_000);
    const row = [...document.querySelectorAll<HTMLElement>('.shop-row')].find(one => one.textContent?.startsWith('Dirt floor'));
    await act(async () => { row!.querySelector<HTMLButtonElement>('button')!.click(); await Promise.resolve(); });
    expect(await table.settle(/Stop building: dirt floor/, 5_000)).toBe(true);

    /* Escape first, as the playtest did; then out by the way out, the party standing on it. */
    await act(async () => { await table.key('Escape'); });
    expect(await table.press(/Leave$/, 'leave')).toBe(true);
    await waitFor(() => expect(session().currentLocation).toBeNull(), { timeout: 5_000 });
    expect(table.shows(/Stop building/)).toBe(false);
});
