/**
 * Whose job it is, and why they want it done.
 *
 * "Report back to Brannoc in Whitemarch", and no Brannoc among its people; five goblins to be put
 * down because somebody's daughter had a fever.
 */

import { createRng } from '../../../shared/utils/Rng';
import { MONSTER_RACES } from '../../character-builder/data/MonsterRaces';
import { MOTIVATORS, MOTIVATORS_BY_ID } from '../data/Motivators';
import { QUEST_ROLES, QUEST_TEMPLATES } from '../data/Templates';
import { canHandIn, describeHandIn, describeTaken, migrateQuest, Quest } from '../types/Quest';
import { generateQuestsForLocation } from '../utils/QuestGeneration';

const holders = new Map(QUEST_ROLES.map(role => [role, [`First ${role}`, `Second ${role}`]]));
const board = (seed: string, more: Partial<Parameters<typeof generateQuestsForLocation>[0]> = {}): Quest[] => generateQuestsForLocation({
    rng: createRng(seed), locationId: 'loc_city_1_1', locationName: 'Whitemarch', partyLevel: 2, faction: 'crown',
    sites: [{ id: 'd', name: 'the Cold Delve', difficulty: 2 }], towns: [{ id: 't', name: 'Yewdale' }],
    roster: MONSTER_RACES, roles: QUEST_ROLES, ...more
});
const boards = Array.from({ length: 60 }, (_, at) => board(`b${at}`, { holders })).flat();

it('gives every job to somebody who is there, in every text of it', () => {
    expect(boards.length).toBeGreaterThan(150);
    boards.forEach(quest => {
        expect(holders.get(quest.giver.role!)).toContain(quest.giver.name);
        const { summary, successOutcome, failureOutcome } = quest.motivator;
        [summary, successOutcome, failureOutcome].forEach(text => expect(text).not.toMatch(/\{|Brannoc|Aldith|Dunstan/));
        expect(summary).toContain(quest.giver.name);
        expect(describeTaken(quest)).toContain(quest.giver.name);
    });
});

it('names the trade beside the name, which is how somebody is found', () => {
    const quest = { ...boards[0], turnInAt: 'giver' as const, giver: { ...boards[0].giver, name: 'Una Longworth', role: 'innkeeper' } };
    expect(describeHandIn(quest)).toBe('Report back to Una Longworth, the innkeeper, in Whitemarch');
});

it('has a reason for every job that can be behind it', () => {
    QUEST_TEMPLATES.forEach(template => {
        expect([template.id, template.motives.length >= 2]).toEqual([template.id, true]);
        template.motives.forEach(id => expect([template.id, id, MOTIVATORS_BY_ID.has(id)]).toEqual([template.id, id, true]));
    });
    const used = new Set(QUEST_TEMPLATES.flatMap(template => template.motives));
    expect(MOTIVATORS.filter(one => !used.has(one.id)).map(one => one.id)).toEqual([]);
});

it('never explains a hunt with a fever', () => {
    boards.filter(quest => quest.steps.every(step => step.kind === 'defeat'))
        .forEach(quest => expect(['sick_child', 'beds_full', 'winter_cough']).not.toContain(quest.motivator.id));
});

it('says five goblins, and puts older jobs right as they are loaded', () => {
    const old = {
        ...boards[0], title: 'Thinning Goblin',
        steps: [{ kind: 'defeat', description: 'Put down 5 Goblin around the Cold Delve', required: 5, progress: 1, targetRaceName: 'Goblin', targetRaceId: 'goblin' }]
    } as Quest;
    const loaded = migrateQuest(old);
    expect([loaded.title, loaded.steps[0].description, loaded.steps[0].progress]).toEqual(['Thinning Goblins', 'Put down 5 Goblins around the Cold Delve', 1]);
    expect(migrateQuest(loaded)).toEqual(loaded);
});

it('is handed back to the one who asked, of two of a trade, while they are about', () => {
    const done = { ...boards[0], status: 'active', at: boards[0].steps.length, turnInAt: 'giver' } as Quest;
    const { role, name, locationId } = done.giver;
    const other = holders.get(role!)!.find(one => one !== name)!;
    const here = { locationId, roles: [role!], isHere: () => true };
    expect(canHandIn(done, { ...here, name })).toBe(true);
    expect(canHandIn(done, { ...here, name: other })).toBe(false);
    /* Gone, or never there: anybody of the trade will do, so that no job is stuck. */
    expect(canHandIn(done, { ...here, name: other, isHere: () => false })).toBe(true);
});
