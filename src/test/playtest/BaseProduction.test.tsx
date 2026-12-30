/**
 * Passive production, played through the whole game on screen.
 *
 * At a base with a quarry worked by Bryn (stationed there as a miner), a well with nobody at it,
 * and a smelter, the party:
 *
 * - opens the Production screen, and reads who works what, about how much a day, and that the
 *   well makes nothing unstaffed;
 * - sets the smelter to keep at least some Coal;
 * - sleeps a night, and hears what the quarry brought into the store;
 * - gathers by hand at the well what built up overnight.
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

import { act, screen, fireEvent } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { setTile, startingLayout } from '../../features/bases/utils/BaseTiles';
import { goodsOf } from '../../features/bases/utils/Goods';
import { tileRecipe } from '../../features/bases/data/TileRecipes';
import { ProducerId } from '../../features/bases/data/Producers';
import { Base } from '../../features/bases/types/Base';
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
const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };
const stored = (base: Base, name: string) => goodsOf(base).items[ALL_ITEMS.find(item => item.name === name)!.id] ?? 0;

const built = (base: Base, at: Position, id: ProducerId): Base =>
    setTile(base, 0, at, { state: 'built', built: id, recipe: id, variant: tileRecipe(id)!.materials[0].id });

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

it('shows what a base makes and who makes it, brings it in overnight, and lets the party gather by hand', async () => {
    const made: { base?: Base } = {};
    const { exit } = startingLayout();
    const well = { x: exit.x - 1, y: exit.y + 1 };
    const table = await sitDown({
        characters: [person('hero', 'Wren'), person('bryn', 'Bryn')],
        prepare: () => {
            const tile = foundingTile();
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            let base = createBase({
                partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: start.dayNumber, bases: []
            });
            base = built(built(built(base, { x: 12, y: 12 }, 'quarry'), well, 'well'), { x: 3, y: 12 }, 'smelter');
            made.base = { ...base, stationed: [{ characterId: 'bryn', since: start.dayNumber, at: { x: 13, y: 13 }, role: 'miner' }] };
            shelf.bases.set(made.base.id, made.base);
        }
    });
    const base = made.base!;
    const now = () => shelf.bases.get(base.id)!;

    await table.settle(new RegExp(`Enter ${base.name}`), 10_000);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter the base')).toBe(true);
    await table.settle(/⚙ Production/, 10_000);

    /* The Production screen: who works what, and what an unstaffed tile does. */
    expect(await table.press(/⚙ Production/, 'open production')).toBe(true);
    await table.settle(/'s production/, 5_000);
    expect(table.shows(/Bryn works it · about \d+\.\d units a day/)).toBe(true);
    expect(table.shows(/Nobody works it: it needs farmhands/)).toBe(true);
    expect(table.shows(/Keep at least/)).toBe(true);

    /* Keep at least some Coal for the party. */
    act(() => { fireEvent.change(screen.getByLabelText('Keep at least this much Coal'), { target: { value: '5' } }); });
    await pause(300);
    expect(now().keep).toEqual({ Coal: 5 });
    expect(await table.press(/^Close$/, 'close production', 2_000)).toBe(true);

    /* A night in the bedroll: the quarry brings its stone in. */
    const bedroll = startingLayout().bedroll;
    for (let tries = 0; tries < 12 && !table.log().join(' ').match(/wakes to the morning/); tries++) {
        expect(await clickCell(bedroll)).toBe(true);
        await pause(600);
    }
    await table.settle(/The workers at .* bring in \d+ Stone/, 10_000);
    expect(stored(now(), 'Stone')).toBeGreaterThan(0);

    /* And by hand: what built up at the well overnight. Walk back beside it, then click it. */
    for (let tries = 0; tries < 12 && !table.log().join(' ').match(/Gathered into the store/); tries++) {
        expect(await clickCell(well)).toBe(true);
        await pause(600);
    }
    expect(table.log().join(' ')).toMatch(/Gathered into the store: \d+ Fresh Water/);
    expect(stored(now(), 'Fresh Water')).toBeGreaterThan(0);
});
