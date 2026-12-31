/** What to do next is one answer: the line over the map, the Work card and the light in the world agree. */

import { Quest } from '../../../quests/types/Quest';
import { Goal, goalOf, GoalPlace } from '../Goal';

const places: Record<string, GoalPlace> = {
    yewdale: { id: 'yewdale', name: 'Yewdale', position: { x: 4, y: 5 } },
    barrow: { id: 'barrow', name: 'The Barrow', position: { x: 9, y: 1 } }
};
const quest = (id: string, more: Partial<Quest> = {}): Quest => ({
    id, title: id, status: 'active', at: 0, turnInAt: 'giver', experienceReward: 1, goldReward: 1,
    giver: { id: 'una', name: 'Una', locationId: 'yewdale', locationName: 'Yewdale', role: 'healer' },
    motivator: { id: 'm', summary: '', successOutcome: '', failureOutcome: '', successDisposition: 1, failureDisposition: -1 },
    steps: [{ kind: 'reach', description: 'Travel to the Barrow', required: 1, progress: 0, locationId: 'barrow' }],
    ...more
});
const standing: Omit<Goal, 'questId'> = { text: 'Go to Yewdale.', place: places.yewdale };
const goal = (quests: Quest[], chosen: string | null = null) => goalOf({ quests, chosen, placeOf: id => places[id] ?? null, standing });

describe('the next goal', () => {
    it('is what there is to do anyway, while no job is in hand', () => {
        expect(goal([quest('done', { status: 'completed' })])).toEqual({ ...standing, questId: null });
    });

    it('is the step in hand of the first job, or of the one the player asked to be led to', () => {
        expect(goal([quest('a'), quest('b')])).toEqual({ questId: 'a', text: 'Travel to the Barrow', place: places.barrow });
        expect(goal([quest('a'), quest('b')], 'b').questId).toBe('b');
        /* The one that was followed is finished: the next one is. */
        expect(goal([quest('a'), quest('b', { status: 'completed' })], 'b').questId).toBe('a');
    });

    it('leads a finished job back to whoever gave it, by their trade', () => {
        expect(goal([quest('a', { at: 1 })])).toMatchObject({ place: places.yewdale, role: 'healer' });
        expect(goal([quest('a', { at: 1, turnInAt: 'guild' })])).toMatchObject({ place: places.yewdale, role: 'guildmaster' });
    });

    it('says that a skill is to be tried, once the party is where that is done', () => {
        const wards = quest('a', { steps: [{ kind: 'skill', description: 'Read the wards', required: 1, progress: 0, locationId: 'barrow', skillName: 'Arcana', difficulty: 13 }] });
        const from = (hereId: string | null) => goalOf({ quests: [wards], chosen: null, placeOf: id => places[id] ?? null, standing, hereId }).text;
        expect(from('barrow')).toBe('Read the wards — Arcana, 65 or better. Click here to try it.');
        expect(from('yewdale')).toBe('Read the wards — Arcana, 65 or better');
        expect(from(null)).toBe('Read the wards — Arcana, 65 or better');
    });

    it('names no place where the job names none', () => {
        expect(goal([quest('a', { steps: [{ kind: 'collect', description: 'Gather rope', required: 2, progress: 0 }] })]).place).toBeNull();
    });
});

describe('inside a dungeon', () => {
    const inside = { id: 'barrow', name: 'The Barrow', aim: 'Bring back what is down there' };
    const there = (quests: Quest[]) => goalOf({ quests, chosen: null, placeOf: id => places[id] ?? null, standing, inside });

    it('is what the place is about, also while a job goes on elsewhere', () => {
        const own = { questId: null, text: 'The Barrow: Bring back what is down there.', place: null };
        expect(there([])).toEqual(own);
        expect(there([quest('a', { steps: [{ kind: 'reach', description: 'Travel to Yewdale', required: 1, progress: 0, locationId: 'yewdale' }] })])).toEqual(own);
    });

    it('is the job, where that is what brought the party here', () => {
        expect(there([quest('a')])).toMatchObject({ questId: 'a', place: places.barrow });
    });
});
