/**
 * What to do next, and where: the job in hand, or the thing to do while there is none.
 *
 * One answer for whoever asks. The line over the map says it (`components/GoalLine.tsx`), the Work
 * card has it in full, and the way in the world leads there (`hooks/useGoalWay.ts`).
 */

import { Position, Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { currentStep, describeHandIn, describeStep, isQuestDone, placeOfStep, Quest } from '../../quests/types/Quest';
import { findPlacements, hasDeparted } from './Spawning';
import { legTo } from '../../live-world/utils/Guide';
import { huntAround } from '../../quests/utils/Quarry';

/** A place of the world, as far as somebody has to find it. */
export interface GoalPlace { id: string; name: string; position: Position }

export interface Goal {
    /** The job it belongs to; null while there is none in hand. */
    questId: string | null;
    /** In a sentence. */
    text: string;
    /** Where it is done; null where the job says no place. */
    place: GoalPlace | null;
    /** In that place: the trade of whoever has to be spoken to. */
    role?: string;
}

/** Where a job goes on, and with whom: its step in hand, or whoever waits for it once it is done. */
export const nextOf = (quest: Quest): { locationId?: string; role?: string; text: string } => {
    if (isQuestDone(quest)) {
        return {
            text: describeHandIn(quest),
            /* Any guildhall will do: the one it was taken in is one the party knows. */
            locationId: quest.giver.locationId,
            role: quest.turnInAt === 'guild' ? 'guildmaster' : quest.giver.role
        };
    }
    const step = currentStep(quest)!;
    return { text: describeStep(step), locationId: step.locationId ?? placeOfStep(quest)?.id ?? huntAround(quest)?.id, role: step.role };
};

/** The job that is followed: the one chosen, or the one taken first. */
export const followed = (quests: Quest[], chosen: string | null): Quest | null => {
    const inHand = quests.filter(quest => quest.status === 'active');
    return inHand.find(quest => quest.id === chosen) ?? inHand[0] ?? null;
};

export const goalOf = ({ quests, chosen, placeOf, standing, hereId, inside }: {
    quests: Quest[];
    /** The job the player asked to be led to, if any. */
    chosen: string | null;
    placeOf: (locationId: string) => GoalPlace | null;
    /** What to do while no job is in hand. */
    standing: Omit<Goal, 'questId'>;
    /** The place the party is in. */
    hereId?: string | null;
    /**
     * The dungeon the party is in, and what it is about, until that is done. It comes before a job that
     * goes on elsewhere: "Put down 3 Goblin Sappers, 90 tiles east" was all that the Silent Keep had to
     * say, and what lay at its bottom was told on the Travel list only.
     */
    inside?: { id: string; name: string; aim: string } | null;
}): Goal => {
    const quest = followed(quests, chosen);
    const job = quest ? nextOf(quest) : null;
    if (inside && job?.locationId !== inside.id) return { questId: null, text: `${inside.name}: ${inside.aim}.`, place: null };
    if (!quest || !job) return { ...standing, questId: null };
    const { locationId, role } = job;
    /* Its number alone does not say that it is the player who has to try, or where: the job's card has the button. */
    const tries = currentStep(quest)?.kind === 'skill' && locationId && locationId === hereId;
    const text = tries ? `${job.text}. Click here to try it.` : job.text;
    return { questId: quest.id, text, place: locationId ? placeOf(locationId) : null, ...(role ? { role } : {}) };
};

/**
 * Where on the map in front of the party somebody of that trade is to be found, or the crossing that
 * leads to their quarter. Null if nobody of that trade is there.
 */
export const wayToTrade = (
    maps: MapInstance[], templates: Map<string, Room>, hereId: string, role: string
): Position | null => {
    const found = maps.flatMap(map => findPlacements(map, templates)
        .filter(one => one.placement === 'npc_location' && one.properties?.role === role && !hasDeparted(map, one.id))
        .map(one => ({ mapId: map.id, at: one.position })));
    const goal = found.find(one => one.mapId === hereId) ?? found[0];
    return goal ? legTo(maps, hereId, goal) : null;
};
