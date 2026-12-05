/**
 * *Nothing changed* has to come back as **the same array**.
 *
 * This is the smallest rule in the quest module and the only one that has ever taken the
 * whole game down. `Array.map` allocates unconditionally, so every `record*` helper used to
 * hand back a fresh array whether or not a quest had moved — and callers ask
 *
 *     if (credited === quests) return;
 *
 * because that is the natural way to ask *did anything actually happen*. Against an
 * unconditional `map` the answer was **yes, always**, silently.
 *
 * `NpcPanel` credits a `speak` step from an effect, crediting calls `saveSession`, and
 * `saveSession` calls `setSession` — another render, another credit. React counts fifty and
 * throws *Maximum update depth exceeded*, which unmounts the root: a blank white page, with
 * the stack pointing at a `setState` that was doing exactly what it was told.
 *
 * So these tests are about object identity rather than about quests, and they are worth more
 * than they look.
 */

import { generateQuestsForLocation } from '../utils/QuestGeneration';
import {
    acceptQuest, recordSpoken, recordDefeat, recordArrival, recordDepth,
    recordSkillUse, recordForged, recountCollected
} from '../utils/QuestProgress';
import { Quest, QuestStep } from '../types/Quest';
import { createRng } from '../../../shared/utils/Rng';

const sites = [{ id: 'loc_dungeon_2_2', name: 'the Barrow', kind: 'dungeon' as const }];
const towns = [{ id: 'loc_city_3_3', name: 'Millbrook', kind: 'city' as const }];

const offered = (seed = 'identity') =>
    generateQuestsForLocation({
        rng: createRng(seed),
        locationId: 'loc_city_1_1',
        locationName: 'Oakhaven',
        partyLevel: 2,
        count: 3,
        sites,
        towns
    });

/** One accepted quest whose live step is whatever the test needs it to be. */
const active = (step: Partial<QuestStep>): Quest[] => {
    const quest = offered()[0];
    const steps = [{ ...quest.steps[0], progress: 0, required: 3, ...step }];
    return acceptQuest([{ ...quest, steps, at: 0 }], quest.id, 1);
};

describe('a credit that changes nothing returns the very same array', () => {
    /*
     * Every `record*` helper, because they all go through `onStep` or `onEveryStep` and the
     * rule has to hold for all of them — a caller guarding on identity does not know or care
     * which one it called.
     */
    it('holds for an empty quest log', () => {
        const none: Quest[] = [];

        expect(recordSpoken(none, { role: 'smith' })).toBe(none);
        expect(recordDefeat(none, { raceId: 'goblin' })).toBe(none);
        expect(recordArrival(none, 'loc_city_1_1')).toBe(none);
        expect(recordDepth(none, 3)).toBe(none);
        expect(recordSkillUse(none, { skillId: 'athletics', passed: true })).toBe(none);
        expect(recordForged(none, { category: 'Weapon' })).toBe(none);
    });

    it('holds when the quest is offered rather than taken', () => {
        const waiting = offered();
        expect(recordSpoken(waiting, { role: 'smith', locationId: null })).toBe(waiting);
    });

    it('holds when the live step is of another kind entirely', () => {
        const quests = active({ kind: 'defeat' });
        expect(recordSpoken(quests, { role: 'smith', locationId: null })).toBe(quests);
    });

    it('holds when the step wants somebody else', () => {
        const quests = active({ kind: 'speak', role: 'baker' });
        expect(recordSpoken(quests, { role: 'smith', locationId: null })).toBe(quests);
    });

    /**
     * The recounting helpers take the other path through the module — `onEveryStep` rather
     * than `onStep` — and had the same fault for the same reason.
     */
    it('holds for the helpers that recount rather than increment', () => {
        /* A category rather than an item id — see the note on `itemCategory`. */
        const quests = active({ kind: 'collect', itemCategory: 'Survival Gear', progress: 0 });
        expect(recountCollected(quests, [], [])).toBe(quests);
    });
});

describe('a credit that does change something returns a new array', () => {
    it('gives back a different array, and moves the step', () => {
        const quests = active({ kind: 'speak', role: 'smith' });
        const after = recordSpoken(quests, { role: 'smith', locationId: null });

        expect(after).not.toBe(quests);
        expect(after[0].steps[0].progress).toBe(1);
    });

    it('leaves the array it was given alone', () => {
        const quests = active({ kind: 'speak', role: 'smith' });
        recordSpoken(quests, { role: 'smith', locationId: null });

        expect(quests[0].steps[0].progress).toBe(0);
    });
});

/**
 * The property the loop actually needed: crediting **settles**.
 *
 * A guard that is true only sometimes is no guard at all, because the effect that calls this
 * runs again on every render. What stops the loop is that repeating the same credit
 * eventually stops changing anything — so this asserts convergence rather than a single
 * step, which is the shape of the bug rather than the shape of the function.
 */
describe('crediting the same thing over and over settles', () => {
    it('stops returning new arrays once the step is full', () => {
        let quests = active({ kind: 'speak', role: 'smith', required: 3 });

        const seen: boolean[] = [];
        for (let round = 0; round < 8; round++) {
            const after = recordSpoken(quests, { role: 'smith', locationId: null });
            seen.push(after !== quests);
            quests = after;
        }

        /* It moves while there is somewhere to move, and then it stops. For good. */
        expect(seen.slice(0, 3)).toEqual([true, true, true]);
        expect(seen.slice(3)).toEqual([false, false, false, false, false]);
    });

    it('settles for an arrival too, which is credited on entering a place', () => {
        let quests = active({ kind: 'reach', locationId: 'loc_city_1_1', required: 1 });

        quests = recordArrival(quests, 'loc_city_1_1');
        const settled = recordArrival(quests, 'loc_city_1_1');

        expect(settled).toBe(quests);
    });
});
