/**
 * Composite quest generation.
 *
 * Motivators and **jobs** are drawn from separate tables and paired, which is the whole
 * point: the same errand behind a sick child and behind a debt collector are different
 * quests. Pairing eleven motivators with thirty job shapes gives three hundred and thirty
 * combinations from two small tables, which is what keeps generated content from reading as
 * formulaic.
 *
 * ## What changed when jobs became lists of steps
 *
 * The job half used to be one `buildTask` function with a `switch` in it, drawing a single
 * task from nine kinds. Every quest in the game was therefore the same quest with different
 * nouns. It is now a **template**: a named shape with a list of step builders, in
 * `data/Templates.ts`, and this module's job is to pick one the world can actually supply
 * and fill it in.
 *
 * "Can actually supply" is the load-bearing part. A builder returns null when the world has
 * nothing for it — a delivery needs two settlements, a hunt needs somewhere to hunt — and a
 * template with any null step is **dropped rather than patched**. That is why there are
 * thirty templates: a frontier town with no neighbours and no ruins can still be asked for
 * plenty, and nothing it offers will be a job that cannot be finished.
 *
 * ## And who is offering
 *
 * A quest now belongs to a **trade** rather than to a notice board, because the party takes
 * work in conversation. The board is generated per settlement as it always was — pure in the
 * location seed, so the same work is waiting on every visit (charter: deterministic
 * acquisition) — and each job is stamped with the role that posts it.
 *
 * Seeded per location (ADR-005).
 */

import { Rng } from '../../../shared/utils/Rng';
import { Character, Race } from '../../character-builder/types/Character';
import { Motivator, Quest, QuestGiver } from '../types/Quest';
import { QuestStep } from '../types/Step';
import { COMMODITIES } from '../../trade/utils/Cargo';
import { FACTIONS, FactionId } from '../../factions/types/Faction';
import {
    QUEST_TEMPLATES, QuestTemplate, QuestWorld, QuestSite
} from '../data/Templates';

export type { QuestSite } from '../data/Templates';
export { QUEST_ROLES, templatesForRole } from '../data/Templates';

const GIVER_NAMES = [
    'Aldith', 'Brannoc', 'Cynwise', 'Dunstan', 'Eadgyth', 'Frideswide',
    'Godric', 'Hereward', 'Leofric', 'Mildgyth', 'Osgar', 'Wulfstan'
];

/**
 * Motivator templates.
 *
 * `{giver}` is filled with the NPC's name. Every entry carries both outcomes, because the
 * failure branch is what gives the work weight — the vision's "if you fail, the daughter
 * dies, and that NPC now hates your party".
 */
const MOTIVATORS: Array<Omit<Motivator, 'summary'> & { template: string }> = [
    {
        id: 'sick_child',
        template: "{giver}'s daughter has been feverish for nine days.",
        successOutcome: 'The fever breaks. {giver} will not forget it.',
        failureOutcome: '{giver} buried her on a cold morning, and knows you did not come.',
        successDisposition: 3,
        failureDisposition: -4
    },
    {
        id: 'debt',
        template: '{giver} owes money to people who do not send letters twice.',
        successOutcome: 'The debt is settled. {giver} breathes again.',
        failureOutcome: 'They came for {giver} in the night. Nobody asks where.',
        successDisposition: 2,
        failureDisposition: -3
    },
    {
        id: 'winter_stores',
        template: '{giver} is short of stores and winter is not waiting.',
        successOutcome: 'The stores hold. {giver} sees the season out.',
        failureOutcome: '{giver} ate badly and lost two of the household.',
        successDisposition: 2,
        failureDisposition: -2
    },
    {
        id: 'missing_brother',
        template: "{giver}'s brother went out to the old places and did not come back.",
        successOutcome: '{giver} has an answer at last, which is more than most get.',
        failureOutcome: '{giver} still sets a place at the table. You could have told them.',
        successDisposition: 3,
        failureDisposition: -3
    },
    {
        id: 'shrine',
        template: '{giver} keeps a shrine nobody else attends any more.',
        successOutcome: 'The lamps are lit again, and {giver} counts you a friend of it.',
        failureOutcome: 'The shrine went dark. {giver} says nothing, which is worse.',
        successDisposition: 2,
        failureDisposition: -2
    },
    {
        id: 'reputation',
        template: '{giver} has been called a coward once too often.',
        successOutcome: '{giver} walks the market like a person again.',
        failureOutcome: 'The name stuck. {giver} blames you for the half of it you owned.',
        successDisposition: 2,
        failureDisposition: -2
    },
    {
        id: 'oath',
        template: '{giver} swore something rash and has run out of ways to avoid it.',
        successOutcome: 'The oath is kept. {giver} is lighter for it.',
        failureOutcome: '{giver} is forsworn, and everybody knows who helped them fail.',
        successDisposition: 3,
        failureDisposition: -3
    },
    {
        id: 'levy',
        template: '{giver} has been assessed for a levy they cannot possibly meet.',
        successOutcome: 'The assessment is answered. {giver} keeps the roof over them.',
        failureOutcome: 'They took the house. {giver} works someone else\'s land now.',
        successDisposition: 2,
        failureDisposition: -3
    },
    {
        id: 'inheritance',
        template: '{giver} stands to inherit, if anyone can prove where the old man went.',
        successOutcome: '{giver} signs for it, and remembers who made that possible.',
        failureOutcome: 'The claim lapsed to a cousin. {giver} took it badly, and personally.',
        successDisposition: 3,
        failureDisposition: -2
    },
    {
        id: 'apprentice',
        template: "{giver}'s apprentice ran off, and the work will not do itself.",
        successOutcome: 'The bench is manned again. {giver} says you have a trade if you want it.',
        failureOutcome: '{giver} closed the shop. Two families lost a living by it.',
        successDisposition: 2,
        failureDisposition: -2
    },
    {
        id: 'rumour',
        template: '{giver} has heard a thing about the old places and cannot let it alone.',
        successOutcome: '{giver} has the truth of it, and tells it badly to everyone.',
        failureOutcome: '{giver} went to look themselves. They have not come back.',
        successDisposition: 2,
        failureDisposition: -3
    }
];
/**
 * The standing a `standing` step asks for.
 *
 * `warm` on `standingLabel`'s scale. Matching a label the player already reads is the whole
 * point — a target of, say, twelve would be a private second scale for a number the faction
 * panel is already showing them.
 */
export const WARM_STANDING = 8;

const fill = (template: string, giverName: string): string =>
    template.replace(/\{giver\}/g, giverName);

const buildMotivator = (rng: Rng, giverName: string): Motivator => {
    const template = rng.pick(MOTIVATORS);
    return {
        id: template.id,
        summary: fill(template.template, giverName),
        successOutcome: fill(template.successOutcome, giverName),
        failureOutcome: fill(template.failureOutcome, giverName),
        successDisposition: template.successDisposition,
        failureDisposition: template.failureDisposition
    };
};

/**
 * Every step of a template, or null if the world cannot tell this story.
 *
 * All or nothing on purpose. A template with one unbuildable step could be patched by
 * dropping that step, and the result would be a job whose title promises a hunt and whose
 * body is an errand. Better to tell a different story.
 */
const buildSteps = (template: QuestTemplate, world: QuestWorld): QuestStep[] | null => {
    const steps: QuestStep[] = [];

    /*
     * One ruin per job, chosen here rather than by each step.
     *
     * Every step gets its own stream, so a step that picked *a site* picked its own: *The wards
     * are failing* said *"Travel to the Cold Delve"* and then wanted the kills *"around the
     * Starving Catacomb"*. Measured over 240 generated jobs, 31 named two different ruins.
     */
    const site = world.site !== undefined
        ? world.site
        : world.sites.length === 0 ? null : world.rng.derive('site').pick(world.sites);

    for (const [index, builder] of template.steps.entries()) {
        const step = builder({ ...world, site, rng: world.rng.derive(`step:${index}`) });
        if (!step) return null;
        steps.push(step);
    }

    return steps;
};

/** The title, with whatever the steps turned out to be about written into it. */
const titleFor = (template: QuestTemplate, steps: QuestStep[]): string => {
    const place = steps.find(step => step.locationName)?.locationName;
    const quarry = steps.find(step => step.targetRaceName)?.targetRaceName;

    return template.title
        .replace(/\{place\}/g, place ?? 'the old places')
        .replace(/\{quarry\}/g, quarry ?? 'the vermin');
};

/**
 * What a job is worth.
 *
 * Per **step**, because a three-part job is three times the walking. Scaled by party level
 * the way it always was, and nudged by how far out the furthest step sends them.
 */
const rewardFor = (steps: QuestStep[], partyLevel: number, sites: QuestSite[]): {
    experienceReward: number; goldReward: number
} => {
    const reach = Math.max(1, ...sites.map(site => site.difficulty ?? 1));
    const weight = steps.length * (1 + reach * 0.15);

    return {
        experienceReward: Math.round(60 * weight * partyLevel),
        goldReward: Math.round(12 * weight * partyLevel)
    };
};

export interface QuestGenerationOptions {
    rng: Rng;
    /**
     * Names nobody giving work may have: the party's own. A job-giver in Yewdale was called
     * Brannoc, the player character's name, in the 2026-10-07 playtest — *"Report back to
     * Brannoc"* read as reporting to yourself.
     */
    avoidNames?: string[];
    locationId: string;
    locationName: string;
    /** Scales rewards, counts and how hard the skill checks are. */
    partyLevel?: number;
    count?: number;
    /**
     * Who holds the settlement, if anyone.
     *
     * Recorded on the giver so the quest log can say whose work it is, and so completing it
     * can be credited to the right power. A job is never *gated* on standing — the charter
     * forbids that — but it is no longer anonymous.
     */
    faction?: string;
    /**
     * Dungeons near enough to be worth sending somebody to, nearest first.
     *
     * Supplied by the caller because quest generation must not know how the world is stored
     * — locations are position-addressed and produced by a chunk generator (ADR-010), and a
     * module that reached into that could not be called from a test.
     *
     * Empty is a valid answer: it simply rules out every template that names somewhere.
     */
    sites?: QuestSite[];
    /** Settlements near enough to carry a cargo to. Empty rules out the delivery work. */
    towns?: QuestSite[];
    /** The roster, so a job can name what it wants killed. */
    roster?: Race[];
    /**
     * Only offer work these trades post.
     *
     * Used when a *person* is asked what they have going, rather than when a settlement is
     * asked what it is offering. Absent means everything the town has.
     */
    roles?: string[];
}

/**
 * The work a settlement is offering.
 *
 * Pure in the location seed, so the board reads the same on every visit — and because quests
 * never expire (charter), an unaccepted quest is simply still there later.
 */
export const generateQuestsForLocation = (options: QuestGenerationOptions): Quest[] => {
    const {
        rng, locationId, locationName, partyLevel = 1, count = 4, faction,
        sites = [], towns = [], roster = [], roles, avoidNames = []
    } = options;

    /* The pool with the party's names taken out, compared on the first word and without case. */
    const taken = new Set(avoidNames.map(name => name.split(/\s+/)[0].toLowerCase()));
    const giverPool = GIVER_NAMES.filter(name => !taken.has(name.toLowerCase()));
    const givers = giverPool.length > 0 ? giverPool : GIVER_NAMES;

    const holderName = faction ? FACTIONS[faction as FactionId]?.name ?? faction : undefined;

    const goods = COMMODITIES.map(commodity => ({ id: commodity.tag, name: commodity.name }));

    const allowed = roles
        ? QUEST_TEMPLATES.filter(template =>
            template.roles.some(role => roles.includes(role)))
        : QUEST_TEMPLATES;

    /*
     * A settlement with nobody in it to ask has no work, and says so by having none.
     *
     * Not a defensive nicety: found by measurement, and it was a **crash**. A camp is
     * two shelters and a fire, and every trade that posts work is a building it does not
     * have — so the filtered list came back empty and the draw threw on the way into the
     * first hamlet on the map.
     */
    if (allowed.length === 0) return [];

    /**
     * Where there is a guildhall, the first job on the board is the guild's.
     *
     * The guildmaster's own line is *"Work is on the board"*, and a guildhall with
     * nothing going is the one place in a settlement where having nothing to offer reads
     * as a fault rather than as a quiet week. Measured before this: 27 of the 31
     * settlements with a guildmaster had work from them, so four in thirty-one opened
     * that door on an empty hand.
     *
     * One job, not the whole board. A guild that posted everything would make every
     * other trade in town scenery, which is the arrangement this refactor was getting
     * away from.
     */
    const guildHere = !roles || roles.includes('guildmaster');

    const guildWork = QUEST_TEMPLATES.filter(template =>
        template.roles.includes('guildmaster'));

    /*
     * No two jobs on one board telling the same story.
     *
     * Each quest draws from its own labelled stream (ADR-005), which keeps them independent
     * and lets two of them land on the same template. Re-drawn from a labelled sub-stream
     * rather than by advancing the original, so the determinism holds: the same board is the
     * same board on every visit.
     *
     * Bounded, after which the repeat stands — a settlement with one ruin beside it
     * genuinely has repeats available to it, and looping until unique would either hang or
     * quietly widen the region.
     */
    const told = new Set<string>();
    const quests: Quest[] = [];

    for (let index = 0; index < count; index += 1) {
        const stream = rng.derive(`quest:${index}`);
        const giverName = stream.derive('giver').pick(givers);

        const world: QuestWorld = {
            rng: stream.derive('world'),
            hereId: locationId,
            hereName: locationName,
            sites,
            towns,
            roster,
            goods,
            factionId: faction,
            factionName: holderName,
            partyLevel,
            rolesHere: roles
        };

        let built: { template: QuestTemplate; steps: QuestStep[] } | null = null;

        /* The guild takes the first slot where there is a guild. */
        const guildSlot = index === 0 && guildHere && guildWork.length > 0;

        /*
         * And falls back to the rest of the board rather than posting nothing.
         *
         * A template that cannot build its steps here — no ruin within reach, no
         * faction holding the place, nothing to carry — produced **no quest at all**
         * for that slot, and the guild slot is the one where that is worst: measured at
         * nought of nineteen settlements whose guildmaster had anything to say, because
         * every job they could post wanted a ruin nearby and some towns have none.
         *
         * Two pools tried in order, so the guild still gets first refusal and the slot
         * still yields something. The role below follows what was actually built rather
         * than what was hoped for, or the fallback would post a hunter’s job under a
         * guildmaster who has nothing to do with it.
         */
        const pools = guildSlot ? [guildWork, allowed] : [allowed];

        let fromGuild = false;

        for (const pool of pools) {
            if (built) break;

            /*
             * The pool is **walked**, not sampled.
             *
             * This took eight random draws and gave up, which is a coin toss dressed as
             * a search: a slot whose pool holds two buildable templates out of thirteen
             * misses both about a quarter of the time and posts nothing at all. Measured
             * on the guild slot, where it is worst — but every slot had it, which is why
             * settlements quietly came out with two jobs on a board asking for four.
             *
             * Shuffled first, so which of several buildable templates is chosen stays a
             * draw; walked after, so *is there one* stops being one.
             *
             * Untold templates first and told ones after, because a board repeating a
             * story is worse than a varied board and far better than an empty slot.
             */
            const order = stream.derive('order').shuffle(pool);

            const tries = [
                ...order.filter(one => !told.has(one.id)),
                ...order.filter(one => told.has(one.id))
            ];

            for (const template of tries) {
                const steps = buildSteps(template, {
                    ...world,
                    rng: stream.derive(`steps:${template.id}`)
                });

                if (steps) {
                    built = { template, steps };
                    fromGuild = pool === guildWork;
                    break;
                }
            }
        }

        if (!built) continue;
        told.add(built.template.id);

        const { template, steps } = built;

        quests.push({
            id: `quest_${locationId}_${index}`,
            title: titleFor(template, steps),
            giver: {
                id: `giver_${locationId}_${index}`,
                name: giverName,
                locationId,
                locationName,
                faction,
                /*
                 * Whose door to knock on — and it has to be a door this town has.
                 *
                 * Drawn from the trades the template posts to **that the settlement
                 * actually contains**, rather than from the template's whole list.
                 * Filtering the templates alone was not enough and the measurement said
                 * so plainly: 191 of 312 jobs came out posted by somebody who was not in
                 * the town, because a template qualifies if *any* of its four trades is
                 * present and the draw then picked freely among all four.
                 */
                role: fromGuild
                    ? 'guildmaster'
                    : stream.derive('role').pick(
                        roles
                            ? template.roles.filter(role => roles.includes(role))
                            : template.roles
                    )
            },
            motivator: buildMotivator(stream.derive('motivator'), giverName),
            steps,
            at: 0,
            status: 'offered',
            turnInAt: template.turnInAt,
            ...rewardFor(steps, partyLevel, sites)
        });
    }

    return quests;
};

/**
 * A job that comes out of a companion's own history.
 *
 * The vision's "intertwined backstories" hook: the person travelling with you has something
 * unfinished, and it is a quest like any other except that the giver is in the party.
 */
export const generateCompanionQuest = (options: {
    rng: Rng;
    companion: Character;
    partyLevel?: number;
    sites?: QuestSite[];
    towns?: QuestSite[];
    roster?: Race[];
}): Quest | null => {
    const { rng, companion, partyLevel = 1, sites = [], towns = [], roster = [] } = options;
    const lifeEvent = companion.lifeEvent;
    if (!lifeEvent?.homeName) return null;

    const locationId = `home_${lifeEvent.homeName.toLowerCase()}`;

    const giver: QuestGiver = {
        id: `giver_companion_${companion.id}`,
        name: companion.name,
        locationId,
        locationName: lifeEvent.homeName
    };

    const motivator: Motivator = {
        id: `companion_${lifeEvent.id}`,
        summary: `${companion.name}: "${lifeEvent.summary}"`,
        successOutcome: `${companion.name} has squared something that was owed.`,
        failureOutcome:
            `${companion.name} does not raise it again, and does not look at you the same way.`,
        successDisposition: 3,
        failureDisposition: -2
    };

    const world: QuestWorld = {
        rng: rng.derive('world'),
        hereId: locationId,
        hereName: lifeEvent.homeName,
        sites,
        towns,
        roster,
        goods: COMMODITIES.map(commodity => ({ id: commodity.tag, name: commodity.name })),
        partyLevel
    };

    /*
     * Any shape the world can tell, and the companion is the one who wants it done — so it
     * is handed back to them, which is to say to the party. `turnInAt: 'giver'` against a
     * home town nobody can visit would be a job that can never be closed.
     */
    let steps: QuestStep[] | null = null;
    for (let attempt = 0; attempt < 8 && !steps; attempt += 1) {
        const pick = rng.derive(`try:${attempt}`);
        steps = buildSteps(pick.pick(QUEST_TEMPLATES), { ...world, rng: pick.derive('steps') });
    }

    if (!steps) return null;

    return {
        id: `quest_companion_${companion.id}`,
        title: `${companion.name}'s business in ${lifeEvent.homeName}`,
        giver,
        motivator,
        steps,
        at: 0,
        status: 'offered',
        turnInAt: 'guild',
        fromCompanionId: companion.id,
        ...rewardFor(steps, partyLevel, sites)
    };
};
