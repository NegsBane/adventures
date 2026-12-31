/**
 * One game out of everything that is kept: which records are its own.
 *
 * A party is a save (`party/utils/Games.ts`), and what belongs to it is found by following it: its
 * sessions, the worlds those name, its bases, and then whoever and whatever any of them mentions by
 * id. Followed rather than listed field by field, because ids are in a great many places (entities
 * on a map, a den's creatures, a raid, a station, the watchtower's loans, a quarter's captain) and a
 * list would forget the next one that is added.
 */

import { Shelf, Stored } from './Format';

export interface Game {
    party: Stored;
    sessions: Stored[];
    worlds: Stored[];
    bases: Stored[];
    characters: Stored[];
    items: Stored[];
    /** Its line in the hall of fame, once it has ended. */
    scores: Stored[];
}

/** Every string in here, keys included. Pictures are left out: they are long, and name nobody. */
export const wordsIn = (value: unknown, into: Set<string> = new Set()): Set<string> => {
    if (typeof value === 'string') {
        if (value.length < 200) into.add(value);
    } else if (Array.isArray(value) || value instanceof Set) {
        value.forEach(one => wordsIn(one, into));
    } else if (value instanceof Map) {
        value.forEach((one, key) => { wordsIn(key, into); wordsIn(one, into); });
    } else if (typeof value === 'object' && value !== null) {
        Object.entries(value).forEach(([key, one]) => { into.add(key); wordsIn(one, into); });
    }
    return into;
};

export const listOf = (value: unknown): string[] =>
    (Array.isArray(value) ? value.filter((one): one is string => typeof one === 'string') : []);

export const gatherGame = (shelf: Shelf, partyId: string): Game | null => {
    const party = shelf.parties.find(one => one.id === partyId);
    if (!party) return null;

    const sessions = shelf.sessions.filter(one => one.partyId === partyId);
    const worlds = shelf.worlds.filter(world => sessions.some(session => session.worldId === world.id));
    const bases = shelf.bases.filter(one => one.partyId === partyId);
    const named = wordsIn([party, sessions, worlds, bases]);
    const travels = new Set([...listOf(party.memberIds), ...listOf(party.reserveIds)]);

    /* Whoever is named, and whoever they name in turn, until nobody new comes up. */
    const characters: Stored[] = [];
    let left = shelf.characters;
    for (;;) {
        const isOurs = (one: Stored) => one.partyId === partyId || travels.has(one.id)
            || (named.has(one.id) && one.partyId === undefined);
        const found = left.filter(isOurs);
        if (found.length === 0) break;
        characters.push(...found);
        left = left.filter(one => !isOurs(one));
        wordsIn(found, named);
    }
    return {
        party, sessions, worlds, bases, characters,
        items: shelf.items.filter(one => named.has(one.id)),
        scores: shelf.scores.filter(one => one.id === partyId)
    };
};

export const shelfOf = (game: Game): Shelf => ({
    parties: [game.party], sessions: game.sessions, worlds: game.worlds, bases: game.bases,
    characters: game.characters, items: game.items, scores: game.scores
});
