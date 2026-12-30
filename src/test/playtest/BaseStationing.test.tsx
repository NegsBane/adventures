/**
 * Stationed members, through the real game session on its real (in-memory) saving, and then
 * through the whole game on screen.
 *
 * - **Leaving somebody at a base** takes them out of the party and off its map's line, and puts
 *   them on the base, standing where they were. They are not on the guild's bench.
 * - **The last of the party** cannot be left, and **a member on the guild's bench** has to
 *   rejoin first.
 * - **A roster change** does not move them, and **a reload** keeps them.
 * - **Taking them back** puts them in the party, unless it is full.
 * - **On screen** they stand on the base's map as a figure; walking up to them offers to speak
 *   to them, which shows their role and status and lets them rejoin.
 */

import { shelf, resetShelf } from './Storage';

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

import { turnFor } from '../../features/live-world/utils/Lands';
import { act, renderHook, waitFor, screen, fireEvent } from '@testing-library/react';
import { sitDown, wholeCatalogue } from './Harness';
import { useGameSession } from '../../features/game-map/hooks/useGameSession';
import { baseLocation } from '../../features/bases/utils/BaseLocation';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty, Party } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { baseMapId } from '../../features/bases/data/BaseMap';
import { stationsAt } from '../../features/bases/utils/Stationing';
import { Base } from '../../features/bases/types/Base';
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

/** A run with Wren, Bryn and Cass in the party, Alda on the guild's bench, and a base on the party's tile. */
const PEOPLE = (): Character[] => [person('hero', 'Wren'), person('bryn', 'Bryn'), person('cass', 'Cass'), person('alda', 'Alda')];

/** The run, put on the shelf as it stands: `aRun` empties it first, and `sitDown` does that itself. */
const fillRun = (people: Character[]): { tile: Position; party: Party; base: Base } => {
    const tile = foundingTile();
    people.forEach(one => shelf.characters.set(one.id, one));
    const party = createParty({ name: "Wren's Journey", memberIds: ['hero', 'bryn', 'cass'], reserveIds: ['alda'] });
    const world = createWorld({ seed: WORLD_SEED });
    const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile });
    shelf.parties.set(party.id, party);
    shelf.worlds.set(world.id, world);
    shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null,
        /* In the morning: at night whoever is stationed is by the fire, and not where they were left (`bases/utils/Posts.ts`). */
        roadTurn: turnFor(10, start.dayNumber, 0)
    });
    const base = createBase({
        partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: 0, bases: []
    });
    shelf.bases.set(base.id, base);
    return { tile, party, base };
};

const aRun = () => {
    resetShelf(wholeCatalogue());
    return fillRun(PEOPLE());
};

it('leaves members at a base and takes them back, by the rules, through roster changes and a reload', async () => {
    const { base } = aRun();
    const mapId = baseMapId(base.id);

    const open = async () => {
        const view = renderHook(() => useGameSession());
        await waitFor(() => expect(view.result.current.loading).toBe(false), { timeout: 10_000 });
        await waitFor(() => expect(view.result.current.bases).toHaveLength(1));
        return view;
    };
    let view = await open();
    act(() => view.result.current.enterLocation(baseLocation(base)));
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(base.id));
    await waitFor(() => expect(view.result.current.session!.mapInstances.find(one => one.id === mapId)
        ?.entities.filter(one => one.faction === 'party')).toHaveLength(3));
    const mapOf = () => view.result.current.session!.mapInstances.find(one => one.id === mapId)!;
    const brynWasAt = mapOf().entities.find(one => one.characterId === 'bryn')!.position;

    /* Bryn stays: out of the party, off the map's line, on the base where he stood, not on the bench. */
    let said = '';
    act(() => { said = view.result.current.stationAtBase('bryn'); });
    expect(said).toBe(`Bryn stays at ${base.name}.`);
    await waitFor(() => expect(view.result.current.members.map(one => one.id)).toEqual(['hero', 'cass']));
    expect(view.result.current.reserveMembers.map(one => one.id)).toEqual(['alda']);
    expect(stationsAt(shelf.bases.get(base.id)!)).toEqual([
        { characterId: 'bryn', since: view.result.current.session!.dayNumber, at: brynWasAt, role: null }
    ]);
    expect(shelf.parties.get(view.result.current.party!.id)!.memberIds).toEqual(['hero', 'cass']);
    await waitFor(() => expect(mapOf().entities.some(one => one.characterId === 'bryn')).toBe(false));
    expect(view.result.current.stationedHere.map(one => [one.character.id, one.at])).toEqual([['bryn', brynWasAt]]);
    expect(view.result.current.stationedMembers.map(one => one.id)).toEqual(['bryn']);

    /* Alda is on the guild's bench: she has to rejoin at a guild first. */
    act(() => { said = view.result.current.stationAtBase('alda'); });
    expect(said).toMatch(/on the guild's bench/);

    /* A roster change does not move Bryn: Cass goes to the bench, and Bryn is still here. */
    act(() => view.result.current.benchPartyMember('cass'));
    await waitFor(() => expect(view.result.current.members.map(one => one.id)).toEqual(['hero']));
    expect(view.result.current.stationedHere.map(one => one.character.id)).toEqual(['bryn']);
    expect(stationsAt(shelf.bases.get(base.id)!).map(one => one.characterId)).toEqual(['bryn']);

    /* Wren is the last of the party now, and cannot be left. */
    act(() => { said = view.result.current.stationAtBase('hero'); });
    expect(said).toMatch(/last of the party/);
    expect(view.result.current.members.map(one => one.id)).toEqual(['hero']);

    /* A reload keeps Bryn where he is. */
    await pause(400);
    view.unmount();
    view = await open();
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(base.id));
    expect(view.result.current.stationedHere.map(one => [one.character.id, one.at])).toEqual([['bryn', brynWasAt]]);
    expect(view.result.current.members.map(one => one.id)).toEqual(['hero']);

    /* And he rejoins: back in the party and on the map's line, and off the base. */
    act(() => { said = view.result.current.rejoinFromBase('bryn'); });
    expect(said).toBe('Bryn rejoins the party.');
    await waitFor(() => expect(view.result.current.members.map(one => one.id)).toEqual(['hero', 'bryn']));
    expect(stationsAt(shelf.bases.get(base.id)!)).toEqual([]);
    await waitFor(() => expect(mapOf().entities.some(one => one.characterId === 'bryn' && one.faction === 'party')).toBe(true));
    act(() => { said = view.result.current.rejoinFromBase('bryn'); });
    expect(said).toMatch(/not stationed here/);
    view.unmount();
});

it('takes nobody back into a full party', async () => {
    const { base } = aRun();
    const extra = ['e1', 'e2', 'e3', 'e4'].map((id, i) => person(id, `Extra ${i + 1}`));
    extra.forEach(one => shelf.characters.set(one.id, one));
    const stored = [...shelf.parties.values()][0];
    shelf.parties.set(stored.id, { ...stored, memberIds: [...stored.memberIds, 'e1', 'e2', 'e3'], marchingOrder: [...stored.marchingOrder, 'e1', 'e2', 'e3'] });

    const view = renderHook(() => useGameSession());
    await waitFor(() => expect(view.result.current.loading).toBe(false), { timeout: 10_000 });
    await waitFor(() => expect(view.result.current.bases).toHaveLength(1));
    act(() => view.result.current.enterLocation(baseLocation(base)));
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(base.id));
    expect(view.result.current.members).toHaveLength(6);

    let said = '';
    act(() => { said = view.result.current.stationAtBase('bryn'); });
    await waitFor(() => expect(view.result.current.members).toHaveLength(5));
    /* A sixth joins on the road, and Bryn cannot come back until somebody else stays. */
    await act(async () => { await view.result.current.recruitCompanion(extra[3]); });
    await waitFor(() => expect(view.result.current.members).toHaveLength(6));
    act(() => { said = view.result.current.rejoinFromBase('bryn'); });
    expect(said).toMatch(/party is full/);
    expect(view.result.current.stationedHere.map(one => one.character.id)).toEqual(['bryn']);
    view.unmount();
});

it('on screen: leaves Bryn from the People panel, shows him standing there, and takes him back by walking up to him', async () => {
    const made: { base?: Base } = {};
    const table = await sitDown({ characters: PEOPLE(), prepare: () => { made.base = fillRun([]).base; } });
    const base = made.base!;
    await table.settle(new RegExp(`Enter ${base.name}`), 10_000);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter the base')).toBe(true);
    await table.settle(/👥 People/, 10_000);

    /* Everybody in the party can be left but the last; the bench is not offered here at all. */
    expect(await table.press(/👥 People/, 'open the people')).toBe(true);
    await table.settle(/With the party/, 5_000);
    expect(table.shows(/Alda/)).toBe(false);
    const leaveButtons = () => screen.getAllByRole('button', { name: 'Leave here' }) as HTMLButtonElement[];
    expect(leaveButtons()).toHaveLength(3);
    act(() => { leaveButtons()[1].click(); });
    await table.settle(new RegExp(`Bryn stays at ${base.name}`), 5_000);
    expect(table.shows(/Stationed here/)).toBe(true);
    expect(table.shows(/Role: none/)).toBe(true);

    /* A role, chosen there: a Quartermaster needs a storehouse this base has not got; a Builder needs nothing. */
    const roleOf = () => screen.getByLabelText("Bryn's role") as HTMLSelectElement;
    expect([...roleOf().options].find(one => one.value === 'quartermaster')?.disabled).toBe(true);
    act(() => { fireEvent.change(roleOf(), { target: { value: 'builder' } }); });
    await table.settle(new RegExp(`Bryn is now one of ${base.name}'s builders`), 5_000);
    expect(table.shows(/Role: builder/)).toBe(true);
    expect(await table.press(/^Close$/, 'close the people', 2_000)).toBe(true);
    await pause(300);

    /* He stands on the map, named on his cell, beside the leader: so there is somebody to speak to. */
    await waitFor(() => expect(screen.getAllByLabelText('Bryn, stationed here').length).toBeGreaterThan(0));
    await table.settle(/Speak to Bryn, stationed here/, 5_000);
    expect(await table.press(/Speak to Bryn, stationed here/, 'walk up to Bryn')).toBe(true);
    await table.settle(/Rejoin the party/, 5_000);
    expect(table.shows(/Role: builder/)).toBe(true);
    expect(table.shows(/Whole/)).toBe(true);
    expect(await table.press(/Rejoin the party/, 'take Bryn back')).toBe(true);
    await pause(500);
    expect(stationsAt(shelf.bases.get(base.id)!)).toEqual([]);
    const party = [...shelf.parties.values()][0];
    expect(party.memberIds).toEqual(['hero', 'cass', 'bryn']);
    expect(table.log().join(' ')).toMatch(/Bryn rejoins the party/);
});
