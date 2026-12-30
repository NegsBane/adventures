/**
 * The tavern and a recruit, played on screen (`bases/utils/Tavern.ts`, `bases/utils/Recruits.ts`).
 *
 * A Keep with a tavern, on an autumn night, and a recruit waiting who will join. The party, six
 * strong, walks in: the harvest festival is kept, and a trader comes for it. In the overview the
 * recruit cannot join a full party, and is stationed at the base instead: the one way past six.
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

import { screen, waitFor } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { setTile } from '../../features/bases/utils/BaseTiles';
import { detectBuildings, assignPurpose } from '../../features/bases/utils/Buildings';
import { tileRecipe } from '../../features/bases/data/TileRecipes';
import { turnFor } from '../../features/live-world/utils/Lands';
import { Season, SEASON_ORDER, DAYS_PER_SEASON } from '../../features/world/types/Weather';
import { Base, BaseTile } from '../../features/bases/types/Base';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;
/* The second day of autumn, in the harvest festival's days. */
const TODAY = SEASON_ORDER.indexOf(Season.Autumn) * DAYS_PER_SEASON + 1;

const person = (id: string, name: string): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id };
};
const built = (recipe: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    return { state: 'built', built: def.materials[0].cell, recipe, variant: def.materials[0].id };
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

/** A tavern at 1,1 to 6,6: walls, a door in the south, a bar counter, a table, a hearth, kegs and a light. */
const withTavern = (base: Base): Base => {
    let out = base;
    for (let x = 1; x <= 6; x++) for (let y = 1; y <= 6; y++) {
        if (x !== 1 && x !== 6 && y !== 1 && y !== 6) continue;
        out = setTile(out, 0, { x, y }, x === 3 && y === 6 ? built('door') : { ...built('wall'), variant: 'timber', built: tileRecipe('wall')!.materials.find(one => one.id === 'timber')!.cell });
    }
    ([['bar_counter', 2, 2], ['table', 3, 3], ['hearth', 5, 2], ['keg', 2, 4], ['wall_torch', 4, 2]] as Array<[string, number, number]>)
        .forEach(([recipe, x, y]) => { out = setTile(out, 0, { x, y }, built(recipe)); });
    const room = detectBuildings(out).find(one => one.interior.some(at => at.x === 3 && at.y === 3))!;
    return assignPurpose(out, room.id, 'tavern');
};

it('keeps the harvest festival at the tavern, and stations a recruit past a full party', async () => {
    const made: { base?: Base } = {};
    const names = ['Wren', 'Ash', 'Bryn', 'Cael', 'Dun', 'Esk'];
    const table = await sitDown({
        characters: names.map((name, i) => person(i === 0 ? 'hero' : `m${i}`, name)),
        prepare: () => {
            const at = baseTile();
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero', 'm1', 'm2', 'm3', 'm4', 'm5'] });
            const world = createWorld({ seed: WORLD_SEED });
            const founded = createBase({ partyId: party.id, position: at, biome: createChunkManager(WORLD_SEED).biomeAt(at), worldSeed: WORLD_SEED, day: TODAY, bases: [] });
            const base: Base = {
                ...withTavern(founded),
                name: 'Alpha',
                /* A Keep (`Prestige.ts`). */
                prestige: 120,
                visitors: [{ id: 'visitor_1_recruit', kind: 'recruit', arrivedDay: TODAY, joins: true }]
            };
            made.base = base;
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: at });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, {
                ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null,
                dayNumber: TODAY,
                /* The party brings the road's hour with it: night (`game-map/utils/RoadClock.ts`). */
                roadTurn: turnFor(22, TODAY, 0)
            });
            shelf.bases.set(base.id, base);
        }
    });
    const alpha = () => shelf.bases.get(made.base!.id)!;

    /* ---- In, on an autumn night: the harvest festival ---- */
    expect(await table.settle(/Enter Alpha/, 10_000)).toBe(true);
    expect(await table.press(/^Enter Alpha$/, 'enter')).toBe(true);
    expect(await table.settle(/keeps the harvest festival/, 10_000)).toBe(true);
    await waitFor(() => expect(alpha().tavern?.festivals).toHaveLength(1));
    expect(alpha().visitors?.some(one => one.id.endsWith('_festival'))).toBe(true);

    /* ---- The recruit: not into a party of six, but stationed here ---- */
    expect(await table.press(/Show your bases/, 'open the overview')).toBe(true);
    expect(await table.settle(/would join, with the party or here at Alpha/, 5_000)).toBe(true);
    expect(screen.getByRole('button', { name: 'Join the party' })).toBeDisabled();
    expect(await table.press(/^Station at Alpha$/, 'station the recruit')).toBe(true);
    const recruitId = `recruit_${made.base!.id}_visitor_1_recruit`;
    await waitFor(() => expect(alpha().stationed?.map(one => one.characterId)).toContain(recruitId));
    expect(alpha().visitors?.some(one => one.kind === 'recruit')).toBe(false);
    await waitFor(() => expect(shelf.characters.has(recruitId)).toBe(true));
    expect([...shelf.parties.values()][0].memberIds).toHaveLength(6);
});
