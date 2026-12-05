/**
 * Everything that moves a check besides the character's own arithmetic.
 *
 * `performEnhancedSkillCheck` has taken a `situationalBonus` since it was written and
 * **nothing in the game ever supplied one**. A parameter nobody passes is a promise the
 * system has been making to itself: checks were resolved as though the character were always
 * standing in a lit, empty, dry room with nobody swinging at them.
 *
 * Four things were recorded as missing and they are one thing, which is why they are one
 * file: the *circumstances* around a check, the *help* one skill gives another, the *party*
 * attempting something together, and a contest that takes more than a moment. All four are
 * modifiers to a roll that already exists; none of them needed a new resolver.
 *
 * ## Said, never silent
 *
 * Every entry below carries the words for why. A modifier the player cannot see is
 * indistinguishable from the dice being unkind — that is the charter's clarity rule, and it
 * is the reason `Circumstance` is a table with a sentence in it rather than a number in a
 * function.
 *
 * ## A table, not a switch
 *
 * The same argument the spell vocabulary makes. A circumstance names the skills or the
 * categories it touches, so *fighting in the dark* is one row that already knows about every
 * perception-like skill in the game and about the next one somebody adds.
 */

import { Character } from '../types/Character';
import { SKILLS, SkillCategory, getSkillBonus } from '../types/Skills';

/**
 * What is true around a check, as plain facts.
 *
 * Deliberately not a map, an entity or a session: this feature may not depend on the
 * game-map feature, and more to the point a circumstance is a *fact about the moment* rather
 * than a fact about the renderer. The caller who has a map fills this in — see
 * `game-map/utils/SkillUses.ts`.
 *
 * Every field optional and absent meaning *no*, so a caller with nothing to say passes `{}`
 * and gets the check the game has always resolved.
 */
export interface Surroundings {
    /** No light to work by. */
    dark?: boolean;
    /** Ground that is burning, frozen or fouled, underfoot or within reach. */
    hazardous?: boolean;
    /** Somebody is swinging at them while they do it. */
    engaged?: boolean;
    /**
     * What the sky is doing. Only means anything above ground.
     *
     * A plain string rather than the world's `WeatherKind`, for the reason `Item.element`
     * is one: this feature may not depend on the world feature, and the rows below name the
     * two or three kinds they care about rather than needing the whole enum.
     */
    weather?: string;
    /** Behind something. Good for hiding, bad for reaching. */
    covered?: boolean;
    /** How many companions are lending a hand. */
    helpers?: number;
    /** Under the open sky, as opposed to underground. */
    outdoors?: boolean;
    /** Hurt, tired, or otherwise not at their best — see `Injuries`. */
    wounded?: boolean;
    /**
     * A tool on the belt that bears on *this* check, already resolved.
     *
     * A name and a number rather than an item, for the reason this whole interface takes
     * plain facts: this feature may not depend on the items feature, and a circumstance is a
     * fact about the moment rather than about a catalogue. Whoever has the character works
     * out which tool is worn and whether it helps the skill being rolled — see
     * `items/utils/Tools.ts` — and passes the answer.
     *
     * Absent when nothing is worn *or* when what is worn is no use here, which is the
     * common case and the one that matters: a crowbar must not quietly improve a Medicine
     * check.
     */
    tool?: { name: string; by: number };
    /**
     * And whatever is in the social slot, resolved the same way — see
     * `items/utils/SocialItems.ts`. A signet ring at a negotiation, a lute at a performance.
     */
    social?: { name: string; by: number };
}

/** One reason a check is harder or easier than it looks. */
export interface Circumstance {
    id: string;
    /** In the words to show the player. A modifier nobody can read is a broken die. */
    because: string;
    /** Whether it is true here. */
    when: (around: Surroundings) => boolean;
    /** The skills it moves by name. */
    skills?: string[];
    /** Or whole categories of them. A circumstance with neither moves everything. */
    categories?: SkillCategory[];
    /**
     * Skills it explicitly does **not** touch, whatever the categories say.
     *
     * Needed the moment a circumstance cuts both ways. The dark is a penalty to almost
     * everything physical and the single best thing that can happen to Stealth — and
     * writing that as a penalty row plus a bonus row gave a net of nought and printed
     * *in the dark* twice in the same sentence. Measured, which is the only way a
     * reading like that gets noticed.
     */
    except?: string[];
    /** How much. Negative is harder. */
    by: number;
}

/**
 * The most a pile of circumstances may move a check, either way.
 *
 * Six is a little over half the span of a trained skill (`getSkillBonus` tops out at ten), so
 * a bad moment is a real cost and never the whole of the answer. Without a ceiling, a wounded
 * character fighting in the dark in a storm on burning ground is a character who cannot pass
 * a check they are expert at — which is the hard-fail state the charter has no room for.
 */
export const CIRCUMSTANCE_LIMIT = 6;

/**
 * Everything the surroundings can say about a check.
 *
 * Small on purpose. Each row is a claim that one fact about the moment changes one kind of
 * effort, and where a claim would be a guess it is left out — an unmodified check is the
 * check the game has always resolved, which is a safe place to fall back to.
 */
export const CIRCUMSTANCES: Circumstance[] = [
    {
        id: 'dark',
        because: 'in the dark',
        when: around => around.dark === true,
        categories: [SkillCategory.PHYSICAL, SkillCategory.MENTAL],
        /* The one thing the dark is good for gets its own row below. */
        except: ['stealth'],
        by: -3
    },
    {
        id: 'dark-hands',
        because: 'working by feel',
        when: around => around.dark === true,
        skills: ['sleight_of_hand', 'smithing', 'crafting', 'alchemy', 'medicine'],
        by: -2
    },
    {
        /* The one thing the dark is good for. */
        id: 'dark-cover',
        because: 'with the dark to hide in',
        when: around => around.dark === true,
        skills: ['stealth'],
        by: 4
    },
    {
        id: 'engaged',
        because: 'with somebody swinging at you',
        when: around => around.engaged === true,
        by: -4
    },
    {
        id: 'engaged-fighting',
        because: 'both hands already busy',
        when: around => around.engaged === true,
        categories: [SkillCategory.COMBAT],
        /* Cancels most of the row above: fighting *is* what a combat skill is for. */
        by: 3
    },
    {
        id: 'hazard',
        because: 'on ground that is trying to hurt you',
        when: around => around.hazardous === true,
        by: -2
    },
    {
        id: 'cover',
        because: 'behind cover',
        when: around => around.covered === true,
        skills: ['stealth'],
        by: 3
    },
    {
        id: 'cover-reach',
        because: 'with something in the way',
        when: around => around.covered === true,
        skills: ['ranged_weapons', 'perception', 'sleight_of_hand'],
        by: -2
    },
    {
        id: 'weather-sight',
        because: 'in weather you cannot see through',
        when: around => around.outdoors === true
            && (around.weather === 'fog' || around.weather === 'snow' || around.weather === 'storm'),
        skills: ['perception', 'tracking', 'ranged_weapons'],
        by: -3
    },
    {
        id: 'weather-ground',
        because: 'on wet ground',
        when: around => around.outdoors === true
            && (around.weather === 'rain' || around.weather === 'storm'),
        skills: ['athletics', 'acrobatics', 'stealth'],
        by: -2
    },
    {
        /* Snow keeps a footprint far better than dry ground does. */
        id: 'weather-tracks',
        because: 'with prints held in the snow',
        when: around => around.outdoors === true && around.weather === 'snow',
        skills: ['tracking'],
        by: 4
    },
    {
        id: 'wounded',
        because: 'hurt',
        when: around => around.wounded === true,
        categories: [SkillCategory.PHYSICAL, SkillCategory.COMBAT],
        by: -2
    }
];

/** Whether a circumstance has anything to say about a particular skill. */
const touches = (circumstance: Circumstance, skillId: string): boolean => {
    if (circumstance.except?.includes(skillId)) return false;
    if (!circumstance.skills && !circumstance.categories) return true;
    if (circumstance.skills?.includes(skillId)) return true;

    const skill = SKILLS[skillId];
    return skill !== undefined && (circumstance.categories?.includes(skill.category) ?? false);
};

/** One reason, and what it was worth. */
export interface Applied {
    because: string;
    by: number;
}

/**
 * Every circumstance that bears on this check, and what each was worth.
 *
 * Returned as a list rather than a total so the caller can say *why* — the total is the
 * caller's arithmetic and the sentence is the point.
 */
export const circumstancesFor = (skillId: string, around: Surroundings): Applied[] => [
    ...CIRCUMSTANCES
        .filter(one => one.when(around) && touches(one, skillId))
        .map(one => ({ because: one.because, by: one.by })),

    /*
     * And whatever is on the belt, if it is any use here.
     *
     * Appended rather than written as a row in `CIRCUMSTANCES`, because a row carries a
     * *fixed* `by` and a fixed list of skills — and a tool's worth and the efforts it helps
     * are properties of the tool. Six rows, one per kind, would be the vocabulary copied
     * into a second place where it could go stale.
     *
     * The caller resolves which tool is held and whether it bears on *this* skill; by the
     * time it arrives here it is already a sentence and a number, which is the same shape
     * every other entry has. So it prints with its own reason, counts toward
     * `CIRCUMSTANCE_LIMIT` like everything else, and needed no new arithmetic at all.
     */
    ...(around.tool && around.tool.by !== 0
        ? [{ because: `with ${around.tool.name} to hand`, by: around.tool.by }]
        : []),
    ...(around.social && around.social.by !== 0
        ? [{ because: `with ${around.social.name}`, by: around.social.by }]
        : [])
];

/**
 * What the surroundings are worth, all told, bounded by `CIRCUMSTANCE_LIMIT`.
 *
 * Help is folded in here rather than kept apart, because to the check it is the same kind of
 * fact — somebody holding the other end of the beam is a circumstance.
 */
export const circumstanceBonus = (skillId: string, around: Surroundings): number => {
    const total = circumstancesFor(skillId, around).reduce((sum, one) => sum + one.by, 0)
        + helpBonus(around.helpers ?? 0);

    return Math.max(-CIRCUMSTANCE_LIMIT, Math.min(CIRCUMSTANCE_LIMIT, total));
};

/**
 * What a hand from a companion is worth.
 *
 * Diminishing, and firmly. The first pair of hands is worth having and the fourth is people
 * standing around a door — and without diminishing returns the answer to every check in the
 * game is *bring everybody*, which makes the party a single character with six bodies.
 */
export const helpBonus = (helpers: number): number => {
    if (helpers <= 0) return 0;
    return Math.min(4, 2 + Math.floor(Math.log2(helpers)));
};

// ---------------------------------------------------------------------------
// One skill lending another a hand
// ---------------------------------------------------------------------------

/** A claim that knowing one thing helps with another. */
export interface Synergy {
    /** The skill being attempted. */
    skill: string;
    /** Skills that inform it. */
    helpedBy: string[];
}

/**
 * The level a helping skill has to reach before it is worth anything.
 *
 * Three, because a synergy is *knowing enough about the neighbouring thing to bring it to
 * bear* rather than having heard of it. A first-level dabbler bringing a bonus to every
 * adjacent skill would make a character who spread themselves thin better than one who did
 * not, which is the opposite of what a skill system is for.
 */
export const SYNERGY_LEVEL = 3;

/** What one qualifying neighbour is worth, and what the ceiling is. */
export const SYNERGY_BONUS = 1;
export const SYNERGY_LIMIT = 3;

/**
 * Which skills inform which.
 *
 * A claim about the world rather than about the numbers, which is the test of whether a row
 * belongs: *a tracker reads ground, and reading ground is most of what survival is.* Where
 * the connection is only that two skills share an attribute, there is no row — that is
 * already paid for by the attribute.
 */
export const SYNERGIES: Synergy[] = [
    { skill: 'tracking', helpedBy: ['survival', 'perception', 'animal_handling'] },
    { skill: 'survival', helpedBy: ['tracking', 'animal_handling', 'medicine'] },
    { skill: 'investigation', helpedBy: ['perception', 'history', 'insight'] },
    { skill: 'perception', helpedBy: ['investigation', 'survival'] },
    { skill: 'insight', helpedBy: ['deception', 'persuasion', 'investigation'] },
    { skill: 'deception', helpedBy: ['insight', 'performance', 'sleight_of_hand'] },
    { skill: 'persuasion', helpedBy: ['insight', 'performance', 'deception'] },
    { skill: 'intimidation', helpedBy: ['insight', 'athletics', 'performance'] },
    { skill: 'performance', helpedBy: ['persuasion', 'deception', 'acrobatics'] },
    { skill: 'sleight_of_hand', helpedBy: ['stealth', 'acrobatics', 'crafting'] },
    { skill: 'stealth', helpedBy: ['acrobatics', 'survival', 'sleight_of_hand'] },
    { skill: 'acrobatics', helpedBy: ['athletics', 'dodge', 'stealth'] },
    { skill: 'athletics', helpedBy: ['acrobatics', 'survival'] },
    { skill: 'dodge', helpedBy: ['acrobatics', 'perception'] },
    { skill: 'medicine', helpedBy: ['alchemy', 'survival', 'investigation'] },
    { skill: 'alchemy', helpedBy: ['medicine', 'crafting', 'arcana'] },
    { skill: 'crafting', helpedBy: ['smithing', 'sleight_of_hand', 'investigation'] },
    { skill: 'smithing', helpedBy: ['crafting', 'athletics', 'alchemy'] },
    { skill: 'arcana', helpedBy: ['history', 'investigation', 'alchemy'] },
    { skill: 'religion', helpedBy: ['history', 'insight', 'channeling'] },
    { skill: 'channeling', helpedBy: ['religion', 'arcana'] },
    { skill: 'history', helpedBy: ['investigation', 'arcana', 'religion'] },
    { skill: 'animal_handling', helpedBy: ['survival', 'insight', 'tracking'] },
    { skill: 'melee_weapons', helpedBy: ['athletics', 'shields'] },
    { skill: 'ranged_weapons', helpedBy: ['perception', 'acrobatics'] },
    { skill: 'shields', helpedBy: ['melee_weapons', 'athletics'] }
];

/** The skills that inform a given one. */
export const helpersFor = (skillId: string): string[] =>
    SYNERGIES.find(one => one.skill === skillId)?.helpedBy ?? [];

/**
 * What this character's *other* skills are worth to this one, and which they are.
 *
 * Named rather than totalled, for the same reason the circumstances are: *Athletics, and it
 * helps that you climb* is a sentence, and `+1` is not.
 */
export const synergiesFor = (character: Character, skillId: string): Applied[] =>
    helpersFor(skillId)
        .filter(id => (character.skills?.[id]?.level ?? 0) >= SYNERGY_LEVEL)
        .slice(0, SYNERGY_LIMIT)
        .map(id => ({ because: `it helps that you know ${SKILLS[id]?.name ?? id}`, by: SYNERGY_BONUS }));

/** What the character's neighbouring skills are worth here. */
export const synergyBonus = (character: Character, skillId: string): number =>
    Math.min(SYNERGY_LIMIT * SYNERGY_BONUS,
        synergiesFor(character, skillId).reduce((sum, one) => sum + one.by, 0));

// ---------------------------------------------------------------------------
// The whole party against one thing
// ---------------------------------------------------------------------------

/** Who leads a group attempt, and who is holding the other end. */
export interface GroupAttempt {
    /** The best of them at this, who makes the roll. */
    leader: Character;
    /** Everybody else who is trained enough to be useful. */
    helpers: Character[];
    /** Anybody who could only get in the way. */
    bystanders: Character[];
}

/**
 * How a party attempts one thing together.
 *
 * **The specialist leads and the others hold the rope.** The alternative — everybody rolls
 * and successes are counted — reads well and fails the charter's no-weak-link line: it makes
 * a party's worst member the reason a party fails, and it makes adding a sixth character to
 * the roster a liability. Here nobody is ever a liability; they are a small bonus or they
 * stand aside.
 *
 * Trained enough means `SYNERGY_LEVEL`, the same bar a neighbouring skill has to clear, and
 * for the same reason: somebody who has heard of lockpicking is not helping with the lock.
 */
export const groupAttempt = (party: Character[], skillId: string): GroupAttempt | null => {
    if (party.length === 0) return null;

    const rank = (who: Character) => (who.skills?.[skillId]?.level ?? 0);
    const sorted = [...party].sort((a, b) => rank(b) - rank(a));

    const [leader, ...rest] = sorted;

    return {
        leader,
        helpers: rest.filter(who => rank(who) >= SYNERGY_LEVEL),
        bystanders: rest.filter(who => rank(who) < SYNERGY_LEVEL)
    };
};

// ---------------------------------------------------------------------------
// A contest that takes more than a moment
// ---------------------------------------------------------------------------

/**
 * A check resolved over several rounds.
 *
 * Some things are not one roll: forcing a barred gate, tracking a quarry over a day, talking
 * a garrison out of a fight. The shape is *accumulate margin until it is enough, or until you
 * run out of chances* — which is also the shape that lets a party fail slowly and visibly
 * rather than on one unlucky die, and that is why the charter likes it.
 */
export interface Contest {
    /** How much margin the attempt needs, all told. */
    needed: number;
    /** How much has been made so far. Negative margin counts against it. */
    made: number;
    /** How many attempts are left. */
    left: number;
    /** What was said after each round, newest last. */
    rounds: string[];
}

/** Begin one. */
export const beginContest = (needed: number, rounds: number): Contest => ({
    needed,
    made: 0,
    left: rounds,
    rounds: []
});

/**
 * Take one more round at it.
 *
 * A round that goes badly takes progress *away*, bounded at nothing — a gate you have been
 * levering at does not become more barred than it was, and letting the total go negative
 * would make a run of bad rolls unrecoverable, which is the thing being avoided.
 */
export const pressOn = (contest: Contest, margin: number, said: string): Contest => ({
    needed: contest.needed,
    made: Math.max(0, contest.made + margin),
    left: Math.max(0, contest.left - 1),
    rounds: [...contest.rounds, said]
});

/** Whether it is done, and how it went. */
export const contestState = (contest: Contest): 'won' | 'lost' | 'going' => {
    if (contest.made >= contest.needed) return 'won';
    return contest.left <= 0 ? 'lost' : 'going';
};

/** How far along it is, for a bar the player can watch fill. */
export const contestProgress = (contest: Contest): number =>
    contest.needed <= 0 ? 1 : Math.min(1, contest.made / contest.needed);

/**
 * Everything the modifiers are worth for one character attempting one skill here.
 *
 * The seam the callers actually want: one number, and the sentences behind it.
 */
export const modifiersFor = (options: {
    character: Character;
    skillId: string;
    around?: Surroundings;
}): { total: number; reasons: Applied[] } => {
    const around = options.around ?? {};

    const reasons = [
        ...circumstancesFor(options.skillId, around),
        ...synergiesFor(options.character, options.skillId)
    ];

    const helpers = around.helpers ?? 0;
    if (helpers > 0) {
        reasons.push({
            because: helpers === 1 ? 'with a hand from somebody' : `with ${helpers} of you on it`,
            by: helpBonus(helpers)
        });
    }

    return {
        total: circumstanceBonus(options.skillId, around)
            + synergyBonus(options.character, options.skillId),
        reasons
    };
};

/** What a character brings to a skill before any of the above — for showing a player. */
export const skillStanding = (character: Character, skillId: string): number =>
    getSkillBonus(character.skills?.[skillId]?.level ?? 0);
