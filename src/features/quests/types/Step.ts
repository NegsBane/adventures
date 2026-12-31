/**
 * What a quest asks for, one piece at a time.
 *
 * ## Why a list rather than a task
 *
 * A quest used to be **one** `QuestTask` with an optional queue of `stages` behind it, and
 * the queue was consumed by copying the next one over the task in hand. That worked, and it
 * hid the shape of the job: a player could see *Bring 4 herbs* and had no way of knowing
 * whether handing them over ended it or began it. The parts already done were discarded
 * outright, so "Part 2 of 3" was the only thing the log could say about a story with three
 * pieces.
 *
 * A quest is now **a list of steps**, all of them visible from the moment it is offered:
 * what has been done, what is in hand, and what is still to come. That is the difference
 * between a task and a job — you can decide whether to take it.
 *
 * ## Worked in order
 *
 * One step is live at a time and the rest wait. Not an arbitrary restriction: nearly every
 * interesting job is a sequence — find out where he went, go there, bring back what is left
 * of him — and a checklist whose items can be done in any order cannot tell that story. The
 * steps that genuinely do not care about order are written as one step with a count.
 *
 * ## The kinds
 *
 * Every kind is a **goal, not a route** (charter: multiple solutions). `defeat` says what
 * has to stop moving and not how; `skill` says what has to be got past and any character
 * may try it.
 *
 * The three new ones are what the older list could not express:
 *
 * - **`speak`** — go and talk to somebody. The connective tissue of every multi-part story,
 *   and the reason quests could not previously be *about* anybody: a job could send the
 *   party to a place but never to a person.
 * - **`skill`** — get past something with a skill rather than a sword. The game has twenty-
 *   two skills and, until now, no quest has ever asked for one of them.
 * - **`forge`** — make the thing. The crafting system existed and nothing in the world ever
 *   wanted its output.
 */

import { CHECK_STEP } from '../../character-builder/utils/SkillCheckSystem';

export type QuestStepKind =
    /** Carry a number of items of some category. Recounted from the pack, never banked. */
    | 'collect'
    /** Put something down. Names a creature, a place, or neither. */
    | 'defeat'
    /** Arrive somewhere. */
    | 'reach'
    /** Get down to a depth in a dungeon. High-water mark, not a total. */
    | 'delve'
    /** Finish a dungeon — the one kind the world decides rather than the counting. */
    | 'clear'
    /** Take a quarter of a dungeon floor from whoever holds it. */
    | 'quarter'
    /** Sell a commodity somewhere it is wanted. */
    | 'deliver'
    /** Take somebody on at a guild. */
    | 'hire'
    /** Stand well with a power. Recounted, because standing falls as well as rises. */
    | 'standing'
    /** Talk to somebody: a named trade, in a named place. */
    | 'speak'
    /** Get past something with a skill. Any member may try; the best of them rolls. */
    | 'skill'
    /** Make something at a forge. */
    | 'forge'
    /** Deliver so many of a good from a base's store: a supply contract (`bases/utils/Contracts.ts`). Done when delivered. */
    | 'supply';

/** What the party actually has to do. Expressed as a goal, not a route. */
export interface QuestStep {
    kind: QuestStepKind;
    /** Human-readable objective. */
    description: string;
    /** How many of the thing. */
    required: number;
    /** Progress so far. */
    progress: number;
    /** Item category for `collect`. */
    itemCategory?: string;
    /**
     * Where this step is about.
     *
     * Used by `reach`, `clear`, `speak` and `skill` as the target, and by `defeat` and
     * `delve` as *where to go and do it*. A step that names nowhere is the fault this field
     * exists to end: a player reading "deal with the things in the dark" could not tell
     * where the dark was.
     */
    locationId?: string;
    locationName?: string;
    /** What a `defeat` step wants stopped. Absent means anything. */
    targetRaceId?: string;
    targetRaceName?: string;
    /** What a `deliver` step wants sold. */
    commodityId?: string;
    commodityName?: string;
    /** Where to buy it. A hint, never checked — see the note in `QuestGeneration`. */
    sourceId?: string;
    sourceName?: string;
    /** Which power a `standing` step is about. `required` carries the standing wanted. */
    factionId?: string;
    factionName?: string;
    /**
     * Whose ear a `speak` step wants, as a town role — `guildmaster`, `reeve`, `healer`.
     *
     * A role rather than a person, because the people in a settlement are derived from its
     * seed and a job written against one of them by id would break the moment the town grew
     * a quarter. A role is a promise the town can keep: every settlement of any size has
     * somebody minding the hall.
     */
    role?: string;
    roleName?: string;
    /**
     * Which skill a `skill` step wants, and how hard it is.
     *
     * `difficulty` is the target number the check has to beat. The party's **best** member
     * at that skill makes the attempt, which is the whole point of having a party: the job
     * asks for a picked lock and somebody in the group can pick locks.
     */
    skillId?: string;
    skillName?: string;
    difficulty?: number;
    /**
     * What a `forge` step wants made, by item category.
     *
     * A category rather than an item id, for the reason `collect` uses one: the catalogue is
     * the player's and an id can be deleted, while "a weapon" is a promise the game can keep.
     */
    forgeCategory?: string;
}

/** Whether this step is finished. */
export const isStepDone = (step: QuestStep): boolean => step.progress >= step.required;

/** Progress through one step, 0–1. */
export const stepProgress = (step: QuestStep): number =>
    step.required === 0 ? 1 : Math.min(1, step.progress / step.required);

/**
 * One line of objective, with its count where a count means anything.
 *
 * The kinds that are done-or-not say so in words rather than showing `0/1`, which reads as
 * a progress bar that never moves.
 *
 * ## A number with no unit is not information
 *
 * Two of these used to print a bare figure, and both were reported the same way: *"needs 12
 * what?"* The charter's in-game-clarity rule is the one this breaks — a player who cannot
 * tell what a number counts cannot decide whether they can do the job, which is the whole
 * reason every step is shown before a quest is accepted.
 *
 * - A **skill** step printed `(needs 12)`. Twelve is the target number a check has to beat,
 *   and the card never said *which skill* would be making the attempt — so `Get the door
 *   open (needs 12)` left a player to guess between twelve lockpicks, twelve minutes and
 *   twelve of something they were carrying. It names the skill now, and says the number is
 *   a roll to beat.
 * - A **standing** step printed `(0/25)`. Twenty-five points of standing with a faction,
 *   which is a real scale in this game (`STANDING_MIN`..`STANDING_MAX`) and one nothing on
 *   screen had ever put a name to.
 *
 * The rest already carried their unit in `description` — *Gather 12 Rope*, *Get down to
 * level 5 of the Barrow* — which is why they are left exactly as they were.
 */
export const describeStep = (step: QuestStep): string => {
    const done = isStepDone(step);

    switch (step.kind) {
        /* Having them is not the end of it: they are for whoever asked (`Quest.describeHandIn`). */
        case 'collect':
            return `${step.description} (${step.progress}/${step.required})${done ? ' — in your packs, to hand over' : ''}`;

        case 'defeat':
        case 'deliver':
            return `${step.description} (${step.progress}/${step.required})`;

        case 'standing':
            return done
                ? `${step.description} — they think well of you`
                : `${step.description} (${step.progress} of ${step.required} standing)`;

        case 'delve':
            return done
                ? `${step.description} — done`
                : `${step.description} (reached level ${step.progress})`;

        case 'reach':
            return done ? `${step.description} — arrived` : step.description;

        case 'skill': {
            if (done) return `${step.description} — managed`;

            /*
             * Whichever halves of it are known. A step may carry the skill, the number,
             * both or neither, and a sentence with an empty bracket in it is worse than no
             * bracket — so the clause is built from what is actually there.
             */
            const skill = step.skillName;
            /* On the die the try is rolled on, so the step and the roll say the same number. */
            const target = step.difficulty === undefined ? undefined : step.difficulty * CHECK_STEP;

            if (skill && target) return `${step.description} — ${skill}, ${target} or better`;
            if (skill) return `${step.description} — ${skill}`;
            if (target) return `${step.description} — roll ${target} or better`;
            return step.description;
        }

        default:
            return done ? `${step.description} — done` : step.description;
    }
};
