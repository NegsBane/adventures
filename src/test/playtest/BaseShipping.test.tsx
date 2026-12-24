/**
 * Ports and shipping, played on screen.
 *
 * Two coastal bases, Alpha and Beta, each with a dock, and a coastal cog the party owns. From
 * inside Alpha: a shipping route to Beta set in the overview, by ship; the cog given to it,
 * gone from the party; and the route saying how long the way out takes by water.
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
import { createBase } from '../../features/bases/utils/Founding';
import { setTile } from '../../features/bases/utils/BaseTiles';
import { storeItems } from '../../features/bases/utils/Goods';
import { waterway } from '../../features/bases/utils/Shipping';
import { Biome } from '../../features/world/types/Biome';
import { ALL_ITEMS } from '../../features/items/data';
import { Base, BaseTile } from '../../features/bases/types/Base';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;


const person = (id: string, name: string): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return { ...made, id };
};


const dock: BaseTile = { state: 'built', built: 'dock', recipe: 'dock', variant: 'wood' };
const SALT = ALL_ITEMS.find(item => item.name === 'Stone')!.id;

it('sets a shipping route between two ports and gives it the party’s boat', async () => {
    const manager = createChunkManager(WORLD_SEED);
    const coastal: Position[] = [];
    for (let y = -60; y <= 60 && coastal.length < 400; y += 2) for (let x = -60; x <= 60; x += 2) {
        const at = { x, y };
        if (!manager.isPassable(at) || manager.locationAt(at)) continue;
        if ([-1, 0, 1].some(dy => [-1, 0, 1].some(dx => manager.biomeAt({ x: x + dx, y: y + dy }) === Biome.Ocean))) coastal.push(at);
    }
    const made: { alpha?: Base; beta?: Base } = {};
    const found = (partyId: string, at: Position, bases: Base[]) =>
        createBase({ partyId, position: at, biome: manager.biomeAt(at), worldSeed: WORLD_SEED, day: 0, bases });
    /* Two coastal tiles on the same water, some way apart. */
    const alphaAt = coastal[0];
    const betaAt = coastal.slice(1).find(at => Math.max(Math.abs(at.x - alphaAt.x), Math.abs(at.y - alphaAt.y)) >= 10
        && waterway(found('p', alphaAt, []), found('p', at, [])) !== null)!;
    expect(betaAt).toBeDefined();
    const table = await sitDown({
        characters: [person('hero', 'Wren')],
        prepare: () => {
            const party = { ...createParty({ name: "Wren's Journey", memberIds: ['hero'] }), conveyances: ['coastal_cog'] };
            const world = createWorld({ seed: WORLD_SEED });
            let alpha = found(party.id, alphaAt, []);
            alpha = storeItems(setTile(alpha, 0, { x: 3, y: 3 }, dock), SALT, 50);
            made.alpha = { ...alpha, name: 'Alpha' };
            made.beta = { ...setTile(found(party.id, betaAt, [made.alpha]), 0, { x: 3, y: 3 }, dock), name: 'Beta' };
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: alphaAt });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
            shelf.bases.set(made.alpha.id, made.alpha);
            shelf.bases.set(made.beta.id, made.beta);
        }
    });
    const alpha = () => shelf.bases.get(made.alpha!.id)!;
    const party = () => [...shelf.parties.values()][0];

    expect(await table.settle(/Enter Alpha/, 30_000)).toBe(true);
    expect(await table.press(/Enter Alpha/, 'enter')).toBe(true);
    await table.settle(/Show the base map/, 10_000);

    /* ---- A route by ship ---- */
    expect(await table.press(/Show your bases/, 'open the overview')).toBe(true);
    expect(await table.settle(/Routes/, 5_000)).toBe(true);
    expect(table.shows(/a port/)).toBe(true);
    act(() => { fireEvent.change(screen.getByLabelText('Where couriers from Alpha carry to'), { target: { value: made.beta!.id } }); });
    act(() => { fireEvent.change(screen.getByLabelText('What couriers from Alpha carry'), { target: { value: SALT } }); });
    act(() => { fireEvent.change(screen.getByLabelText('Carried by'), { target: { value: 'ship' } }); });
    act(() => { fireEvent.change(screen.getByLabelText('How many to keep here'), { target: { value: '10' } }); });
    expect(await table.press(/^Add to route$/, 'add the route')).toBe(true);
    await waitFor(() => expect(alpha().routes?.[0]).toMatchObject({ toBaseId: made.beta!.id, by: 'ship', goods: [{ itemId: SALT, keep: 10 }] }));
    expect(await table.settle(/Ships will carry Stone from Alpha to Beta/, 5_000)).toBe(true);
    expect(table.shows(/To Beta, by ship/)).toBe(true);

    /* ---- The cog given to it ---- */
    expect(await table.press(/^Give the boat$/, 'give the cog')).toBe(true);
    await waitFor(() => expect(alpha().vehicles).toEqual([expect.objectContaining({ conveyanceId: 'coastal_cog', task: 'shipping', routeId: alpha().routes![0].id })]));
    await waitFor(() => expect(party().conveyances ?? []).not.toContain('coastal_cog'));
    expect(await table.settle(/Coastal cog, \d+ days? each way/, 5_000)).toBe(true);
    expect(table.shows(/Sailing to Beta/)).toBe(true);
});
