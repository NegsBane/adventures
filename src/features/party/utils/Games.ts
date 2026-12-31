/**
 * More than one game at a time.
 *
 * ## A party *is* a save
 *
 * The pieces were all already there and nobody had said so out loud. A party has exactly one
 * session (`getSessionForParty`), a session names exactly one world, and a world is seeded
 * from the party's own id — so **every party already has its own randomly generated world**
 * and always has. The load path even picks the most recently updated party as the one to
 * resume.
 *
 * What was missing was not a data model. It was a list, a way to move between them, and one
 * fix: with two runs in storage, the *characters* bled between them.
 *
 * That is why there is no `Game` record here. A record holding `{ partyId, worldId,
 * sessionId }` would be three pointers at things that already point at each other, and a
 * fourth place for them to disagree.
 *
 * ## Which one is current
 *
 * The one played most recently, which is what the load path has always meant by *active*.
 * Switching is therefore a save of the party you are switching to: playing a game and
 * choosing to play it are the same fact, and a second "current game" pointer would be a
 * second thing to keep in step.
 */

import { Character } from '../../character-builder/types/Character';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { GameSession } from '../../game-map/types/GameSession';
import { SessionStorage } from '../../game-map/utils/SessionStorage';
import { World } from '../../world/types/World';
import { WorldStorage } from '../../world/utils/WorldStorage';
import { Party } from '../types/Party';
import { PartyStorage } from './PartyStorage';
import { BaseStorage } from '../../bases/utils/BaseStorage';

/** One save, with enough of it resolved to put on a card. */
export interface SavedGame {
    party: Party;
    session: GameSession | null;
    world: World | null;
    /** The active roster, in marching order, for the card. */
    members: Character[];
    /** Day count, where the run has got far enough to have one. */
    day: number;
    /** Where they are, in words. */
    where: string;
    /** When it was last played. The most recent is the one that resumes. */
    lastPlayed: Date;
}

/** Where a party is standing, said the way a save card wants it. */
export const whereabouts = (session: GameSession | null): string => {
    if (!session) return 'Not yet set out';
    if (session.ended) return 'Fallen — this journey is over';
    if (session.captured) return 'Taken';
    if (session.currentLocation) {
        return session.currentLocation.name;
    }
    return 'On the road';
};

/**
 * Every game in storage, most recently played first.
 *
 * One read of each store rather than one per party: a player with six saves would otherwise
 * make eighteen round trips to draw a list.
 */
export const listGames = async (): Promise<SavedGame[]> => {
    const [parties, characters] = await Promise.all([
        PartyStorage.getAllParties(),
        CharacterStorage.getAllCharacters()
    ]);

    const byId = new Map(characters.map(character => [character.id, character]));

    const games = await Promise.all(parties.map(async party => {
        const session = await SessionStorage.getSessionForParty(party.id);
        const world = session ? await WorldStorage.getWorldById(session.worldId) : null;

        return {
            party,
            session,
            world,
            members: party.marchingOrder
                .map(id => byId.get(id))
                .filter((one): one is Character => one !== undefined),
            /* The first day of a run is its day 1, as the calendar and the hall of fame count. */
            day: session ? Math.floor(session.dayNumber) + 1 : 0,
            where: whereabouts(session),
            lastPlayed: new Date(party.updatedAt)
        };
    }));

    return games.sort((a, b) => b.lastPlayed.getTime() - a.lastPlayed.getTime());
};

/**
 * Make this the game that resumes.
 *
 * A save of the party, which bumps `updatedAt`, which is what *most recently played* means.
 * It looks slight and it is exactly right: choosing to play a game and playing it are the
 * same fact, and writing a second pointer would give the two ways to disagree.
 */
export const switchTo = (party: Party): Promise<void> =>
    PartyStorage.saveParty(party).then(() => undefined);

/**
 * Delete a game: the party, its session, its world, its bases, and the people who only
 * existed in it.
 *
 * Everything, because a half-deleted game is worse than either outcome — an orphaned world
 * is a seed nobody can reach and an orphaned companion is a stranger in somebody else's
 * character list.
 *
 * Characters authored in the **Character Builder** are never touched. They are the player's
 * library rather than part of a run, which is the distinction `belongsTo` exists for.
 */
export const deleteGame = async (game: SavedGame): Promise<void> => {
    const owned = (await CharacterStorage.getAllCharacters())
        .filter(character => belongsTo(character) === game.party.id);

    await Promise.all(owned.map(character => CharacterStorage.deleteCharacter(character.id)));

    if (game.session) await SessionStorage.deleteSession(game.session.id);
    if (game.world) await WorldStorage.deleteWorld(game.world.id);
    await BaseStorage.deleteBasesForParty(game.party.id);

    await PartyStorage.deleteParty(game.party.id);
};

/** Rename a game. The party's name is the save's name — there is nothing else it could be. */
export const renameGame = (party: Party, name: string): Promise<void> =>
    PartyStorage.saveParty({ ...party, name: name.trim() || party.name }).then(() => undefined);

/**
 * Which run a character belongs to, if any.
 *
 * The one thing multiple saves genuinely needed. A companion found in a street belongs to the
 * run that found them; a character made in the Character Builder belongs to nobody and is
 * offered to every new game. Without the distinction, starting a second game listed the first
 * game's companions as people you could set out as — which is not a cosmetic problem, because
 * choosing one would put the same character in two parties at once.
 *
 * Read off `partyId`, which is absent on everything made before this and on everything made
 * in the builder. Absent therefore means *library*, which is the safe reading: the worst it
 * can do is offer an old companion once.
 */
export const belongsTo = (character: Character): string | undefined => character.partyId;

/** Stamp somebody as belonging to a run. */
export const belongingTo = (character: Character, partyId: string): Character =>
    ({ ...character, partyId });

/**
 * The characters a new game may be started as.
 *
 * The library, minus anybody already out adventuring. A character in a party is *in* that
 * party — offering them as the founder of a second one would mean one person in two places.
 *
 * And minus the fallen: anybody in the hall of fame (`HallOfFame.ts`), by id. Their party fell
 * and the run ended, which is permanent — deleting the game they fell in frees nobody.
 */
export const canFound = (
    characters: Character[],
    parties: Party[],
    fallen: string[] = []
): Character[] => {
    const committed = new Set(parties.flatMap(party => [
        ...party.memberIds,
        ...party.reserveIds
    ]));
    const dead = new Set(fallen);

    return characters.filter(character =>
        character.controlType !== 'monster'
        && belongsTo(character) === undefined
        && !committed.has(character.id)
        && !dead.has(character.id));
};
