/**
 * Work at a base in the live world (`hooks/useBaseWork.ts`): marks that are cleared in passing,
 * planned tiles built in passing, rows, and the keys.
 *
 * The base is a stand-in that counts strokes: the rules themselves are tested where they live
 * (`bases/__tests__`). What matters here is who is asked to work what, and when.
 */

import { renderHook, act } from '@testing-library/react';
import { MapInstance } from '../../../world/types/World';
import { Position } from '../../../room-editor/types/Room';
import { ClearingWork, PlacingWork, PlannedWork, STROKE_MS, strokeOnMarks, toggledMarks, useBaseWork } from '../useBaseWork';

const at = (x: number, y: number): Position => ({ x, y });
const keyOf = (one: Position) => `${one.x},${one.y}`;

/** Ground where each tile named takes so many strokes, and is cleared after them. */
const ground = (tiles: Record<string, number>) => {
    const left = new Map(Object.entries(tiles));
    const worked: string[] = [];
    const clearing: ClearingWork = {
        canClear: position => (left.has(keyOf(position)) ? 'Tree' : null),
        work: position => {
            const key = keyOf(position);
            const strokes = left.get(key);
            if (strokes === undefined) return 'refused';
            worked.push(key);
            if (strokes <= 1) {
                left.delete(key);
                return 'cleared';
            }
            left.set(key, strokes - 1);
            return 'working';
        },
        site: position => (left.has(keyOf(position)) ? { title: 'Tree', doing: 'Chop down the tree', lines: [], refusal: null, done: 0, strokes: left.get(keyOf(position))! } : null),
        like: position => [position, at(position.x + 1, position.y)].filter(one => left.has(keyOf(one)))
    };
    return { clearing, worked, left };
};

const mapWith = (party: Position[]): MapInstance => ({
    id: 'base_map',
    entities: party.map((position, i) => ({ id: `e${i}`, characterId: `c${i}`, position, roomInstanceId: 'r', faction: 'party' }))
} as unknown as MapInstance);

describe('marks', () => {
    it('marks a tile, and a group; a marked tile unmarks the group', () => {
        expect(toggledMarks([], [at(1, 1)])).toEqual(['1,1']);
        expect(toggledMarks(['1,1'], [at(2, 1), at(1, 1), at(3, 1)])).toEqual(['1,1', '2,1', '3,1']);
        expect(toggledMarks(['1,1', '2,1', '9,9'], [at(1, 1), at(2, 1)])).toEqual(['9,9']);
        expect(toggledMarks(['1,1'], [])).toEqual(['1,1']);
    });

    it('works the first marked tile somebody stands beside, and keeps the mark until it is cleared', () => {
        const { clearing, worked } = ground({ '5,5': 2, '9,9': 1 });
        const marks = ['9,9', '5,5'];
        const first = strokeOnMarks(marks, [at(4, 5)], clearing)!;
        expect(first).toEqual({ at: at(5, 5), result: 'working', marks });
        const second = strokeOnMarks(first.marks, [at(4, 5)], clearing)!;
        expect(second).toEqual({ at: at(5, 5), result: 'cleared', marks: ['9,9'] });
        /* Nobody is beside what is left. */
        expect(strokeOnMarks(second.marks, [at(4, 5)], clearing)).toBeNull();
        expect(worked).toEqual(['5,5', '5,5']);
    });

    it('clears the open ground on the way first, and drops a mark that refuses', () => {
        const { clearing } = ground({ '5,5': 1, '6,5': 1 });
        const beyond: ClearingWork = { ...clearing, nextTile: position => (position.x === 6 ? at(5, 5) : null) };
        const onTheWay = strokeOnMarks(['6,5'], [at(4, 5)], beyond)!;
        /* The ground between is cleared, and the mark stays on the tile it was put on. */
        expect(onTheWay).toEqual({ at: at(5, 5), result: 'cleared', marks: ['6,5'] });

        const refusing: ClearingWork = { ...clearing, work: () => 'refused' };
        expect(strokeOnMarks(['6,5'], [at(5, 5)], refusing)!.marks).toEqual([]);
    });

    it('forgets what is no longer there to clear, and keeps what only waits its turn', () => {
        const { clearing, worked } = ground({ '20,20': 1 });
        /* Beside 7,7, where nothing is left to clear: its mark goes, and nobody is asked to work. */
        expect(strokeOnMarks(['7,7', '20,20'], [at(6, 6)], clearing)!.marks).toEqual(['20,20']);
        const waiting: ClearingWork = { ...clearing, waits: position => position.x === 7 };
        expect(strokeOnMarks(['7,7', '20,20'], [at(6, 6)], waiting)).toBeNull();
        /* Far from the party nothing is looked at, gone or not. */
        expect(strokeOnMarks(['7,7', '20,20'], [at(40, 40)], clearing)).toBeNull();
        expect(worked).toEqual([]);
    });
});

describe('work at a base in the live world', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const press = (key: string, more: KeyboardEventInit = {}) =>
        act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key, ...more })); });
    /** So many strokes' worth of time, one at a time: each stroke is asked for when the one before is in. */
    const wait = (strokes: number) => { for (let i = 0; i < strokes; i++) act(() => { jest.advanceTimersByTime(STROKE_MS + 1); }); };

    const mount = (first: Partial<Parameters<typeof useBaseWork>[0]>) => {
        const strokes: Position[] = [];
        const base = {
            live: true, map: mapWith([at(4, 5)]), inCombat: false, job: null, stopJob: jest.fn(), onStroke: (one: Position) => strokes.push(one)
        };
        const view = renderHook((props: Partial<Parameters<typeof useBaseWork>[0]>) => useBaseWork({ ...base, ...props }), { initialProps: first });
        return { view, strokes, stopJob: base.stopJob };
    };

    it('marks what the leader looks at with G, and clears it while the party stands beside it', () => {
        const { clearing, worked, left } = ground({ '5,5': 3 });
        const { view, strokes } = mount({ clearing });
        act(() => view.result.current.onAim(at(5, 5)));
        expect(view.result.current.card!.keys.map(one => one.key)).toEqual(['E', 'G']);
        press('g');
        expect(view.result.current.marks).toEqual(['5,5']);
        expect(view.result.current.more).toContainEqual({ key: '5,5', color: '#FFD23D' });
        wait(3);
        expect(worked).toEqual(['5,5', '5,5', '5,5']);
        expect(left.size).toBe(0);
        expect(view.result.current.marks).toEqual([]);
        expect(strokes).toHaveLength(3);
        /* And nothing more is asked of anybody once the list is empty. */
        wait(5);
        expect(worked).toHaveLength(3);
    });

    it('marks all like it close by with Shift G, takes them off the same way, and X clears the list', () => {
        const { clearing } = ground({ '5,5': 9, '6,5': 9 });
        const { view } = mount({ clearing, map: mapWith([at(0, 0)]) });
        act(() => view.result.current.onAim(at(5, 5)));
        press('G', { shiftKey: true });
        expect(view.result.current.marks).toEqual(['5,5', '6,5']);
        press('G', { shiftKey: true });
        expect(view.result.current.marks).toEqual([]);
        press('g');
        act(() => view.result.current.onAim(at(9, 9)));
        press('x');
        expect(view.result.current.marks).toEqual([]);
    });

    it('waits while the party is away, in a fight, or busy with a job of its own', () => {
        const { clearing, worked } = ground({ '5,5': 5 });
        const { view } = mount({ clearing, map: mapWith([at(0, 0)]) });
        act(() => view.result.current.onAim(at(5, 5)));
        press('g');
        wait(3);
        expect(worked).toEqual([]);
        view.rerender({ clearing, map: mapWith([at(4, 4)]), job: { at: at(8, 8), what: 'Boulder', kind: 'clear' } });
        wait(3);
        expect(worked).toEqual([]);
        view.rerender({ clearing, map: mapWith([at(4, 4)]), inCombat: true });
        wait(3);
        expect(worked).toEqual([]);
        view.rerender({ clearing, map: mapWith([at(4, 4)]) });
        wait(1);
        expect(worked).toEqual(['5,5']);
    });

    it('builds the planned tiles the party comes beside, passes over one that refuses, and stops when none is near', () => {
        const { clearing } = ground({});
        const built: string[] = [];
        const planned: PlannedWork = {
            ghosts: new Map([['5,5', { cell: 'wall', title: '' }], ['6,5', { cell: 'wall', title: '' }], ['8,5', { cell: 'wall', title: '' }]]),
            at: position => (built.includes(keyOf(position)) ? null : 'Timber wall'),
            work: position => {
                if (position.x === 5) return 'refused';
                built.push(keyOf(position));
                return 'built';
            }
        };
        const { view, strokes } = mount({ clearing, planned, map: mapWith([at(5, 4)]) });
        /* Not until the party is set to it. */
        wait(3);
        expect(built).toEqual([]);
        act(() => view.result.current.follow());
        expect(view.result.current.following).toBe(true);
        wait(4);
        /* 5,5 refused once and is passed over; 6,5 is within two tiles of the party; 8,5 is not yet. */
        expect(built).toEqual(['6,5']);
        view.rerender({ clearing, planned, map: mapWith([at(6, 4)]) });
        wait(2);
        expect(built).toEqual(['6,5', '8,5']);
        expect(strokes).toEqual([at(6, 5), at(8, 5)]);
        /* Far from what is left, the party stops looking for more. */
        view.rerender({ clearing, planned, map: mapWith([at(30, 30)]) });
        wait(2);
        expect(view.result.current.following).toBe(false);
    });

    it('plans a row from the last one placed to where the leader looks, and builds it in passing when it was being built', () => {
        const { clearing } = ground({});
        const plans: string[] = [];
        const placing: PlacingWork = {
            name: 'Timber wall', mode: 'build', work: () => 'working', onStop: jest.fn(),
            aim: position => ({ cells: [position], fits: position.x !== 4, why: position.x === 4 ? 'Something is built there already.' : null }),
            plan: position => {
                if (position.x === 4) return false;
                plans.push(keyOf(position));
                return true;
            }
        };
        const { view } = mount({ clearing, placing, map: mapWith([at(0, 0)]) });
        act(() => view.result.current.onAim(at(2, 3)));
        /* No row without a first one. */
        press('g');
        expect(plans).toEqual([]);
        act(() => view.result.current.placedAt(at(2, 3)));
        act(() => view.result.current.onAim(at(5, 3)));
        expect(view.result.current.card!.keys).toContainEqual({ key: 'G', does: 'A row of 3 from the last one' });
        /* The rest of the row is framed before it is asked for, pale, red where one cannot go. */
        expect(view.result.current.more).toEqual([
            { key: '3,3', color: '#C4F5C9' }, { key: '4,3', color: '#F5B8B2' }, { key: '5,3', color: '#C4F5C9' }
        ]);
        press('g');
        expect(plans).toEqual(['3,3', '5,3']);
        expect(view.result.current.following).toBe(true);
        /* Not in line: no row. */
        act(() => view.result.current.onAim(at(7, 6)));
        expect(view.result.current.card!.keys.map(one => one.key)).toEqual(['E', 'X']);
    });

    it('stops with X, innermost first: the job, then building in passing, then placing; and cancels a plan looked at', () => {
        const { clearing } = ground({});
        const onStop = jest.fn();
        const cancel = jest.fn();
        const placing: PlacingWork = { name: 'Timber wall', mode: 'plan', work: () => 'built', onStop, aim: position => ({ cells: [position], fits: true }) };
        const planned: PlannedWork = { ghosts: new Map([['5,5', { cell: 'wall', title: '' }]]), at: () => 'Timber wall', work: () => 'working', cancel };
        const { view, stopJob } = mount({ clearing, planned, placing, job: { at: at(5, 5), what: 'Timber wall', kind: 'plan' } });
        act(() => view.result.current.follow());
        press('x');
        expect(stopJob).toHaveBeenCalledTimes(1);
        expect(view.result.current.following).toBe(true);
        view.rerender({ clearing, planned, placing });
        press('x');
        expect(view.result.current.following).toBe(false);
        expect(onStop).not.toHaveBeenCalled();
        press('x');
        expect(onStop).toHaveBeenCalledTimes(1);
        view.rerender({ clearing, planned });
        act(() => view.result.current.onAim(at(5, 5)));
        press('x');
        expect(cancel).toHaveBeenCalledWith(at(5, 5));
    });

    it('opens the build window with B, and takes no key off somebody who is typing or holding one down', () => {
        const { clearing } = ground({ '5,5': 3 });
        const onOpenBuild = jest.fn();
        const { view } = mount({ clearing, onOpenBuild, map: mapWith([at(0, 0)]) });
        press('b');
        expect(onOpenBuild).toHaveBeenCalledTimes(1);
        press('b', { repeat: true });
        press('b', { ctrlKey: true });
        expect(onOpenBuild).toHaveBeenCalledTimes(1);
        const field = document.createElement('input');
        document.body.appendChild(field);
        act(() => { field.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true })); });
        field.remove();
        expect(view.result.current.marks).toEqual([]);
    });

    it('does nothing off the live world, and nothing where there is no base', () => {
        const { clearing } = ground({ '5,5': 3 });
        const onOpenBuild = jest.fn();
        const flat = mount({ clearing, onOpenBuild, live: false });
        press('b');
        expect(onOpenBuild).not.toHaveBeenCalled();
        expect(flat.view.result.current.card).toBeNull();
        expect(flat.view.result.current.more).toEqual([]);
        const town = mount({ onOpenBuild });
        press('b');
        expect(onOpenBuild).not.toHaveBeenCalled();
        expect(town.view.result.current.card).toBeNull();
    });
});
