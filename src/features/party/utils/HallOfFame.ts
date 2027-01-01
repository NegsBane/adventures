/**
 * How runs ended, kept after they have.
 *
 * When the whole party falls under the default rule (`GameSession.onDefeat`), the run is over:
 * the player is shown what it came to, and it goes on the list here. The list is the one thing
 * in storage that belongs to no game — every other store holds a run, and this holds the runs
 * that are finished — so it has a store of its own rather than a field on any of them.
 *
 * ## One entry per run
 *
 * Keyed by the party's id, so writing the same ending twice — a reload while the tally is on
 * screen, say — replaces the entry rather than adding a second one for a run that only ended
 * once.
 *
 * ## The hero is copied, not referenced
 *
 * The entry carries enough of the founder to draw their portrait. Pointing at the character
 * would draw nothing once the game is deleted, and would draw them as they are *now* if they
 * were ever played again — and a hall of fame is a record of how somebody was.
 */

import { Character } from '../../character-builder/types/Character';
import { GameSession } from '../../game-map/types/GameSession';
import { World } from '../../world/types/World';
import { createEntityStore } from '../../../shared/utils/EntityStore';
import { Price } from '../../items/types/Item';
import { Party } from '../types/Party';
import { belongsTo } from './Games';

/** What a run came to — the tally shown when it ends. */
export interface RunStats {
    /** Counted as the date in the corner counts: the first day is Day 1. */
    daysSurvived: number;
    monstersSlain: number;
    townsFound: number;
    dungeonsFound: number;
    dungeonsCleared: number;
    quartersTaken: number;
    questsCompleted: number;
    fragmentsFound: number;
    /** Chunks of the overworld walked into. */
    regionsExplored: number;
    /** Everybody who joined besides the founder, whether still walking with them or benched. */
    companions: number;
    highestLevel: number;
    purse: Price;
}

/** Enough of a character to draw them — see `CharacterPortrait`, which reads no more. */
export type HeroLikeness = Pick<Character,
    'id' | 'name' | 'level' | 'controlType' | 'race' | 'characterClass' | 'sex' | 'appearance' | 'avatar'>;

export interface ScoreEntry {
    /** The party's id: one entry per run. */
    id: string;
    partyName: string;
    hero: HeroLikeness;
    /** Where the party fell, to follow *fell* — see `fellAt`. */
    fellAt: string;
    stats: RunStats;
    endedAt: Date;
}

/**
 * The founder: the one character in the run who does not belong to it.
 *
 * Companions are stamped with the run that found them and the founder is a library character
 * who is not (`Games.belongsTo`), so this survives the founder being benched or moved down the
 * marching order — which reading the front of the line would not.
 */
export const founderOf = (people: Character[]): Character | undefined =>
    people.find(one => belongsTo(one) === undefined && one.controlType !== 'monster') ?? people[0];

export const tallyRun = (options: {
    session: GameSession;
    world: World | null;
    party: Party;
    /** Active, benched and stationed alike. */
    people: Character[];
}): RunStats => {
    const { session, world, party, people } = options;

    /*
     * Counted by the id, which names the kind — `loc_city_…`, `loc_dungeon_…` (see
     * `ChunkGeneration.locationById`). Regenerating every place found to ask it what it is
     * would build a chunk apiece to learn what the id already says.
     */
    const found = world?.discoveredLocationIds ?? [];

    return {
        daysSurvived: Math.floor(session.dayNumber) + 1,
        monstersSlain: session.defeated?.length ?? 0,
        townsFound: found.filter(id => id.startsWith('loc_city_')).length,
        dungeonsFound: found.filter(id => id.startsWith('loc_dungeon_')).length,
        dungeonsCleared: session.clearedLocationIds?.length ?? 0,
        quartersTaken: session.clearedQuarters?.length ?? 0,
        questsCompleted: (session.quests ?? []).filter(quest => quest.status === 'completed').length,
        fragmentsFound: session.archive?.length ?? 0,
        regionsExplored: session.exploredChunks?.length ?? 0,
        companions: Math.max(0, new Set([...party.memberIds, ...party.reserveIds, ...people.map(one => one.id)]).size - 1),
        highestLevel: people.reduce((best, one) => Math.max(best, one.level), 1),
        purse: party.gold
    };
};

/**
 * One line about the run, from whatever stands out in it.
 *
 * The first rule that fits wins, so the order is from the rarest kind of run to the commonest:
 * a party that never struck a blow is a stranger story than one that struck many.
 */
export const epitaphFor = (stats: RunStats): string => {
    if (stats.daysSurvived <= 1) return 'The road was not kind, and it was not long.';
    if (stats.monstersSlain === 0) return 'Not one blow landed in anger. A gentle soul, in an ungentle world.';
    if (stats.dungeonsCleared >= 3) return 'Three times into the dark and back out with what it held. The fourth time, not.';
    if (stats.fragmentsFound >= 5) return 'They read more of the old story than most ever will.';
    if (stats.questsCompleted >= 5) return 'Many owed them a debt. Few were there at the end.';
    if (stats.monstersSlain >= 50) return 'A long trail of the fallen led to the place they fell themselves.';
    if (stats.townsFound >= 5) return 'They knew the roads between a good many gates.';
    if (stats.companions >= 3) return 'They did not walk alone, and they did not fall alone.';
    return 'They set out, and the world was wider than they were.';
};

/** Where they fell, as the end of a sentence beginning *fell*: `in Bleakmoor`, `on the road`. */
export const fellAt = (session: GameSession): string =>
    session.currentLocation?.name
        ? `in ${session.currentLocation.name}`
        : session.captured ? 'in the gaol' : 'on the road';

export const likenessOf = (hero: Character): HeroLikeness => ({
    id: hero.id,
    name: hero.name,
    level: hero.level,
    controlType: hero.controlType,
    race: hero.race,
    characterClass: hero.characterClass,
    sex: hero.sex,
    ...(hero.appearance ? { appearance: hero.appearance } : {}),
    avatar: hero.avatar
});

/**
 * Best first: the longest-lived, then the most slain, then the most recent.
 *
 * Days are the score because they are the one thing every run has and no run can farm — a
 * kill count rewards the party that picked fights, and the calendar rewards the one that lived.
 */
export const rankScores = (scores: ScoreEntry[]): ScoreEntry[] =>
    [...scores].sort((a, b) =>
        b.stats.daysSurvived - a.stats.daysSurvived
        || b.stats.monstersSlain - a.stats.monstersSlain
        || b.endedAt.getTime() - a.endedAt.getTime());

const store = createEntityStore<ScoreEntry>({
    storeName: 'scores',
    localStorageKey: 'adventures_scores',
    revive: raw => ({ ...raw, endedAt: new Date(raw.endedAt) })
});

export const ScoreStorage = {
    getAllScores: async (): Promise<ScoreEntry[]> => rankScores(await store.getAll()),
    saveScore: (entry: ScoreEntry) => store.save(entry),
    deleteScore: (id: string) => store.remove(id)
};
