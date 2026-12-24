/**
 * Clearing out past a base's edge, played through the real game.
 *
 * Open ground is walked on before it is cleared, and seen past (`BaseMap.seenTiles`), so a party
 * can stand out past the cleared edge beside a thicket that is not next to any cleared ground. A
 * click on it did nothing at all (found in play, 2026-12-03). Now it clears the open ground back
 * to the base first, a tile at a time, and then the thicket (`Clearing.clearingRoute`).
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

import { act } from '@testing-library/react';
import { sitDown } from './Harness';
import { layerOf, isCleared, tileKey } from '../../features/bases/utils/BaseTiles';
import { clearingRoute, clearableAt } from '../../features/bases/utils/Clearing';
import { tileKind } from '../../features/bases/data/TileKinds';
import { generatedTileAt, seenTiles } from '../../features/bases/data/BaseMap';
import { startingLayout, foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { createSoloParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { Base } from '../../features/bases/types/Base';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;
const ORTHOGONAL = [{ x: 0, y: -1, key: 'w' }, { x: 1, y: 0, key: 'd' }, { x: 0, y: 1, key: 's' }, { x: -1, y: 0, key: 'a' }];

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

const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };
const pause = (ms: number) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)); });
const heroAt = (): Position | undefined => {
    const session = latestSession();
    return session.mapInstances.find(map => map.id === session.currentMapInstanceId)
        ?.entities.find(one => one.characterId === 'hero')?.position;
};

/** Click the map cell drawn for a map position: the party's own cell says where the window starts. */
const clickCell = async (at: Position): Promise<boolean> => {
    const grid = document.querySelector<HTMLElement>('.dungeon-grid');
    const columns = Number(grid?.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
    const cells = grid ? [...grid.querySelectorAll<HTMLElement>('.dungeon-cell')] : [];
    const mine = cells.findIndex(cell => cell.classList.contains('active-entity'));
    const me = heroAt();
    if (!grid || columns === 0 || mine < 0 || !me) return false;
    const cell = cells[(at.y - (me.y - Math.floor(mine / columns))) * columns + (at.x - (me.x - (mine % columns)))];
    if (!cell) return false;
    await act(async () => { cell.click(); await Promise.resolve(); });
    return true;
};

/**
 * A thicket out past the camp's edge with open ground between, a route of two or more, and a cell
 * of that open ground beside it to stand on, reached over cleared and open ground from the way out.
 */
const scene = (base: Base) => {
    const layer = layerOf(base, 0)!;
    const seen = seenTiles(base, layer);
    const layout = startingLayout();
    const camp = [layout.campfire, layout.chest].map(tileKey);
    const walkable = (at: Position) => !camp.includes(tileKey(at))
        && (isCleared(layer, at) || (seen.has(tileKey(at)) && tileKind(generatedTileAt(base, 0, at).kind)?.open === true));
    /* Every walkable cell from the way out, and the keys that reach it. */
    const keysTo = new Map<string, string[]>([[tileKey(layout.exit), []]]);
    let frontier = [layout.exit];
    while (frontier.length > 0) {
        const next: Position[] = [];
        frontier.forEach(at => ORTHOGONAL.forEach(step => {
            const to = { x: at.x + step.x, y: at.y + step.y };
            if (keysTo.has(tileKey(to)) || !walkable(to)) return;
            keysTo.set(tileKey(to), [...keysTo.get(tileKey(at))!, step.key]);
            next.push(to);
        }));
        frontier = next;
    }
    for (const key of seen) {
        const [x, y] = key.split(',').map(Number);
        const target = { x, y };
        if (clearableAt(base, 0, target)) continue;
        const found = clearingRoute(base, 0, target);
        if (!found || found.route.length < 2 || found.kind.tool) continue;
        const stand = found.route[found.route.length - 2];
        const keys = keysTo.get(tileKey(stand));
        if (keys) return { target, route: found.route, stand, keys };
    }
    throw new Error('no thicket out past open ground');
};

it('clears the open ground back to the base, then the thicket beside the party standing out on it', async () => {
    const tile = foundingTile();
    const hero = {
        ...CharacterStorage.createBaseCharacter('Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'),
        id: 'hero'
    };
    const party = createSoloParty(hero.id, "Wren's Journey");
    const base = createBase({ partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: 0, bases: [] });
    const { target, route, stand, keys } = scene(base);
    const table = await sitDown({
        characters: [hero],
        prepare: () => {
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile });
            shelf.bases.set(base.id, base);
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
        }
    });

    await table.settle(new RegExp(`Enter ${base.name}`), 10_000);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter the base')).toBe(true);
    await pause(800);
    expect(heroAt()).toEqual(startingLayout().exit);

    /* Out onto the open ground, beside the thicket: not next to anything cleared. */
    for (const key of keys) {
        await act(async () => { await table.key(key); });
        await pause(250);
    }
    /* Read from the save, which is written once the steps go quiet. */
    await pause(800);
    expect(heroAt()).toEqual(stand);
    expect(clearableAt(shelf.bases.get(base.id)!, 0, target)).toBeNull();

    /* One click on the thicket: the job starts, and works the ground back to the base, then it. */
    expect(await clickCell(target)).toBe(true);
    expect(table.shows(/Stop clearing the/)).toBe(true);
    const cleared = (at: Position) => isCleared(layerOf(shelf.bases.get(base.id)!, 0)!, at);
    for (let waited = 0; waited < 120_000 && !cleared(target); waited += 250) await pause(250);
    route.forEach(at => expect(cleared(at)).toBe(true));
    expect(table.log().join(' ')).toMatch(/clears the/);
    for (let waited = 0; waited < 5_000 && table.shows(/Stop clearing the/); waited += 100) await pause(100);
    expect(table.shows(/Stop clearing the/)).toBe(false);
});
