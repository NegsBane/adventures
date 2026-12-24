/**
 * A supply contract, played on screen (`bases/utils/Contracts.ts`).
 *
 * A base in land whose holder the party is Trusted with, a contract from them waiting, and the
 * store holding what it asks. In the overview: the holder and the standing said, the contract
 * taken on and delivered from the store, paid in gold, and the standing raised with the holder
 * and lowered by half with its rival.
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
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { storeItems } from '../../features/bases/utils/Goods';
import { contractFor, holderOf, SUPPLY_STANDING } from '../../features/bases/utils/Contracts';
import { FACTIONS } from '../../features/factions/types/Faction';
import { Base } from '../../features/bases/types/Base';
import { ALL_ITEMS } from '../../features/items/data';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;
const TRUSTED = 30;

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

it('says who holds the land, and takes on and delivers a supply contract for gold and standing', async () => {
    const made: { base?: Base; contractId?: string; holder?: ReturnType<typeof holderOf>; wanted?: number; goodId?: string } = {};
    const table = await sitDown({
        characters: [person('hero', 'Wren')],
        prepare: () => {
            const at = baseTile();
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            let base: Base = {
                ...createBase({ partyId: party.id, position: at, biome: createChunkManager(WORLD_SEED).biomeAt(at), worldSeed: WORLD_SEED, day: 0, bases: [] }),
                name: 'Alpha', prestige: 20
            };
            const holder = holderOf(base)!;
            const contract = contractFor(base, 0, holder, ALL_ITEMS);
            const good = ALL_ITEMS.find(item => item.name === contract.steps[0].commodityName)!;
            base = storeItems(base, good.id, contract.steps[0].required + 2);
            Object.assign(made, { base, contractId: contract.id, holder, wanted: contract.steps[0].required, goodId: good.id });
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: at });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, {
                ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null,
                standings: { [holder]: TRUSTED }, quests: [contract]
            } as GameSession);
            shelf.bases.set(base.id, base);
        }
    });
    const alpha = () => shelf.bases.get(made.base!.id)!;
    const session = () => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };
    const holder = made.holder!;
    const rival = FACTIONS[holder].rivalId;
    const goldBefore = [...shelf.parties.values()][0].gold.gold;

    expect(await table.settle(/Enter Alpha/, 10_000)).toBe(true);
    expect(await table.press(/^Enter Alpha$/, 'enter')).toBe(true);
    await table.settle(/Show the base map/, 10_000);
    expect(await table.press(/Show your bases/, 'open the overview')).toBe(true);

    /* Who holds the land, and what the standing means. */
    expect(await table.settle(new RegExp(`land held by ${FACTIONS[holder].name}\\. The party is trusted with them`), 5_000)).toBe(true);

    /* Taken on, then delivered from the store. */
    expect(await table.press(/^Take on$/, 'take the contract on')).toBe(true);
    await waitFor(() => expect(session().quests?.find(one => one.id === made.contractId)?.status).toBe('active'));
    expect(await table.press(/^Deliver$/, 'deliver it')).toBe(true);
    await waitFor(() => expect(session().quests?.find(one => one.id === made.contractId)?.status).toBe('completed'));
    expect(alpha().goods?.items[made.goodId!]).toBe(2);
    await waitFor(() => expect([...shelf.parties.values()][0].gold.gold).toBeGreaterThan(goldBefore));
    expect(session().standings?.[holder]).toBe(TRUSTED + SUPPLY_STANDING);
    expect(session().standings?.[rival]).toBe(-SUPPLY_STANDING / 2);
    expect(made.wanted).toBeGreaterThan(0);
});
