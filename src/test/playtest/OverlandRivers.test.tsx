/**
 * Overland rivers and roads, played on screen.
 *
 * On the overland beside a river, with a road in sight: the river and the road are drawn over
 * their country and named on their tiles; a step into the river on foot costs what the land
 * does and the ford besides.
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
import { riversOfRegion, RIVER_CROSSING } from '../../features/world/utils/Rivers';
import { weatherAt, travelCostWithWeather, seasonForDay } from '../../features/world/types/Weather';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;


const person = (id: string, name: string): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id };
};
const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };

it('draws rivers and roads on the overland, and charges for fording a river on foot', async () => {
    const manager = createChunkManager(WORLD_SEED);
    /* A river tile with dry, roadless land beside it, a road within sight, and nothing standing on either. */
    const near = (at: Position) => [-6, -3, 0, 3, 6].some(dy => [-6, -3, 0, 3, 6].some(dx => {
        for (let k = 0; k < 3; k++) if (manager.tileAt({ x: at.x + dx + k, y: at.y + dy }).road) return true;
        return false;
    }));
    const ford = [-1, 0, 1].flatMap(ry => [-1, 0, 1].flatMap(rx => riversOfRegion(WORLD_SEED, rx, ry))).flatMap(one => one.tiles)
        .filter(at => !manager.tileAt(at).road && !manager.locationAt(at) && near(at))
        .map(at => ({ at, from: [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]
            .map(d => ({ x: at.x + d.x, y: at.y + d.y }))
            .find(n => manager.isPassable(n) && !manager.tileAt(n).river && !manager.tileAt(n).road && !manager.locationAt(n)) }))
        .find(one => one.from)!;
    expect(ford).toBeDefined();
    const table = await sitDown({
        characters: [person('hero', 'Wren')],
        prepare: () => {
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: ford.from! });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null, dayProgress: 0, travelProgress: 0 });
        }
    });

    /* Drawn and named: the river beside the party, and a road in sight. */
    void table;
    await waitFor(() => expect(document.querySelector('.overworld-tile')).not.toBeNull(), { timeout: 15_000 });
    const titled = (re: RegExp) => [...document.querySelectorAll<HTMLElement>('.overworld-tile')].filter(one => re.test(one.title));
    await waitFor(() => expect(titled(/a river: fording it costs extra/).length).toBeGreaterThan(0));
    expect(titled(/· a road/).length).toBeGreaterThan(0);
    const where = `(${ford.at.x}, ${ford.at.y})`;
    const riverTile = [...document.querySelectorAll<HTMLElement>('.overworld-tile')]
        .find(one => one.title.includes(where) && one.title.includes('a river: fording it costs extra'))!;
    expect(riverTile).toBeDefined();
    /* The river drawn over the country: two pictures in the tile's layers. */
    expect(riverTile.style.getPropertyValue('--terrain').split('url(').length - 1).toBe(2);

    /* Into the river, on foot: the land's cost, and the ford. */
    const before = latestSession().dayProgress ?? 0;
    const day = latestSession().dayNumber;
    riverTile.click();
    expect(riverTile.title).toContain('click to step here');
    await waitFor(() => expect(latestSession().worldPosition).toEqual(ford.at));
    const biome = manager.biomeAt(ford.at);
    const land = travelCostWithWeather(biome, weatherAt({ worldSeed: WORLD_SEED, day, biome, position: ford.at }), seasonForDay(day));
    expect((latestSession().dayProgress ?? 0) - before).toBeCloseTo(Math.max(0.5, land) + RIVER_CROSSING);
});
