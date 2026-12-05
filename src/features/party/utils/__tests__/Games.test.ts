/**
 * More than one game at a time.
 *
 * A party **is** a save — it has one session, that session names one world, and the world is
 * seeded from the party's own id — so most of what multiple saves needed already existed and
 * had never been said out loud. What did not exist was the one thing these tests are mostly
 * about: with two runs in storage, **the characters bled between them**.
 *
 * `fake-indexeddb` rather than a mock, for the reason `SpellStorage.test.ts` gives: the whole
 * question is whether a record written in one session comes back in the next, and a mocked
 * store removes one of the things being joined.
 */

import 'fake-indexeddb/auto';

import { PartyStorage } from '../PartyStorage';
import { SessionStorage } from '../../../game-map/utils/SessionStorage';
import { WorldStorage } from '../../../world/utils/WorldStorage';
import { CharacterStorage } from '../../../character-builder/utils/CharacterStorage';
import { createSoloParty } from '../../types/Party';
import { createWorld } from '../../../world/utils/ChunkGeneration';
import { buildStarterSession } from '../../../game-map/data/StarterMaps';
import { hashSeed } from '../../../../shared/utils/Rng';
import {
    listGames, switchTo, deleteGame, renameGame, belongingTo, belongsTo, canFound
} from '../Games';
import { Character } from '../../../character-builder/types/Character';
/**
 * Emptied through each store's own front door rather than by deleting the database.
 *
 * These four share the `AdventuresDB` connection, and `createEntityStore` memoises its
 * handle in a closure — so `deleteDatabase` would block on handles nothing can reach to
 * close. Clearing the contents asks the same question of the same code the game uses, which
 * is what these tests are for anyway.
 */
const wipe = async (): Promise<void> => {
    await PartyStorage.clearAll();
    await SessionStorage.clearAll();
    await WorldStorage.clearAll();

    const characters = await CharacterStorage.getAllCharacters();
    await Promise.all(characters.map(one => CharacterStorage.deleteCharacter(one.id)));
};

beforeEach(wipe);
afterAll(wipe);

/** Somebody the Character Builder could have made. */
const somebody = (id: string, name: string): Character => ({
    id, name, controlType: 'user', level: 1,
    attributes: {
        strength: 10, dexterity: 10, constitution: 10,
        intuition: 10, knowledge: 10, charisma: 10
    },
    skills: {}, currentHealth: 10, maxHealth: 10,
    race: { id: 'human', name: 'Human', description: '', attributeModifiers: {}, size: 'medium', speed: 5 },
    characterClass: {
        id: 'c', name: 'C', description: '',
        primaryAttribute: 'strength', startingEquipment: [], hitDieType: 8
    },
    profession: { id: 'p', name: 'P', description: '', startingEquipment: [], startingGold: 0 },
    background: { id: 'b', name: 'B', description: '' },
    avatar: { id: 'a', name: 'A', imageData: '', category: 'other' },
    equipment: {}, inventory: { capacity: 100, items: [] },
    experience: 0, nextLevelExperience: 100,
    createdAt: new Date(), updatedAt: new Date()
} as unknown as Character);

/** Found a game the way `startNewGame` does, so the test exercises the real shape. */
const found = async (founderId: string, name: string) => {
    const party = { ...createSoloParty(founderId, name) };
    await PartyStorage.saveParty(party);

    const world = createWorld({ seed: hashSeed(party.id) });
    await WorldStorage.saveWorld(world);

    await SessionStorage.saveSession(buildStarterSession({
        partyId: party.id,
        seed: hashSeed(party.id),
        memberIds: party.memberIds,
        worldId: world.id,
        worldPosition: world.origin
    }));

    return { party, world };
};

describe('a party is a save', () => {
    it('lists nothing when there is nothing', async () => {
        expect(await listGames()).toEqual([]);
    });

    it('gives every game its own world', async () => {
        await CharacterStorage.saveCharacter(somebody('one', 'Ada'));
        await CharacterStorage.saveCharacter(somebody('two', 'Bel'));

        const first = await found('one', 'The First Road');
        const second = await found('two', 'The Long Way');

        const games = await listGames();
        expect(games).toHaveLength(2);

        const worlds = games.map(game => game.world?.id);
        expect(new Set(worlds).size).toBe(2);

        /* And different seeds, or the two runs are the same place twice. */
        const seeds = games.map(game => game.world?.seed);
        expect(new Set(seeds).size).toBe(2);
        expect(first.world.seed).not.toBe(second.world.seed);
    });

    it('puts the most recently played first', async () => {
        await CharacterStorage.saveCharacter(somebody('one', 'Ada'));
        await CharacterStorage.saveCharacter(somebody('two', 'Bel'));

        const first = await found('one', 'The First Road');
        await found('two', 'The Long Way');

        expect((await listGames())[0].party.name).toBe('The Long Way');

        await switchTo(first.party);
        expect((await listGames())[0].party.name).toBe('The First Road');
    });

    it('says enough about each to tell them apart', async () => {
        await CharacterStorage.saveCharacter(somebody('one', 'Ada'));
        await found('one', 'The First Road');

        const [game] = await listGames();
        expect(game.members.map(one => one.name)).toEqual(['Ada']);
        expect(game.where).not.toBe('');
        expect(game.world).not.toBeNull();
    });

    it('renames one without touching the other', async () => {
        await CharacterStorage.saveCharacter(somebody('one', 'Ada'));
        await CharacterStorage.saveCharacter(somebody('two', 'Bel'));

        const first = await found('one', 'The First Road');
        await found('two', 'The Long Way');

        await renameGame(first.party, 'A Better Name');

        const names = (await listGames()).map(game => game.party.name).sort();
        expect(names).toEqual(['A Better Name', 'The Long Way']);
    });
});

describe('deleting a game', () => {
    it('takes its world and its session with it', async () => {
        await CharacterStorage.saveCharacter(somebody('one', 'Ada'));
        await CharacterStorage.saveCharacter(somebody('two', 'Bel'));

        await found('one', 'The First Road');
        const second = await found('two', 'The Long Way');

        const [doomed] = (await listGames()).filter(game => game.party.id === second.party.id);
        await deleteGame(doomed);

        expect(await listGames()).toHaveLength(1);
        expect(await WorldStorage.getWorldById(second.world.id)).toBeNull();
        expect(await SessionStorage.getSessionForParty(second.party.id)).toBeNull();
    });

    /**
     * And the people who only existed in it.
     *
     * A companion found in a street belongs to the run that found them. Leaving them behind
     * would put a stranger in the character list of every other game.
     */
    it('takes the companions that belonged to it', async () => {
        await CharacterStorage.saveCharacter(somebody('one', 'Ada'));
        const first = await found('one', 'The First Road');

        await CharacterStorage.saveCharacter(
            belongingTo(somebody('friend', 'Cass'), first.party.id));

        /* A character from the Character Builder, which belongs to nobody. */
        await CharacterStorage.saveCharacter(somebody('library', 'Dov'));

        const [game] = await listGames();
        await deleteGame(game);

        const left = (await CharacterStorage.getAllCharacters()).map(one => one.name).sort();
        expect(left).toEqual(['Ada', 'Dov']);
    });
});

describe('who may found a game', () => {
    it('offers the library and nobody who is already out', async () => {
        const ada = somebody('one', 'Ada');
        const dov = somebody('library', 'Dov');
        await CharacterStorage.saveCharacter(ada);
        await CharacterStorage.saveCharacter(dov);

        const first = await found('one', 'The First Road');

        const offered = canFound(
            await CharacterStorage.getAllCharacters(), [first.party]);

        expect(offered.map(one => one.name)).toEqual(['Dov']);
    });

    /**
     * The fault that multiple saves actually created.
     *
     * Without the stamp, a companion found in game one was offered as the **founder** of
     * game two — which would have put one person in two parties at once.
     */
    it('never offers a companion who belongs to a run', async () => {
        await CharacterStorage.saveCharacter(somebody('one', 'Ada'));
        const first = await found('one', 'The First Road');

        const cass = belongingTo(somebody('friend', 'Cass'), first.party.id);
        await CharacterStorage.saveCharacter(cass);

        expect(belongsTo(cass)).toBe(first.party.id);

        const offered = canFound(
            await CharacterStorage.getAllCharacters(), [first.party]);

        expect(offered.map(one => one.name)).toEqual([]);
    });

    /** A character made in the builder belongs to nobody, which is the safe reading. */
    it('treats an unstamped character as the library', () => {
        expect(belongsTo(somebody('x', 'X'))).toBeUndefined();
        expect(canFound([somebody('x', 'X')], []).map(one => one.name)).toEqual(['X']);
    });

    /** And never offers a monster, whatever else is true of it. */
    it('never offers a monster', () => {
        const beast = { ...somebody('m', 'Beast'), controlType: 'monster' } as Character;
        expect(canFound([beast], [])).toEqual([]);
    });

    /** The fallen are in the hall of fame, and nowhere else — even once their game is gone. */
    it('never offers anybody in the hall of fame', () => {
        const offered = canFound([somebody('x', 'Xan'), somebody('y', 'Yew')], [], ['x']);
        expect(offered.map(one => one.name)).toEqual(['Yew']);
    });
});
