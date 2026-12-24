/**
 * Farm animals, played on screen: a wild flock tamed on the overland, gone from the map either way,
 * and the sheep penned at the base next door, in a pen of fences and a gate.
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
import { createBase } from '../../features/bases/utils/Founding';
import { setTile } from '../../features/bases/utils/BaseTiles';
import { liveNodeAt } from '../../features/gathering/utils/Nodes';
import { Base, BaseTile } from '../../features/bases/types/Base';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;


const person = (id: string, name: string): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id };
};


const fence = (cell: 'fence' | 'fence_gate'): BaseTile => ({ state: 'built', built: cell, recipe: cell, variant: 'wood' });

it('tames a flock on the overland, takes it off the map, and pens the sheep at the base', async () => {
    const manager = createChunkManager(WORLD_SEED);
    /* A Sheep node on passable ground, with ground east of it for the base. */
    let at: Position | null = null;
    for (let i = 0; i < 40000 && !at; i++) {
        const p = { x: (i % 200) - 100, y: Math.floor(i / 200) - 100 };
        if (liveNodeAt(p, WORLD_SEED, undefined)?.kind.id !== 'sheep') continue;
        const east = { x: p.x + 1, y: p.y };
        if (manager.isPassable(p) && manager.isPassable(east) && !manager.locationAt(p) && !manager.locationAt(east)) at = p;
    }
    expect(at).not.toBeNull();
    const made: { base?: Base } = {};
    const table = await sitDown({
        characters: [person('hero', 'Wren')],
        prepare: () => {
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            const baseAt = { x: at!.x + 1, y: at!.y };
            let base = { ...createBase({ partyId: party.id, position: baseAt, biome: manager.biomeAt(baseAt), worldSeed: WORLD_SEED, day: 0, bases: [] }), name: 'Alpha' };
            /* A pen of fences round open ground, a gate in its south side. */
            for (let x = 1; x <= 6; x++) for (let y = 1; y <= 6; y++) {
                if (x !== 1 && x !== 6 && y !== 1 && y !== 6) continue;
                base = setTile(base, 0, { x, y }, fence(x === 3 && y === 6 ? 'fence_gate' : 'fence'));
            }
            made.base = base;
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: at! });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            shelf.bases.set(base.id, base);
        }
    });
    const party = () => [...shelf.parties.values()][0];
    const world = () => [...shelf.worlds.values()][0];
    const alpha = () => shelf.bases.get(made.base!.id)!;

    /* ---- Tamed, with the dice kind ---- */
    expect(await table.settle(/Tame the Sheep/, 15_000)).toBe(true);
    const dice = jest.spyOn(Math, 'random').mockReturnValue(0.99);
    expect(await table.press(/^Tame the Sheep/, 'tame them')).toBe(true);
    dice.mockRestore();
    expect(await table.settle(/Tamed: a sheep follows the party now/, 5_000)).toBe(true);
    await waitFor(() => expect(party().animals?.map(one => one.kind)).toEqual(['sheep']));
    await waitFor(() => expect(world().removedNodes ?? []).toHaveLength(1));
    /* Gone from the map: no Tame, no Tend, and the tile says nothing of sheep. */
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 300)); });
    expect(table.shows(/Tame the Sheep|Tend the Sheep/)).toBe(false);

    /* ---- Penned at the base next door ---- */
    await table.key('d', 'east to the base');
    expect(await table.settle(/Enter Alpha/, 10_000)).toBe(true);
    expect(await table.press(/^Enter Alpha$/, 'enter')).toBe(true);
    await table.settle(/Show the base map/, 10_000);
    expect(await table.press(/Show your bases/, 'open the overview')).toBe(true);
    expect(await table.settle(/Animals/, 5_000)).toBe(true);
    expect(table.shows(/Room: 0 hens in coops, 4 in pens/)).toBe(true);
    expect(await table.press(/^Pen at Alpha$/, 'pen the sheep')).toBe(true);
    await waitFor(() => expect(alpha().animals?.map(one => one.kind)).toEqual(['sheep']));
    await waitFor(() => expect(party().animals ?? []).toEqual([]));
    expect(await table.settle(/A sheep is penned at Alpha/, 5_000)).toBe(true);
    expect(table.shows(/Sheep × 1/)).toBe(true);
});
