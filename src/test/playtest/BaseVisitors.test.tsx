/**
 * Visitors at a base, played on screen (`bases/utils/Visitors.ts`).
 *
 * A Holdfast with a travelling trader and a wanderer waiting, and stone in its store. The party
 * walks in: both stand by the way out. In the overview's *Visitors & events*: seeds bought from
 * the trader into the store, stone sold to them, the wanderer heard out (a place told of and kept
 * on the base), and the trader sent on.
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

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { storeItems } from '../../features/bases/utils/Goods';
import { TRADER_WARES } from '../../features/bases/utils/Visitors';
import { toCopper } from '../../features/trade/utils/Pricing';
import { Base } from '../../features/bases/types/Base';
import { ALL_ITEMS } from '../../features/items/data';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;

const person = (id: string, name: string): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id };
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

it('sees the visitors waiting at a Holdfast, trades with the trader, hears the wanderer, and sends the trader on', async () => {
    const made: { base?: Base } = {};
    const stone = ALL_ITEMS.find(item => item.name === 'Stone')!;
    const seed = ALL_ITEMS.find(item => item.name === TRADER_WARES[0])!;
    const table = await sitDown({
        characters: [person('hero', 'Wren')],
        prepare: () => {
            const at = baseTile();
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'], gold: { gold: 50, silver: 0, copper: 0 } });
            const world = createWorld({ seed: WORLD_SEED });
            const base: Base = {
                ...storeItems(createBase({ partyId: party.id, position: at, biome: createChunkManager(WORLD_SEED).biomeAt(at), worldSeed: WORLD_SEED, day: 0, bases: [] }), stone.id, 5),
                name: 'Alpha',
                /* A Holdfast (`Prestige.ts`). */
                prestige: 60,
                visitors: [{ id: 'visitor_1_trader', kind: 'trader', arrivedDay: 0 }, { id: 'visitor_2_wanderer', kind: 'wanderer', arrivedDay: 0 }]
            };
            made.base = base;
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: at });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            shelf.bases.set(base.id, base);
        }
    });
    const party = () => [...shelf.parties.values()][0];
    const alpha = () => shelf.bases.get(made.base!.id)!;
    const purse = () => toCopper(party().gold);

    /* ---- In, and they stand by the way out ---- */
    expect(await table.settle(/Enter Alpha/, 10_000)).toBe(true);
    expect(await table.press(/^Enter Alpha$/, 'enter')).toBe(true);
    await table.settle(/Show the base map/, 10_000);
    /* Beside the party as it comes in: spoken to, whoever it is has a small window of their own, and no overview comes with it. */
    expect(await table.settle(/Speak to the (trader|wanderer)/, 10_000)).toBe(true);
    expect(await table.press(/^Speak to the (trader|wanderer)$/, 'speak to a visitor')).toBe(true);

    expect(await table.settle(/Waiting (since today|\d+ days?)\./, 5_000)).toBe(true);
    expect(table.shows(/Visitors & events/)).toBe(false);
    expect(screen.getAllByRole('button', { name: 'Send on' })).toHaveLength(1);
    fireEvent.click(document.querySelector('.modal-close')!);

    /* ---- The overview: Visitors & events ---- */
    expect(await table.press(/Show your bases/, 'open the overview')).toBe(true);
    expect(await table.settle(/Visitors & events/, 5_000)).toBe(true);
    expect(table.shows(/Wanderer/)).toBe(true);

    /* Seeds bought into the store. */
    const before = purse();
    const wares = screen.getByRole('list', { name: "Travelling trader's wares" });
    const seedRow = within(wares).getByText(seed.name).closest('li')!;
    act(() => { fireEvent.click(within(seedRow).getByRole('button', { name: 'Buy' })); });
    await waitFor(() => expect(alpha().goods?.items[seed.id]).toBe(1));
    await waitFor(() => expect(purse()).toBeLessThan(before));

    /* Stone sold from it. */
    const paid = purse();
    const selling = screen.getByRole('list', { name: 'Sell to the travelling trader' });
    const stoneRow = within(selling).getByText(`Sell ${stone.name}`).closest('li')!;
    act(() => { fireEvent.click(within(stoneRow).getByRole('button', { name: 'Sell' })); });
    await waitFor(() => expect(alpha().goods?.items[stone.id]).toBe(4));
    await waitFor(() => expect(purse()).toBeGreaterThan(paid));

    /* The wanderer heard: a place told of, kept on the base, and the wanderer gone. */
    expect(await table.press(/^Hear them out$/, 'hear the wanderer')).toBe(true);
    await waitFor(() => expect(alpha().rumours ?? []).toHaveLength(1));
    expect(await table.settle(/Heard of, from wanderers/, 5_000)).toBe(true);
    expect(alpha().visitors?.map(one => one.kind)).toEqual(['trader']);

    /* The trader sent on. */
    expect(await table.press(/^Send on$/, 'send the trader on')).toBe(true);
    await waitFor(() => expect(alpha().visitors ?? []).toEqual([]));
    expect(await table.settle(/Nobody is waiting/, 5_000)).toBe(true);
});
