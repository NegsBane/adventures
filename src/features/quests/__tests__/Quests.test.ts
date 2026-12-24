/**
 * Slice 5 — the composite quest system.
 */

import {
    generateQuestsForLocation,
    generateCompanionQuest
} from '../utils/QuestGeneration';
import {
    acceptQuest,
    completeQuest,
    abandonQuest,
    recordDefeat,
    recountCollected,
    recordArrival,
    recordDepth,
    recordSpoken,
    recordSkillUse,
    recordForged,
    readyToHandIn,
    mergeOffers
} from '../utils/QuestProgress';
import {
    Quest, QuestStep, isQuestDone, describeStep, dispositionLabel, migrateQuest
} from '../types/Quest';
import { buildPrisonRoom, prisonExits, PRISON_ENTRY, buildPrisonInstance } from '../../game-map/data/PrisonMaps';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { getReachableCells } from '../../game-map/utils/Movement';
import { createRng } from '../../../shared/utils/Rng';
import { makeCharacter } from '../../../test/characterFactory';
import { Item } from '../../items/types/Item';

const catalog: Item[] = [
    { id: 'herb1', name: 'Bandage', weight: 1, category: 'Medical Supplies' },
    { id: 'herb2', name: 'Salve', weight: 1, category: 'Medical Supplies' },
    { id: 'bread', name: 'Bread', weight: 1, category: 'Food' }
];

/**
 * A world with enough in it to tell any of the thirty stories.
 *
 * A template whose steps cannot all be built is dropped, so a bare call would only ever
 * exercise the handful of shapes that name nowhere — which is a real behaviour worth having
 * and a poor default for the rest of the file.
 */
const sites = [
    { id: 'ruin_a', name: 'Hollow Barrow', kind: 'dungeon', difficulty: 3 },
    { id: 'ruin_b', name: 'The Drowned Stair', kind: 'dungeon', difficulty: 5 }
];

const towns = [{ id: 'town_b', name: 'Bleakmoor', kind: 'city', difficulty: 2 }];

const roster = [
    { id: 'goblin', name: 'Goblin' },
    { id: 'cynocephalus', name: 'Cynocephalus' }
] as Parameters<typeof generateQuestsForLocation>[0]['roster'];

const offered = (seed = 'q', count = 2) =>
    generateQuestsForLocation({
        rng: createRng(seed),
        locationId: 'loc_city_1_1',
        locationName: 'Oakhaven',
        partyLevel: 2,
        count,
        sites,
        towns,
        roster
    });

/** The step a quest is on, for the assertions that are about one step. */
const live = (quest: Quest): QuestStep => quest.steps[quest.at];

describe('Quest generation', () => {
    it('offers work at a settlement', () => {
        expect(offered()).toHaveLength(2);
    });

    // The composite structure is the point: why and what are generated separately.
    it('pairs a motivator with a job', () => {
        offered().forEach(quest => {
            expect(quest.motivator.summary.length).toBeGreaterThan(10);
            expect(quest.steps.length).toBeGreaterThan(0);
            quest.steps.forEach(step => {
                expect(step.description.length).toBeGreaterThan(3);
                expect(step.required).toBeGreaterThan(0);
            });
        });
    });

    /*
     * The whole reason the steps model exists: a job can have a middle.
     *
     * Asserted across a spread rather than of any one quest, because a third of the
     * templates are deliberately one-step errands and a town of nothing but three-act
     * stories would be as monotonous as a town of nothing but fetches.
     */
    it('tells jobs with more than one part', () => {
        const many = ['a', 'b', 'c', 'd', 'e', 'f'].flatMap(seed => offered(seed, 4));
        expect(many.some(quest => quest.steps.length > 1)).toBe(true);
        expect(many.some(quest => quest.steps.length === 1)).toBe(true);
    });

    /* Combat, skills and making things are all ordinary parts of the work now. */
    it('asks for more than fetching and killing', () => {
        const kinds = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
            .flatMap(seed => offered(seed, 4))
            .flatMap(quest => quest.steps.map(step => step.kind)));

        expect(kinds.has('defeat')).toBe(true);
        expect(kinds.has('skill')).toBe(true);
        expect(kinds.has('speak')).toBe(true);
    });

    /* A job belongs to somebody the party can walk up to. */
    it('names the trade that posts each job', () => {
        offered('roles', 4).forEach(quest => {
            expect(typeof quest.giver.role).toBe('string');
            expect(quest.giver.role!.length).toBeGreaterThan(2);
        });
    });

    /* Nothing is offered that cannot be finished — every step got built. */
    it('never offers a job with a step it could not fill', () => {
        ['x', 'y', 'z'].flatMap(seed => offered(seed, 4)).forEach(quest => {
            quest.steps.forEach(step => expect(step.description).not.toContain('undefined'));
        });
    });

    it('names the giver in the motivator', () => {
        offered().forEach(quest => {
            expect(quest.motivator.summary).toContain(quest.giver.name);
            expect(quest.motivator.summary).not.toContain('{giver}');
        });
    });

    // "If you fail, the daughter dies, and that NPC now hates your party."
    it('gives every quest a real failure outcome', () => {
        offered().forEach(quest => {
            expect(quest.motivator.failureOutcome.length).toBeGreaterThan(10);
            expect(quest.motivator.failureDisposition).toBeLessThan(0);
            expect(quest.motivator.successDisposition).toBeGreaterThan(0);
        });
    });

    it('mixes motivators and tasks across settlements', () => {
        const many = ['a', 'b', 'c', 'd', 'e', 'f'].flatMap(seed => offered(seed, 2));
        expect(new Set(many.map(q => q.motivator.id)).size).toBeGreaterThan(2);
        expect(new Set(many.flatMap(q => q.steps.map(s => s.kind))).size).toBeGreaterThan(1);
    });

    // Charter: deterministic acquisition — the board reads the same on every visit.
    it('is stable for a settlement', () => {
        expect(offered('fixed').map(q => q.motivator.id))
            .toEqual(offered('fixed').map(q => q.motivator.id));
    });

    it('starts every quest offered, not active', () => {
        offered().forEach(quest => expect(quest.status).toBe('offered'));
    });

    it('scales rewards with party level', () => {
        const low = generateQuestsForLocation({
            rng: createRng('r'), locationId: 'l', locationName: 'n', partyLevel: 1,
            sites, towns, roster
        })[0];
        const high = generateQuestsForLocation({
            rng: createRng('r'), locationId: 'l', locationName: 'n', partyLevel: 8,
            sites, towns, roster
        })[0];
        expect(high.experienceReward).toBeGreaterThan(low.experienceReward);
    });

    describe('companion quests', () => {
        const withLifeEvent = () => {
            const companion = makeCharacter({ name: 'Bram' });
            companion.id = 'bram';
            companion.lifeEvent = {
                id: 'exiled',
                summary: 'Exiled from Oakhaven, and not inclined to explain why.',
                homeName: 'Oakhaven'
            };
            return companion;
        };

        // "Intertwined backstories" — the hook that sends the party somewhere specific.
        it('turns a Life Event into a quest pointing at its home', () => {
            const quest = generateCompanionQuest({
                rng: createRng('c'), companion: withLifeEvent(), sites, towns, roster
            })!;

            expect(quest).not.toBeNull();
            expect(quest.giver.locationName).toBe('Oakhaven');
            expect(quest.title).toContain('Oakhaven');
            expect(quest.fromCompanionId).toBe('bram');
            expect(quest.motivator.summary).toContain('Bram');
        });

        it('returns null when the companion has no life event', () => {
            expect(generateCompanionQuest({ rng: createRng('c'), companion: makeCharacter() })).toBeNull();
        });

        it('returns null when the event names no place', () => {
            const companion = makeCharacter();
            companion.lifeEvent = { id: 'oath', summary: 'Swore an oath.' };
            expect(generateCompanionQuest({ rng: createRng('c'), companion })).toBeNull();
        });
    });
});

describe('Quest progress', () => {
    /**
     * One quest, taken, with its first step replaced by whatever the test is about.
     *
     * Written against the step rather than the quest because every progress rule acts on the
     * step in hand — and `acceptQuest` advances, so a step handed in already finished would
     * move the quest past it before the test could look.
     */
    const active = (overrides: Partial<QuestStep> = {}): Quest[] => {
        const quest = offered('p', 1)[0];
        const steps = [{ ...quest.steps[0], progress: 0, ...overrides }];
        return acceptQuest([{ ...quest, steps, at: 0 }], quest.id, 1);
    };

    it('accepting makes a quest active and stamps the day', () => {
        const quests = active();
        expect(quests[0].status).toBe('active');
        expect(quests[0].acceptedOnDay).toBe(1);
    });

    it('ignores accepting something already taken', () => {
        const once = active();
        expect(acceptQuest(once, once[0].id, 5)[0].acceptedOnDay).toBe(1);
    });

    it('credits defeats against "deal with" tasks', () => {
        const quests = active({ kind: 'defeat', required: 3, progress: 0 });
        const after = recordDefeat(recordDefeat(quests));
        expect(live(after[0]).progress).toBe(2);
    });

    it('never over-counts past the requirement', () => {
        let quests = active({ kind: 'defeat', required: 1, progress: 0 });
        for (let i = 0; i < 5; i++) quests = recordDefeat(quests);
        expect(quests[0].steps[0].progress).toBe(1);
    });

    it('does not credit offered quests', () => {
        const quest = offered('p', 1)[0];
        const steps = [{ ...quest.steps[0], kind: 'defeat' as const, progress: 0 }];
        const after = recordDefeat([{ ...quest, steps, at: 0 }]);
        expect(after[0].steps[0].progress).toBe(0);
    });

    describe('collect tasks', () => {
        const collecting = () => active({
            kind: 'collect', required: 2, progress: 0, itemCategory: 'Medical Supplies'
        });

        it('counts what the party carries', () => {
            const after = recountCollected(collecting(), ['herb1', 'herb2'], catalog);
            expect(after[0].steps[0].progress).toBe(2);
            expect(isQuestDone(after[0])).toBe(true);
        });

        it('ignores items of the wrong category', () => {
            expect(recountCollected(collecting(), ['bread', 'bread'], catalog)[0].steps[0].progress)
                .toBe(0);
        });

        // Recomputed rather than incremented, so the goods cannot be banked then sold.
        it('un-completes when the goods are dropped', () => {
            const full = recountCollected(collecting(), ['herb1', 'herb2'], catalog);
            const emptied = recountCollected(full, [], catalog);
            expect(emptied[0].steps[0].progress).toBe(0);
        });
    });

    it('credits arriving somewhere else against a reach task', () => {
        const quests = active({
            kind: 'reach', required: 1, progress: 0, locationId: undefined, locationName: undefined
        });
        expect(recordArrival(quests, 'somewhere_else')[0].steps[0].progress).toBe(1);
        // Standing where it was given does not count.
        expect(recordArrival(quests, quests[0].giver.locationId)[0].steps[0].progress).toBe(0);
    });

    it('lists what is ready to hand in', () => {
        const done = active({ kind: 'defeat', required: 1, progress: 1 });
        expect(readyToHandIn(done)).toHaveLength(1);
        expect(readyToHandIn(active({ kind: 'defeat', required: 2, progress: 0 }))).toHaveLength(0);
    });
});

describe('Quest resolution', () => {
    /** One quest with every step done, which is what "ready to hand in" means. */
    const ready = () => {
        const quest = offered('res', 1)[0];
        const steps = quest.steps.map(step => ({ ...step, progress: step.required }));
        return acceptQuest([{ ...quest, steps, at: 0 }], quest.id, 1);
    };

    it('completing rewards the party and warms the giver', () => {
        const quests = ready();
        const result = completeQuest({ quests, dispositions: {}, questId: quests[0].id, day: 4 })!;

        expect(result.quests[0].status).toBe('completed');
        expect(result.quests[0].resolvedOnDay).toBe(4);
        expect(result.experienceAwarded).toBeGreaterThan(0);
        expect(result.dispositions[quests[0].giver.id]).toBeGreaterThan(0);
        expect(result.outcomeText).toBe(quests[0].motivator.successOutcome);
    });

    it('refuses to complete an unfinished quest', () => {
        const quest = offered('res', 1)[0];
        const steps = quest.steps.map(step => ({ ...step, progress: 0, required: 2 }));
        const quests = acceptQuest([{ ...quest, steps, at: 0 }], quest.id, 1);

        expect(completeQuest({ quests, dispositions: {}, questId: quest.id, day: 2 })).toBeNull();
    });

    // Fail forward: abandoning is a real outcome, not a cancel.
    it('abandoning fires the failure consequence and sours the giver', () => {
        const quests = ready();
        const result = abandonQuest({ quests, dispositions: {}, questId: quests[0].id, day: 6 })!;

        expect(result.quests[0].status).toBe('failed');
        expect(result.experienceAwarded).toBe(0);
        expect(result.dispositions[quests[0].giver.id]).toBeLessThan(0);
        expect(result.outcomeText).toBe(quests[0].motivator.failureOutcome);
    });

    it('accumulates disposition across several dealings', () => {
        const quests = ready();
        const first = completeQuest({ quests, dispositions: {}, questId: quests[0].id, day: 1 })!;
        const second = completeQuest({
            quests, dispositions: first.dispositions, questId: quests[0].id, day: 2
        })!;

        expect(second.dispositions[quests[0].giver.id])
            .toBeGreaterThan(first.dispositions[quests[0].giver.id]);
    });

    it('cannot resolve an already-resolved quest', () => {
        const quests = ready();
        const done = completeQuest({ quests, dispositions: {}, questId: quests[0].id, day: 1 })!;

        expect(abandonQuest({
            quests: done.quests, dispositions: done.dispositions, questId: quests[0].id, day: 2
        })).toBeNull();
    });

    it('labels standing readably', () => {
        expect(dispositionLabel(-4)).toBe('hostile');
        expect(dispositionLabel(0)).toBe('neutral');
        expect(dispositionLabel(4)).toBe('devoted');
    });

    it('describes a step with its progress', () => {
        const quest = offered('d', 1)[0];
        expect(describeStep({ ...quest.steps[0], kind: 'collect', required: 3, progress: 1 }))
            .toContain('1/3');
    });

    /*
     * A job is settled across a table, not wherever the count happens to be met.
     *
     * The giver used to be a name in a paragraph: a quest closed itself the moment its
     * number came up, in the middle of a field if that is where the party was standing.
     */
    it('will not be handed in away from whoever is owed', () => {
        const quests = ready();
        const away = { locationId: 'somewhere_else', roles: ['reeve'] };

        expect(completeQuest({
            quests, dispositions: {}, questId: quests[0].id, day: 4, here: away
        })).toBeNull();

        const there = {
            locationId: quests[0].giver.locationId,
            roles: [quests[0].giver.role ?? '']
        };

        expect(completeQuest({
            quests, dispositions: {}, questId: quests[0].id, day: 4, here: there
        })).not.toBeNull();
    });
});

/**
 * Runs in progress must survive the shape changing under them.
 *
 * Quests were `{ task, stages, stage }` until the steps model landed. A party three parts
 * into a five-part job had that work recorded nowhere except in those three fields.
 */
describe('older saves', () => {
    it('turns a task and its stages into a list of steps', () => {
        const legacy = {
            id: 'q', title: 'Old work',
            giver: { id: 'g', name: 'Aldith', locationId: 'l', locationName: 'Oakhaven' },
            motivator: {
                id: 'm', summary: 's', successOutcome: 'a', failureOutcome: 'b',
                successDisposition: 1, failureDisposition: -1
            },
            status: 'active' as const,
            experienceReward: 10,
            goldReward: 5,
            task: { kind: 'defeat' as const, description: 'in hand', required: 2, progress: 1 },
            stages: [{ kind: 'reach' as const, description: 'after', required: 1, progress: 0 }],
            stage: 2
        };

        const migrated = migrateQuest(legacy as unknown as Quest);

        // Two finished parts, the one in hand, and the one behind it.
        expect(migrated.steps).toHaveLength(4);
        expect(migrated.at).toBe(2);
        expect(migrated.steps[2].description).toBe('in hand');
        expect(migrated.steps[2].progress).toBe(1);
        expect(migrated.turnInAt).toBe('giver');
    });

    it('leaves a quest already in the new shape alone', () => {
        const fresh = offered('mig', 1)[0];
        expect(migrateQuest(fresh).steps).toEqual(fresh.steps);
    });
});

describe('mergeOffers', () => {
    it('adds new offers without disturbing taken ones', () => {
        const taken = acceptQuest(offered('m', 1), offered('m', 1)[0].id, 1);
        const merged = mergeOffers(taken, offered('m', 2));

        expect(merged[0].status).toBe('active');
        expect(merged.length).toBeGreaterThan(taken.length);
    });

    it('does not duplicate a quest already known', () => {
        const existing = offered('m', 2);
        expect(mergeOffers(existing, offered('m', 2))).toHaveLength(2);
    });

    /*
     * Regression, and it was the whole quest system going quiet.
     *
     * Quest ids are `quest_{location}_{index}` and always have been, so after the steps
     * refactor every existing run had a board of old-shape quests sitting on exactly the ids
     * the new ones would take. Keeping the first of each meant the new jobs were never merged
     * in — and the old ones carry no `giver.role`, so nobody in any town could offer one.
     */
    it('replaces an offer that has not been taken', () => {
        const stale = offered('m', 1).map(quest => ({
            ...quest,
            title: 'Old work',
            giver: { ...quest.giver, role: undefined }
        }));

        const merged = mergeOffers(stale, offered('m', 1));

        expect(merged).toHaveLength(1);
        expect(merged[0].title).not.toBe('Old work');
        expect(merged[0].giver.role).toBeTruthy();
    });

    it('never replaces a job the party has taken', () => {
        const taken = acceptQuest(offered('m', 1), offered('m', 1)[0].id, 1)
            .map(quest => ({ ...quest, title: 'Mine now' }));

        const merged = mergeOffers(taken, offered('m', 1));

        expect(merged[0].title).toBe('Mine now');
        expect(merged[0].status).toBe('active');
    });
});

/**
 * Capture, not a game over.
 *
 * > "Maybe your party gets 'captured' and you have to play a 'prison break' zoom-in map,
 * > but you never lose the items you spent hours crafting."
 */
describe('The gaol', () => {
    const room = buildPrisonRoom();

    it('wakes the party on a walkable cell', () => {
        expect(room.cells[PRISON_ENTRY.y][PRISON_ENTRY.x].walkable).toBe(true);
    });

    it('has a way out', () => {
        expect(prisonExits(room).length).toBeGreaterThan(0);
    });

    // A capture that cannot be escaped would brick the run — the exact hard-fail the
    // charter forbids.
    it('is always escapable from the cell', () => {
        const { instance } = buildPrisonInstance({
            rng: createRng('gaol'), worldPosition: { x: 0, y: 0 }
        });
        const grid = buildMapGrid(
            { ...instance, rooms: [{ ...instance.rooms[0], roomTemplateId: room.id }] },
            new Map([[room.id, room]])
        );

        const reachable = getReachableCells(grid, PRISON_ENTRY, 10_000);
        const reachedKeys = new Set(reachable.map(cell => `${cell.position.x},${cell.position.y}`));

        expect(prisonExits(room).some(exit => reachedKeys.has(`${exit.x},${exit.y}`))).toBe(true);
    });

    it('is sealed around the outside', () => {
        const border = [
            ...room.cells[0],
            ...room.cells[room.cells.length - 1]
        ];
        expect(border.every(cell => !cell.walkable)).toBe(true);
    });

    it('posts guards that can be fought or avoided', () => {
        const guards = room.cells.flat().filter(cell => cell.placementType === 'spawn_point');
        expect(guards.length).toBeGreaterThan(0);
        guards.forEach(cell => expect(cell.walkable).toBe(true));
    });

    it('ties the instance to where the party fell', () => {
        const { instance } = buildPrisonInstance({
            rng: createRng('g'), worldPosition: { x: 12, y: -4 }
        });
        expect(instance.id).toContain('12');
        expect(instance.id).toContain('-4');
    });
});

/**
 * Quest breadth (§7.9).
 */
describe('delve steps', () => {
    const delveQuest = (required = 3, progress = 0, status: Quest['status'] = 'active'): Quest => ({
        id: 'q_delve',
        title: 'Down',
        giver: { id: 'g1', name: 'Aldith', locationId: 'loc_city_0_0', locationName: 'Ashford' },
        motivator: {
            id: 'm', summary: 's', successOutcome: 'ok', failureOutcome: 'bad',
            successDisposition: 2, failureDisposition: -2
        },
        steps: [{ kind: 'delve', description: 'Get down to level 3', required, progress }],
        at: 0,
        status,
        turnInAt: 'giver',
        experienceReward: 100,
        goldReward: 20
    });

    it('credits reaching a floor', () => {
        const [quest] = recordDepth([delveQuest()], 2);
        expect(quest.steps[0].progress).toBe(2);
    });

    /** Going down and coming back up is not four floors of delving. */
    it('records depth as a high-water mark, not a tally', () => {
        let quests = recordDepth([delveQuest()], 2);
        quests = recordDepth(quests, 1);
        expect(quests[0].steps[0].progress).toBe(2);
    });

    it('never exceeds what was asked for', () => {
        const [quest] = recordDepth([delveQuest(2)], 4);
        expect(quest.steps[0].progress).toBe(2);
        expect(isQuestDone(quest)).toBe(true);
    });

    it('ignores quests that are not in hand', () => {
        const [quest] = recordDepth([delveQuest(3, 0, 'offered')], 3);
        expect(quest.steps[0].progress).toBe(0);
    });

    it('leaves other step kinds alone', () => {
        const base = delveQuest();
        const other = { ...base, steps: [{ ...base.steps[0], kind: 'defeat' as const }] };
        expect(recordDepth([other], 3)[0].steps[0].progress).toBe(0);
    });

    it('reads sensibly before and after finishing', () => {
        expect(describeStep(delveQuest(3, 1).steps[0])).toMatch(/reached level 1/);
        expect(describeStep(delveQuest(3, 3).steps[0])).toMatch(/done/);
    });
});

/**
 * Regression: `recordArrival` was written, tested and never called, so every `reach` task
 * was permanently uncompletable — about a fifth of the board. The charter's fail-forward
 * rule means a quest the player cannot finish should not be offered at all.
 */
describe('reach steps can actually be finished', () => {
    const reachQuest = (): Quest => ({
        id: 'q_reach',
        title: 'Word',
        giver: { id: 'g1', name: 'Aldith', locationId: 'loc_home', locationName: 'Ashford' },
        motivator: {
            id: 'm', summary: 's', successOutcome: 'ok', failureOutcome: 'bad',
            successDisposition: 2, failureDisposition: -2
        },
        steps: [{ kind: 'reach', description: 'Carry word beyond Ashford', required: 1, progress: 0 }],
        at: 0,
        status: 'active',
        turnInAt: 'giver',
        experienceReward: 100,
        goldReward: 20
    });

    it('is satisfied by arriving somewhere else', () => {
        const [quest] = recordArrival([reachQuest()], 'loc_elsewhere');
        expect(isQuestDone(quest)).toBe(true);
    });

    it('is not satisfied by arriving back where it was given', () => {
        const [quest] = recordArrival([reachQuest()], 'loc_home');
        expect(isQuestDone(quest)).toBe(false);
    });
});

/**
 * The three step kinds the old model could not express.
 *
 * Every one of them is the seam between the quest log and a system that already existed and
 * had nothing in the world wanting it: the skills, the crafting bench, and the people.
 */
describe('speaking, trying and making', () => {
    const oneStep = (step: QuestStep): Quest[] => ([{
        id: 'q_one',
        title: 'A job',
        giver: {
            id: 'g', name: 'Aldith', locationId: 'loc_home', locationName: 'Ashford',
            role: 'reeve'
        },
        motivator: {
            id: 'm', summary: 's', successOutcome: 'ok', failureOutcome: 'bad',
            successDisposition: 2, failureDisposition: -2
        },
        steps: [step],
        at: 0,
        status: 'active',
        turnInAt: 'giver',
        experienceReward: 10,
        goldReward: 1
    }]);

    it('credits talking to the right trade in the right place', () => {
        const quests = oneStep({
            kind: 'speak', description: 'See the reeve', required: 1, progress: 0,
            role: 'reeve', locationId: 'loc_home'
        });

        expect(isQuestDone(recordSpoken(quests, { role: 'reeve', locationId: 'loc_home' })[0]))
            .toBe(true);
        expect(isQuestDone(recordSpoken(quests, { role: 'smith', locationId: 'loc_home' })[0]))
            .toBe(false);
        expect(isQuestDone(recordSpoken(quests, { role: 'reeve', locationId: 'elsewhere' })[0]))
            .toBe(false);
    });

    /* A failed attempt costs a day and nothing else — the charter rules out dead ends. */
    it('credits a skill check only when it passed', () => {
        const quests = oneStep({
            kind: 'skill', description: 'Pick the lock', required: 1, progress: 0,
            skillId: 'investigation', difficulty: 12
        });

        expect(isQuestDone(recordSkillUse(quests, { skillId: 'investigation', passed: true })[0]))
            .toBe(true);
        expect(isQuestDone(recordSkillUse(quests, { skillId: 'investigation', passed: false })[0]))
            .toBe(false);
        expect(isQuestDone(recordSkillUse(quests, { skillId: 'stealth', passed: true })[0]))
            .toBe(false);
    });

    it('credits forging the kind of thing that was asked for', () => {
        const quests = oneStep({
            kind: 'forge', description: 'Forge a blade', required: 1, progress: 0,
            forgeCategory: 'Weapon'
        });

        expect(isQuestDone(recordForged(quests, { category: 'Weapon' })[0])).toBe(true);
        expect(isQuestDone(recordForged(quests, { category: 'Food' })[0])).toBe(false);
    });
});

/**
 * Steps are worked in order, and a finished one does not hold the job up.
 */
describe('working through the steps', () => {
    const twoStep = (): Quest[] => ([{
        id: 'q_two',
        title: 'Two parts',
        giver: { id: 'g', name: 'Aldith', locationId: 'loc_home', locationName: 'Ashford' },
        motivator: {
            id: 'm', summary: 's', successOutcome: 'ok', failureOutcome: 'bad',
            successDisposition: 2, failureDisposition: -2
        },
        steps: [
            { kind: 'defeat', description: 'First', required: 1, progress: 0 },
            { kind: 'defeat', description: 'Second', required: 2, progress: 0 }
        ],
        at: 0,
        status: 'active',
        turnInAt: 'giver',
        experienceReward: 10,
        goldReward: 1
    }]);

    it('moves to the next step when one is finished', () => {
        const after = recordDefeat(twoStep());
        expect(after[0].at).toBe(1);
        expect(after[0].steps[0].progress).toBe(1);
    });

    it('does not credit a later step while an earlier one is live', () => {
        const after = recordDefeat(twoStep());
        expect(after[0].steps[1].progress).toBe(0);
    });

    it('is not finished until every step is', () => {
        let quests = recordDefeat(twoStep());
        expect(isQuestDone(quests[0])).toBe(false);
        quests = recordDefeat(recordDefeat(quests));
        expect(isQuestDone(quests[0])).toBe(true);
    });

    /*
     * A first step can be true the moment the job is taken — *travel to Bleakmoor*, offered
     * by somebody standing in Bleakmoor. Without advancing on acceptance the quest would open
     * on a step with a full bar and nothing to do about it.
     */
    it('advances past a step that was already satisfied when taken', () => {
        const quest = twoStep()[0];
        const settled = [{
            ...quest,
            status: 'offered' as const,
            steps: [{ ...quest.steps[0], progress: 1 }, quest.steps[1]]
        }];

        expect(acceptQuest(settled, quest.id, 1)[0].at).toBe(1);
    });
});

describe('generated quest breadth', () => {
    const board = (seed: string, count = 40) => generateQuestsForLocation({
        rng: createRng(seed),
        locationId: 'loc_city_0_0',
        locationName: 'Ashford',
        partyLevel: 3,
        count,
        sites,
        towns,
        roster
    });

    it('offers every kind of step across a large board', () => {
        const kinds = new Set(board('breadth').flatMap(quest => quest.steps.map(step => step.kind)));
        expect(kinds).toContain('collect');
        expect(kinds).toContain('defeat');
        expect(kinds).toContain('reach');
        expect(kinds).toContain('skill');
        expect(kinds).toContain('speak');
    });

    it('draws on more than a handful of motivators', () => {
        const motivators = new Set(board('motivators').map(quest => quest.motivator.id));
        expect(motivators.size).toBeGreaterThanOrEqual(8);
    });

    it('draws on more than a handful of job shapes', () => {
        const titles = new Set(board('shapes').map(quest => quest.title));
        expect(titles.size).toBeGreaterThanOrEqual(8);
    });

    it('records the holding faction on the giver when there is one', () => {
        const held = generateQuestsForLocation({
            rng: createRng('held'),
            locationId: 'loc_city_0_0',
            locationName: 'Ashford',
            faction: 'crown',
            sites, towns, roster
        });
        held.forEach(quest => expect(quest.giver.faction).toBe('crown'));
    });

    it('leaves the faction unset where nobody holds the ground', () => {
        board('unheld', 3).forEach(quest => expect(quest.giver.faction).toBeUndefined());
    });

    it('never generates a step nothing can satisfy', () => {
        const satisfiable: QuestStep['kind'][] = [
            'collect', 'defeat', 'reach', 'delve', 'clear', 'quarter',
            'deliver', 'hire', 'standing', 'speak', 'skill', 'forge'
        ];

        board('safety').forEach(quest => {
            quest.steps.forEach(step => {
                expect(satisfiable).toContain(step.kind);
                expect(step.required).toBeGreaterThan(0);
            });
        });
    });

    /* A job only ever asks for a place the caller actually told it about. */
    it('only names places the world supplied', () => {
        const known = new Set([...sites, ...towns].map(place => place.id).concat('loc_city_0_0'));

        board('places').forEach(quest => {
            quest.steps.forEach(step => {
                if (step.locationId) expect(known.has(step.locationId)).toBe(true);
            });
        });
    });
});
