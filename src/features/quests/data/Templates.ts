/**
 * The shapes a job can take.
 *
 * ## Why templates rather than a switch
 *
 * The generator used to draw **one task** from a weighted list and wrap a motivator round
 * it. Every quest in the game was therefore the same quest with different nouns: go and do
 * one thing, come back when the number is met. The vision asks for the opposite — a job that
 * is a small story, with a middle.
 *
 * A template is that story as **a list of step builders**. `hunt_the_source` is *find out
 * where they are coming from, go there, and put a stop to it*, and it reads that way in the
 * log because the log now shows all three. The vocabulary lesson the spell system and the
 * creature traits both learned applies here too: a vocabulary can be authored as data, a
 * `switch` cannot, and these are records.
 *
 * ## What a template may ask for
 *
 * Each builder is handed the world the caller could find — the ruins nearby, the towns, the
 * roster, the commodities — and returns a step **or null**. Null means *this template cannot
 * be told here*: a delivery needs two settlements, a hunt needs somewhere to hunt. The
 * generator drops any template that cannot fill all of its steps, which is why there are
 * thirty of them rather than five. A frontier town with no neighbours still has plenty to
 * ask for.
 *
 * ## Depth, concretely
 *
 * - Every template names **who to report back to**, and most of them end with a step that is
 *   about a person rather than a number.
 * - Fourteen of them contain a `defeat` step, so combat is a normal part of the work rather
 *   than a separate kind of quest.
 * - Eleven ask for a **skill** — the game has twenty-two and no job had ever wanted one.
 * - Three ask the party to **make** something, which is the first thing in the world to want
 *   the crafting system's output.
 */

import { Rng } from '../../../shared/utils/Rng';
import { counted } from '../../../shared/utils/Words';
import { QuestStep } from '../types/Step';
import { Race } from '../../character-builder/types/Character';
import { tierForDifficulty, racesUpTo } from '../../world/utils/Threat';
import { livesOnLand } from '../../world/utils/Habitat';

/** A place a job can send somebody, as the caller was able to describe it. */
export interface QuestSite {
    id: string;
    name: string;
    kind?: string;
    /** How far out it is, for wording and for reward scaling. */
    difficulty?: number;
}

/** Everything a step builder is allowed to know. */
export interface QuestWorld {
    rng: Rng;
    /** Where the job is being posted. */
    hereId: string;
    hereName: string;
    /** Ruins and the like, nearest first. May be empty. */
    sites: QuestSite[];
    /** Other settlements, nearest first. May be empty. */
    towns: QuestSite[];
    /** What lives around here, for a job that names its quarry. */
    roster: Race[];
    /** Commodities the world trades, by id and name. */
    goods: Array<{ id: string; name: string }>;
    /** The power holding this settlement, if any. */
    factionId?: string;
    factionName?: string;
    /** Scales counts and difficulties. */
    partyLevel: number;
    /**
     * The trades this settlement actually has, when known. A step that sends the party to
     * speak to somebody *here* is only built for a trade on this list, so a job never names a
     * magistrate the town has not got. Absent means unknown, and anyone is assumed.
     */
    rolesHere?: string[];
    /**
     * The one ruin this job is about, chosen once for the whole job — see `buildSteps`.
     * Absent when a builder is called on its own; `someSite` then picks as it always did.
     */
    site?: QuestSite | null;
}

/** A step, or null when the world cannot supply one. */
export type StepBuilder = (world: QuestWorld) => QuestStep | null;

export interface QuestTemplate {
    id: string;
    /** Shown as the quest's name, with `{place}` and `{quarry}` filled in. */
    title: string;
    /**
     * Which motivators suit this shape.
     *
     * Not a hard pairing — the point of generating the two independently is that a fetch
     * behind a sick child differs from the same fetch behind a debt. This only keeps the
     * pairing from being absurd: nobody's dying child needs a consignment of salt fish.
     */
    tone: 'desperate' | 'practical' | 'proud' | 'any';
    /**
     * The reasons that can be behind it, by id (`Motivators.ts`): one of them is drawn. A reason
     * drawn from all of them explained five goblins with a feverish daughter.
     */
    motives: string[];
    /** Where the reward is paid. Guild work settles at any guildhall. */
    turnInAt: 'giver' | 'guild';
    /** Which trade posts this. The party finds the job by talking to one of these. */
    roles: string[];
    steps: StepBuilder[];
}

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

const scaled = (world: QuestWorld, base: number, per = 1): number =>
    Math.max(1, Math.round(base + (world.partyLevel - 1) * per));

/** A check the party's best member has a fair chance at, and a poor one at low level. */
const checkFor = (world: QuestWorld, hardness: number): number =>
    Math.round(8 + hardness + world.partyLevel * 0.8);


const someSite = (world: QuestWorld): QuestSite | null =>
    world.site !== undefined
        ? world.site
        : world.sites.length === 0 ? null : world.rng.derive('site').pick(world.sites);

const someTown = (world: QuestWorld): QuestSite | null =>
    world.towns.length === 0 ? null : world.rng.derive('town').pick(world.towns);

const someQuarry = (world: QuestWorld): Race | null =>
    world.roster.length === 0 ? null : world.rng.derive('quarry').pick(world.roster);

/* ---- the individual steps ------------------------------------------------- */

const speakTo = (role: string, roleName: string, where: 'here' | 'site' | 'town'): StepBuilder =>
    world => {
        const place = where === 'here'
            ? { id: world.hereId, name: world.hereName }
            : where === 'town' ? someTown(world) : someSite(world);
        if (!place) return null;

        /*
         * Nobody to speak to, so no step: the generator falls back to another job. Reported
         * from a playtest: Greywater's guild posted *"Speak to the magistrate in Greywater"*,
         * and Greywater's board listed eight trades and no magistrate.
         */
        if (where === 'here' && world.rolesHere && !world.rolesHere.includes(role)) return null;

        return {
            kind: 'speak',
            description: `Speak to ${roleName} in ${place.name}`,
            required: 1,
            progress: 0,
            locationId: place.id,
            locationName: place.name,
            role,
            roleName
        };
    };

const testSkill = (skillId: string, skillName: string, phrasing: string, hardness: number)
: StepBuilder => world => ({
    kind: 'skill',
    description: phrasing,
    required: 1,
    progress: 0,
    skillId,
    skillName,
    difficulty: checkFor(world, hardness)
});

const goTo = (where: 'site' | 'town'): StepBuilder => world => {
    const place = where === 'town' ? someTown(world) : someSite(world);
    if (!place) return null;

    return {
        kind: 'reach',
        description: `Travel to ${place.name}`,
        required: 1,
        progress: 0,
        locationId: place.id,
        locationName: place.name
    };
};

const killAt = (count: number, where: 'site' | 'anywhere' = 'site'): StepBuilder => world => {
    /*
     * The job's own site, and something that site can field.
     *
     * The place was `nearestSite` while every other step used `someSite`, so *The wards are
     * failing* sent the party to the Cold Delve and then wanted the kills around the Starving
     * Catacomb. And the quarry came from the whole roster: Hartwell offered a level-1 party
     * *"3 Cyclops around the Starving Catacomb"*, a one-floor lair whose threat ceiling keeps
     * anything like a cyclops out of it — and a kill only counts where the job says. Now the
     * quarry is drawn from what the site's difficulty allows (the town's, for a job that names
     * no place), and arriving at the site makes sure enough of them are there — see
     * `placeQuarry` in `game-map/utils/Spawning.ts`.
     */
    const place = where === 'site' ? someSite(world) : null;
    if (where === 'site' && !place) return null;

    const ceiling = tierForDifficulty(Math.max(1, place?.difficulty ?? world.partyLevel));
    /* Nothing that needs water: a ruin or the country around a town seldom has any, and it would never be met there. */
    const quarry = someQuarry({ ...world, roster: racesUpTo(ceiling, world.roster).filter(livesOnLand) })
        ?? someQuarry(world);
    if (!quarry) return null;

    const wanted = scaled(world, count, 0.4);

    return {
        kind: 'defeat',
        description: place
            ? `Put down ${counted(wanted, quarry.name)} around ${place.name}`
            : `Put down ${counted(wanted, quarry.name)}`,
        required: wanted,
        progress: 0,
        targetRaceId: quarry.id,
        targetRaceName: quarry.name,
        locationId: place?.id,
        locationName: place?.name
    };
};

/** Around a ruin where there is one near; else in the country around the town, where they turn up too (`Quarry.ts`). */
const killAround = (count: number): StepBuilder => world => killAt(count)(world) ?? killAt(count, 'anywhere')(world);

const gather = (category: string, noun: string, count: number): StepBuilder => world => {
    const wanted = scaled(world, count, 0.5);
    return {
        kind: 'collect',
        description: `Gather ${wanted} ${noun}`,
        required: wanted,
        progress: 0,
        itemCategory: category
    };
};

const clearPlace: StepBuilder = world => {
    const place = someSite(world);
    if (!place) return null;

    return {
        kind: 'clear',
        description: `Finish what is in ${place.name}`,
        required: 1,
        progress: 0,
        locationId: place.id,
        locationName: place.name
    };
};

const delveTo = (depth: number): StepBuilder => world => {
    const place = someSite(world);
    if (!place) return null;

    const wanted = Math.max(2, Math.min(6, scaled(world, depth, 0.3)));

    return {
        kind: 'delve',
        description: `Get down to level ${wanted} of ${place.name}`,
        required: wanted,
        progress: 0,
        locationId: place.id,
        locationName: place.name
    };
};

const takeQuarter: StepBuilder = world => {
    const place = someSite(world);
    if (!place) return null;

    return {
        kind: 'quarter',
        description: `Break whoever holds a quarter of ${place.name}`,
        required: 1,
        progress: 0,
        locationId: place.id,
        locationName: place.name
    };
};

const carryGoods = (count: number): StepBuilder => world => {
    if (world.goods.length === 0) return null;
    const town = someTown(world);
    if (!town) return null;

    const cargo = world.rng.derive('cargo').pick(world.goods);
    const wanted = scaled(world, count, 0.6);

    return {
        kind: 'deliver',
        description: `Sell ${wanted} ${wanted === 1 ? 'load' : 'loads'} of ${cargo.name.toLowerCase()} in ${town.name}`,
        required: wanted,
        progress: 0,
        commodityId: cargo.id,
        commodityName: cargo.name,
        locationId: town.id,
        locationName: town.name
    };
};

const forgeSomething = (category: string, noun: string): StepBuilder => () => ({
    kind: 'forge',
    description: `Forge ${noun}`,
    required: 1,
    progress: 0,
    forgeCategory: category
});

const takeSomebodyOn: StepBuilder = () => ({
    kind: 'hire',
    description: 'Take somebody on at a guild',
    required: 1,
    progress: 0
});

const standWell = (wanted: number): StepBuilder => world => {
    if (!world.factionId) return null;

    return {
        kind: 'standing',
        description: `Stand well with ${world.factionName ?? 'them'}`,
        required: scaled(world, wanted, 0.5),
        progress: 0,
        factionId: world.factionId,
        factionName: world.factionName
    };
};

// ---------------------------------------------------------------------------
// The catalogue
// ---------------------------------------------------------------------------

/**
 * Thirty jobs.
 *
 * Roughly a third are one step — a town has ordinary errands and a quest log of nothing but
 * three-act stories would be as monotonous as a log of nothing but fetches. The rest have a
 * middle, and the middle is usually a person.
 */
export const QUEST_TEMPLATES: QuestTemplate[] = [
    // ---- Errands: one step, and the bulk of a small town's work --------------
    {
        id: 'simple_cull',
        title: 'Thinning {quarry}',
        tone: 'practical',
        motives: ['pens_raided', 'kept_in', 'watch_tired', 'reputation'],
        turnInAt: 'giver',
        roles: ['reeve', 'elder', 'guildmaster', 'watchman'],
        steps: [killAround(4)]
    },
    /*
     * What a village can ask for that has a chapel, a guesthouse and a stall, and neither a ruin nor
     * another town within reach. Without these the first village of a new game offered one job, four
     * times over: "Something from the hedgerows" was all that could be built there.
     */
    {
        id: 'the_bounds',
        title: 'Walking the bounds',
        tone: 'practical',
        motives: ['kept_in', 'pens_raided', 'watch_tired'],
        turnInAt: 'giver',
        roles: ['elder', 'reeve', 'shepherd'],
        steps: [
            testSkill('survival', 'Survival', 'Walk the bounds, and read what has been coming over them', 1),
            killAround(2)
        ]
    },
    {
        id: 'a_night_at_the_bedside',
        title: 'A night at the bedside',
        tone: 'desperate',
        motives: ['beds_full', 'winter_cough', 'sick_child'],
        turnInAt: 'giver',
        roles: ['cleric', 'healer', 'host'],
        steps: [testSkill('medicine', 'Medicine', 'Sit up with the worst of them', 1)]
    },
    {
        id: 'a_pack_gone_missing',
        title: 'A pack gone missing',
        tone: 'practical',
        motives: ['short_count', 'buyer_waiting', 'carts_lost'],
        turnInAt: 'giver',
        roles: ['trader', 'merchant', 'carter'],
        steps: [
            testSkill('tracking', 'Tracking', 'Follow the mule that came home without its load', 1),
            gather('General Gear', 'things of the kind that it carried', 2)
        ]
    },
    {
        id: 'what_the_house_is_out_of',
        title: 'What the house is out of',
        tone: 'practical',
        motives: ['winter_stores', 'short_count'],
        turnInAt: 'giver',
        roles: ['host', 'innkeeper', 'taverner'],
        steps: [gather('General Gear', 'useful things for the house', 2)]
    },
    {
        id: 'simple_gather',
        title: 'Something from the hedgerows',
        tone: 'desperate',
        motives: ['sick_child', 'beds_full', 'winter_cough'],
        turnInAt: 'giver',
        roles: ['healer', 'apothecary', 'herbalist', 'cleric'],
        steps: [gather('Food', 'wild food', 3)]
    },
    {
        id: 'simple_haul',
        title: 'A consignment',
        tone: 'practical',
        motives: ['buyer_waiting', 'short_count', 'debt', 'winter_stores'],
        turnInAt: 'giver',
        roles: ['factor', 'merchant', 'trader', 'cornfactor'],
        steps: [carryGoods(4)]
    },
    {
        id: 'simple_clear',
        title: 'The trouble at {place}',
        tone: 'proud',
        motives: ['two_failed', 'lights_below', 'kept_in'],
        turnInAt: 'guild',
        roles: ['guildmaster'],
        steps: [clearPlace]
    },
    {
        id: 'simple_errand',
        title: 'A word carried',
        tone: 'any',
        motives: ['unanswered', 'not_in_person', 'debt'],
        turnInAt: 'giver',
        roles: ['crier', 'clerk', 'innkeeper', 'taverner'],
        steps: [speakTo('reeve', 'the reeve', 'town')]
    },

    // ---- Two steps: a thing and the person it is for -------------------------
    {
        id: 'hunt_the_source',
        title: 'Where they come from',
        tone: 'practical',
        motives: ['pens_raided', 'carts_lost', 'watch_tired', 'kept_in'],
        turnInAt: 'giver',
        roles: ['reeve', 'watchman', 'warden', 'guildmaster'],
        steps: [
            testSkill('tracking', 'Tracking', 'Follow the tracks back', 2),
            killAt(5)
        ]
    },
    {
        id: 'the_lost_brother',
        title: 'He went out to the old places',
        tone: 'desperate',
        motives: ['missing_brother', 'missing_guest'],
        turnInAt: 'giver',
        roles: ['innkeeper', 'taverner', 'elder', 'healer'],
        steps: [
            goTo('site'),
            testSkill('investigation', 'Investigation', 'Find what became of him', 3),
            speakTo('cleric', 'the keeper of the chapel', 'here')
        ]
    },
    {
        id: 'the_physicians_list',
        title: "The physician's list",
        tone: 'desperate',
        motives: ['beds_full', 'winter_cough', 'sick_child'],
        turnInAt: 'giver',
        roles: ['physician', 'healer', 'apothecary'],
        steps: [
            gather('Food', 'clean provisions', 4),
            testSkill('medicine', 'Medicine', 'Sit with the worst of them', 2),
            speakTo('apothecary', 'the apothecary', 'here')
        ]
    },
    {
        id: 'a_debt_called_in',
        title: 'A debt called in',
        tone: 'practical',
        motives: ['lent_on_trust', 'short_count', 'not_in_person'],
        turnInAt: 'giver',
        roles: ['banker', 'pawnbroker', 'factor', 'merchant'],
        steps: [
            speakTo('reeve', 'the reeve', 'town'),
            testSkill('persuasion', 'Persuasion', 'Talk the debtor into paying', 3)
        ]
    },
    {
        id: 'the_locked_room',
        title: 'The locked room',
        tone: 'any',
        motives: ['inheritance', 'rumour', 'lights_below'],
        turnInAt: 'giver',
        roles: ['steward', 'clerk', 'magistrate', 'guildmaster'],
        steps: [
            goTo('site'),
            testSkill('investigation', 'Investigation', 'Get the door open', 4),
            killAt(3)
        ]
    },
    {
        id: 'the_deep_seam',
        title: 'The deep seam',
        tone: 'proud',
        motives: ['deep_ore', 'debt', 'rumour'],
        turnInAt: 'giver',
        roles: ['miner', 'quarrier', 'guildmaster'],
        steps: [
            delveTo(3),
            testSkill('survival', 'Survival', 'Get back up with what you found', 2)
        ]
    },
    {
        id: 'the_smiths_commission',
        title: "The smith's commission",
        tone: 'proud',
        motives: ['apprentice', 'order_due', 'work_doubted'],
        turnInAt: 'giver',
        roles: ['smith', 'armourer', 'cutler', 'goldsmith'],
        steps: [
            gather('General Gear', 'salvage worth melting', 3),
            forgeSomething('Weapon', 'something worth carrying')
        ]
    },
    {
        id: 'the_armourers_order',
        title: "An armorer's order",
        tone: 'practical',
        motives: ['order_due', 'thin_roster', 'watch_tired'],
        turnInAt: 'giver',
        roles: ['armourer', 'smith', 'sergeant', 'warden'],
        steps: [
            killAt(4),
            forgeSomething('Armor', 'a piece of harness')
        ]
    },
    {
        id: 'the_guild_contract',
        title: 'Guild contract',
        tone: 'practical',
        motives: ['two_failed', 'lights_below', 'carts_lost'],
        turnInAt: 'guild',
        roles: ['guildmaster'],
        steps: [
            takeQuarter,
            speakTo('guildmaster', 'the guildmaster', 'here')
        ]
    },
    {
        id: 'short_handed',
        title: 'Short handed',
        tone: 'practical',
        motives: ['thin_roster', 'better_paid', 'carts_lost'],
        turnInAt: 'guild',
        roles: ['guildmaster', 'sergeant'],
        steps: [
            takeSomebodyOn,
            killAt(4)
        ]
    },
    {
        id: 'the_road_is_bad',
        title: 'The road is bad',
        tone: 'practical',
        motives: ['carts_lost', 'buyer_waiting', 'reputation'],
        turnInAt: 'giver',
        roles: ['carter', 'ostler', 'reeve', 'merchant'],
        steps: [
            killAt(5),
            carryGoods(3)
        ]
    },
    {
        id: 'the_wreck',
        title: 'What washed up',
        tone: 'any',
        motives: ['wreck_night', 'salvage_right', 'debt'],
        turnInAt: 'giver',
        roles: ['fisher', 'dockhand', 'factor', 'ferryman'],
        steps: [
            testSkill('perception', 'Perception', 'Search the strand line', 1),
            gather('General Gear', 'salvage off the beach', 3)
        ]
    },
    {
        id: 'the_old_tale',
        title: 'An old tale',
        tone: 'any',
        motives: ['page_missing', 'wager', 'rumour'],
        turnInAt: 'giver',
        roles: ['librarian', 'scribe', 'scholar', 'tutor', 'bookseller'],
        steps: [
            goTo('site'),
            testSkill('history', 'History', 'Read what is cut into the stone', 3),
            speakTo('scholar', 'the scholar', 'here')
        ]
    },
    {
        id: 'the_wards_are_failing',
        title: 'The wards are failing',
        tone: 'desperate',
        motives: ['bad_nights', 'shrine', 'lights_below'],
        turnInAt: 'giver',
        roles: ['hedgewitch', 'jeweller', 'guildmaster', 'cleric'],
        steps: [
            goTo('site'),
            testSkill('arcana', 'Arcana', 'Read what is left of the warding', 4),
            killAt(4),
            testSkill('channeling', 'Channeling', 'Set the ward back up', 4)
        ]
    },
    {
        id: 'nobody_will_say',
        title: 'Nobody will say',
        tone: 'desperate',
        motives: ['nobody_talks', 'knife_in_door', 'reputation'],
        turnInAt: 'giver',
        roles: ['watchman', 'warden', 'reeve', 'magistrate'],
        steps: [
            testSkill('insight', 'Insight', 'Work out who is lying', 3),
            testSkill('stealth', 'Stealth', 'Follow the liar without being seen', 3),
            killAt(2, 'anywhere')
        ]
    },
    {
        id: 'the_quiet_arrangement',
        title: 'A quiet arrangement',
        tone: 'practical',
        motives: ['buyer_waiting', 'debt', 'not_in_person'],
        turnInAt: 'giver',
        roles: ['factor', 'pawnbroker', 'clerk', 'merchant'],
        steps: [
            speakTo('factor', 'the factor', 'town'),
            testSkill('deception', 'Deception', 'Give them a version they will accept', 3),
            carryGoods(3)
        ]
    },
    {
        id: 'the_stubborn_beast',
        title: 'The stubborn beast',
        tone: 'any',
        motives: ['beast_loose', 'beast_sold', 'beast_fathers'],
        turnInAt: 'giver',
        roles: ['ostler', 'farrier', 'drover', 'shepherd'],
        steps: [
            testSkill('survival', 'Survival', 'Get it back off the hill', 2),
            speakTo('ostler', 'the ostler', 'here')
        ]
    },
    {
        id: 'the_poachers',
        title: 'Poachers',
        tone: 'practical',
        motives: ['snares', 'nobody_talks', 'levy'],
        turnInAt: 'giver',
        roles: ['warden', 'hunter', 'reeve', 'steward'],
        steps: [
            testSkill('tracking', 'Tracking', 'Find where they are working', 2),
            testSkill('stealth', 'Stealth', 'Get close without spooking them', 3),
            killAt(3, 'anywhere')
        ]
    },
    {
        id: 'the_sunken_floor',
        title: 'The sunken floor',
        tone: 'proud',
        motives: ['two_failed', 'lights_below', 'wager'],
        turnInAt: 'guild',
        roles: ['guildmaster', 'scholar'],
        steps: [
            delveTo(4),
            takeQuarter,
            clearPlace
        ]
    },
    {
        id: 'a_name_to_answer_for',
        title: 'A name to answer for',
        tone: 'proud',
        motives: ['vouched', 'levy', 'reputation'],
        turnInAt: 'giver',
        roles: ['magistrate', 'steward', 'reeve', 'guildmaster'],
        steps: [
            standWell(6),
            speakTo('magistrate', 'the magistrate', 'here')
        ]
    },
    {
        id: 'the_masons_stone',
        title: "The mason's stone",
        tone: 'practical',
        motives: ['order_due', 'apprentice', 'work_doubted'],
        turnInAt: 'giver',
        roles: ['mason', 'quarrier', 'brickmaker', 'limeburner'],
        steps: [
            goTo('site'),
            testSkill('athletics', 'Athletics', 'Get it down off the face', 2),
            forgeSomething('General Gear', 'the fittings for it')
        ]
    },
    {
        id: 'the_brewers_water',
        title: "The brewer's water",
        tone: 'any',
        motives: ['sour_batch', 'guests_ill'],
        turnInAt: 'giver',
        roles: ['brewer', 'vintner', 'taverner', 'innkeeper'],
        steps: [
            testSkill('survival', 'Survival', 'Find where the spring is fouled', 2),
            killAt(3),
            gather('Food', 'clean water', 2)
        ]
    },
    {
        id: 'the_relic_of_the_house',
        title: 'The relic of the house',
        tone: 'proud',
        motives: ['inheritance', 'oath', 'shrine'],
        turnInAt: 'giver',
        roles: ['cleric', 'steward', 'librarian', 'scribe'],
        steps: [
            speakTo('cleric', 'the keeper', 'town'),
            goTo('site'),
            testSkill('religion', 'Religion', 'Know it when you see it', 3),
            clearPlace
        ]
    },
    {
        id: 'the_watch_is_thin',
        title: 'The watch is thin',
        tone: 'practical',
        motives: ['thin_roster', 'better_paid', 'watch_tired'],
        turnInAt: 'giver',
        roles: ['sergeant', 'watchman', 'warden'],
        steps: [
            takeSomebodyOn,
            testSkill('intimidation', 'Intimidation', 'Make the point in the yard', 2),
            killAt(5)
        ]
    },
    {
        id: 'the_long_account',
        title: 'The long account',
        tone: 'practical',
        motives: ['short_count', 'debt', 'buyer_waiting'],
        turnInAt: 'guild',
        roles: ['guildmaster', 'banker', 'clerk'],
        steps: [
            carryGoods(5),
            standWell(5),
            speakTo('guildmaster', 'the guildmaster', 'here')
        ]
    },

    /*
     * ---- Work a guildhall can post with nothing around it ---------------
     *
     * Measured, and it was the reported fault: **every one of the eleven jobs a
     * guildmaster could post needed a ruin within reach.** A settlement with no
     * dungeon near it had a guildhall, a guildmaster, and a door that opened on an
     * empty hand — for ever, because a board is pure in its seed and so does not
     * improve on a second visit.
     *
     * That is the one place in a settlement where having nothing going reads as a
     * fault rather than as a quiet week, which is the argument the generator already
     * makes when it gives the guild the first slot on the board. The slot was there
     * and there was nothing to put in it.
     *
     * Both of these build from the town alone: a bounty is paid on what the party
     * meets wherever they meet it, and a shortage is a shortage.
     */
    {
        id: 'the_standing_bounty',
        title: 'The standing bounty',
        tone: 'practical',
        motives: ['purse_voted', 'kept_in', 'carts_lost'],
        turnInAt: 'guild',
        roles: ['guildmaster', 'sergeant', 'reeve'],
        steps: [killAt(4, 'anywhere')]
    },
    {
        id: 'the_guilds_shortfall',
        title: "The guild's shortfall",
        tone: 'practical',
        motives: ['winter_stores', 'short_count', 'thin_roster'],
        turnInAt: 'guild',
        roles: ['guildmaster', 'clerk', 'factor'],
        steps: [
            gather('General Gear', 'pieces of general gear the stores are short of', 4),
            speakTo('guildmaster', 'the guildmaster', 'here')
        ]
    }
];

/** Which templates a given trade has work for. */
export const templatesForRole = (role: string): QuestTemplate[] =>
    QUEST_TEMPLATES.filter(template => template.roles.includes(role));

/** Every trade that posts work, for the generator and for tests. */
export const QUEST_ROLES: string[] = [
    ...new Set(QUEST_TEMPLATES.flatMap(template => template.roles))
];
