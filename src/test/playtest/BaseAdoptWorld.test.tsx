/**
 * A base founded before bases knew their world, loaded: the game gives it its world, takes in the
 * overland tiles its cleared ground reaches, and shows the base over them on the overland.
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

import { waitFor } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { createBase } from '../../features/bases/utils/Founding';
import { setTile } from '../../features/bases/utils/BaseTiles';
import { Base } from '../../features/bases/types/Base';
import { Biome } from '../../features/world/types/Biome';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;


const person = (id: string, name: string): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id };
};


it('gives an older base its world on loading, and the overland shows the tiles it has dug into', async () => {
    const manager = createChunkManager(WORLD_SEED);
    let coast: Position | null = null;
    for (let y = -80; y <= 80 && !coast; y++) for (let x = -80; x <= 80 && !coast; x++) {
        const at = { x, y };
        if (manager.biomeAt(at) === Biome.Coast && manager.isPassable(at) && !manager.locationAt(at)
            && manager.biomeAt({ x, y: y + 1 }) !== Biome.Ocean && !manager.locationAt({ x, y: y + 1 })) coast = at;
    }
    const made: { base?: Base } = {};
    await sitDown({
        characters: [person('hero', 'Wren')],
        prepare: () => {
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            const { worldSeed: _seed, ...founded } = createBase({ partyId: party.id, position: coast!, biome: manager.biomeAt(coast!), worldSeed: WORLD_SEED, day: 0, bases: [] });
            void _seed;
            let base = { ...founded, name: 'Coast Camp' } as Base;
            for (let y = 16; y <= 300; y++) base = setTile(base, 0, { x: 7, y }, { state: 'cleared' });
            made.base = base;
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: { x: coast!.x - 1, y: coast!.y } });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            shelf.bases.set(base.id, base);
        }
    });
    const now = () => shelf.bases.get(made.base!.id)!;
    await waitFor(() => expect(now().worldSeed).toBe(WORLD_SEED), { timeout: 15_000 });
    expect(now().absorbed).toEqual([{ x: coast!.x, y: coast!.y + 1 }]);
    expect((now().pinnedLand ?? []).length).toBeGreaterThan(0);
    /* On the overland, the tile south is the base's too. */
    const south = `(${coast!.x}, ${coast!.y + 1})`;
    await waitFor(() => expect([...document.querySelectorAll<HTMLElement>('.overworld-tile')]
        .some(one => one.title.includes(south) && one.title.startsWith('Coast Camp'))).toBe(true), { timeout: 10_000 });
});
