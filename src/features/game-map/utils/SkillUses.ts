/**
 * What a skill can be pointed at.
 *
 * `SkillCheckSystem` has always been called **at** the player: a marker is searched, a lock
 * is picked, somebody is spoken to, and a check happens somewhere underneath. There was no
 * *I would like to try Athletics on that* anywhere in the game, which is why the action bar
 * does weapons, spells and carried magic and not the one thing it was asked for.
 *
 * The gap was never the bar. It was that nothing said **what a check can be aimed at**, and
 * twenty-six skills times everything on a map is not a question a `switch` can answer.
 *
 * ## The same shape the spell vocabulary solved
 *
 * A spell is a delivery, a shape and a list of payloads, and the resolver reads those rather
 * than knowing what Fireball is. A skill use is the same trade: a small set of **things a
 * check can be aimed at**, a small set of **things it can do when it lands**, and a table
 * joining them. Adding *pick a lock* is a row here. It is not a branch anywhere.
 *
 * ## What it can do is a word, not a function
 *
 * Seven outcomes, and every one of them is a mechanism the game already has — a trap is spent
 * the way a searched chest is spent, a gate is lifted the way a lever lifts it, a secret is
 * found the way walking past finds it. Nothing here is a second system; it is a second way
 * in to the ones that exist, which is the whole argument for the vocabulary being small.
 */

import { Character } from '../../character-builder/types/Character';
import { SKILLS } from '../../character-builder/types/Skills';
import { Position, Room } from '../../room-editor/types/Room';
import { MapEntity, MapInstance } from '../../world/types/World';
import { PlacementMarker } from './Spawning';
import { circuitOf, isBarred, isLocked, lockOf, workedCircuits } from './Mechanisms';
import { knowsTrap } from './Secrets';
import { activeConditions } from '../../magic/utils/Conditions';
import { activeInjuries } from '../../character-builder/utils/Injuries';

/** What field Medicine draws out besides closing wounds: see the `tend` use. */
export const TENDED = ['poisoned', 'bleeding'];

/**
 * Conditions that are somebody holding you rather than something wrong with you.
 *
 * Named here rather than read off a flag, because the flag would be a claim about every
 * condition an author ever writes and this is a claim about four the game ships.
 */
export const BINDING = ['entangled', 'paralysed', 'frozen', 'webbed'];


// ---------------------------------------------------------------------------
// What a check may be aimed at
// ---------------------------------------------------------------------------

/**
 * A thing on the map a skill can be tried on.
 *
 * Three kinds, and they are the three kinds of thing a map holds: something somebody drew
 * there, somebody standing there, and the ground itself. A fourth would be a new row in the
 * union and a new predicate; it would not be a new resolver.
 */
export type SkillTarget =
    | { kind: 'marker'; at: Position; marker: PlacementMarker }
    | { kind: 'creature'; at: Position; entity: MapEntity; who: Character }
    | { kind: 'ground'; at: Position };

/**
 * Everything a use needs to know about the moment, beyond the target itself.
 *
 * ## Why the map is optional
 *
 * Most of these are tried **on a map**: a trap is a marker, a gate is a cell, a lock is a
 * circuit on one. Three are not. Binding a wound, talking somebody down and cutting them
 * loose are done to a *person*, and a person is just as present at a campfire on the road
 * as in a corridor — but the overworld has no `MapInstance` at all, so a required field
 * made those three unavailable exactly where a party most wants them.
 *
 * Optional rather than stubbed. A caller with no map passes none, and a use that needs one
 * says so by **asking for it** — a guard on `context.map` in its own `applies`,
 * which reads as the sentence it is: *this cannot be tried away from a map*. The alternative
 * was a flag on every row claiming the same thing a second time, where the two could
 * disagree.
 */
export interface UseContext {
    map?: MapInstance;
    templates?: Map<string, Room>;
    /** Who is attempting it. */
    actor: Character;
    /** Where they are standing. */
    from: Position;
    /** Whether they are the same faction as the target, where that means anything. */
    friendly?: boolean;
}

// ---------------------------------------------------------------------------
// What it does when it lands
// ---------------------------------------------------------------------------

/**
 * What a successful check does, as a word.
 *
 * Read by `usePlaySession`, which owns the map and is the only thing that may write one.
 * Keeping the *effect* out of the table is what stops this file from needing a session, a
 * renderer or a save — it describes, and something else acts.
 */
export type SkillOutcome =
    /** Spend a marker, as though it had been resolved. A sprung trap is a spent trap. */
    | { kind: 'disarm' }
    /** Find whatever is waiting to be noticed within `radius` of the target. */
    | { kind: 'reveal'; radius: number }
    /** Work the circuit the target belongs to — lift the gate, spring the panel. */
    | { kind: 'work' }
    /** Lay a condition on whoever is there. */
    | { kind: 'afflict'; conditionId: string; rounds: number }
    /** Put somebody back together: health, and the lightest of their injuries. */
    /**
     * Health back, injuries set, and the conditions in `eases` drawn out — see `mendWith` in
     * `Attempts.ts`, which both places a tend is resolved go through.
     */
    | { kind: 'mend'; dice: string; eases?: string[] }
    /** Lift what is on them, or one named thing. */
    | { kind: 'cleanse'; only?: string[] }
    /**
     * Name what is within `radius`, whether or not it has been met.
     *
     * The first version of this marked cells explored, and measuring what that would *look*
     * like found the flaw: local maps have no fog of war, so `exploredCells` is written once
     * at generation and read by nothing. Naming what is out there is the thing tracking is
     * actually for, and the map already knows it.
     */
    | { kind: 'scout'; radius: number };

// ---------------------------------------------------------------------------
// The table
// ---------------------------------------------------------------------------

export interface SkillUse {
    id: string;
    /** What the button says. */
    name: string;
    /** What it promises, before it is tried. */
    reading: string;
    /**
     * The skills that can attempt it, best first.
     *
     * Several, deliberately and per the charter's *multiple solutions* line: a trap yields to
     * steady hands or to understanding how it was built, and a party that brought neither
     * specialist can still try with the worse of the two.
     */
    skills: string[];
    /** Whether it is worth offering against this target. */
    applies: (target: SkillTarget, context: UseContext) => boolean;
    /** What it is being tried against. */
    difficulty: (target: SkillTarget, context: UseContext) => number;
    outcome: SkillOutcome;
    /** Said when it works, and when it does not. */
    won: string;
    lost: string;
    /**
     * Whether failing costs something beyond the attempt.
     *
     * A sprung trap, a gate that drops back. Not every use has a cost — searching a wall and
     * finding nothing is simply a wall, and a failure that always hurt would make trying
     * things the wrong move, which is the opposite of what this is for.
     */
    risky?: boolean;
    /**
     * How many rounds of effort it takes, when it takes more than one.
     *
     * Absent means one roll settles it. Set, and the attempt becomes a contest resolved over
     * that many rounds against the margin it accumulates — see
     * `character-builder/utils/Circumstance.ts`.
     */
    rounds?: number;
    /** Whether the rest of the party can lend a hand. */
    together?: boolean;
}

/** Whether a marker has been dealt with already. */
const spent = (map: MapInstance, markerId: string): boolean =>
    map.rooms.some(room => room.consumedPlacements.includes(markerId));

/** The cell under a map-space position, read off the authored template. */
export const cellUnder = (
    map: MapInstance,
    templates: Map<string, Room>,
    at: Position
) => {
    for (const room of map.rooms) {
        const template = templates.get(room.roomTemplateId);
        if (!template) continue;

        const local = { x: at.x - room.origin.x, y: at.y - room.origin.y };
        const cell = template.cells[local.y]?.[local.x];
        if (cell) return cell;
    }
    return null;
};

/**
 * Everything a skill can be aimed at in this game.
 *
 * Nine, and each is a different kind of answer — spend, find, open, frighten, mend, lift,
 * cut free, read, scout. Between them they bring **eighteen of the twenty-six skills** to
 * bear on something, counting the four combat skills that combat itself already uses. What
 * is left is the crafting three, which have a forge of their own to be used at, and the
 * measurement that says so is in the change log.
 */
export const SKILL_USES: SkillUse[] = [
    {
        id: 'disarm_trap',
        name: 'Disarm it',
        reading: 'Take the tension out of it before somebody stands on it.',
        skills: ['sleight_of_hand', 'investigation'],
        applies: (target, context) =>
            context.map !== undefined
            && target.kind === 'marker'
            && target.marker.placement === 'trap'
            && !spent(context.map, target.marker.id)
            && knowsTrap(context.map, target.marker.position, context.templates ? cellUnder(context.map, context.templates, target.marker.position) : null),
        /* Harder the deeper it is, because whoever laid it had more to work with. */
        difficulty: (_, context) => 12 + (context.map?.level ?? 0) * 2,
        outcome: { kind: 'disarm' },
        won: 'The plate settles. Whatever it was going to do, it will not.',
        lost: 'Something gives under your fingers that should not have.',
        risky: true
    },
    {
        id: 'pick_lock',
        name: 'Pick it',
        reading: 'Feel for the pins. Quicker than shoulders, and a great deal quieter.',
        skills: ['sleight_of_hand'],
        /*
         * A door or a chest, because a lock is a lock. Both ask the same question of
         * `isLocked`, which asks it of a circuit — see the note in `Mechanisms.ts`. There is
         * no *kind* of lock in this game and there should not be one.
         */
        applies: (target, context) => {
            if (!context.map || !context.templates) return false;
            const worked = workedCircuits(context.map);

            if (target.kind === 'marker') {
                return isLocked(target.marker, worked)
                    && !spent(context.map, target.marker.id);
            }

            return isLocked(cellUnder(context.map, context.templates, target.at), worked);
        },
        /*
         * The lock says how hard it is, and only falls back to depth when it does not.
         * A named number is what lets a gaol door be a gaol door and a strongbox be worse
         * than the crate beside it.
         */
        difficulty: (target, context) => {
            /* Only ever asked once `applies` has passed, which is where the map is required. */
            const subject = target.kind === 'marker'
                ? target.marker
                : context.map && context.templates
                    ? cellUnder(context.map, context.templates, target.at)
                    : null;

            return lockOf(subject) ?? 12 + (context.map?.level ?? 0);
        },
        outcome: { kind: 'work' },
        won: 'Three pins, and the fourth goes over with a sound you feel rather than hear.',
        lost: 'Something inside it shifts back, and you start again.',
        /*
         * Not risky, and that is the difference between this and disarming a trap. A lock
         * that bit you for trying would make the honest answer *never pick anything*, and
         * the whole point of having two roads through a door is that both are worth taking.
         */
        rounds: 2
    },
    {
        id: 'break_lock',
        name: 'Force it open',
        reading: 'Shoulders, a boot and something to lever with. Loud, and it wants everybody.',
        skills: ['athletics'],
        /* A chest told people to "put your backs into it" and offered no way to, so a party without a lockpicker went without. */
        applies: (target, context) => target.kind === 'marker'
            && !!context.map && isLocked(target.marker, workedCircuits(context.map)) && !spent(context.map, target.marker.id),
        /* A little harder than the pins are for somebody who knows pins. */
        difficulty: (target, context) => (target.kind === 'marker' ? lockOf(target.marker) ?? 12 + (context.map?.level ?? 0) : 18) + 1,
        outcome: { kind: 'work' },
        won: 'The hasp tears out of the wood, and the lid is only a lid.',
        lost: 'It creaks, and it holds. Somebody has hurt their shoulder and says that they have not.',
        rounds: 2,
        together: true
    },
    {
        id: 'force_way',
        name: 'Force it',
        reading: 'Get under it and lift. It will take a while and it will take everybody.',
        skills: ['athletics'],
        applies: (target, context) => {
            if (!context.map || !context.templates) return false;

            const cell = cellUnder(context.map, context.templates, target.at);
            return cell !== null && isBarred(cell, workedCircuits(context.map));
        },
        difficulty: () => 18,
        outcome: { kind: 'work' },
        won: 'Iron grinds upward, and stays up.',
        lost: 'It comes up a handspan and goes back down.',
        /*
         * Three rounds and everybody on it.
         *
         * A portcullis is the one thing on a floor that a party would obviously put their
         * backs into together, and it is where the contest and the group attempt earn their
         * place: one roll deciding whether six people can lift a gate is a die pretending to
         * be a decision.
         */
        rounds: 3,
        together: true
    },
    {
        id: 'search',
        name: 'Search it',
        reading: 'Go over it properly, rather than hoping to notice on the way past.',
        skills: ['perception', 'investigation'],
        /* Anywhere there is a wall to look at, which means anywhere on a map. */
        applies: (_, context) => context.map !== undefined,
        difficulty: (_, context) => 14 + (context.map?.level ?? 0),
        outcome: { kind: 'reveal', radius: 2 },
        won: 'Something about this stone is wrong, and now you can see how.',
        lost: 'Stone, and more stone.'
    },
    {
        id: 'cow',
        name: 'Cow them',
        reading: 'Make them believe this is going badly for them.',
        /*
         * Four ways to do one thing, which is the charter’s multiple-solutions line
         * taken literally: you can frighten something, put on a show, lie to it about
         * how the fight is going, or know enough about the animal to read it.
         */
        skills: ['intimidation', 'performance', 'deception', 'animal_handling'],
        applies: (target, context) =>
            target.kind === 'creature'
            && !context.friendly
            && !target.entity.incapacitated
            && !activeConditions(target.who).some(one => one.id === 'frightened'),
        /* Against what they are, rather than a number: a big thing is harder to frighten. */
        difficulty: (target) => target.kind === 'creature'
            ? 10 + Math.floor((target.who.level ?? 1) * 1.5)
            : 14,
        outcome: { kind: 'afflict', conditionId: 'frightened', rounds: 3 },
        won: 'They stop looking at you and start looking at the door.',
        lost: 'They have heard worse, from worse.'
    },
    {
        id: 'tend',
        name: 'Tend them',
        /*
         * Poison and bleeding as well, since the 2026-10-07 playtest: a Giant Rat's bite outlasted
         * a level-1 on the walk out, and the one skill on the card for a wound did nothing about
         * it. Envenomed stays Antivenom's: that is magic, and field work is not.
         */
        reading: 'Field work: close what is open, set what is not, draw out a poison or a bleed.',
        skills: ['medicine'],
        /*
         * Wounds once until the next rest, and only then. Free, instant and repeatable, it
         * replaced resting altogether: the 2026-10-10 playtest took a paladin from 32% to full in
         * ten clicks with the date unchanged, after every fight. A poison or a bleed can still be
         * drawn, and somebody who is down can always be got up.
         */
        applies: (target, context) =>
            target.kind === 'creature'
            && context.friendly === true
            && (target.who.currentHealth <= 0
                || activeConditions(target.who).some(one => TENDED.includes(one.id))
                || (!target.who.tendedSinceRest
                    && (target.who.currentHealth < target.who.maxHealth
                        || activeInjuries(target.who).length > 0))),
        difficulty: () => 13,
        outcome: { kind: 'mend', dice: '1d8', eases: TENDED },
        won: 'Cleaner, tighter, and holding.',
        lost: 'It needs more than you have here.'
    },
    {
        id: 'steady_nerves',
        name: 'Steady them',
        reading: 'Talk them out of whatever has hold of them.',
        skills: ['channeling', 'religion', 'insight', 'persuasion'],
        applies: (target, context) =>
            target.kind === 'creature'
            && context.friendly === true
            && activeConditions(target.who).some(one => !one.effect?.boon),
        difficulty: () => 14,
        outcome: { kind: 'cleanse' },
        won: 'Their eyes come back.',
        lost: 'Whatever it is, it does not let go for talking.'
    },
    {
        /*
         * The physical answer to the same problem `steady_nerves` talks its way out of.
         *
         * Two different skills, two different fictions, one outcome — which is what the
         * `only` field on a cleanse is for: talking somebody down does nothing about a
         * net, and cutting a net free does nothing about fear.
         */
        id: 'free_them',
        name: 'Cut them free',
        reading: 'Get whatever has hold of them off them.',
        skills: ['athletics', 'acrobatics'],
        applies: (target, context) =>
            target.kind === 'creature'
            && context.friendly === true
            && activeConditions(target.who).some(one => BINDING.includes(one.id)),
        difficulty: () => 14,
        outcome: { kind: 'cleanse', only: BINDING },
        won: 'It comes away, and they are standing free.',
        lost: 'It holds, and now you are in it too.'
    },
    {
        /*
         * What is written on a thing, and what it points at.
         *
         * A fragment is already free to pick up, so this is not about the fragment: it
         * is that somebody who can *read* what is carved here knows what else was worth
         * hiding in this room. The academic skills had nothing to aim at before it.
         */
        id: 'decipher',
        name: 'Read the marks',
        reading: 'Whoever cut these knew what was worth hiding here.',
        skills: ['history', 'arcana', 'religion'],
        applies: (target, context) =>
            context.map !== undefined
            && target.kind === 'marker'
            && target.marker.placement === 'lore_fragment'
            && !spent(context.map, target.marker.id),
        difficulty: (_, context) => 13 + (context.map?.level ?? 0),
        outcome: { kind: 'reveal', radius: 4 },
        won: 'The marks are a list, and the list is of places.',
        lost: 'Old letters in an older hand, and nothing you can make follow.'
    },
    {
        /*
         * Reading ground, which is the one thing tracking is for and had nowhere to
         * happen. Its own outcome word, because *counts as seen* is a fact about the
         * map rather than about anything standing on it.
         */
        id: 'read_ground',
        name: 'Read the ground',
        reading: 'Work out what came this way, and where it went.',
        skills: ['tracking', 'survival', 'perception'],
        applies: (target, context) => target.kind === 'ground' && context.map !== undefined,
        difficulty: (_, context) => 12 + (context.map?.level ?? 0),
        outcome: { kind: 'scout', radius: 4 },
        won: 'Scuffs, droppings, a dragged heel. The shape of the place comes clear.',
        lost: 'Dust, and your own bootprints in it.'
    }
];

/** A use by id. */
export const skillUseById = (id: string): SkillUse | undefined =>
    SKILL_USES.find(one => one.id === id);

/**
 * Everything that could be tried against this target, with the skills that could try it.
 *
 * Offered whether or not the character is any good at it, because refusing to *show* an
 * option a character would do badly is a wall made of knowing the interface — the tooltip
 * says what they bring, and a desperate party is allowed to try.
 */
export interface Offered {
    use: SkillUse;
    /** The skills that can attempt it, best for this character first. */
    skills: Array<{ id: string; name: string; level: number }>;
}

export const usesAgainst = (target: SkillTarget, context: UseContext): Offered[] =>
    SKILL_USES
        .filter(use => use.applies(target, context))
        .map(use => ({
            use,
            skills: use.skills
                .map(id => ({
                    id,
                    name: SKILLS[id]?.name ?? id,
                    level: context.actor.skills?.[id]?.level ?? 0
                }))
                .sort((a, b) => b.level - a.level)
        }));

/**
 * Offers in the catalogue's order — the uses, and the skills under each.
 *
 * For the Try bar, which gathers offers from every cell round the character. The cells are
 * read north-west to south-east, so the first use found was whichever one's target lay that
 * way, and one step reshuffled the bar: the button that was Search a moment ago was now
 * Disarm. The skills came best first, so a level gained moved them too. Reported from play.
 * A button stays where it was learned.
 */
export const inCatalogueOrder = <T extends { use: { id: string }; skills: Array<{ id: string }> }>(
    offers: T[]
): T[] => {
    const rank = (id: string): number => {
        const at = SKILL_USES.findIndex(one => one.id === id);
        return at < 0 ? SKILL_USES.length : at;
    };

    return [...offers]
        .sort((a, b) => rank(a.use.id) - rank(b.use.id))
        .map(offer => {
            const listed = skillUseById(offer.use.id)?.skills ?? [];
            const place = (id: string): number => {
                const at = listed.indexOf(id);
                return at < 0 ? listed.length : at;
            };
            return { ...offer, skills: [...offer.skills].sort((a, b) => place(a.id) - place(b.id)) };
        });
};

/**
 * Which target a position offers, best first.
 *
 * A cell can be several things at once — a trap marker on ground with a creature standing on
 * it — and which one a check is aimed at is decided here rather than by the caller, so that
 * *clicking that* means one thing. Creature, then marker, then the ground: the order runs
 * from the most specific thing present to the least.
 */
export const targetAt = (options: {
    at: Position;
    marker: PlacementMarker | null;
    entity: MapEntity | null;
    who: Character | null;
}): SkillTarget => {
    if (options.entity && options.who) {
        return { kind: 'creature', at: options.at, entity: options.entity, who: options.who };
    }
    if (options.marker) {
        return { kind: 'marker', at: options.at, marker: options.marker };
    }
    return { kind: 'ground', at: options.at };
};

/** The circuit a target belongs to, for the `work` outcome. */
export const circuitAt = (
    map: MapInstance,
    templates: Map<string, Room>,
    at: Position
): string | undefined => circuitOf(cellUnder(map, templates, at) ?? undefined);
