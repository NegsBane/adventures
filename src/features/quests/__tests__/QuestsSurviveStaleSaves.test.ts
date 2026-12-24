/**
 * A finished dungeon finishes the job that asked for it, and a stale save cannot undo that.
 *
 * Reported: *"I have cleared the dungeon, but there was no quest update."* The clear was saved
 * with the quest's step done. The play session then saved the floor from the copy it held
 * before, so the quest went back to not done while the cleared list (joined by `keepGrowOnly`)
 * kept the dungeon. After that the place was already recorded as cleared, so nothing ever
 * credited the job again.
 */

import { generateQuestsForLocation } from '../utils/QuestGeneration';
import { acceptQuest, recordCleared, creditCleared, recountCollected } from '../utils/QuestProgress';
import { Quest, QuestStep } from '../types/Quest';
import { createRng } from '../../../shared/utils/Rng';
import { keepGrowOnly, createGameSession, GameSession } from '../../game-map/types/GameSession';

const CRYPT = 'loc_dungeon_2_2';

const offered = (): Quest[] =>
    generateQuestsForLocation({
        rng: createRng('stale'),
        locationId: 'loc_city_1_1',
        locationName: 'Oakhaven',
        partyLevel: 2,
        count: 3,
        sites: [{ id: CRYPT, name: 'the Hungering Crypt', kind: 'dungeon' as const }],
        towns: [{ id: 'loc_city_3_3', name: 'Millbrook', kind: 'city' as const }]
    });

/** One accepted job whose only step is the one given. */
const job = (step: Partial<QuestStep>): Quest[] => {
    const quest = offered()[0];
    const steps = [{ ...quest.steps[0], progress: 0, required: 1, ...step } as QuestStep];
    return acceptQuest([{ ...quest, steps, at: 0 }], quest.id, 1);
};

const clearTheCrypt = (): Quest[] =>
    job({ kind: 'clear', locationId: CRYPT, locationName: 'the Hungering Crypt' });

/* One game: `keepGrowOnly` never mixes two, and tells them apart by id. */
const GAME = createGameSession({ partyId: 'party', seed: 1, worldId: 'w', worldPosition: { x: 0, y: 0 } });

const session = (quests: Quest[], extra: Partial<GameSession> = {}): GameSession => ({
    ...GAME,
    quests,
    ...extra
});

describe('keepGrowOnly and quests', () => {
    it('keeps the job done when the next save comes from before it was', () => {
        const before = clearTheCrypt();
        const done = recordCleared(before, CRYPT);
        expect(done[0].at).toBe(1);

        const recorded = session(done, { clearedLocationIds: [CRYPT] });
        const stale = session(before, { currentMapInstanceId: 'floor_5' });

        const saved = keepGrowOnly(recorded, stale);

        expect(saved.quests?.[0].at).toBe(1);
        expect(saved.currentMapInstanceId).toBe('floor_5');
    });

    it('keeps a job taken up that the stale copy never saw offered', () => {
        const taken = clearTheCrypt();
        const saved = keepGrowOnly(session(taken), session([]));

        expect(saved.quests?.map(quest => quest.id)).toEqual([taken[0].id]);
    });

    /* Recounted steps fall as well as rise: dropping the thing un-does the step. */
    it('lets a collect step fall when the thing is dropped', () => {
        const carrying = job({ kind: 'collect', required: 2, progress: 2, itemCategory: 'Herb' });
        const dropped = recountCollected(carrying, [], []);
        expect(dropped[0].steps[0].progress).toBe(0);

        const saved = keepGrowOnly(session(carrying), session(dropped));

        expect(saved.quests?.[0].steps[0].progress).toBe(0);
    });

    it('hands back the incoming quests untouched when nothing differs', () => {
        const quests = clearTheCrypt();
        const next = session(quests);

        expect(keepGrowOnly(session(quests), next).quests).toBe(quests);
    });
});

describe('creditCleared', () => {
    /* The repair for a save that already lost the credit, and a job taken for a finished place. */
    it('finishes a clear step for a place already finished', () => {
        const quests = clearTheCrypt();
        const credited = creditCleared(quests, [CRYPT]);

        expect(credited[0].steps[0].progress).toBe(1);
        expect(credited[0].at).toBe(1);
    });

    it('leaves a job for somewhere else alone, as the very same array', () => {
        const quests = clearTheCrypt();

        expect(creditCleared(quests, ['loc_dungeon_9_9'])).toBe(quests);
        expect(creditCleared(quests, [])).toBe(quests);
    });

    it('credits a second clear step that the first one opens', () => {
        const quest = offered()[0];
        const steps = [
            { ...quest.steps[0], kind: 'clear', locationId: CRYPT, progress: 0, required: 1 },
            { ...quest.steps[0], kind: 'clear', locationId: 'loc_dungeon_4_4', progress: 0, required: 1 }
        ] as QuestStep[];
        const quests = acceptQuest([{ ...quest, steps, at: 0 }], quest.id, 1);

        const credited = creditCleared(quests, ['loc_dungeon_4_4', CRYPT]);

        expect(credited[0].at).toBe(2);
    });
});
