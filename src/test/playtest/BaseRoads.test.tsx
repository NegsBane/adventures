/**
 * Roads and vehicles, played through the whole game on screen.
 *
 * At Alpha, with a quarry and a cobbled road from it to the camp's chest: a step along the road
 * is less than an action on the base clock, and a step off it a whole one; the overview says
 * the quarry's goods are hauled by the road. Then the party's riding horses are given to the
 * base's Couriers, kept in its stable, and taken back.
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

import { act, screen, fireEvent, waitFor } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { setTile } from '../../features/bases/utils/BaseTiles';
import { Base, BaseTile } from '../../features/bases/types/Base';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;

/** Two tiles, well apart, where a base may be founded. */
const twoTiles = (): [Position, Position] => {
    const ground = createChunkManager(WORLD_SEED);
    const found: Position[] = [];
    for (let ring = 4; ring < 80 && found.length < 2; ring++) {
        for (let x = -ring; x <= ring && found.length < 2; x++) {
            const at = { x, y: ring };
            if (found.some(one => Math.abs(one.x - at.x) + Math.abs(one.y - at.y) < 12)) continue;
            if (foundingRefusal({ position: at, ground, worldSeed: WORLD_SEED, bases: [] }) === null) found.push(at);
        }
    }
    return [found[0], found[1]];
};

const person = (id: string, name: string): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id };
};
const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };
const hero = () => {
    const session = latestSession();
    return session.mapInstances.find(map => map.id === session.currentMapInstanceId)?.entities.find(one => one.characterId === 'hero');
};
const stride = (a: Position, b: Position) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/*
 * The grid on screen is a window on the one leading, and a walk plays out a step at a time: so
 * a click waits for the party to stand still, as saved, before it finds its cell.
 */
const standStill = async () => {
    let last = '';
    for (let quiet = 0, tries = 0; quiet < 4 && tries < 60; tries++) {
        await act(async () => { await new Promise(resolve => setTimeout(resolve, 150)); });
        const now = JSON.stringify(hero()?.position);
        quiet = now === last ? quiet + 1 : 0;
        last = now;
    }
};
const clickCell = async (at: Position): Promise<boolean> => {
    await standStill();
    const grid = document.querySelector<HTMLElement>('.dungeon-grid');
    const columns = Number(grid?.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
    const cells = grid ? [...grid.querySelectorAll<HTMLElement>('.dungeon-cell')] : [];
    const mine = cells.findIndex(cell => cell.classList.contains('active-entity'));
    const me = hero()?.position;
    if (!grid || columns === 0 || mine < 0 || !me) return false;
    const left = me.x - (mine % columns);
    const top = me.y - Math.floor(mine / columns);
    const cell = cells[(at.y - top) * columns + (at.x - left)];
    if (!cell) return false;
    await act(async () => { cell.click(); await Promise.resolve(); });
    return true;
};

const cobbles: BaseTile = { state: 'built', built: 'cobbles', recipe: 'road', variant: 'cobblestone' };

it('steps along a road for less, hauls by it, and gives a horse to the base and takes it back', async () => {
    const made: { alpha?: Base } = {};
    const [alphaTile] = twoTiles();
    const table = await sitDown({
        characters: [person('hero', 'Wren'), person('bryn', 'Bryn')],
        prepare: () => {
            const party = { ...createParty({ name: "Wren's Journey", memberIds: ['hero'] }), conveyances: ['riding_horse'] };
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: alphaTile });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            let alpha = createBase({ partyId: party.id, position: alphaTile, biome: createChunkManager(WORLD_SEED).biomeAt(alphaTile), worldSeed: WORLD_SEED, day: 0, bases: [] });
            /* A quarry west of the camp, and cobbles from beside it to beside the chest, above the camp's fire. */
            alpha = setTile(alpha, 0, { x: 5, y: 9 }, { state: 'built', built: 'quarry', recipe: 'quarry', variant: 'stone' });
            for (let x = 6; x <= 11; x++) alpha = setTile(alpha, 0, { x, y: 9 }, cobbles);
            alpha = setTile(alpha, 0, { x: 3, y: 3 }, { state: 'built', built: 'stable', recipe: 'stable', variant: 'wood' });
            made.alpha = { ...alpha, name: 'Alpha', stationed: [{ characterId: 'bryn', since: 0, at: { x: 4, y: 9 }, role: 'miner' }] };
            shelf.bases.set(made.alpha.id, made.alpha);
        }
    });
    const alpha = () => shelf.bases.get(made.alpha!.id)!;
    const party = () => [...shelf.parties.values()][0];

    /* ---- Inside: a step along the road, and one off it ---- */
    await table.settle(/Enter Alpha/, 10_000);
    expect(await table.press(/Enter Alpha/, 'enter')).toBe(true);
    await table.settle(/Show the base map/, 10_000);
    /* Up to beside the road, then onto it. */
    const road = { x: 8, y: 9 };
    for (let tries = 0; tries < 10 && stride(hero()!.position, road) > 1; tries++) expect(await clickCell(road)).toBe(true);
    await standStill();
    expect(stride(hero()!.position, road)).toBe(1);
    const came = { ...hero()!.position };
    expect(came.y).not.toBe(road.y);
    const before = latestSession().townClock ?? 0;
    expect(await clickCell(road)).toBe(true);
    await waitFor(() => expect(hero()!.position).toEqual(road));
    expect((latestSession().townClock ?? 0) - before).toBeCloseTo(0.6);
    /* And back off it, where the party came from. */
    const off = came;
    const then = latestSession().townClock ?? 0;
    expect(await clickCell(off)).toBe(true);
    await waitFor(() => expect(hero()!.position).toEqual(off));
    expect((latestSession().townClock ?? 0) - then).toBeCloseTo(1);

    /* ---- The overview: the haul, and the horses ---- */
    expect(await table.press(/Show your bases/, 'open the overview')).toBe(true);
    expect(await table.settle(/Quarry/, 5_000)).toBe(true);
    expect(table.shows(/hauled by cobblestone road, ×1.20/)).toBe(true);
    expect(table.shows(/No vehicles./)).toBe(true);
    act(() => { fireEvent.change(screen.getByLabelText('A vehicle to give to Alpha'), { target: { value: 'riding_horse' } }); });
    act(() => { fireEvent.change(screen.getByLabelText('Its task'), { target: { value: 'couriers' } }); });
    expect(await table.press(/^Give to Alpha$/, 'give the horses')).toBe(true);
    await waitFor(() => expect(alpha().vehicles).toEqual([expect.objectContaining({ conveyanceId: 'riding_horse', task: 'couriers' })]));
    await waitFor(() => expect(party().conveyances ?? []).not.toContain('riding_horse'));
    expect(await table.settle(/Riding horses stay at Alpha, for the Couriers/, 5_000)).toBe(true);
    expect(await table.press(/^Take back$/, 'take them back')).toBe(true);
    await waitFor(() => expect(alpha().vehicles).toEqual([]));
    await waitFor(() => expect(party().conveyances).toContain('riding_horse'));
});
