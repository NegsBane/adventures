/**
 * Where the quarry of a hunting job is met.
 *
 * "Put down 4 Crow Flocks" names no place, and nothing sent any: whoever took it met one by luck or
 * never, and the light that leads the way led nowhere. The one who asks has trouble with them *here*,
 * so the country around their town is where they are, and a party looking for them finds them there.
 */

import { Position } from '../../room-editor/types/Room';
import { Quest, currentStep } from '../types/Quest';

/** Tiles around the giver's town in which the quarry roams. */
export const QUARRY_COUNTRY = 8;

/** How likely a look around there is to turn it up, whatever the road's own danger is. */
export const QUARRY_CHANCE = 0.75;

/** A hunt that is told no place: it goes on around the giver's own town. */
export const huntAround = (quest: Quest): { id: string; name: string } | null => {
    const step = quest.status === 'active' ? currentStep(quest) : null;
    return step?.kind === 'defeat' && !step.locationId
        ? { id: quest.giver.locationId, name: quest.giver.locationName } : null;
};

/** What the party is hunting on this tile of the land, or null. The job taken first comes first. */
export const quarryNear = (
    quests: Quest[], at: Position, townAt: (locationId: string) => Position | null
): string | null => {
    for (const quest of quests) {
        const around = huntAround(quest);
        const town = around && townAt(around.id);
        const wanted = around && currentStep(quest)?.targetRaceId;
        if (town && wanted && Math.max(Math.abs(town.x - at.x), Math.abs(town.y - at.y)) <= QUARRY_COUNTRY) return wanted;
    }
    return null;
};
