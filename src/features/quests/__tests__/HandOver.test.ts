import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { asCarried, handOver, leavesShort } from '../utils/HandOver';
import { whereToGather } from '../utils/Gathering';
import { QUEST_TEMPLATES, QuestWorld } from '../data/Templates';
import { describeHandIn, describeStep, isQuestDone, Quest } from '../types/Quest';
import { QuestStep } from '../types/Step';
import { createRng } from '../../../shared/utils/Rng';

const catalog = [
    { id: 'greens', name: 'Wild Greens', category: 'Food', weight: 1, price: { gold: 0, silver: 0, copper: 1 } },
    { id: 'roast', name: 'Roast', category: 'Food', weight: 1, price: { gold: 2, silver: 0, copper: 0 } },
    { id: 'rope', name: 'Rope', category: 'General Gear', weight: 1, price: { gold: 1, silver: 0, copper: 0 } }
] as unknown as Item[];
const who = (id: string, items: Array<[string, number]>): Character =>
    ({ id, name: id, inventory: { items: items.map(([itemId, quantity]) => ({ itemId, quantity })), equipment: {} } }) as unknown as Character;
const collect = (itemCategory: string, required: number): QuestStep =>
    ({ kind: 'collect', description: '', required, progress: required, itemCategory }) as unknown as QuestStep;
const held = (one: Character, id: string): number => one.inventory.items.find(entry => entry.itemId === id)?.quantity ?? 0;

describe('handing in what was gathered', () => {
    it('takes as many as were asked for, the cheapest first, out of anybody’s pack', () => {
        const over = handOver({ steps: [collect('Food', 4)] }, [who('a', [['roast', 2], ['greens', 1]]), who('b', [['greens', 2], ['rope', 1]])], catalog);
        expect(over.given).toEqual([{ name: 'Wild Greens', count: 3 }, { name: 'Roast', count: 1 }]);
        const [a, b] = ['a', 'b'].map(id => over.changed.find(one => one.id === id)!);
        expect([held(a, 'greens'), held(a, 'roast'), held(b, 'greens'), held(b, 'rope')]).toEqual([0, 1, 0, 1]);
    });

    it('takes nothing for a job that asked for nothing to be brought', () => {
        const over = handOver({ steps: [{ ...collect('Food', 1), kind: 'defeat' } as QuestStep] }, [who('a', [['greens', 5]])], catalog);
        expect(over).toEqual({ changed: [], given: [] });
    });
});

const quest = (over: Partial<Quest> = {}): Quest => ({
    id: 'q', title: 'Something from the hedgerows', at: 0, status: 'active', turnInAt: 'giver', experienceReward: 10, goldReward: 2,
    giver: { id: 'g', name: 'Una Longworth', locationId: 'yewdale', locationName: 'Yewdale', role: 'innkeeper' },
    motivator: { id: 'm', summary: '', successOutcome: '', failureOutcome: '', successDisposition: 1, failureDisposition: -1 },
    steps: [{ kind: 'collect', description: 'Gather 3 wild food', required: 3, progress: 0, itemCategory: 'Food' }],
    ...over
});

/** What is in the packs counts, and handing it over is what ends the job. */
describe('a job to gather things', () => {
    it('counts what is in the packs, up and down, and takes exactly what it counted', () => {
        const odd = [...catalog,
            { id: 'wand', name: 'Wand of Embers', category: 'General Gear', weight: 1, magic: { spellId: 'x' } },
            { id: 'charter', name: 'Base Charter', category: 'General Gear', weight: 1 }
        ] as unknown as Item[];
        const gear = quest({ steps: [{ kind: 'collect', description: 'Gather 2 useful things for the house', required: 2, progress: 0, itemCategory: 'General Gear' }] });
        /* Neither the wand nor the grant of land: they were filed beside the rope, and the charter was the cheapest of them. */
        expect(asCarried(gear, [who('a', [['wand', 1], ['charter', 1], ['rope', 1]])], odd).steps[0].progress).toBe(1);
        const ready = [who('a', [['wand', 1], ['charter', 1], ['rope', 2]])];
        expect(isQuestDone(asCarried(gear, ready, odd))).toBe(true);
        expect(handOver(gear, ready, odd).given).toEqual([{ name: 'Rope', count: 2 }]);
        /* And used up again, it is not done any more. */
        expect(isQuestDone(asCarried(asCarried(gear, ready, odd), [who('a', [['rope', 1]])], odd))).toBe(false);
    });

    it('says which other job it leaves short, and only one that it does', () => {
        const other = quest({ id: 'other', title: 'The physician’s list' });
        const gear = quest({ id: 'gear', title: 'Gear', steps: [{ kind: 'collect', description: 'Gather 1 rope', required: 1, progress: 1, itemCategory: 'General Gear' }] });
        const four = [who('a', [['greens', 4], ['rope', 1]])];
        expect(leavesShort(quest(), [quest(), other, gear], four, catalog)).toEqual([{ title: 'The physician’s list', have: 1, required: 3 }]);
        expect(leavesShort(quest(), [quest(), other], [who('a', [['greens', 6]])], catalog)).toEqual([]);
    });

    it('says that they are to be brought, and to whom', () => {
        expect(describeHandIn(quest())).toBe('Bring 3 wild food to Una Longworth, the innkeeper, in Yewdale');
        expect(describeHandIn(quest({ turnInAt: 'guild' }))).toBe('Bring 3 wild food to any guildhall');
        expect(describeStep({ ...quest().steps[0], progress: 1 })).toBe('Gather 3 wild food (1/3)');
        expect(describeStep({ ...quest().steps[0], progress: 3 })).toMatch(/\(3\/3\).*hand over/);
        /* A save from before the wording of today. */
        expect(describeHandIn(quest({ steps: [{ ...quest().steps[0], description: 'Food for the sick' }] }))).toMatch(/^Bring what was asked for to Una/);
    });

    /* Every template: something is asked for in words that can be said again when it is brought. */
    it('is worded alike in every job there is', () => {
        const world: QuestWorld = {
            rng: createRng('words'), hereId: 'a', hereName: 'A', sites: [{ id: 's', name: 'S' }], towns: [{ id: 't', name: 'T' }],
            roster: [], goods: [{ id: 'grain', name: 'Grain' }], partyLevel: 3
        };
        const gathered = QUEST_TEMPLATES.flatMap(one => one.steps).map(build => build(world)).filter(step => step?.kind === 'collect');
        expect(gathered.length).toBeGreaterThan(5);
        gathered.forEach(step => {
            expect(step!.description).toMatch(/^Gather \d/);
            expect(whereToGather(step!)).not.toBeNull();
        });
    });
});
