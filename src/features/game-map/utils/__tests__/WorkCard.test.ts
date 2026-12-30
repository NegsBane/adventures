/**
 * The card over the live world at a base (`utils/WorkCard.ts`): that it says why something
 * cannot be done before the key is pressed, and offers only keys that do something.
 */

import { workCard, WorkCardState } from '../WorkCard';
import type { Site } from '../../../bases/utils/Sites';

const idle: WorkCardState = { placing: null, job: null, site: null, marked: false, like: 1, wanted: 0, following: false, row: 0, canBuild: true };
const tree: Site = {
    title: 'Tree', doing: 'Chop down the tree', refusal: null, done: 0, strokes: 15,
    lines: ['Needs an axe: you have one.', '15 strokes of work for Wren (Woodcutting 0).', 'Gives 1 to 3: mostly timber, sometimes mushrooms or feathers.']
};
const keysOf = (state: Partial<WorkCardState>) => workCard({ ...idle, ...state })!.keys.map(one => one.key);

describe('the work card', () => {
    it('says only how to build, when nothing is looked at', () => {
        expect(workCard(idle)).toEqual({ title: '', lines: [], keys: [{ key: 'B', does: 'Build' }] });
        expect(workCard({ ...idle, canBuild: false })).toBeNull();
    });

    it('says what a tile is, what it gives, and the keys for one and for many', () => {
        const card = workCard({ ...idle, site: { kind: 'clear', site: tree }, like: 4 })!;
        expect(card.title).toBe('Tree');
        expect(card.lines.map(line => line.text)).toEqual(tree.lines);
        expect(card.keys).toEqual([
            { key: 'E', does: 'Chop down the tree' },
            { key: 'G', does: 'Mark it: cleared as you pass' },
            { key: 'Shift G', does: 'Mark all 4 like it close by' }
        ]);
        expect(card.done).toBeUndefined();
    });

    it('says in red why it cannot be done, and offers no key that would only be refused', () => {
        const card = workCard({ ...idle, site: { kind: 'clear', site: { ...tree, refusal: 'It takes an axe, a Hatchet or better.' } }, like: 4 })!;
        expect(card.lines[card.lines.length - 1]).toEqual({ text: 'It takes an axe, a Hatchet or better.', tone: 'bad' });
        expect(card.keys).toEqual([]);
    });

    it('warns of what is wrong with a tile before it is cleared', () => {
        const card = workCard({ ...idle, site: { kind: 'clear', site: tree }, warning: 'The ground here sounds hollow.' })!;
        expect(card.lines).toContainEqual({ text: 'The ground here sounds hollow.', tone: 'bad' });
        expect(card.keys[0]).toEqual({ key: 'E', does: 'Chop down the tree' });
    });

    it('lets a mark be taken off, and shows work begun as a bar', () => {
        expect(keysOf({ site: { kind: 'clear', site: tree }, marked: true })).toEqual(['E', 'G']);
        expect(workCard({ ...idle, site: { kind: 'clear', site: tree }, marked: true })!.keys[1].does).toBe('Take the mark off');
        expect(workCard({ ...idle, site: { kind: 'clear', site: { ...tree, done: 0.4 } } })!.done).toBe(0.4);
    });

    it('lets a plan be cancelled where it lies, even one that still waits for materials', () => {
        const plan: Site = { title: 'Planned: stone wall', doing: 'Build the stone wall', lines: [], refusal: 'It still needs 2 more Stone.', done: 0, strokes: 15 };
        expect(keysOf({ site: { kind: 'planned', site: plan } })).toEqual(['X']);
        expect(keysOf({ site: { kind: 'planned', site: { ...plan, refusal: null } } })).toEqual(['E', 'X']);
        expect(keysOf({ site: { kind: 'broken', site: { ...plan, refusal: null } } })).toEqual(['E']);
    });

    it('shows a job under way with how far it is, and how to stop it', () => {
        const card = workCard({ ...idle, job: { what: 'Tree', kind: 'clear', site: { ...tree, done: 0.6, strokes: 6 } }, site: { kind: 'clear', site: tree } })!;
        expect(card).toEqual({ title: 'Clearing the tree', lines: [{ text: '6 strokes to go.' }], done: 0.6, keys: [{ key: 'X', does: 'Stop. The work done is kept' }] });
        expect(workCard({ ...idle, job: { what: 'Stone Wall', kind: 'build', site: null } })!.title).toBe('Working on the stone wall');
        expect(workCard({ ...idle, job: { what: 'mending the stone wall', kind: 'plan', site: null } })!.title).toBe('Mending the stone wall');
        /* A walk to the store is no work: the card goes on saying what is looked at. */
        expect(workCard({ ...idle, job: { what: 'the store', kind: 'use', site: null } })!.keys).toEqual([{ key: 'B', does: 'Build' }]);
    });

    it('says what is being built, what it costs, and why it cannot go where the leader looks', () => {
        const summary = { cost: [{ text: '3 Timber (2 to hand)', short: true }], enough: 0, work: '15 strokes of work for Wren (Crafting 0).' };
        const card = workCard({ ...idle, placing: { name: 'Timber wall', mode: 'build', summary, aim: { fits: false, why: 'A timber wall still needs 1 more Timber.' } } })!;
        expect(card.title).toBe('Building: timber wall');
        expect(card.lines).toEqual([
            { text: '3 Timber (2 to hand)', tone: 'bad' },
            { text: 'Not enough for one.', tone: 'bad' },
            { text: '15 strokes of work for Wren (Crafting 0).' },
            { text: 'A timber wall still needs 1 more Timber.', tone: 'bad' }
        ]);
        expect(card.keys.map(one => one.key)).toEqual(['B', 'X']);

        const enough = { ...summary, cost: [{ text: '3 Timber (9 to hand)', short: false }], enough: 3 };
        const fits = workCard({ ...idle, row: 4, placing: { name: 'Timber wall', mode: 'build', summary: enough, aim: { fits: true } } })!;
        expect(fits.lines).toContainEqual({ text: 'Enough for 3.', tone: 'good' });
        expect(fits.keys).toEqual([
            { key: 'E', does: 'Build here' }, { key: 'G', does: 'A row of 4 from the last one' },
            { key: 'B', does: 'Choose something else' }, { key: 'X', does: 'Stop' }
        ]);
    });

    it('says in the same words what the frame and the key say, where the leader stands on the tile', () => {
        const card = workCard({ ...idle, placing: { name: 'Timber wall', mode: 'build', aim: { fits: false, why: 'You are standing on the ground it would take. Step back first.' } } })!;
        expect(card.lines).toContainEqual({ text: 'You are standing on the ground it would take. Step back first.', tone: 'bad' });
        expect(card.keys.map(one => one.key)).toEqual(['B', 'X']);
    });

    it('plans and marks with the same key what is too far off to work on now', () => {
        const wall = workCard({ ...idle, placing: { name: 'Timber wall', mode: 'build', aim: { fits: true, far: true }, hint: 'For a roof: walls all around, a door or a doorway, and a floor.' } })!;
        expect(wall.keys[0]).toEqual({ key: 'E', does: 'Plan here: built as you come near' });
        expect(wall.lines).toContainEqual({ text: 'For a roof: walls all around, a door or a doorway, and a floor.' });
        const far = { kind: 'clear' as const, site: tree, far: true };
        expect(workCard({ ...idle, site: far, like: 3 })!.keys.map(one => [one.key, one.does])).toEqual([
            ['E', 'Mark it: cleared as you come near'], ['Shift G', 'Mark all 3 like it close by']
        ]);
        expect(workCard({ ...idle, site: far, marked: true })!.keys.map(one => one.key)).toEqual(['G']);
        const plan: Site = { title: 'Planned: stone wall', doing: 'Build the stone wall', lines: [], refusal: null, done: 0, strokes: 15 };
        expect(workCard({ ...idle, site: { kind: 'planned', site: plan, far: true } })!.keys[0]).toEqual({ key: 'E', does: 'Build the stone wall as you come near' });
    });

    it('does not call a plan short of materials a refusal: a plan waits', () => {
        const summary = { cost: [{ text: '4 Stone (0 to hand)', short: true }], enough: 0, work: '15 strokes of work.' };
        const card = workCard({ ...idle, placing: { name: 'Stone wall', mode: 'plan', summary, aim: { fits: true } } })!;
        expect(card.title).toBe('Planning: stone wall');
        expect(card.lines).toContainEqual({ text: 'Not enough yet. A plan waits until there is.' });
        expect(card.keys[0]).toEqual({ key: 'E', does: 'Plan here' });
    });

    it('says what taking down gives back, and keeps a template\'s own name', () => {
        const built: Site = { title: 'Timber wall', doing: 'Take down the timber wall', lines: ['Gives back 1 Timber, into the store.'], refusal: null, done: 1, strokes: 0 };
        const card = workCard({ ...idle, placing: { name: 'Take down', mode: 'remove', aim: { fits: true }, built } })!;
        expect(card.title).toBe('Taking things down');
        expect(card.lines.map(line => line.text)).toEqual(['Timber wall.', 'Gives back 1 Timber, into the store.']);
        expect(card.keys.map(one => one.key)).toEqual(['E', 'X']);
        expect(workCard({ ...idle, placing: { name: 'Take down', mode: 'remove', aim: { fits: false }, built: null } })!.keys.map(one => one.key)).toEqual(['X']);
        expect(workCard({ ...idle, placing: { name: 'Long House', mode: 'stamp', aim: { fits: true } } })!.title).toBe('Stamping: Long House');
    });

    it('says what waits to be done when nothing is looked at', () => {
        const card = workCard({ ...idle, wanted: 3, following: true })!;
        expect(card.title).toBe('Work to do');
        expect(card.lines.map(line => line.text)).toEqual([
            '3 tiles marked to clear. Walk past, and the party clears them.', 'The party builds the planned tiles it passes.'
        ]);
        expect(card.keys).toEqual([{ key: 'X', does: 'Stop building' }]);
        expect(workCard({ ...idle, wanted: 1 })!.keys).toEqual([{ key: 'X', does: 'Take the marks off' }]);
    });
});
