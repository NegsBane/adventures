/**
 * Quests.
 *
 * The vision is specific about *why* this is structured the way it is:
 *
 * > "The 'Why' vs. The 'What': Instead of random tasks, generate a **Motivator**. An NPC
 * > doesn't just want 5 herbs; they want them because their daughter is sick. If you fail,
 * > the daughter dies, and that NPC now hates your party."
 *
 * So a quest is a **composite**: a Motivator and a job generated independently and paired.
 * That is what stops the output reading as "kill 10 rats" — the same fetch means something
 * different behind a sick child than behind a debt collector, and both leave a different
 * world afterwards.
 *
 * ## A job is a list of steps
 *
 * See `types/Step.ts` for why. What matters here is that the list is visible from the moment
 * the quest is offered, `at` says which step is live, and **the quest is not finished until
 * every step is**. A player deciding whether to take a job can see the whole of it.
 *
 * ## And it is handed back to somebody
 *
 * A quest used to complete the instant its count was met, wherever the party happened to be
 * standing — which made the giver a label on a piece of text rather than a person the party
 * owes something to. Now it is **turned in**: to the one who offered it, or at a guild if
 * that is who posted it. The reward is paid across a table.
 *
 * ## Charter constraints
 *
 * - **Accumulated, never expiring.** A quest has no deadline. Three days away means three
 *   days of quests waiting, not three lost.
 * - **Fail forward.** Failure is a real outcome with real consequences, never a dead end —
 *   the quest closes, the world changes, play continues.
 * - **Multiple solutions.** Steps are expressed as goals, not as one prescribed route.
 */

import { QuestStep, QuestStepKind, isStepDone } from './Step';
import { hasOwnVoice, voiceFor } from '../../game-map/data/TownVoices';
import { plural } from '../../../shared/utils/Words';

export type { QuestStep, QuestStepKind };
export { isStepDone, describeStep, stepProgress } from './Step';

export type QuestStatus = 'offered' | 'active' | 'completed' | 'failed';

/** Why the giver wants it. Carries the emotional stake and both consequences. */
export interface Motivator {
    id: string;
    /** Filled with the giver's name and any subject, e.g. "his daughter". */
    summary: string;
    /** What happens to the giver's world if the party succeeds. */
    successOutcome: string;
    /** What happens if they fail. This is what gives the job weight. */
    failureOutcome: string;
    /** Disposition change toward the party on success / failure. */
    successDisposition: number;
    failureDisposition: number;
}

export interface QuestGiver {
    /** Stable id, so disposition persists across visits. */
    id: string;
    name: string;
    locationId: string;
    locationName: string;
    /** The power that holds their settlement, if any. */
    faction?: string;
    /**
     * The trade this person plies, which is **how the party finds them**.
     *
     * Quests are offered in conversation now rather than off a board, so a job has to
     * belong to somebody you can walk up to. A role rather than a marker id, because the
     * people in a settlement are derived from its seed and a quest bound to one by id would
     * break the moment the town grew a quarter — while "the guildmaster" is a promise any
     * settlement with a guildhall keeps.
     */
    role?: string;
}

export interface Quest {
    id: string;
    title: string;
    giver: QuestGiver;
    motivator: Motivator;
    /**
     * Everything the job asks for, in order, including what is already done.
     *
     * Never empty. A quest with one step is the ordinary case and reads as it always did.
     */
    steps: QuestStep[];
    /** Which step is live. Equal to `steps.length` when every one is finished. */
    at: number;
    status: QuestStatus;
    /**
     * Where the reward is paid.
     *
     * `giver` is the usual answer and means the settlement the job was taken in. `guild`
     * means any guildhall anywhere, which is what makes guild work different in kind: you
     * can take a contract in one town and settle up in the next.
     */
    turnInAt: 'giver' | 'guild';
    /** Experience awarded on success. */
    experienceReward: number;
    /** Gold awarded on success. */
    goldReward: number;
    /**
     * Set when this quest came from a companion's Life Event rather than from a townsperson.
     * The vision's "intertwined backstories" hook.
     */
    fromCompanionId?: string;
    acceptedOnDay?: number;
    resolvedOnDay?: number;
}

export const isOpen = (quest: Quest): boolean =>
    quest.status === 'offered' || quest.status === 'active';

export const isResolved = (quest: Quest): boolean =>
    quest.status === 'completed' || quest.status === 'failed';

/** The step in hand, or null when every one is finished. */
export const currentStep = (quest: Quest): QuestStep | null =>
    quest.steps[quest.at] ?? null;

/**
 * Where a skill step has to be tried, if anywhere.
 *
 * Its own place when it names one. The jobs written so far do not: *"Read what is left of the
 * warding"* comes after *"Travel to the Black Bastion"* and is about the Bastion, so it is tried
 * where the last travel step before it went. Without this it could be tried anywhere, and the
 * 2026-10-10 playtest passed the Bastion's warding from inside another dungeon 44 tiles away.
 */
export const placeOfStep = (
    quest: Quest,
    index: number = quest.at
): { id: string; name?: string } | null => {
    const step = quest.steps[index];
    if (!step || step.kind !== 'skill') return null;
    if (step.locationId) return { id: step.locationId, name: step.locationName };

    for (let before = index - 1; before >= 0; before--) {
        const earlier = quest.steps[before];
        if (earlier.kind === 'reach' && earlier.locationId) {
            return { id: earlier.locationId, name: earlier.locationName };
        }
    }
    return null;
};

/** Whether every step is done and the job is ready to hand back. */
export const isQuestDone = (quest: Quest): boolean => quest.at >= quest.steps.length;

/** How far through the whole job, 0–1, counting steps rather than counts within them. */
export const questProgress = (quest: Quest): number =>
    quest.steps.length === 0 ? 1 : Math.min(1, quest.at / quest.steps.length);

/**
 * Move past the step in hand if it is finished, and keep going.
 *
 * Loops, because a step can be satisfied the moment it becomes live — a `reach` step naming
 * the town the party is already standing in, or a `standing` step the party has long since
 * earned. Stopping after one would leave a quest sitting on a finished step waiting for an
 * event that has already happened.
 *
 * Returns the quest untouched when there is nothing to advance, so callers can run it over
 * the whole list unconditionally. That is what lets every progress function stay ignorant of
 * the list and one place own the rule.
 */
export const advance = (quest: Quest): Quest => {
    let at = quest.at;
    while (at < quest.steps.length && isStepDone(quest.steps[at])) at += 1;
    return at === quest.at ? quest : { ...quest, at };
};

/**
 * Put the job on the first step that is **not** finished, wherever that is.
 *
 * `advance` only ever moves forward, which is right for the kinds that count upward: a
 * kill is a kill and stays one. Two kinds are *recounted* rather than incremented —
 * what the party is carrying, and how a power feels about them — and both can fall.
 *
 * Without this a one-step gather job could be filled, the goods sold, and the empty
 * job handed in: the step was finished, the quest had moved past it, and nothing looked
 * at it again. Recounting has to be able to take the job back to it.
 */
export const reconcile = (quest: Quest): Quest => {
    const at = quest.steps.findIndex(step => !isStepDone(step));
    const settled = at === -1 ? quest.steps.length : at;
    return settled === quest.at ? quest : { ...quest, at: settled };
};

/** "Step 2 of 4", or nothing at all for a job with one part. */
export const describeProgress = (quest: Quest): string | null =>
    quest.steps.length > 1
        ? `Step ${Math.min(quest.at + 1, quest.steps.length)} of ${quest.steps.length}`
        : null;

/**
 * What a gathering job asks to be brought, as its steps name it: *"3 wild food"*. Null for a job
 * that asks for nothing to be handed over.
 */
export const thingsAskedFor = (quest: Pick<Quest, 'steps'>): string | null => {
    const asked = quest.steps.filter(step => step.kind === 'collect');
    return asked.length === 0 ? null
        : asked.map(step => (/^gather /i.test(step.description) ? step.description.slice('gather '.length) : 'what was asked for')).join(' and ');
};

/** Where this quest has to be taken to be paid for, in words, and what has to be brought along. */
export const describeHandIn = (quest: Quest): string => {
    const things = thingsAskedFor(quest);
    if (quest.turnInAt === 'guild') return things ? `Bring ${things} to any guildhall` : 'Report to any guildhall';
    return `${things ? `Bring ${things}` : 'Report back'} to ${nameOfGiver(quest.giver)} in ${quest.giver.locationName}`;
};

/**
 * Who wants it done, by name and trade: *"Una Longworth, the innkeeper,"*. A name alone is one of
 * fifty in a town, and the trade is what a player looks for on the map.
 */
export const nameOfGiver = (giver: QuestGiver): string =>
    (giver.role && hasOwnVoice(giver.role) ? `${giver.name}, ${voiceFor(giver.role).title},` : giver.name);

/** What the log says as a job is taken on: whose it is, what comes first, and what is paid. */
export const describeTaken = (quest: Quest): string => {
    const first = currentStep(quest);
    return `You take on “${quest.title}” for ${nameOfGiver(quest.giver).replace(/,$/, '')}.${first ? ` First: ${first.description}.` : thingsAskedFor(quest) ? ' You have what it asks for already: hand it over.' : ''}`
        + ` It pays ${quest.goldReward}g.`;
};

/**
 * Whether the party can hand this in from where they are standing.
 *
 * Guild work settles anywhere there is a guild; everything else settles with the person who
 * asked for it. Both halves are checked by the caller supplying what is true of *here* —
 * this module never reaches into the world.
 */
export const canHandIn = (
    quest: Quest,
    here: { locationId?: string | null; roles?: string[]; name?: string; isHere?: (name: string) => boolean }
): boolean => {
    if (quest.status !== 'active' || !isQuestDone(quest)) return false;

    if (quest.turnInAt === 'guild') {
        return (here.roles ?? []).includes('guildmaster');
    }

    if (here.locationId !== quest.giver.locationId) return false;

    /*
     * And to the right person, where the town has one.
     *
     * `roles` absent means the caller cannot say who is standing here — an overworld
     * view, a test — and the location match is taken as enough. Present and missing the
     * giver's trade means the party is in the right town talking to the wrong person.
     */
    if (!here.roles || !quest.giver.role) return true;
    if (!here.roles.includes(quest.giver.role)) return false;

    /*
     * Of two innkeepers it is the one who asked, as long as they are about (`isHere`). Without them
     * any of the trade will do, so that no job is ever stuck.
     */
    if (!here.name || !here.isHere?.(quest.giver.name)) return true;
    return here.name === quest.giver.name;
};

/**
 * How an NPC feels about the party. Starts at 0.
 *
 * Charter: permanent milestones. Disposition never decays for not playing — it only moves
 * when something actually happens.
 */
export interface DispositionRecord {
    [giverId: string]: number;
}

export const dispositionLabel = (value: number): string => {
    if (value <= -3) return 'hostile';
    if (value < 0) return 'cold';
    if (value === 0) return 'neutral';
    if (value < 3) return 'warm';
    return 'devoted';
};

/**
 * A quest as some older save wrote it.
 *
 * Runs before anything reads one — see `migrateSession`. Quests were `{ task, stages, stage }`
 * until the steps model landed, and a run in progress must not lose its work: the task in
 * hand and the stages behind it *are* the remaining steps, and the count of finished stages
 * is how many came before them. Those earlier steps are gone — the old shape discarded them —
 * so they are reconstructed as finished placeholders, which keeps "Step 3 of 5" honest.
 */
interface LegacyQuest extends Omit<Quest, 'steps' | 'at' | 'turnInAt'> {
    steps?: QuestStep[];
    at?: number;
    turnInAt?: Quest['turnInAt'];
    task?: QuestStep;
    stages?: QuestStep[];
    stage?: number;
}

/** *"Put down 5 Goblin"*, as jobs were written until 2026-12-30, with its plural. */
const inPlural = (quest: Quest): Quest => {
    const told = (step: QuestStep): QuestStep => {
        const one = step.targetRaceName;
        const said = `${step.required} ${one}`;
        if (step.kind !== 'defeat' || !one || step.required < 2 || plural(one) === one) return step;
        if (step.description !== `Put down ${said}` && !step.description.startsWith(`Put down ${said} around `)) return step;
        return { ...step, description: step.description.replace(said, `${step.required} ${plural(one)}`) };
    };
    const steps = quest.steps.map(told);
    const changed = steps.findIndex((step, at) => step !== quest.steps[at]);
    if (changed < 0) return quest;
    const one = steps[changed].targetRaceName!;
    return { ...quest, steps, title: quest.title === `Thinning ${one}` ? `Thinning ${plural(one)}` : quest.title };
};

export const migrateQuest = (quest: Quest | LegacyQuest): Quest => {
    const legacy = quest as LegacyQuest;
    if (Array.isArray(legacy.steps) && typeof legacy.at === 'number') {
        return inPlural({ ...(quest as Quest), turnInAt: legacy.turnInAt ?? 'giver' });
    }

    const done = Math.max(0, legacy.stage ?? 0);
    const behind: QuestStep[] = Array.from({ length: done }, (_, index) => ({
        kind: 'reach',
        description: `Part ${index + 1}`,
        required: 1,
        progress: 1
    }));

    const remaining = [
        ...(legacy.task ? [legacy.task] : []),
        ...(legacy.stages ?? [])
    ];

    const steps = [...behind, ...remaining];
    const at = behind.length + (legacy.task && isStepDone(legacy.task) ? 1 : 0);

    return {
        ...(quest as Quest),
        steps: steps.length > 0 ? steps : [{
            kind: 'reach', description: 'Nothing left to do', required: 0, progress: 0
        }],
        at: Math.min(at, steps.length),
        turnInAt: legacy.turnInAt ?? 'giver'
    };
};
