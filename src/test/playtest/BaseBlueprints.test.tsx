/**
 * Ghosts, the build queue and templates, played through the whole game on screen.
 *
 * At a base with a finished stone hut, a workbench and a stocked store, the party:
 *
 * - plans a gravel road as a ghost, which is drawn faint on the map and waits in the build queue;
 * - saves the hut as a template, and stamps it down as ghosts beside the way in, its walls
 *   planned as gravel first with the wall to follow;
 * - cancels the road from the queue;
 * - clicks one of the stamped ghosts and works it, and the wall it was waiting for is planned on
 *   top of it.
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

import { act, screen } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { setTile, layerOf, storedTile } from '../../features/bases/utils/BaseTiles';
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
const built = (cell: string, recipe: string, variant: string, under?: BaseTile['under']): BaseTile =>
    ({ state: 'built', built: cell, recipe, variant, ...(under ? { under } : {}) });
const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };

/** A stone hut round (3,3): walls on gravel, a door on the south, a crate inside. A workbench, and a stocked store. */
const furnished = (base: Base): Base => {
    let out = setTile(base, 0, { x: 5, y: 9 }, built('workbench', 'workbench', 'plain'));
    const gravel = { built: 'gravel', recipe: 'road', variant: 'gravel' };
    [{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 2, y: 3 }, { x: 4, y: 3 }, { x: 2, y: 4 }, { x: 4, y: 4 }]
        .forEach(at => { out = setTile(out, 0, at, built('masonry', 'wall', 'stone', gravel)); });
    out = setTile(out, 0, { x: 3, y: 4 }, built('door', 'door', 'wood'));
    out = setTile(out, 0, { x: 3, y: 3 }, built('crate', 'stockpile', 'wood'));
    return storeItems(storeItems(out, idOf('Stone'), 60), idOf('Timber'), 20);
};

/** Click the map cell drawn for a map position: the grid is a window round the party. */
const clickCell = async (at: Position): Promise<boolean> => {
    const grid = document.querySelector<HTMLElement>('.dungeon-grid');
    const columns = Number(grid?.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
    const cells = grid ? [...grid.querySelectorAll<HTMLElement>('.dungeon-cell')] : [];
    const mine = cells.findIndex(cell => cell.classList.contains('active-entity'));
    const session = latestSession();
    const me = session.mapInstances.find(map => map.id === session.currentMapInstanceId)
        ?.entities.find(one => one.characterId === 'hero')?.position;
    if (!grid || columns === 0 || mine < 0 || !me) return false;
    const left = me.x - (mine % columns);
    const top = me.y - Math.floor(mine / columns);
    const cell = cells[(at.y - top) * columns + (at.x - left)];
    if (!cell) return false;
    await act(async () => { cell.click(); await Promise.resolve(); });
    return true;
};

it('plans a ghost, saves a building as a template, stamps it, and works a stamped ghost', async () => {
    const made: { base?: Base } = {};
    const table = await sitDown({
        characters: [person('hero', 'Wren'), person('bryn', 'Bryn')],
        prepare: () => {
            const tile = foundingTile();
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero', 'bryn'] });
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            made.base = furnished(createBase({
                partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: 0, bases: []
            }));
            shelf.bases.set(made.base.id, made.base);
        }
    });
    const base = made.base!;
    const tileNow = (at: Position) => storedTile(layerOf(shelf.bases.get(base.id)!, 0)!, at);

    await table.settle(new RegExp(`Enter ${base.name}`), 10_000);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter the base')).toBe(true);
    await table.settle(/🔨 Build/, 10_000);

    /* A ghost: planned with a click, faint on the map, and first in the queue. */
    expect(await table.press(/🔨 Build/, 'open build')).toBe(true);
    await table.settle(/Build queue/, 5_000);
    expect(table.shows(/Nothing planned/)).toBe(true);
    expect(await table.press(/^Plan gravel road$/, 'plan a road')).toBe(true);
    await table.settle(/Stop planning: gravel road/, 5_000);
    expect(await clickCell({ x: 6, y: 11 })).toBe(true);
    await pause(300);
    expect(tileNow({ x: 6, y: 11 })).toMatchObject({ plan: { recipe: 'road', variant: 'gravel' }, progress: 0 });
    expect(screen.getAllByLabelText(/Planned: gravel road/).length).toBeGreaterThan(0);
    expect(await table.press(/Stop planning/, 'stop planning')).toBe(true);

    /* The hut, saved as a template. */
    expect(await table.press(/🔨 Build/, 'open build')).toBe(true);
    await table.settle(/1\. Gravel road/, 5_000);
    expect(await table.press(/Save the building at 3,3 as a template/, 'save the hut')).toBe(true);
    await table.settle(/Saved as a template: Building, 3×3, 9 tiles/, 5_000);
    const party = () => [...shelf.parties.values()][0];
    await pause(300);
    expect(party().blueprints?.map(one => one.name)).toEqual(['Building, 3×3']);

    /* Stamped beside the way in: nine ghosts, the walls as gravel first. */
    expect(await table.press(/^Stamp Building, 3×3$/, 'stamp the hut')).toBe(true);
    await table.settle(/Stop stamping: Building, 3×3/, 5_000);
    expect(await clickCell({ x: 10, y: 11 })).toBe(true);
    await table.settle(/Building, 3×3 marked out: 9 tiles planned/, 5_000);
    expect(tileNow({ x: 10, y: 11 })?.plan).toEqual({ recipe: 'road', variant: 'gravel', next: { recipe: 'wall', variant: 'stone' } });
    expect(shelf.bases.get(base.id)!.queue).toHaveLength(10);
    expect(await table.press(/Stop stamping/, 'stop stamping')).toBe(true);

    /* The road, cancelled from the queue. */
    expect(await table.press(/🔨 Build/, 'open build')).toBe(true);
    await table.settle(/10\. /, 5_000);
    expect(await table.press(/Cancel the gravel road at 6, 11/, 'cancel the road')).toBe(true);
    await pause(300);
    expect(tileNow({ x: 6, y: 11 })?.plan).toBeUndefined();
    expect(shelf.bases.get(base.id)!.queue).toHaveLength(9);
    expect(await table.press(/^Close$/, 'close build', 2_000)).toBe(true);
    await pause(300);

    /* A stamped ghost, clicked: the party works it, and the wall is planned on top. */
    expect(await clickCell({ x: 10, y: 11 })).toBe(true);
    await table.settle(/Stop work on the gravel road/, 5_000);
    for (let waited = 0; waited < 60_000 && tileNow({ x: 10, y: 11 })?.built !== 'gravel'; waited += 250) await pause(250);
    expect(tileNow({ x: 10, y: 11 })).toMatchObject({ built: 'gravel', plan: { recipe: 'wall', variant: 'stone' }, progress: 0 });
    expect(table.log().join(' ')).toMatch(/finishes a gravel road/);
});
