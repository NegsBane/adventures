/**
 * Founding a base, played through the real game.
 *
 * The whole `GameMap` with its real saving: a party on open country with a Base Charter
 * presses *Found a base*, is asked first and gives it a name, arrives on the new base's way out beside its camp, walks back out
 * to the overland, finds the base drawn there, and goes back in by its marker.
 */

import { shelf, resetShelf } from './Storage';
import { tileKind } from '../../features/bases/data/TileKinds';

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

import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react';
import { sitDown, wholeCatalogue } from './Harness';
import { useGameSession } from '../../features/game-map/hooks/useGameSession';
import { buildMapGrid } from '../../features/game-map/utils/MapGrid';
import { setTile, layerOf } from '../../features/bases/utils/BaseTiles';
import { baseLocation } from '../../features/bases/utils/BaseLocation';
import { overlandOffsetAt, absorbAt } from '../../features/bases/utils/Overland';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { createSoloParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { BASE_CHARTER, foundingRefusal, startingLayout, createBase } from '../../features/bases/utils/Founding';
import { baseMapId, generatedTileAt } from '../../features/bases/data/BaseMap';
import { ALL_ITEMS } from '../../features/items/data';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;

/** The first open tile, walking out from the origin, where a base may be founded. */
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

it('founds a base, enters it, leaves by its way out, and goes back in from the overland', async () => {
    const tile = foundingTile();
    const charter = ALL_ITEMS.find(item => item.name === BASE_CHARTER)!;
    const hero = {
        ...CharacterStorage.createBaseCharacter(
            'Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'),
        id: 'hero'
    };
    /* A charter, and a tool for every kind of ground, so whatever the edge of the camp is it can be cleared. */
    const tools = ['Hatchet', 'Pickaxe / Mattock', 'Folding shovel', 'Crowbar']
        .map(name => ALL_ITEMS.find(item => item.name === name)!.id);
    hero.inventory = {
        ...hero.inventory,
        items: [{ itemId: charter.id, quantity: 1 }, ...tools.map(itemId => ({ itemId, quantity: 1 })),
            { itemId: ALL_ITEMS.find(item => item.name === 'Timber')!.id, quantity: 4 }]
    };

    const table = await sitDown({
        characters: [hero],
        prepare: () => {
            const party = createSoloParty(hero.id, "Wren's Journey");
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({
                partyId: party.id, seed: 11, memberIds: party.memberIds,
                worldId: world.id, worldPosition: tile
            });
            const session: GameSession = {
                ...start,
                encountersOff: true,
                prologueRead: true,
                currentLocationId: null,
                currentLocation: null
            };
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(session.id, session);
        }
    });

    await table.settle(/Make camp/, 10_000);

    /* Asked first: what it costs, what the ground is like, and where the nearest town is. Not here, and nothing is spent. */
    expect(await table.press(/Found a base/, 'found a base')).toBe(true);
    expect(await table.settle(/Found a base here\?/, 5_000)).toBe(true);
    expect(table.shows(/It costs the Base Charter, which Wren carries/)).toBe(true);
    expect(await table.press(/^Not here$/, 'think again')).toBe(true);
    await pause(200);
    expect(shelf.bases.size).toBe(0);
    expect(shelf.characters.get('hero')?.inventory.items.some(one => one.itemId === charter.id)).toBe(true);

    /* Founded: the charter is spent, the base is saved, and the party stands inside it. */
    expect(await table.press(/Found a base/, 'found a base')).toBe(true);
    await table.settle(/Found a base here\?/, 5_000);
    fireEvent.change(screen.getByLabelText(/Its name/), { target: { value: '  Wren\'s   Rest ' } });
    expect(await table.press(/^Found the base$/, 'found it')).toBe(true);
    await pause(800);

    expect(shelf.bases.size).toBe(1);
    const base = [...shelf.bases.values()][0];
    expect(base.position).toEqual(tile);
    expect(base.name).toBe("Wren's Rest");
    expect(shelf.characters.get('hero')?.inventory.items.some(one => one.itemId === charter.id)).toBe(false);

    const inside = latestSession();
    expect(inside.currentLocationId).toBe(base.id);
    expect(inside.currentMapInstanceId).toBe(baseMapId(base.id));
    const map = inside.mapInstances.find(one => one.id === baseMapId(base.id))!;
    expect(map.entities.find(one => one.characterId === 'hero')?.position)
        .toEqual(startingLayout().exit);
    expect(table.log().join(' ')).toMatch(new RegExp(`${base.name} is founded here`));
    /* And how to come by the first tools, said once. */
    expect(table.log().join(' ').match(/crude stone hatchet/g)).toHaveLength(1);
    /* The log carries on: founding is not a new run (the Phase 1 playtest read "Your journey begins." here). */
    expect(table.log().join(' ')).not.toMatch(/Your journey begins/);

    /* Out by the way out, which the party is standing on. */
    expect(await table.press(/Leave/, 'leave the base')).toBe(true);
    await pause(800);
    expect(latestSession().currentLocationId).toBeNull();
    expect(latestSession().worldPosition).toEqual(tile);

    /* On the overland it is a place: drawn on its tile, and entered from it. */
    await table.settle(new RegExp(`Enter ${base.name}`), 5_000);
    expect(table.places().some(one => one.startsWith(base.name))).toBe(true);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter the base')).toBe(true);
    await pause(800);
    expect(latestSession().currentLocationId).toBe(base.id);

    /*
     * Clearing: one click on uncleared ground at the south edge of the camp. The party walks
     * over by itself and works the tile until it is cleared.
     */
    const target = { x: 8, y: 16 };
    const savedTile = (at: { x: number; y: number }) =>
        layerOf(shelf.bases.get(base.id)!, 0)!.chunks[`${Math.floor(at.x / 16)},${Math.floor(at.y / 16)}`]
            ?.tiles?.[`${((at.x % 16) + 16) % 16},${((at.y % 16) + 16) % 16}`];
    const clockBefore = latestSession().townClock ?? 0;
    expect(await clickCell(target)).toBe(true);
    expect(table.shows(/Stop clearing the/)).toBe(true);
    for (let waited = 0; waited < 90_000 && savedTile(target)?.state !== 'cleared'; waited += 250) await pause(250);
    expect(savedTile(target)?.state).toBe('cleared');
    expect(table.log().join(' ')).toMatch(/clears the/);
    expect(latestSession().townClock ?? 0).toBeGreaterThan(clockBefore);
    expect(shelf.characters.get('hero')!.inventory.items.length).toBeGreaterThan(tools.length + 1);
    tools.forEach(id => expect(shelf.characters.get('hero')!.inventory.items.some(one => one.itemId === id)).toBe(true));
    await gone(/Stop clearing the/);
    expect(table.shows(/Stop clearing the/)).toBe(false);

    /*
     * And stopped part-way by a key: the work done so far is kept, and the tile is not cleared. On
     * ground that takes more than one action: open ground (generator version 7) clears in one,
     * with nothing part-way to keep.
     */
    const kindAt = (at: { x: number; y: number }) => tileKind(generatedTileAt(base, 0, at).kind);
    const row = Array.from({ length: 16 }, (_, x) => ({ x, y: 16 })).filter(at => at.x !== target.x && !kindAt(at)?.open && !kindAt(at)?.closed);
    /* Longer work first: a short tile could be cleared whole between seeing progress and the key. */
    const next = row.find(at => kindAt(at)?.work !== 'short') ?? row[0];
    expect(await clickCell(next)).toBe(true);
    for (let waited = 0; waited < 30_000 && !(savedTile(next)?.progress ?? 0); waited += 100) await pause(100);
    await act(async () => { await table.key('z'); });
    await gone(/Stop clearing the/);
    await pause(300);
    const kept = savedTile(next);
    expect(kept?.progress).toBeGreaterThan(0);
    expect(kept?.state).toBeUndefined();
    expect(table.shows(/Stop clearing the/)).toBe(false);

    /*
     * The store, at the chest: clicked from across the camp the party walks up to it a step a
     * click, and beside it the store opens. A clear's yield goes in, and the room left is shown.
     */
    const chest = startingLayout().chest;
    /* Saves land a beat after the screen does (batched, 400 ms), and the click is placed from the save. */
    for (let tries = 0; tries < 20 && !table.shows(/'s store/); tries++) {
        await pause(700);
        await clickCell(chest);
    }
    await pause(300);
    expect(table.shows(new RegExp(`${base.name}'s store`))).toBe(true);
    expect(table.shows(/Holding 0 of 40/)).toBe(true);
    expect(await table.press(/^Store all$/, 'store a yield')).toBe(true);
    await pause(600);
    const stored = Object.values(shelf.bases.get(base.id)!.goods?.items ?? {}).reduce((sum, count) => sum + count, 0);
    expect(stored).toBeGreaterThan(0);
    expect(table.shows(new RegExp(`Holding ${stored} of 40`))).toBe(true);
    await act(async () => { await table.key('Escape'); });
    await gone(/'s store/);

    /*
     * Building: the build screen, a workbench chosen there, and a click on cleared ground. The
     * party works it, the timber comes out of the pack when it is done, and the workbench is saved.
     */
    expect(await table.press(/Build$/, 'open the build screen')).toBe(true);
    await table.settle(/Workbench/, 5_000);
    /* The workbench: the one station that needs no station, and the way any base begins. */
    const benchRow = [...document.querySelectorAll<HTMLElement>('.shop-row')].find(row => row.textContent?.startsWith('Workbench'));
    const benchButton = benchRow?.querySelector<HTMLButtonElement>('button');
    expect(benchButton?.disabled).toBe(false);
    await act(async () => { benchButton!.click(); await Promise.resolve(); });
    await table.settle(/Stop building: workbench/, 5_000);
    const spot = { x: 4, y: 4 };
    await pause(700);
    expect(await clickCell(spot)).toBe(true);
    /* A job like clearing: the party walks beside it and works it, a tile's work in actions. */
    for (let waited = 0; waited < 60_000 && savedTile(spot)?.state !== 'built'; waited += 250) await pause(250);
    await pause(700);
    expect(savedTile(spot)).toMatchObject({ state: 'built', built: 'workbench', variant: 'plain', recipe: 'workbench' });
    /* The pack is saved a beat after the tile, and later still when the machine is busy. */
    const carriesTimber = () => shelf.characters.get('hero')!.inventory.items.some(one => ALL_ITEMS.find(item => item.id === one.itemId)?.name === 'Timber');
    for (let waited = 0; waited < 30_000 && carriesTimber(); waited += 250) await pause(250);
    expect(carriesTimber()).toBe(false);
    expect(table.log().join(' ')).toMatch(/finishes a workbench/);
    expect(await table.press(/Stop building/, 'stop building')).toBe(true);

    /* And taken down again: one click, half the timber back into the store, the ground bare. */
    const timberId = ALL_ITEMS.find(item => item.name === 'Timber')!.id;
    const timberBefore = shelf.bases.get(base.id)!.goods?.items[timberId] ?? 0;
    expect(await table.press(/Build$/, 'open the build screen')).toBe(true);
    expect(await table.press(/Take something down/, 'take down')).toBe(true);
    await pause(700);
    expect(await clickCell(spot)).toBe(true);
    await pause(700);
    expect(savedTile(spot)).toEqual({ state: 'cleared' });
    expect(shelf.bases.get(base.id)!.goods?.items[timberId]).toBe(timberBefore + 2);
    expect(table.log().join(' ')).toMatch(/workbench is taken down/);
    expect(await table.press(/Stop taking down/, 'stop taking down')).toBe(true);

    /*
     * And to bed: the bedroll by the fire, clicked once from afar. The party walks all the way
     * and sleeps (the Phase 1 playtest: a click moved one step). No coin, a day gone, and morning.
     */
    const day = latestSession().dayNumber;
    const bedroll = startingLayout().bedroll;
    expect(await clickCell(bedroll)).toBe(true);
    for (let waited = 0; waited < 15_000 && !table.log().join(' ').match(/wakes to the morning/); waited += 250) await pause(250);
    /* A party of one, named. */
    expect(table.log().join(' ')).toMatch(/Wren sleeps at .*, and wakes to the morning, rested/);
    /* Saved a beat after the line. */
    await waitFor(() => expect(latestSession().dayNumber).toBeGreaterThanOrEqual(day + 1));
});

/** Wait, a while, for something on screen to go. */
const gone = async (text: RegExp): Promise<void> => {
    for (let waited = 0; waited < 10_000 && (document.body.textContent ?? '').match(text); waited += 100) await pause(100);
};

/**
 * Click the map cell drawn for a map position. The grid is a window round the party, so the
 * party's own cell says where the window starts.
 */
const clickCell = async (at: { x: number; y: number }): Promise<boolean> => {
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

/*
 * The game hook itself, on the same in-memory stores: a base changed while the party is in it
 * is saved and recompiled, and a reload rebuilds the changed ground from the record.
 */
it('saves a changed tile, recompiles the map under the party, and rebuilds it the same after a reload', async () => {
    const tile = foundingTile();
    const hero = {
        ...CharacterStorage.createBaseCharacter(
            'Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'),
        id: 'hero'
    };
    resetShelf(wholeCatalogue());
    shelf.characters.set(hero.id, hero);
    const party = createSoloParty(hero.id, "Wren's Journey");
    const world = createWorld({ seed: WORLD_SEED });
    const start = buildStarterSession({
        partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile
    });
    shelf.parties.set(party.id, party);
    shelf.worlds.set(world.id, world);
    shelf.sessions.set(start.id, {
        ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null
    });
    const founded = createBase({
        partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile),
        worldSeed: WORLD_SEED, day: 0, bases: []
    });
    shelf.bases.set(founded.id, founded);
    /*
     * A tile just past the camp's edge that blocks until cleared: not open ground, which is walked
     * on before it is cleared and lies at about a fifth of the edge (generator version 7).
     */
    const spot = Array.from({ length: 16 }, (_, y) => ({ x: 16, y }))
        .find(at => !tileKind(generatedTileAt(founded, 0, at).kind)?.open && !tileKind(generatedTileAt(founded, 0, at).kind)?.closed)!;

    const open = async () => {
        const view = renderHook(() => useGameSession());
        await waitFor(() => expect(view.result.current.loading).toBe(false), { timeout: 10_000 });
        return view;
    };
    const grid = (state: ReturnType<typeof useGameSession>) => {
        const session = state.session!;
        const map = session.mapInstances.find(one => one.id === session.currentMapInstanceId)!;
        return buildMapGrid(map, state.templates);
    };

    const first = await open();
    await waitFor(() => expect(first.result.current.bases).toHaveLength(1));
    act(() => first.result.current.enterLocation(baseLocation(founded)));
    await waitFor(() => expect(first.result.current.session?.currentLocationId).toBe(founded.id));
    expect(grid(first.result.current).isWalkable(spot)).toBe(false);

    act(() => first.result.current.updateBase(
        setTile(first.result.current.bases[0], 0, spot, { state: 'cleared' })));
    await waitFor(() => expect(grid(first.result.current).isWalkable(spot)).toBe(true));
    await pause(800);

    /* Saved as it happened: the one changed tile, in its chunk. */
    expect(layerOf(shelf.bases.get(founded.id)!, 0)!.chunks['1,0'].tiles).toEqual({ [`0,${spot.y}`]: { state: 'cleared' } });
    const where = first.result.current.session!.mapInstances
        .find(one => one.id === baseMapId(founded.id))!.entities.find(one => one.characterId === 'hero')!.position;
    first.unmount();

    /* And after a reload, the same ground, and the party where it was. */
    const second = await open();
    await waitFor(() => expect(second.result.current.session?.currentLocationId).toBe(founded.id));
    const again = grid(second.result.current);
    expect(again.isWalkable(spot)).toBe(true);
    expect(again.cellAt({ x: 17, y: spot.y })?.type).not.toBe('void');
    expect(second.result.current.session!.mapInstances
        .find(one => one.id === baseMapId(founded.id))!.entities.find(one => one.characterId === 'hero')!.position)
        .toEqual(where);

    /*
     * The store, through the game hook: items from a pack and loads from the cargo go in and
     * come back out, the party's carrying room limits what comes out, and it all survives a save.
     */
    const timber = ALL_ITEMS.find(item => item.name === 'Timber')!;
    shelf.characters.set('hero', { ...shelf.characters.get('hero')!, inventory: { capacity: 99, items: [{ itemId: timber.id, quantity: 4 }] } });
    second.unmount();
    const third = await open();
    await waitFor(() => expect(third.result.current.baseHere?.id).toBe(founded.id));
    let said = '';
    act(() => { said = third.result.current.moveBaseGoods({ kind: 'store-item', memberId: 'hero', itemId: timber.id, count: 3 }); });
    expect(said).toMatch(/puts 3 × Timber in the store/);
    await pause(600);
    expect(shelf.bases.get(founded.id)!.goods?.items[timber.id]).toBe(3);
    expect(shelf.characters.get('hero')!.inventory.items).toEqual([{ itemId: timber.id, quantity: 1 }]);

    await waitFor(() => expect(third.result.current.baseHere?.goods?.items[timber.id]).toBe(3));
    act(() => { said = third.result.current.moveBaseGoods({ kind: 'take-item', memberId: 'hero', itemId: timber.id, count: 9 }); });
    expect(said).toMatch(/takes 3 × Timber/);
    await pause(600);
    expect(shelf.bases.get(founded.id)!.goods?.items ?? {}).toEqual({});

    act(() => { third.result.current.saveSession({ ...third.result.current.session!, cargo: { grain: 30 } }); });
    await pause(600);
    act(() => { said = third.result.current.moveBaseGoods({ kind: 'store-load', tag: 'grain', count: 30 }); });
    expect(said).toMatch(/30 loads of Grain into the store/);
    await pause(600);
    await waitFor(() => expect(third.result.current.baseHere?.goods?.loads.grain).toBe(30));
    act(() => { said = third.result.current.moveBaseGoods({ kind: 'take-load', tag: 'grain', count: 30 }); });
    await pause(600);
    expect(latestSession().cargo?.grain).toBe(24);
    expect(shelf.bases.get(founded.id)!.goods?.loads.grain).toBe(6);

    /* The store joins the Crafting tab while the party is here, and only here. */
    expect(third.result.current.craftingStore?.holder.name).toMatch(/store$/);
    third.unmount();
});

/*
 * A base entered by a tile it has grown into: the party comes in at the nearest cleared ground
 * on that part of the base, not back by the camp.
 */
it('enters a base from a tile it has absorbed, at the cleared ground there', async () => {
    const tile = foundingTile();
    const hero = {
        ...CharacterStorage.createBaseCharacter(
            'Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'),
        id: 'hero'
    };
    resetShelf(wholeCatalogue());
    shelf.characters.set(hero.id, hero);
    const party = createSoloParty(hero.id, "Wren's Journey");
    const world = createWorld({ seed: WORLD_SEED });
    let grown = createBase({
        partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile),
        worldSeed: WORLD_SEED, day: 0, bases: []
    });
    let edge = 16;
    while (overlandOffsetAt(grown, { x: edge, y: 5 }).x === 0) edge++;
    for (let x = 16; x <= edge + 3; x++) grown = setTile(grown, 0, { x, y: 5 }, { state: 'cleared' });
    grown = absorbAt(grown, 0, { x: edge, y: 5 });
    const east = { x: tile.x + 1, y: tile.y };
    expect(grown.absorbed).toEqual([east]);
    shelf.bases.set(grown.id, grown);

    const start = buildStarterSession({
        partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: east
    });
    shelf.parties.set(party.id, party);
    shelf.worlds.set(world.id, world);
    shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });

    const view = renderHook(() => useGameSession());
    await waitFor(() => expect(view.result.current.loading).toBe(false), { timeout: 10_000 });
    await waitFor(() => expect(view.result.current.bases).toHaveLength(1));
    act(() => view.result.current.enterLocation(baseLocation(grown, east)));
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(grown.id));

    const session = view.result.current.session!;
    const me = session.mapInstances.find(one => one.id === session.currentMapInstanceId)!
        .entities.find(one => one.characterId === 'hero')!.position;
    expect(overlandOffsetAt(grown, me)).toEqual({ x: 1, y: 0 });
    expect(me.y).toBe(5);
    view.unmount();
});
