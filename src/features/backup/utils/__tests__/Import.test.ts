/**
 * There and back: what a backup holds, and what bringing it back does to what is here.
 *
 * Over real stores (`fake-indexeddb`), for the reason `Games.test.ts` gives. The two things asked of
 * every case are that a game arrives whole, with no id in it that leads nowhere or into another game,
 * and that what was here is as it was unless the player said otherwise.
 */

import 'fake-indexeddb/auto';
import { giveBrowserParts } from '../../../../test/browserParts';

import { makeCharacter } from '../../../../test/characterFactory';
import { Character } from '../../../character-builder/types/Character';
import { AVATARS } from '../../../character-builder/data/Avatars';
import { CharacterStorage } from '../../../character-builder/utils/CharacterStorage';
import { BaseStorage } from '../../../bases/utils/BaseStorage';
import { buildStarterSession } from '../../../game-map/data/StarterMaps';
import { SessionStorage } from '../../../game-map/utils/SessionStorage';
import { figureSexOf } from '../../../sprites/utils/Figures';
import { deleteGame, listGames } from '../../../party/utils/Games';
import { createWorld } from '../../../world/utils/ChunkGeneration';
import { openDatabase } from '../../../../shared/utils/StorageSchema';
import { BackupError, checksumOf, emptyShelf, Shelf, Stored, unpack, writeDocument } from '../Format';
import { backUpEverything, backUpGame, slugOf } from '../Export';
import { gatherGame, wordsIn } from '../Gather';
import { bringBack, Choice, openBackup, renamer } from '../Import';
import { readShelf, writeShelf } from '../Vault';

giveBrowserParts();
/* No server to ask for the catalogue here: the shipped list, without a word about it. */
jest.mock('../../../../shared/utils/Assets', () => ({ loadCatalogue: async (_file: string, shipped: () => unknown[]) => shipped() }));

const PARTY = 'party_1790000000000_abcdefghi';
const HERO = 'char_1790000000000_heroheroh';
const FRIEND = 'char_1790000000001_friendfri';
const WOLF = 'char_1790000000002_wolfwolfw';
const RESTING = 'char_1790000000003_restrestr';
const BASE = `base_${PARTY}_12_-4`;
const day = (text: string) => new Date(`2026-12-${text}T08:30:15.250Z`);

const portrait = AVATARS[0];
const somebody = (id: string, name: string, more: object = {}): Stored =>
    ({ ...makeCharacter({ id, name }), avatar: portrait, createdAt: day('01'), updatedAt: day('30'), ...more }) as unknown as Stored;

/** A game with something in every place that names somebody. */
const richGame = (): Shelf => {
    const world = { ...createWorld({ seed: 77 }), createdAt: day('01'), updatedAt: day('30'), discoveredLocationIds: ['loc_city_0_0'] };
    const session = buildStarterSession({ partyId: PARTY, seed: 77, memberIds: [HERO, FRIEND], worldId: world.id, worldPosition: { x: 12, y: -4 } });
    const map = session.mapInstances[0];
    return {
        ...emptyShelf(),
        parties: [{
            id: PARTY, name: 'Wren’s Journey', memberIds: [HERO, FRIEND], reserveIds: [], marchingOrder: [FRIEND, HERO],
            gold: { gold: 3, silver: 2, copper: 1 }, crest: { colour: '#a83a2a', secondary: '#f2e6c8' }, seed: 9, createdAt: day('01'), updatedAt: day('30')
        }],
        sessions: [{
            ...session, createdAt: day('01'), updatedAt: day('30'), dayNumber: 11.5,
            currentLocationId: BASE, currentLocation: { id: BASE, name: 'Hills Camp', kind: 'base', seed: 5, difficulty: 1 },
            captains: { [WOLF]: 'quarter:1' }, defeated: ['char_1789999999999_deadlongg'],
            mapInstances: [{
                ...map, id: `${BASE}_L0`, locationId: BASE,
                entities: [
                    { id: `entity_${HERO}`, characterId: HERO, position: { x: 1, y: 1 }, roomInstanceId: 'r0', faction: 'party' },
                    { id: `entity_${WOLF}`, characterId: WOLF, position: { x: 4, y: 1 }, roomInstanceId: 'r0', faction: 'hostile' }
                ],
                glows: [{ entityId: `entity_${HERO}`, radius: 3, rounds: 9 }]
            }],
            currentMapInstanceId: `${BASE}_L0`
        } as unknown as Stored],
        worlds: [world as unknown as Stored],
        bases: [{
            id: BASE, partyId: PARTY, name: 'Hills Camp', position: { x: 12, y: -4 }, biome: 'hills', seed: 5, foundedDay: 3,
            stationed: [{ characterId: RESTING, since: 4, at: { x: 2, y: 2 } }], dens: { '1:0,0': { type: 'den', state: 'held', monsters: [WOLF] } },
            towerLoans: { [RESTING]: 'crafted_195_4242' }, goods: { items: { relic_loc_dungeon_3_4: 1 }, loads: {} },
            layers: [{ depth: 0, underground: false, chunks: { '0,0': { generatorVersion: 1, discovered: true, tiles: { '10,2': { state: 'built' }, '2,10': { state: 'cleared' } } } } }],
            createdAt: day('02'), updatedAt: day('30')
        }],
        characters: [
            somebody(HERO, 'Wren', { equipment: { main_hand: 'crafted_195_4242' }, inventory: { capacity: 90, items: [{ itemId: '161', quantity: 2 }] } }),
            somebody(FRIEND, 'Bryn', { partyId: PARTY, controlType: 'ai' }),
            somebody(RESTING, 'Osk', { partyId: PARTY, controlType: 'ai' }),
            somebody(WOLF, 'Dire Wolf', { controlType: 'monster' })
        ],
        items: [
            { id: 'crafted_195_4242', name: 'Wren’s Brand', weight: 3, category: 'Weapon', damage: '1d8', createdAt: day('05'), updatedAt: day('05') },
            { id: 'relic_loc_dungeon_3_4', name: 'Warm stone', weight: 2, category: 'Trade Goods', createdAt: day('06'), updatedAt: day('06') }
        ],
        scores: []
    };
};

const nothingLeft = (): Promise<void> => writeShelf({ clear: true, put: emptyShelf(), settings: {} });
const stock = (shelf: Shelf): Promise<void> => writeShelf({ put: shelf });
const asFile = (blob: Blob, name = 'backup.json.gz'): File => new File([blob], name);
/** Sorted, since a store hands its records back by id. */
const inOrder = (shelf: Shelf): Shelf =>
    Object.fromEntries(Object.entries(shelf).map(([name, records]) => [name, [...records].sort((a, b) => (a.id < b.id ? -1 : 1))])) as Shelf;
const troubleOf = async (work: Promise<unknown>): Promise<string> => work.then(() => 'none', (error: BackupError) => error.trouble);

/** Every id a game names that should be a record of its own is one, and is nobody else's. */
const expectWhole = (shelf: Shelf, partyId: string): void => {
    const game = gatherGame(shelf, partyId)!;
    const people = new Set(game.characters.map(one => one.id));
    const party = game.party as unknown as { memberIds: string[]; marchingOrder: string[] };
    expect([...party.memberIds].sort()).toEqual([...party.marchingOrder].sort());
    expect(game.sessions).toHaveLength(1);
    expect(game.worlds).toHaveLength(1);
    [...wordsIn([game.party, game.sessions, game.bases, game.characters])].forEach(word => {
        const [character] = /char_\d+_[a-z0-9]+/.exec(word) ?? [];
        /* The dead are only counted. */
        if (character && !character.endsWith('deadlongg')) expect(people).toContain(character);
        const [owner] = /party_\d+_[a-z0-9]+/.exec(word) ?? [];
        if (owner) expect(owner).toBe(partyId);
        if (/^(crafted_|relic_)/.test(word)) expect(shelf.items.map(one => one.id)).toContain(word);
    });
};

beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem('adventures_race_modifier_migration_v1', 'true');
    window.localStorage.setItem('adventures_shield_merge_v1', 'done');
    await nothingLeft();
});

describe('a backup of everything', () => {
    it('brings all of it back onto an empty computer, dates as dates', async () => {
        const before = { ...richGame(), scores: [{
            id: PARTY, partyName: 'Wren’s Journey', fellAt: 'on the road', endedAt: day('29'),
            hero: { id: HERO, name: 'Wren', level: 1, race: { id: 'human', name: 'Human' }, characterClass: { id: 'fighter', name: 'Fighter' }, avatar: portrait },
            stats: { daysSurvived: 12, monstersSlain: 3, purse: { gold: 1, silver: 0, copper: 0 } }
        }] as unknown as Stored[] };
        await stock(before);
        window.localStorage.setItem('adventures.theme', '"dark"');
        const file = await backUpEverything();
        expect(file.name).toMatch(/^adventures-backup-\d{4}-\d\d-\d\d-\d{4}\.json\.gz$/);

        await nothingLeft();
        expect(await listGames()).toEqual([]);
        const opened = await openBackup(asFile(file.blob));
        expect(opened.games).toMatchObject([{ name: 'Wren’s Journey', day: 12, where: 'Hills Camp', members: ['Bryn', 'Wren'], here: false, lost: 0 }]);
        await bringBack(opened, 'everything');

        expect(inOrder(await readShelf())).toEqual(inOrder(before));
        expect(window.localStorage.getItem('adventures.theme')).toBe('"dark"');
        const [party] = (await readShelf()).parties;
        expect(party.createdAt).toBeInstanceOf(Date);
        /* And the game itself reads it. */
        expect(await listGames()).toMatchObject([{ day: 12, where: 'Hills Camp' }]);
        expect((await BaseStorage.getBasesForParty(PARTY))[0].layers?.[0].chunks['0,0'].tiles?.['10,2']).toEqual({ state: 'built' });
    });

    it('put in the place of everything here, leaves nothing of what was', async () => {
        await stock(richGame());
        const file = await backUpEverything();
        await nothingLeft();
        await stock({
            ...emptyShelf(), characters: [somebody('char_other', 'Una')],
            items: [{ id: 'crafted_1_1', name: 'Una’s knife', weight: 1, category: 'Weapon' }]
        });
        window.localStorage.setItem('adventures.range.shown', 'true');
        /* An older build kept its characters here, and they are brought in on every start. */
        window.localStorage.setItem('adventures_characters', JSON.stringify([somebody('char_older', 'Older')]));

        await bringBack(await openBackup(asFile(file.blob)), 'everything');
        const here = await readShelf();
        expect(here.characters.map(one => one.name).sort()).toEqual(['Bryn', 'Dire Wolf', 'Osk', 'Wren']);
        expect(here.items.map(one => one.id).sort()).toEqual(['crafted_195_4242', 'relic_loc_dungeon_3_4']);
        expect(window.localStorage.getItem('adventures.range.shown')).toBeNull();
        expect(window.localStorage.getItem('adventures_characters')).toBeNull();
        expect(window.localStorage.getItem('adventures_shield_merge_v1')).toBe('done');
    });

    it('added beside what is here, adds the games and whoever is missing, and touches nothing', async () => {
        await stock({ ...richGame(), characters: [...richGame().characters, somebody('char_library', 'Mera')] });
        const file = await backUpEverything();
        await nothingLeft();
        const una = somebody('char_other', 'Una');
        await stock({ ...emptyShelf(), characters: [una, somebody('char_library', 'Mera, older')] });
        window.localStorage.setItem('adventures.theme', '"light"');

        const opened = await openBackup(asFile(file.blob));
        expect(opened.others).toBe(1);
        await bringBack(opened, {});
        const here = await readShelf();
        expect(here.characters).toContainEqual(una);
        expect(here.characters.find(one => one.id === 'char_library')?.name).toBe('Mera, older');
        expect(window.localStorage.getItem('adventures.theme')).toBe('"light"');
        expectWhole(here, PARTY);
    });
});

describe('a backup of one game', () => {
    it('holds the game and nothing of the others, and comes back whole after it was deleted', async () => {
        const rich = richGame();
        await stock({ ...rich, characters: [...rich.characters, somebody('char_other', 'Una')] });
        await stock({ ...emptyShelf(), items: [{ id: 'crafted_7_7', name: 'Somebody else’s', weight: 1, category: 'Weapon' }] });
        const before = gatherGame(await readShelf(), PARTY);
        const file = await backUpGame(PARTY);
        expect(file.name).toMatch(/^adventures-wrens-journey-\d{4}-\d\d-\d\d-\d{4}\.json\.gz$/);
        const text = await unpack(new Uint8Array(await file.blob.arrayBuffer()));
        expect(text).not.toContain('Una');
        expect(text).not.toContain('Somebody else’s');

        await deleteGame((await listGames())[0]);
        await bringBack(await openBackup(asFile(file.blob)), {});
        /* Wren went back to the library when the game was deleted, just as she was: she is not made twice. */
        const here = await readShelf();
        expect(here.characters.filter(one => one.name === 'Wren')).toHaveLength(1);
        expect(gatherGame(here, PARTY)).toEqual(before);
    });

    it('beside the same game, gets ids of its own everywhere, and leaves the other as it was', async () => {
        await stock(richGame());
        const before = await readShelf();
        const file = await backUpGame(PARTY);
        const opened = await openBackup(asFile(file.blob));
        expect(opened.games[0].here).toBe(true);
        const plan = await bringBack(opened, { [PARTY]: 'add' });
        const [{ partyId, name }] = plan.games;
        expect(partyId).not.toBe(PARTY);
        expect(name).toBe('Wren’s Journey (restored)');

        const after = await readShelf();
        Object.entries(before).forEach(([shelf, records]) => records.forEach(one => expect(after[shelf as keyof Shelf]).toContainEqual(one)));
        expect(after.characters).toHaveLength(8);
        expectWhole(after, PARTY);
        expectWhole(after, partyId);

        const copy = gatherGame(after, partyId)!;
        const [base] = copy.bases;
        expect(base.id).toBe(`base_${partyId}_12_-4`);
        const session = copy.sessions[0] as unknown as { currentMapInstanceId: string; mapInstances: Array<{ id: string; entities: Array<{ id: string; characterId: string }> }> };
        expect(session.mapInstances[0].id).toBe(`${base.id}_L0`);
        expect(session.currentMapInstanceId).toBe(session.mapInstances[0].id);
        session.mapInstances[0].entities.forEach(one => expect(one.id).toBe(`entity_${one.characterId}`));
        /* The same thing of the same make is one thing; a base's tiles are where they were. */
        expect(after.items).toHaveLength(2);
        expect(base.layers).toEqual(before.bases[0].layers);
        /* Nobody is drawn as somebody else for having a new id. */
        const wren = copy.characters.find(one => one.name === 'Wren') as unknown as Character;
        expect(figureSexOf(wren)).toBe(figureSexOf({ id: HERO }));
    });

    it('in the place of the same game, takes away what was only in that one', async () => {
        await stock(richGame());
        const before = await readShelf();
        const file = await backUpGame(PARTY);
        /* Played on: somebody joined, something was made, and Wren grew. */
        const wren = before.characters.find(one => one.id === HERO)!;
        await stock({
            ...emptyShelf(), characters: [{ ...wren, level: 9 }, somebody('char_1790000000009_latelatel', 'Late', { partyId: PARTY })],
            parties: [{ ...before.parties[0], memberIds: [HERO, FRIEND, 'char_1790000000009_latelatel'], marchingOrder: [HERO, FRIEND, 'char_1790000000009_latelatel'] }]
        });
        await bringBack(await openBackup(asFile(file.blob)), { [PARTY]: 'replace' });
        expect(inOrder(await readShelf())).toEqual(inOrder(before));
    });

    it('does not share a person with another game here, and keeps a changed one apart', async () => {
        await stock(richGame());
        const file = await backUpGame(PARTY);
        await deleteGame((await listGames())[0]);
        /* Wren, from the library, set out again with somebody else's party. */
        await stock({ ...emptyShelf(), parties: [{ ...richGame().parties[0], id: 'party_1790000000005_secondsec', memberIds: [HERO], marchingOrder: [HERO] }] });
        await bringBack(await openBackup(asFile(file.blob)), {});
        const here = await readShelf();
        expect(here.characters.filter(one => one.name === 'Wren')).toHaveLength(2);
        expectWhole(here, PARTY);
        expect((gatherGame(here, 'party_1790000000005_secondsec')!.party.memberIds)).toEqual([HERO]);
    });

    it('keeps two different things of one id apart, but a relic goes by its place', async () => {
        await stock(richGame());
        const file = await backUpGame(PARTY);
        await deleteGame((await listGames())[0]);
        await stock({ ...emptyShelf(), items: [
            { id: 'crafted_195_4242', name: 'Another brand', weight: 3, category: 'Weapon' },
            { id: 'relic_loc_dungeon_3_4', name: 'Cold stone', weight: 2, category: 'Trade Goods' }
        ] });
        await bringBack(await openBackup(asFile(file.blob)), {});
        const here = await readShelf();
        const held = gatherGame(here, PARTY)!.characters.find(one => one.name === 'Wren') as unknown as Character;
        expect(here.items.find(one => one.id === held.equipment.main_hand)?.name).toBe('Wren’s Brand');
        expect(here.items.find(one => one.id === 'crafted_195_4242')?.name).toBe('Another brand');
        expect(here.items.filter(one => one.id.startsWith('relic_')).map(one => one.name)).toEqual(['Cold stone']);
        expectWhole(here, PARTY);
    });

    it('left out, is not brought back', async () => {
        await stock(richGame());
        const file = await backUpEverything();
        await nothingLeft();
        const choices: Record<string, Choice> = { [PARTY]: 'skip' };
        await bringBack(await openBackup(asFile(file.blob)), choices);
        expect((await readShelf()).parties).toEqual([]);
    });
});

describe('ids inside ids', () => {
    it('changes whole parts only, and never prose', () => {
        const rename = renamer(new Map([['party_1_abc', 'party_2_xyz'], ['char_1_aa', 'char_9_zz']]));
        expect(rename({
            a: 'party_1_abc', b: 'base_party_1_abc_12_-4', c: 'party_1_abcd', char_1_aa: ['entity_char_1_aa', 'char_1_aab', 'I met char_1_aa there']
        })).toEqual({
            a: 'party_2_xyz', b: 'base_party_2_xyz_12_-4', c: 'party_1_abcd', char_9_zz: ['entity_char_9_zz', 'char_1_aab', 'I met char_1_aa there']
        });
    });
});

describe('a save from an older game', () => {
    it('gets the corrections its characters would have had here', async () => {
        const game = richGame();
        const wren = game.characters[0];
        wren.inventory = { capacity: 90, items: [{ itemId: '129', quantity: 1 }, { itemId: '152', quantity: 1 }] };
        await stock(game);
        window.localStorage.removeItem('adventures_shield_merge_v1');
        const file = await backUpGame(PARTY);
        await nothingLeft();
        await bringBack(await openBackup(asFile(file.blob)), {});
        expect(((await CharacterStorage.getCharacterById(HERO))!).inventory.items).toEqual([{ itemId: '152', quantity: 2 }]);
    });

    it('may lack what came later, and is brought up to date when it is read', async () => {
        const game = richGame();
        ['partyTrail', 'quests', 'standings', 'exploredChunks', 'cargo'].forEach(key => { delete game.sessions[0][key]; });
        game.sessions[0].dayNumber = NaN;
        await stock(game);
        const file = await backUpGame(PARTY);
        await nothingLeft();
        await bringBack(await openBackup(asFile(file.blob)), {});
        expect(await SessionStorage.getSessionForParty(PARTY)).toMatchObject({ dayNumber: 0, quests: [], partyTrail: [] });
    });
});

describe('a file that cannot be let in', () => {
    const fileOf = (shelf: Shelf): File => asFile(new Blob([writeDocument({
        kind: 'everything', app: '2.0.0', made: new Date(), corrected: { races: true, shields: true }, settings: {}, shelf
    })]), 'x.json');

    it('is refused for a record that is not whole, and nothing changes', async () => {
        await stock(richGame());
        const before = await readShelf();
        for (const spoil of [
            (shelf: Shelf) => { delete shelf.parties[0].marchingOrder; },
            (shelf: Shelf) => { shelf.characters[0].inventory = null; },
            (shelf: Shelf) => { shelf.sessions[0].mapInstances = [{ id: 'm' }]; },
            (shelf: Shelf) => { shelf.worlds[0].seed = 'a'; },
            (shelf: Shelf) => { shelf.characters.push(shelf.characters[0]); }
        ]) {
            const shelf = richGame();
            spoil(shelf);
            expect(await troubleOf(openBackup(fileOf(shelf)))).toBe('damaged');
        }
        expect(await readShelf()).toEqual(before);
    });

    it('is refused when it is too big, or no backup at all', async () => {
        const huge = asFile(new Blob(['x']));
        Object.defineProperty(huge, 'size', { value: 300 * 1024 * 1024 });
        expect(await troubleOf(openBackup(huge))).toBe('tooBig');
        expect(await troubleOf(openBackup(asFile(new Blob(['a photo']))))).toBe('foreign');
        const text = await unpack(new Uint8Array(await (await backUpEverything()).blob.arrayBuffer()));
        const body = JSON.parse(text);
        delete body.checksum;
        const plain = JSON.stringify({ ...body, app: '99.0.0' });
        expect(await troubleOf(openBackup(asFile(new Blob([`${plain.slice(0, -1)},"checksum":"${checksumOf(plain)}"}`]))))).toBe('newer');
    });

    it('brings in no markup, no address and no style of its own', async () => {
        const shelf = richGame();
        const bad = '<img src=x onerror="alert(1)">';
        shelf.characters[0].avatar = { id: portrait.id, name: 'x', imageData: `<svg>${bad}</svg>`, category: 'human' };
        shelf.items[0].image = 'https://example.com/track.png';
        shelf.parties[0].crest = { colour: `red"/>${bad}`, secondary: '#fff' };
        await bringBack(await openBackup(fileOf(shelf)), 'everything');
        const here = await readShelf();
        expect(JSON.stringify(here)).not.toMatch(/onerror|example\.com/);
        /* And the game gives them the portrait their id stands for. */
        expect((await CharacterStorage.getCharacterById(HERO))?.avatar.imageData).toBe(portrait.imageData);
    });

    it('leaves out on the way out what could not come back in, and says so', async () => {
        const shelf = richGame();
        await stock({ ...shelf, items: [...shelf.items, { id: 'crafted_0_0', name: 'No weight' }] });
        const file = await backUpEverything();
        expect(file.said).toContain('Left out, because it is not whole: 1 of its records.');
        expect(await troubleOf(openBackup(asFile(file.blob)))).toBe('none');
    });
});

describe('when a write fails in the middle', () => {
    /* It is written to the console as well, which is right and not worth reading here. */
    beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => undefined); });

    it('leaves everything as it was, the made items and the settings too', async () => {
        await stock(richGame());
        window.localStorage.setItem('adventures.theme', '"light"');
        const before = await readShelf();
        const db = (await openDatabase())!;
        const cannotBeStored = { ...somebody('char_1790000000077_newnewnew', 'New'), bad: () => 1 } as unknown as Stored;
        const put = {
            ...emptyShelf(),
            items: [{ id: 'crafted_195_4242', name: 'Changed', weight: 1, category: 'Weapon' }, { id: 'crafted_2_2', name: 'New', weight: 1, category: 'Weapon' }],
            characters: [somebody(HERO, 'Changed'), cannotBeStored]
        };
        expect(await troubleOf(writeShelf({ put }))).toBe('failed');
        expect(await readShelf()).toEqual(before);
        expect(await troubleOf(writeShelf({ clear: true, put, settings: { 'adventures.theme': '"dark"' } }))).toBe('failed');
        expect(await readShelf()).toEqual(before);
        expect(window.localStorage.getItem('adventures.theme')).toBe('"light"');

        /* A disk that is full is only told at the very end, when every request has gone well. */
        const real = db.transaction.bind(db);
        const spy = jest.spyOn(db, 'transaction').mockImplementation((stores, mode) => {
            const transaction = real(stores as string[], mode);
            if (mode === 'readwrite') window.setTimeout(() => {
                Object.defineProperty(transaction, 'error', { value: Object.assign(new Error('full'), { name: 'QuotaExceededError' }) });
                transaction.abort();
            }, 0);
            return transaction;
        });
        const result = await troubleOf(writeShelf({ put: { ...put, characters: Array.from({ length: 200 }, (_, i) => somebody(`char_many_${i}`, 'Many')) } }));
        spy.mockRestore();
        expect(result).toBe('full');
        expect(await readShelf()).toEqual(before);
    });
});

it('names a file so that every disk takes it', () => {
    expect([slugOf('Wren’s Journey'), slugOf('Élan / Ünder: 2'), slugOf('旅')]).toEqual(['wrens-journey', 'elan-under-2', 'game']);
});
