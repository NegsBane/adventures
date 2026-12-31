/**
 * Bringing a backup back: reading it, saying what is in it, and working out what has to be written.
 *
 * Nothing is written until the player has seen what is in the file and said what to do with it.
 *
 * ## Beside, or in place
 *
 * A game is added beside those that are here. Where an id is taken, it gets a new one, and every
 * mention of the old one is changed along (`renamer`). A game that is here already can also be put in
 * the place of the one here. And a backup of everything can take the place of everything.
 *
 * ## Why ids are changed inside other ids
 *
 * Many ids are made from others: a base's from its party's (`base_<party>_12_-4`), a map token's from
 * its character's (`entity_<character>`), a recruit's from its base's. The game makes them again from
 * their parts and expects to find what it finds here, so a new party id has to show in all of them.
 */

import { figureSexOf } from '../../sprites/utils/Figures';
import { Character } from '../../character-builder/types/Character';
import { correctRaceModifiers, findCanonicalRace } from '../../character-builder/utils/RaceModifierMigration';
import { rewriteCharacter } from '../../items/utils/ShieldMerge';
import { GameSession, migrateSession } from '../../game-map/types/GameSession';
import { whereabouts } from '../../party/utils/Games';
import { checkBackup } from './Check';
import { Backup, BackupError, emptyShelf, encode, MOST_BYTES, readDocument, Shelf, ShelfName, Stored, unpack } from './Format';
import { Game, gatherGame, listOf } from './Gather';
import { Change, readShelf, shippedItemIds, writeShelf } from './Vault';

/* ---- Reading --------------------------------------------------------------- */

/** One game in a file, as it is shown before anything is written. */
export interface FoundGame {
    partyId: string;
    name: string;
    day: number;
    where: string;
    members: string[];
    lastPlayed: Date;
    /** Whether the same game is here already. */
    here: boolean;
    /** When the one here was last played. */
    herePlayed: Date | null;
    /** Members the file names and does not have: it was so where it was made. */
    lost: number;
}

export interface Opened {
    backup: Backup;
    fileName: string;
    size: number;
    games: FoundGame[];
    /** Characters who are in no game. */
    others: number;
    fallen: number;
    /** What is here, for the question before all of it is replaced. */
    here: { games: string[]; characters: number; fallen: number };
}

const playable = (one: Stored): boolean => one.controlType !== 'monster';
const inNoGame = (shelf: Shelf): Stored[] => {
    const out = new Set(shelf.parties.flatMap(party => [...listOf(party.memberIds), ...listOf(party.reserveIds)]));
    return shelf.characters.filter(one => playable(one) && one.partyId === undefined && !out.has(one.id));
};

/** The corrections an old save would have had on this start, for characters that have not had them. */
export const upToDate = (backup: Backup): Backup => {
    if (backup.corrected.races && backup.corrected.shields) return backup;
    const characters = backup.shelf.characters.map(stored => {
        const character = stored as unknown as Character;
        const race = backup.corrected.races ? undefined : findCanonicalRace(character.race.id);
        if (race) correctRaceModifiers(character, race);
        return ((backup.corrected.shields ? null : rewriteCharacter(character)) ?? character) as unknown as Stored;
    });
    return { ...backup, corrected: { races: true, shields: true }, shelf: { ...backup.shelf, characters } };
};

const describe = (backup: Backup, here: Shelf): FoundGame[] => {
    const people = new Map(backup.shelf.characters.map(one => [one.id, one]));
    return backup.shelf.parties.map((party): FoundGame => {
        const stored = backup.shelf.sessions.find(one => one.partyId === party.id);
        const session = stored ? migrateSession(stored as unknown as GameSession) : null;
        const order = listOf(party.marchingOrder);
        const members = order.flatMap(id => people.get(id) ?? []).map(one => String(one.name));
        const same = here.parties.find(one => one.id === party.id);
        return {
            partyId: party.id, name: String(party.name), members, lost: order.length - members.length,
            day: session ? Math.floor(session.dayNumber) + 1 : 0,
            where: whereabouts(session),
            lastPlayed: new Date(party.updatedAt as Date),
            here: same !== undefined,
            herePlayed: same ? new Date(same.updatedAt as Date) : null
        };
    }).sort((a, b) => b.lastPlayed.getTime() - a.lastPlayed.getTime());
};

/** Reads a file, checks all of it, and says what is in it. Writes nothing. */
export const openBackup = async (file: Blob & { name?: string }): Promise<Opened> => {
    if (file.size > MOST_BYTES) {
        throw new BackupError('tooBig', 'This file is too big to be a backup of this game. Nothing here was touched.');
    }
    let bytes: Uint8Array;
    try {
        bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
        throw new BackupError('unreadable', 'This file could not be read. Nothing here was touched.');
    }
    const backup = upToDate(checkBackup(readDocument(await unpack(bytes))));
    const here = await readShelf();
    return {
        backup, fileName: file.name ?? 'the backup', size: file.size,
        games: describe(backup, here),
        others: inNoGame(backup.shelf).length,
        fallen: backup.shelf.scores.length,
        here: {
            games: here.parties.map(one => String(one.name)),
            characters: here.characters.filter(playable).length,
            fallen: here.scores.length
        }
    };
};

/* ---- New ids --------------------------------------------------------------- */

const inPattern = (id: string): string => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The same value with these ids changed, wherever they are: alone, as a key, or as a part of another
 * id. A part only between separators, so that `char_1` is not found in `char_12`; and never in
 * anything with a space in it, which is prose or a picture, not an id.
 */
export const renamer = (names: ReadonlyMap<string, string>): (<T>(value: T) => T) => {
    if (names.size === 0) return value => value;
    /* The longest first: a base's id has its party's inside it. Very short ones could be a word. */
    const inside = [...names.keys()].filter(id => id.length >= 8).sort((a, b) => b.length - a.length);
    const shortest = inside.length > 0 ? inside[inside.length - 1].length : Infinity;
    const pattern = inside.length > 0
        ? new RegExp(`(?<![A-Za-z0-9])(?:${inside.map(inPattern).join('|')})(?![A-Za-z0-9])`, 'g') : null;

    const word = (said: string): string => names.get(said)
        ?? (pattern && said.length > shortest && said.length < 600 && !/\s/.test(said)
            ? said.replace(pattern, id => names.get(id) ?? id) : said);
    const walk = (one: unknown): unknown => {
        if (typeof one === 'string') return word(one);
        if (typeof one !== 'object' || one === null || one instanceof Date) return one;
        if (Array.isArray(one)) return one.map(walk);
        if (one instanceof Map) return new Map([...one].map(([key, held]) => [walk(key), walk(held)]));
        if (one instanceof Set) return new Set([...one].map(walk));
        return Object.fromEntries(Object.entries(one).map(([key, held]) => [word(key), walk(held)]));
    };
    return <T>(value: T) => walk(value) as T;
};

const chance = (): string => Math.random().toString(36).slice(2, 11).padEnd(9, '0');

/** A new id of the same make: `party_<time>_<chance>` stays one, and any other keeps its name in front. */
const freshId = (id: string, taken: (id: string) => boolean): string => {
    const [, kind] = /^([a-z]+)_\d{10,}_[a-z0-9]+$/.exec(id) ?? [];
    for (;;) {
        const made = kind ? `${kind}_${Date.now()}_${chance()}` : `${id}_${chance().slice(0, 5)}`;
        if (!taken(made)) return made;
    }
};

/** The same record, whenever it was last saved. */
const sameRecord = (a: Stored, b: Stored): boolean => {
    const plain = ({ createdAt: _created, updatedAt: _updated, ...rest }: Stored): string => JSON.stringify(sorted(encode(rest)));
    return plain(a) === plain(b);
};
const sorted = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sorted);
    if (typeof value !== 'object' || value === null) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, one]) => [key, sorted(one)]));
};

/* ---- What to write --------------------------------------------------------- */

/** What becomes of a game in the file. `add` gives new ids only where it must; `replace` is for one that is here. */
export type Choice = 'add' | 'replace' | 'skip';

export interface Plan {
    change: Change;
    /** The games as they will be here, by the id they will have. */
    games: Array<{ partyId: string; from: string; name: string }>;
}

const byId = (records: Stored[]): Map<string, Stored> => new Map(records.map(one => [one.id, one]));

/** Everything the file has, in the place of everything here. */
export const planReplaceAll = (backup: Backup, shipped: ReadonlySet<string>): Plan => ({
    change: {
        clear: true, settings: backup.settings,
        put: { ...backup.shelf, items: backup.shelf.items.filter(one => !shipped.has(one.id)) }
    },
    games: backup.shelf.parties.map(one => ({ partyId: one.id, from: one.id, name: String(one.name) }))
});

export const planImport = (
    backup: Backup, here: Shelf, choices: Readonly<Record<string, Choice>>, shipped: ReadonlySet<string>
): Plan => {
    const put = emptyShelf();
    const remove: Partial<Record<ShelfName, string[]>> = {};
    const games: Plan['games'] = [];
    const chosen = backup.shelf.parties.filter(party => (choices[party.id] ?? 'add') !== 'skip');
    const replaced = new Set(chosen.filter(one => choices[one.id] === 'replace').map(one => one.id));

    /* What will still be here: everything but what the replaced games have to themselves. */
    const left = Object.fromEntries(Object.entries(here).map(([name, records]) => [name, byId(records)])) as Record<ShelfName, Map<string, Stored>>;
    const others = here.parties.filter(party => !replaced.has(party.id)).flatMap(party => gatherGame(here, party.id) ?? []);
    /* Whoever is in a game, here or already on the way in: nobody else may be told by the same record. */
    const busy = new Set(others.flatMap(game => [...game.characters, ...game.worlds]).map(one => one.id));

    [...replaced].forEach(partyId => {
        const old = gatherGame(here, partyId);
        if (!old) return;
        const drop = (name: ShelfName, records: Stored[]) => records.filter(one => !busy.has(one.id)).forEach(one => {
            left[name].delete(one.id);
            /* Somebody from the player's own library stays there, whatever becomes of the game. */
            if (name === 'characters' && playable(one) && one.partyId === undefined) return;
            (remove[name] ??= []).push(one.id);
        });
        drop('parties', [old.party]);
        drop('sessions', old.sessions);
        drop('worlds', old.worlds);
        drop('bases', old.bases);
        drop('characters', old.characters);
    });

    chosen.forEach(party => {
        const game = gatherGame(backup.shelf, party.id) as Game;
        const names = new Map<string, string>();
        const taken = (id: string): boolean => Object.values(left).some(records => records.has(id));
        const giveNew = (id: string) => names.set(id, freshId(id, taken));

        /* A base left behind by a game that is gone counts too: its id has the party's in it. */
        if (left.parties.has(party.id) || [...left.bases.values()].some(one => one.partyId === party.id)) giveNew(party.id);
        const settle = (name: ShelfName, records: Stored[], mayStay: (known: Stored, one: Stored) => boolean) => {
            const soFar = renamer(new Map(names));
            records.forEach(one => {
                const known = left[name].get(soFar(one.id));
                if (known && !mayStay(known, one)) giveNew(one.id);
            });
        };
        const never = () => false;
        settle('sessions', game.sessions, never);
        settle('worlds', game.worlds, never);
        settle('bases', game.bases, never);
        /* The same person, unchanged and in no other game, is simply who they were. */
        settle('characters', game.characters, (known, one) => !busy.has(known.id) && sameRecord(known, one));

        const items = game.items.filter(one => !shipped.has(one.id));
        /*
         * A thing of the same make is the same thing. Except a relic: its id is its place's, which is
         * how the game knows it when it is carried out (`DungeonGoals.relicItemFor`), so it keeps it,
         * and the one here stands.
         */
        settle('items', items, (known, one) => one.id.startsWith('relic_') || sameRecord(known, one));

        const own = renamer(names);
        const [mine] = own([party]);
        /* Two games of one name could not be told apart in the list. */
        const doubled = names.has(party.id) && [...left.parties.values()].some(one => one.name === mine.name);
        const name = doubled ? `${String(mine.name)} (restored)` : String(mine.name);

        const add = (shelf: ShelfName, records: Stored[]) => records.forEach(one => {
            put[shelf].push(one);
            left[shelf].set(one.id, one);
        });
        add('parties', [{ ...mine, name }]);
        add('sessions', own(game.sessions));
        add('worlds', own(game.worlds));
        add('bases', own(game.bases));
        /* Somebody made before there was a choice is drawn by their id (`figureSexOf`): a new id must not change them. */
        add('characters', own(game.characters.map(one => (names.has(one.id) && playable(one) && one.sex === undefined
            ? { ...one, sex: figureSexOf(one as unknown as Character) } : one))));
        add('items', own(items.filter(one => names.has(one.id) || !left.items.has(one.id))));
        [...put.characters, ...put.worlds].forEach(one => busy.add(one.id));
        games.push({ partyId: mine.id, from: party.id, name });
    });

    /* The library and the hall of fame: only what is not here. */
    inNoGame(backup.shelf).filter(one => !left.characters.has(one.id)).forEach(one => { put.characters.push(one); left.characters.set(one.id, one); });
    backup.shelf.scores.filter(one => !left.scores.has(one.id)).forEach(one => put.scores.push(one));

    /* What is written over is not taken out as well. */
    (Object.keys(remove) as ShelfName[]).forEach(name => {
        const written = new Set(put[name].map(one => one.id));
        remove[name] = remove[name]?.filter(id => !written.has(id));
    });
    return { change: { put, remove }, games };
};

/** Works out what to write from what is here now, and writes it, all or nothing. */
export const bringBack = async (opened: Opened, how: 'everything' | Readonly<Record<string, Choice>>): Promise<Plan> => {
    const shipped = await shippedItemIds();
    const plan = how === 'everything'
        ? planReplaceAll(opened.backup, shipped)
        : planImport(opened.backup, await readShelf(), how, shipped);
    await writeShelf(plan.change);
    return plan;
};
