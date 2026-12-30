/**
 * What a dungeon is *for*, and how you finish it.
 *
 * A dungeon was an unbounded staircase. You went down, it got harder, and there was never a
 * bottom in any sense that mattered — no reason to reach one, nothing to say you had, and no
 * difference between leaving on floor three and leaving on floor thirty. A place you cannot
 * complete is a place you cannot decide to leave, which is the opposite of the charter's
 * 90/10 decisions-to-watching line: every floor is the same decision made again.
 *
 * Every dungeon now has a **goal**, and the goal has a thing at the bottom of it.
 *
 * ## Four kinds, and why not one
 *
 * One kind — kill the boss — would make every dungeon the same errand with different walls.
 * These four differ in *what the last room asks of you*: a fight, a search, a fight you were
 * warned about, and a walk to the bottom. `seal` in particular exists so that a party who
 * cannot win the fight still has a dungeon they can finish, which is the charter's
 * multiple-solutions rule applied to a whole location.
 *
 * ## Derived, never stored
 *
 * `goalFor` is a pure function of the location's seed. Nothing writes a goal onto a
 * `WorldLocation`, so an existing world gains goals the moment this ships rather than needing
 * a migration — the same reading `SettlementTraits` uses, and for the same reason.
 *
 * What *is* stored is the one fact that cannot be derived: whether the party has done it.
 * That lives on the session as `clearedLocationIds`.
 */

import { Race } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { createRng, deriveSeed } from '../../../shared/utils/Rng';
import { racesUpTo, tierForDifficulty } from './Threat';
import { livesOnLand } from './Habitat';
import { personName } from '../../game-map/data/Names';

export type GoalKind = 'slay' | 'relic' | 'cleanse' | 'seal';

export interface DungeonGoal {
    kind: GoalKind;
    /** One line for the Travel card and the quest log. */
    title: string;
    /** What the party is actually being asked to do. */
    description: string;
    /** The thing at the bottom, for `slay` and `cleanse`. */
    boss?: {
        raceId: string;
        raceName: string;
        /** Its own name, because a thing with a name is a thing you tell stories about. */
        name: string;
        /** The title it goes by — *the Gnawer*, *Warden of the Deep*. */
        epithet: string;
    };
    /** What is down there, for `relic`. */
    relic?: string;
}

/**
 * Epithets, by what the place asks of you.
 *
 * Kept apart from the race so that the same goblin chieftain is *the Gnawer* in one warren
 * and *Keeper of the Lower Stair* in another. A boss whose whole identity is its species is a
 * bigger goblin; a boss with a name and a title is an antagonist.
 */
const SLAY_EPITHETS = [
    'the Gnawer', 'the Unquiet', 'the Crooked', 'the Long Hunger',
    'the Broken Crown', 'the Pale', 'the Widowmaker', 'the Last Warden'
];

const CLEANSE_EPITHETS = [
    'the Rot at the Root', 'the Wellspring', 'the Open Wound',
    'the Thing That Dreams', 'the Breath Under the Hill'
];

const RELICS = [
    'a reliquary nobody was meant to open',
    'the old crown, or what is left of it',
    'a ledger of debts owed to the dead',
    'the founder\'s bones, and his ring',
    'a stone that is warm to the touch',
    'the key to a door somewhere else'
];

const SEAL_WORDS = [
    'Something is coming up the stair. Get to the bottom and shut it.',
    'The lower workings are open to somewhere they should not be.',
    'It is not what is down there. It is that the way is open at all.'
];

/**
 * The four facts a goal is derived from.
 *
 * A structural type rather than `WorldLocation`, because the two callers hold different
 * things: the overworld has the real record, and a running session has a **snapshot** of
 * it on `GameSession.currentLocation` with `kind` widened to `string`. Asking for the
 * four fields both of them have is honest; casting a snapshot to a `WorldLocation` at
 * each call site would be a lie repeated twice.
 */
export interface GoalSubject {
    id: string;
    kind: string;
    seed: number;
    difficulty: number;
}

/**
 * The goal of a dungeon, derived from its seed.
 *
 * `roster` is passed in rather than read from the catalogue, so a caller that has already
 * narrowed the roster — a territory's own residents, say — gets a boss that belongs to the
 * place rather than one drawn from every race in the game.
 */
export const goalFor = (location: GoalSubject, roster: Race[]): DungeonGoal | null => {
    if (location.kind !== 'dungeon') return null;

    const rng = createRng(deriveSeed(location.seed, `goal:${location.id}`));

    const kind = rng.pickWeighted<GoalKind>([
        { value: 'slay', weight: 5 },
        { value: 'cleanse', weight: 3 },
        { value: 'relic', weight: 3 },
        { value: 'seal', weight: 2 }
    ]);

    if (kind === 'relic') {
        /* Picked once. Two calls would name two different things in one sentence. */
        const relic = rng.pick(RELICS);
        return {
            kind,
            relic,
            title: 'Bring back what is down there',
            description: `Somewhere at the bottom is ${relic}. Find it and come back up.`
        };
    }

    if (kind === 'seal') {
        return {
            kind,
            title: 'Reach the bottom and close it',
            description: rng.pick(SEAL_WORDS)
        };
    }

    /*
     * A boss, drawn from the **toughest tier the bottom of this place can field**.
     *
     * `tierForDifficulty` at the location's own difficulty, not at the depth: the goal is
     * decided when the world is made and the depth is not known until somebody digs. The
     * bottom of a frontier ruin therefore holds something a frontier ruin would hold.
     */
    const tier = tierForDifficulty(Math.max(1, location.difficulty));
    const candidates = racesUpTo(tier, roster);
    const drawn = candidates.length > 0 ? rng.pick(candidates) : null;
    /*
     * Nothing that needs water holds the bottom of a dry hole. Drawn again only where the first draw
     * was one: the goal is worked out anew each time it is asked, and every other dungeon of an old
     * save keeps the boss it had.
     */
    const ashore = candidates.filter(livesOnLand);
    const race = drawn && !livesOnLand(drawn) && ashore.length > 0 ? rng.derive('ashore').pick(ashore) : drawn;

    if (!race) {
        /* No roster to draw from: fall back to the one goal that needs nobody in particular. */
        return {
            kind: 'seal',
            title: 'Reach the bottom and close it',
            description: rng.pick(SEAL_WORDS)
        };
    }

    const epithet = rng.pick(kind === 'cleanse' ? CLEANSE_EPITHETS : SLAY_EPITHETS);
    const name = personName(rng.derive('boss-name'));

    return {
        kind,
        boss: { raceId: race.id, raceName: race.name, name, epithet },
        title: kind === 'cleanse'
            ? `Put an end to ${name}, ${epithet}`
            : `Kill ${name}, ${epithet}`,
        description: kind === 'cleanse'
            ? `Whatever is wrong with this place starts with ${name}, ${epithet} — `
                + `${race.name.toLowerCase()}, and the reason nothing grows above it.`
            : `${name}, ${epithet}, holds the lowest floor. A ${race.name.toLowerCase()}, `
                + 'and the reason the rest of them are here.'
    };
};

/**
 * The relic, as an item the party can actually carry.
 *
 * A `relic` goal named something evocative and placed nothing, so a fifth of the
 * dungeons in the world promised an ending on their Travel card and had no way to
 * deliver one — measured while checking the spread of goals, and the one hole in an
 * otherwise closed loop.
 *
 * Minted rather than drawn from the catalogue, because the catalogue has no entry that
 * *is* `the founder’s bones, and his ring`. The id is derived from the location, so the
 * same ruin always holds the same object and a reload finds the thing the pack names.
 *
 * Valuable, and **only** valuable: it carries no damage die and no armour. The charter
 * forbids gold buying survival, and the corollary is that the prize for finishing a
 * place should be something to spend rather than something that wins the next fight.
 */
/**
 * A place's name at the start of a sentence: *"The Black Bastion is finished."* Names are kept
 * as they read mid-sentence (*the Black Bastion*), and the log said *"the Black Bastion gives
 * up what it was hiding"* after a full stop.
 */
export const startingWith = (name: string): string =>
    name.charAt(0).toUpperCase() + name.slice(1);

/** Whether somebody among these is carrying this dungeon's relic. */
export const carriesRelic = (
    party: Array<{ inventory: { items: Array<{ itemId: string }> } }>,
    relic: Item
): boolean => party.some(who => who.inventory.items.some(held => held.itemId === relic.id));

/**
 * The relic of the place being left, when somebody leaving is carrying it and the place is not
 * finished yet — which finishes it (`useGameSession.leaveLocation`). *"Find it and come back
 * up"*: finding it used to be enough.
 */
export const relicBroughtOut = (
    place: GoalSubject | null | undefined,
    cleared: readonly string[],
    party: Array<{ inventory: { items: Array<{ itemId: string }> } }>,
    roster: Race[]
): Item | null => {
    if (!place || (place.kind !== 'dungeon' && place.kind !== 'poi') || cleared.includes(place.id)) return null;
    const goal = goalFor(place, roster);
    const relic = goal?.kind === 'relic' ? relicItemFor(place, goal) : null;
    return relic && carriesRelic(party, relic) ? relic : null;
};

export const relicItemFor = (
    location: GoalSubject,
    goal: DungeonGoal
): Item | null => {
    if (goal.kind !== 'relic' || !goal.relic) return null;

    /*
     * A name rather than the whole sentence.
     *
     * `goal.relic` reads as prose — *a stone that is warm to the touch* — which is right
     * in a description and wrong on an inventory row. The leading article goes and the
     * first clause is kept, so the pack says "Stone that is warm to the touch".
     */
    const phrase = goal.relic.split(',')[0].replace(/^(a|an|the)\s+/i, '');
    const name = phrase.charAt(0).toUpperCase() + phrase.slice(1);

    /* Worth more the deeper the place it came out of. */
    const worth = 40 + Math.max(0, location.difficulty) * 25;

    return {
        id: `relic_${location.id}`,
        name,
        category: 'Trade Goods',
        weight: 2,
        price: { gold: worth, silver: 0, copper: 0 }
    };
};

/** Whether the party has finished this place. */
export const isCleared = (cleared: string[] | undefined, locationId: string): boolean =>
    (cleared ?? []).includes(locationId);

/**
 * The name a boss fights under.
 *
 * Built here rather than at spawn time so that the name on the Travel card, the name in the
 * quest log and the name in the fight are one string. Three places inventing the same name
 * independently is how they end up disagreeing.
 */
export const bossTitle = (goal: DungeonGoal): string | null =>
    goal.boss ? `${goal.boss.name}, ${goal.boss.epithet}` : null;
