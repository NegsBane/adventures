/**
 * Advancing and resolving quests.
 *
 * ## One rule, applied everywhere
 *
 * Every function here works on **the step in hand** and then asks the quest to advance. The
 * step in hand is the only one that can move, which is what makes a job a sequence rather
 * than a checklist — and `advance` loops, so a step that is already satisfied the moment it
 * becomes live does not sit there waiting for an event that has already happened.
 *
 * Nothing in this file knows how long a job is. `advance` owns that.
 *
 * ## Charter shape
 *
 * - **Accumulated, never expiring.** Nothing here can time a quest out. The only way a quest
 *   closes is the player resolving it.
 * - **Fail forward.** Abandoning is a *resolution* with consequences, not a cancel button:
 *   the world moves, disposition changes, and play continues. There is no dead end.
 * - **Permanent milestones.** Disposition only moves when something happens; it never decays
 *   for time passing.
 */

import { Item } from '../../items/types/Item';
import {
    Quest,
    DispositionRecord,
    isOpen,
    isQuestDone,
    canHandIn,
    advance,
    reconcile,
    currentStep
} from '../types/Quest';
import { QuestStep, QuestStepKind } from '../types/Step';

/** Immutably replace a quest in a list. */
const replace = (quests: Quest[], updated: Quest): Quest[] =>
    quests.map(quest => (quest.id === updated.id ? updated : quest));

/**
 * Apply a change to the step in hand of every active quest whose step is of a given kind,
 * then let each quest move on.
 *
 * The whole file is this function with different bodies. Written once because the *shape* is
 * the invariant worth protecting: an active quest, the live step only, the right kind, then
 * advance — and a progress rule that forgot the last of those would silently stall a job on
 * a finished step.
 */
/**
 * ## Nothing changed means **the same array**
 *
 * `Array.map` allocates unconditionally, so a version of this that ended at `quests.map(...)`
 * returned a new array every single time — including the overwhelmingly common case where no
 * quest was touched at all. Callers guard on identity (`if (credited === quests) return;`)
 * because that is the natural way to ask *did anything happen*, and against an unconditional
 * `map` that question is answered **no, always**, silently.
 *
 * That is not a tidiness point. It blanked the game.
 *
 * `NpcPanel` credits a `speak` step from an effect keyed on its `town` context, and that
 * context is rebuilt every render — deliberately, and `GameMap` says why. So the effect runs
 * every render, `recordSpoken` handed back a fresh array every time, the identity guard never
 * fired, every run called `saveSession`, every save called `setSession`, and the re-render
 * ran the effect again. React counts fifty of those and throws *Maximum update depth
 * exceeded*, which unmounts the root: a white page, with the stack pointing at a `setState`
 * that was doing exactly what it was told.
 *
 * Returning the original array where nothing moved makes the guard true again and costs one
 * comparison per quest. It is also just correct: a function that reports a change when there
 * was none is lying, and every caller downstream of it has to.
 */
const onStep = (
    quests: Quest[],
    kind: QuestStepKind,
    change: (step: QuestStep, quest: Quest) => QuestStep | null
): Quest[] => {
    let moved = false;

    const next = quests.map(quest => {
        if (quest.status !== 'active') return quest;

        const step = currentStep(quest);
        if (!step || step.kind !== kind) return quest;

        const updated = change(step, quest);
        if (!updated) return quest;

        moved = true;
        return advance({
            ...quest,
            steps: quest.steps.map((one, at) => (at === quest.at ? updated : one))
        });
    });

    return moved ? next : quests;
};

/**
 * Recount **every** step of a kind, not only the live one, and then re-place the job.
 *
 * For the two kinds that are recounted rather than incremented. A step they own can go
 * backwards — the goods were sold, the standing was lost — and a job sitting three steps
 * further on has to be pulled back to it. `onStep` cannot do that: it looks at the step
 * in hand, and the step that changed is behind it.
 */
const onEveryStep = (
    quests: Quest[],
    kind: QuestStepKind,
    recount: (step: QuestStep) => QuestStep
): Quest[] => {
    let moved = false;

    const next = quests.map(quest => {
        if (quest.status !== 'active') return quest;

        const steps = quest.steps.map(step => {
            if (step.kind !== kind) return step;

            const counted = recount(step);
            if (counted.progress !== step.progress) moved = true;
            return counted;
        });

        return reconcile({ ...quest, steps });
    });

    /* The same identity rule `onStep` keeps, and for the same reason. See the note above it. */
    return moved ? next : quests;
};

/** Add to a step's count, never past what it asked for. */
const by = (step: QuestStep, amount: number): QuestStep => ({
    ...step,
    progress: Math.min(step.required, step.progress + amount)
});

/** Set a step's count outright — for the ones that are recounted rather than incremented. */
const to = (step: QuestStep, value: number): QuestStep => ({
    ...step,
    progress: Math.max(0, Math.min(step.required, value))
});

export const acceptQuest = (quests: Quest[], questId: string, day: number): Quest[] => {
    const quest = quests.find(entry => entry.id === questId);
    if (!quest || quest.status !== 'offered') return quests;

    /*
     * Advanced on acceptance, not only afterwards.
     *
     * A first step can already be true when the job is taken — *travel to Bleakmoor* offered
     * by somebody standing in Bleakmoor, or *stand well with the Crown* by a party who
     * already does. Without this the quest opens on a step with a full bar and nothing to do
     * about it.
     */
    return replace(quests, advance({ ...quest, status: 'active', acceptedOnDay: day }));
};

/**
 * Credit a defeated enemy against a `defeat` step it actually satisfies.
 *
 * This once credited **every** open kill task for every kill, which is what made vague
 * wording unimportant: a job to "deal with the things in the dark" was progressed by stepping
 * on a rat in a town cellar, so the words did not matter because nothing read them. Now they
 * do — a step names a creature and a place, and both have to match.
 *
 * Both are optional, and absent means *anything*.
 */
export const recordDefeat = (
    quests: Quest[],
    what?: { raceId?: string; locationId?: string | null }
): Quest[] =>
    onStep(quests, 'defeat', step => {
        if (step.targetRaceId && what?.raceId && step.targetRaceId !== what.raceId) return null;
        if (step.locationId && what?.locationId && step.locationId !== what.locationId) return null;
        return by(step, 1);
    });

/**
 * Credit finishing a dungeon against a `clear` step naming it.
 *
 * The only kind whose completion the party does not aim at: they clear the place because they
 * wanted to, and the job notices. That is the charter's multiple-solutions rule at the scale
 * of a whole quest — there is no *quest route* through a dungeon and a separate ordinary one,
 * there is just the dungeon.
 */
export const recordCleared = (quests: Quest[], locationId: string): Quest[] =>
    onStep(quests, 'clear', step =>
        step.locationId === locationId ? to(step, step.required) : null);

/**
 * Every `clear` step in hand whose place is already finished, credited.
 *
 * Run on every save, so a quest is never stuck behind a dungeon the party has finished. The
 * credit given at the moment of clearing could be lost to a stale save (see `furthestQuests`
 * in `GameSession.ts`), and once the place was recorded nothing asked again. This also covers
 * a job taken for a place already finished: there is nothing left in it, and the job is done.
 *
 * Repeated until nothing moves, because a step credited can open a second `clear` step for
 * another finished place. Bounded by the steps there are. Returns the same array when nothing
 * changes, so a save that changes nothing costs nothing.
 */
export const creditCleared = (quests: Quest[], clearedLocationIds: string[]): Quest[] => {
    if (clearedLocationIds.length === 0) return quests;

    let current = quests;
    const most = quests.reduce((sum, quest) => sum + quest.steps.length, 0);

    for (let round = 0; round <= most; round++) {
        const next = clearedLocationIds.reduce(recordCleared, current);
        if (next === current) break;
        current = next;
    }

    return current;
};

/**
 * Recount a `collect` step against what the party is carrying.
 *
 * Recomputed from inventory rather than incremented on pickup, so dropping a required item
 * correctly un-completes the step and the player cannot bank progress then sell the goods.
 */
export const recountCollected = (
    quests: Quest[],
    carriedItemIds: string[],
    catalog: Item[]
): Quest[] => {
    const byId = new Map(catalog.map(item => [item.id, item]));
    const held = new Map<string, number>();

    carriedItemIds.forEach(itemId => {
        const category = byId.get(itemId)?.category;
        if (!category) return;
        held.set(category, (held.get(category) ?? 0) + 1);
    });

    return onEveryStep(quests, 'collect', step =>
        to(step, held.get(step.itemCategory ?? '') ?? 0));
};

/**
 * Credit taking a quarter of a dungeon floor.
 *
 * The quarter key carries the **map instance** rather than the location, and a job names the
 * location — so the match is on the instance id containing the dungeon's own id, which is how
 * `enterLocation` builds them. A step that names nowhere is satisfied by any quarter
 * anywhere, which is the honest reading of *break whoever is organising them*.
 */
export const recordQuarterTaken = (quests: Quest[], quarter: string): Quest[] =>
    onStep(quests, 'quarter', step =>
        !step.locationId || quarter.includes(step.locationId) ? by(step, 1) : null);

/**
 * Credit a sale against a `deliver` step.
 *
 * The **sale**, not the carrying: a party that hauls grain across the continent and never
 * sells it has not delivered it, and a step satisfied by merely arriving with the cargo would
 * be a `reach` step wearing a commodity's name.
 *
 * Counted in units sold rather than in coin earned. A job asks for grain because somebody
 * needs grain; paying the same for a bad price and a good one keeps the *trading* interesting
 * on its own terms rather than making the quest a second market.
 */
export const recordSale = (
    quests: Quest[],
    sale: { commodityId: string; units: number; locationId?: string | null }
): Quest[] =>
    onStep(quests, 'deliver', step => {
        if (step.commodityId !== sale.commodityId) return null;
        if (step.locationId && sale.locationId && step.locationId !== sale.locationId) return null;
        return by(step, Math.max(0, sale.units));
    });

/**
 * Recount a `standing` step against what the party has actually earned.
 *
 * **Recomputed, not incremented** — the same shape `recountCollected` uses and for the same
 * reason: standing goes down as well as up (helping one power costs you half of it with their
 * rival), so a step that only ever counted upward would let a party bank progress and then
 * side with the other side. Progress is what the number *is*.
 */
export const recountStanding = (
    quests: Quest[],
    standings: Record<string, number>
): Quest[] =>
    onEveryStep(quests, 'standing', step => to(step, standings[step.factionId ?? ''] ?? 0));

/** Credit taking somebody on against a `hire` step. */
export const recordHire = (quests: Quest[]): Quest[] =>
    onStep(quests, 'hire', step => by(step, 1));

/**
 * Credit arriving somewhere against a matching `reach` step.
 *
 * A step with no named target is still satisfied by arriving anywhere other than where the
 * job was taken, which is the honest reading of *carry word beyond here*.
 */
export const recordArrival = (quests: Quest[], locationId: string): Quest[] =>
    onStep(quests, 'reach', (step, quest) => {
        const matches = !step.locationId || step.locationId === locationId;
        const elsewhere = !step.locationId ? locationId !== quest.giver.locationId : true;
        return matches && elsewhere ? by(step, 1) : null;
    });

/**
 * Credit descending against a matching `delve` step.
 *
 * Depth is a high-water mark rather than a total: going down two floors and coming back up
 * should not read as having delved four.
 */
export const recordDepth = (quests: Quest[], depth: number): Quest[] =>
    onStep(quests, 'delve', step => (depth > step.progress ? to(step, depth) : null));

/**
 * Credit talking to somebody against a `speak` step.
 *
 * Matched on the **trade and the place**, both of which the step names. A job that sends the
 * party to the reeve of Bleakmoor is not answered by the reeve of anywhere else, and the
 * location is what makes that true — there is a reeve in every town.
 */
export const recordSpoken = (
    quests: Quest[],
    spoke: { role?: string; locationId?: string | null }
): Quest[] =>
    onStep(quests, 'speak', step => {
        if (step.role && spoke.role !== step.role) return null;
        if (step.locationId && spoke.locationId && step.locationId !== spoke.locationId) return null;
        return by(step, 1);
    });

/**
 * Credit a skill check against a `skill` step.
 *
 * The caller decides whether the attempt succeeded — this module owns quests and not dice.
 * A failed attempt is recorded as nothing rather than as a loss: the charter rules out dead
 * ends, and a step that could be *spent* by failing it would be exactly that.
 */
export const recordSkillUse = (
    quests: Quest[],
    use: { skillId: string; passed: boolean }
): Quest[] =>
    onStep(quests, 'skill', step => {
        if (!use.passed) return null;
        if (step.skillId && step.skillId !== use.skillId) return null;
        return by(step, 1);
    });

/** Credit forging something against a `forge` step wanting that kind of thing. */
export const recordForged = (quests: Quest[], forged: { category?: string }): Quest[] =>
    onStep(quests, 'forge', step => {
        if (step.forgeCategory && forged.category !== step.forgeCategory) return null;
        return by(step, 1);
    });

export interface QuestResolution {
    quests: Quest[];
    dispositions: DispositionRecord;
    /** What the world says happened. */
    outcomeText: string;
    experienceAwarded: number;
    goldAwarded: number;
}

const applyDisposition = (
    dispositions: DispositionRecord,
    giverId: string,
    delta: number
): DispositionRecord => ({
    ...dispositions,
    [giverId]: (dispositions[giverId] ?? 0) + delta
});

/**
 * Hand a finished quest back.
 *
 * Refuses when the steps are not all done, and refuses when the party is not standing in
 * front of whoever is owed — see `canHandIn`. That second half is what makes the giver a
 * person rather than a label: a job used to close itself the moment its count was met,
 * wherever in the world the party happened to be.
 *
 * `here` absent means the caller cannot say — a test, or a path that has already checked —
 * and only the first half is enforced.
 */
export const completeQuest = (options: {
    quests: Quest[];
    dispositions: DispositionRecord;
    questId: string;
    day: number;
    here?: { locationId?: string | null; roles?: string[] };
}): QuestResolution | null => {
    const { quests, dispositions, questId, day, here } = options;
    const quest = quests.find(entry => entry.id === questId);
    if (!quest || quest.status !== 'active' || !isQuestDone(quest)) return null;
    if (here && !canHandIn(quest, here)) return null;

    return {
        quests: replace(quests, { ...quest, status: 'completed', resolvedOnDay: day }),
        dispositions: applyDisposition(
            dispositions, quest.giver.id, quest.motivator.successDisposition),
        outcomeText: quest.motivator.successOutcome,
        experienceAwarded: quest.experienceReward,
        goldAwarded: quest.goldReward
    };
};

/**
 * Abandon a quest.
 *
 * Deliberately a real outcome rather than a cancel: the failure consequence fires and the
 * giver's disposition drops. That is what makes the motivator matter — and the player is
 * never stuck with an impossible quest on their list, which is the fail-forward rule.
 */
export const abandonQuest = (options: {
    quests: Quest[];
    dispositions: DispositionRecord;
    questId: string;
    day: number;
}): QuestResolution | null => {
    const { quests, dispositions, questId, day } = options;
    const quest = quests.find(entry => entry.id === questId);
    if (!quest || !isOpen(quest)) return null;

    return {
        quests: replace(quests, { ...quest, status: 'failed', resolvedOnDay: day }),
        dispositions: applyDisposition(
            dispositions, quest.giver.id, quest.motivator.failureDisposition),
        outcomeText: quest.motivator.failureOutcome,
        experienceAwarded: 0,
        goldAwarded: 0
    };
};

/** Quests with every step done, whether or not the party is anywhere near the giver. */
export const readyToHandIn = (quests: Quest[]): Quest[] =>
    quests.filter(quest => quest.status === 'active' && isQuestDone(quest));

/** And the ones that can actually be settled from where the party is standing. */
export const handInHere = (
    quests: Quest[],
    here: { locationId?: string | null; roles?: string[] }
): Quest[] => quests.filter(quest => canHandIn(quest, here));

/**
 * Merge newly generated offers without disturbing anything already taken or resolved.
 *
 * An **offered** quest of the same id is replaced rather than kept, and that is the
 * whole of the rule worth stating: a job nobody has accepted carries no player state,
 * so it is simply what the board says today — and the board is pure in the settlement
 * seed, so on an unchanged game this replaces each quest with itself.
 *
 * It matters when the generator changes under a save. Quest ids are
 * `quest_{location}_{index}` and always have been, so after the steps refactor every
 * existing run had a board of old-shape quests occupying exactly the ids the new ones
 * would take. Keeping the first of each meant the new jobs were never added — and the
 * old ones carry no `giver.role`, so no townsperson could offer any of them. The
 * guildmaster stood there with nothing to say.
 *
 * Anything **taken or resolved** is untouchable. A quest in hand is a promise the party
 * made, and a run that rewrote those under the player would be worse than one that
 * shows a stale board.
 */
export const mergeOffers = (existing: Quest[], offered: Quest[]): Quest[] => {
    const fresh = new Map(offered.map(quest => [quest.id, quest]));

    const kept = existing.map(quest =>
        quest.status === 'offered' && fresh.has(quest.id)
            ? fresh.get(quest.id) as Quest
            : quest);

    const known = new Set(existing.map(quest => quest.id));
    return [...kept, ...offered.filter(quest => !known.has(quest.id))];
};

/**
 * Give the jobs posted in a settlement the names of the people who posted them.
 *
 * A job's giver was drawn from a pool of names of its own, and the person of that trade
 * standing in the town was named separately (`utils/Townsfolk.ts`), so a job could say *"Report
 * back to Dunstan in Yewdale"* while Yewdale's keeper of the chapel was Una Longworth. The name
 * changes in 2026-10 made every job taken before them disagree. Settled on arrival, from the
 * town as it is, so the name in the log is the name on the street — and the story of the job,
 * which was written with the old name in it, says the new one.
 *
 * Returns the same array when nothing changes.
 *
 * @param nameOf the name of somebody in this settlement who has that trade, if anybody has.
 * @param stays whether somebody of that name and trade is there: of two innkeepers, the one who gave
 *   the job goes on being the one.
 */
export const nameGivers = (
    quests: Quest[],
    locationId: string,
    nameOf: (role: string) => string | undefined,
    stays: (role: string, name: string) => boolean = () => false
): Quest[] => {
    let changed = false;

    const next = quests.map(quest => {
        if (quest.giver.locationId !== locationId || !quest.giver.role) return quest;
        const name = nameOf(quest.giver.role);
        if (!name || name === quest.giver.name || stays(quest.giver.role, quest.giver.name)) return quest;

        changed = true;
        const was = quest.giver.name;
        const say = (text: string) => text.split(was).join(name);

        return {
            ...quest,
            giver: { ...quest.giver, name },
            motivator: {
                ...quest.motivator,
                summary: say(quest.motivator.summary),
                successOutcome: say(quest.motivator.successOutcome),
                failureOutcome: say(quest.motivator.failureOutcome)
            }
        };
    });

    return changed ? next : quests;
};
