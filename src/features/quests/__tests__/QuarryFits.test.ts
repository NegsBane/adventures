/**
 * A job asks for what the place it names can actually hold, and names one place.
 *
 * Hartwell offered a level-1 party *"3 Cyclops around the Starving Catacomb"* — a one-floor
 * lair whose threat ceiling keeps a cyclops out — and *The wards are failing* sent the party to
 * the Cold Delve for one step and wanted the kills around the Starving Catacomb for the next.
 */

import { generateQuestsForLocation } from '../utils/QuestGeneration';
import { monsterRoster } from '../../character-builder/data/Roster';
import { tierForDifficulty, tierOf } from '../../world/utils/Threat';
import { createRng } from '../../../shared/utils/Rng';

const sites = [
    { id: 'loc_dungeon_1_1', name: 'the Starving Catacomb', kind: 'dungeon' as const, difficulty: 2 },
    { id: 'loc_dungeon_2_2', name: 'the Cold Delve', kind: 'dungeon' as const, difficulty: 2 },
    { id: 'loc_dungeon_3_3', name: 'the Weeping Vault', kind: 'dungeon' as const, difficulty: 5 }
];

const offers = Array.from({ length: 60 }, (_, at) => generateQuestsForLocation({
    rng: createRng(`town-${at}`),
    locationId: 'loc_city_0_0',
    locationName: 'Hartwell',
    partyLevel: 1,
    count: 4,
    sites,
    towns: [{ id: 'loc_city_5_5', name: 'Redstead', kind: 'city' as const }],
    roster: monsterRoster()
})).flat();

it('only asks for quarry the named site can field', () => {
    const roster = monsterRoster();
    const misfits = offers.flatMap(quest => quest.steps)
        .filter(step => step.kind === 'defeat' && step.locationId && step.targetRaceId)
        .filter(step => {
            const site = sites.find(one => one.id === step.locationId)!;
            const race = roster.find(one => one.id === step.targetRaceId)!;
            return tierOf(race) > tierForDifficulty(site.difficulty);
        })
        .map(step => step.description);

    expect(misfits).toEqual([]);
});

it('pays more the farther from the start of the world the town is, for the same work', () => {
    const board = (landLevel?: number) => generateQuestsForLocation({
        rng: createRng('town-1'), locationId: 'loc_city_0_0', locationName: 'Hartwell', partyLevel: 2, landLevel, sites, roster: monsterRoster()
    });
    const [home, near, far] = [undefined, 1, 5].map(board);
    expect(near).toEqual(home);
    expect(far.map(job => job.title)).toEqual(home.map(job => job.title));
    far.forEach((job, at) => {
        expect(job.goldReward / home[at].goldReward).toBeCloseTo(2, 1);
        expect(job.experienceReward / home[at].experienceReward).toBeCloseTo(2, 1);
    });
});

it('names one place for every step of a job that names places', () => {
    const torn = offers.filter(quest => {
        const named = new Set(quest.steps
            .filter(step => step.kind !== 'speak' && step.kind !== 'deliver' && step.locationId
                && sites.some(site => site.id === step.locationId))
            .map(step => step.locationId));
        return named.size > 1;
    }).map(quest => quest.title);

    expect(torn).toEqual([]);
});
