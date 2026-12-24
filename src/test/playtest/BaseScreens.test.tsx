/**
 * The base screens, played through the whole game on screen.
 *
 * From the overland, a few tiles from the party's base:
 *
 * - **🏰 Your bases:** the base listed with what it needs looked at; renamed; a stationed member
 *   given a role and a planned tile cancelled, both from afar; the totals across every base; the
 *   base shown on the overland minimap; and fast travel there.
 * - **🧭 The base map**, inside: the whole base, with who and what is where, and a landmark marked.
 * - **The clearing animation:** dust off a tile as the party works it.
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
import { storeItems } from '../../features/bases/utils/Goods';
import { planTile } from '../../features/bases/utils/Blueprints';
import { tileRecipe, materialChoice } from '../../features/bases/data/TileRecipes';
import { Base } from '../../features/bases/types/Base';
import { ALL_ITEMS } from '../../features/items/data';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;

/** The first two tiles, walking out, where a base may be founded: one for the base, one for the party. */
const twoTiles = (): [Position, Position] => {
    const ground = createChunkManager(WORLD_SEED);
    const found: Position[] = [];
    for (let ring = 4; ring < 60 && found.length < 2; ring++) {
        for (let x = -ring; x <= ring && found.length < 2; x++) {
            const at = { x, y: ring };
            if (foundingRefusal({ position: at, ground, worldSeed: WORLD_SEED, bases: [] }) === null) found.push(at);
        }
    }
    return [found[0], found[1]];
};

const pause = (ms: number) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)); });
const person = (id: string, name: string, tools: string[] = []): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id, inventory: { ...made.inventory, items: tools.map(tool => ({ itemId: ALL_ITEMS.find(item => item.name === tool)!.id, quantity: 1 })) } };
};
const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };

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

it('runs the bases from the overview, maps a base whole, and shows the work going on', async () => {
    const made: { base?: Base } = {};
    const [baseTile, partyTile] = twoTiles();
    const table = await sitDown({
        characters: [person('hero', 'Wren', ['Hatchet', 'Pickaxe / Mattock', 'Shovel (folding or full-sized)', 'Crowbar']), person('bryn', 'Bryn')],
        prepare: () => {
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: partyTile });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            let base = createBase({
                partyId: party.id, position: baseTile, biome: createChunkManager(WORLD_SEED).biomeAt(baseTile), worldSeed: WORLD_SEED, day: 0, bases: []
            });
            base = storeItems(setTile(base, 0, { x: 12, y: 12 }, { state: 'built', built: 'quarry', recipe: 'quarry', variant: 'stone' }),
                ALL_ITEMS.find(item => item.name === 'Stone')!.id, 7);
            base = planTile({ base, depth: 0, position: { x: 4, y: 4 }, recipe: tileRecipe('road')!, choice: materialChoice(tileRecipe('road')!, 'dirt')! });
            made.base = { ...base, stationed: [{ characterId: 'bryn', since: 0, at: { x: 13, y: 13 }, role: null }] };
            shelf.bases.set(made.base.id, made.base);
        }
    });
    const base = made.base!;
    const now = () => shelf.bases.get(base.id)!;

    /* ---- The overview, from the overland ---- */
    await table.settle(/Show your bases/, 10_000);
    expect(await table.press(/Show your bases/, 'open the overview')).toBe(true);
    await table.settle(/Your bases/, 5_000);
    expect(table.shows(/Bryn has no role/)).toBe(true);
    /* Morale, worked out at once for a member the catch-up has not reached yet: its reasons on hover (the Phase 4 playtest). */
    const mood = [...document.querySelectorAll<HTMLElement>('.shop-note')].find(one => /morale \d+ of 10/.test(one.textContent ?? ''));
    expect(mood?.title).toMatch(/no bed/);
    expect(table.shows(/Everything your bases hold|All bases/)).toBe(true);

    /* Renamed from its Summary. */
    act(() => { fireEvent.change(screen.getByLabelText(`A new name for ${base.name}`), { target: { value: 'Stonewatch' } }); });
    expect(await table.press(/^Rename$/, 'rename it')).toBe(true);
    await table.settle(/is now called Stonewatch/, 5_000);
    await pause(200);
    expect(now().name).toBe('Stonewatch');

    /* A role, and the queue, from afar. */
    /* A new base is a Camp (`bases/utils/Prestige.ts`): it says so, and has Builders, not Miners. */
    expect(table.shows(/Level 1, Camp · \d+ prestige · Outpost at 15/)).toBe(true);
    act(() => { fireEvent.change(screen.getByLabelText("Bryn's role at Stonewatch"), { target: { value: 'miner' } }); });
    expect(await table.settle(/Stonewatch is a Camp: a Miner wants an Outpost \(level 2, 15 prestige\)/, 5_000)).toBe(true);
    expect(now().stationed?.[0].role ?? null).toBeNull();
    act(() => { fireEvent.change(screen.getByLabelText("Bryn's role at Stonewatch"), { target: { value: 'builder' } }); });
    await waitFor(() => expect(now().stationed?.[0].role).toBe('builder'));
    expect(await table.press(/Cancel the dirt road at Stonewatch/, 'cancel the road')).toBe(true);
    await waitFor(() => expect(now().queue).toEqual([]));

    /* Every base's totals. */
    expect(await table.press(/^All bases/, 'all bases')).toBe(true);
    await table.settle(/Everything your bases hold/, 5_000);
    expect(table.shows(/Everybody stationed/)).toBe(true);

    /* Shown on the overland, then travelled to. */
    expect(await table.press(/^Stonewatch.*(alert|all well)/, 'pick the base')).toBe(true);
    expect(await table.press(/Show on the overland map/, 'show it')).toBe(true);
    await waitFor(() => expect(document.querySelector('.minimap-beacon')).not.toBeNull());
    expect(await table.press(/Show your bases/, 'open the overview again')).toBe(true);
    await table.settle(/Fast travel there/, 5_000);
    expect(await table.press(/Fast travel there/, 'fast travel')).toBe(true);
    await waitFor(() => expect(latestSession().worldPosition).toEqual(baseTile), { timeout: 10_000 });

    /*
     * Found in play: standing on the base's own tile, the overview still offered a day's fast
     * travel to it. And Escape did not close it: the dialog never took the focus.
     */
    expect(await table.press(/Show your bases/, 'open the overview at the base')).toBe(true);
    await table.settle(/Fast travel there/, 5_000);
    const travel = screen.getAllByRole('button').find(one => /Fast travel there/.test(one.textContent ?? '')) as HTMLButtonElement;
    expect(travel.disabled).toBe(true);
    expect(travel.title).toBe('The party is there already.');
    expect(travel.textContent).not.toMatch(/day/);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(document.querySelector('.base-overview')).toBeNull());

    /* ---- Inside: the base map ---- */
    await table.settle(/Enter Stonewatch/, 10_000);
    expect(await table.press(/Enter Stonewatch/, 'enter')).toBe(true);
    await table.settle(/Show the base map/, 10_000);

    /* Found in play: M with the Production screen open put the base map behind it. */
    expect(await table.press(/Production/, 'open production')).toBe(true);
    await waitFor(() => expect(document.querySelector('.modal-overlay')).not.toBeNull());
    fireEvent.keyDown(window, { key: 'm' });
    await pause(100);
    expect(screen.queryByRole('dialog', { name: 'Map of Stonewatch' })).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(document.querySelector('.modal-overlay')).toBeNull());

    expect(await table.press(/Show the base map/, 'open the base map')).toBe(true);
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Map of Stonewatch' })).toBeTruthy());
    expect(table.shows(/Stationed here/)).toBe(true);
    expect(table.shows(/Production/)).toBe(true);
    const bryn = screen.getAllByRole('button').find(one => one.classList.contains('town-map-person-pick') && /Bryn/.test(one.textContent ?? ''));
    act(() => { bryn!.click(); });
    await waitFor(() => expect(document.querySelector('.town-map-person')).not.toBeNull());
    expect(await table.press(/Close the base map/, 'close it')).toBe(true);
    await pause(200);

    /* ---- The clearing animation ---- */
    expect(await clickCell({ x: 8, y: 16 })).toBe(true);
    await waitFor(() => expect(document.querySelector('.work-dust')).not.toBeNull(), { timeout: 30_000 });
});
