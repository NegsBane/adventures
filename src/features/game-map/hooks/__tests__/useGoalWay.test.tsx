/**
 * The job and the player's own errand share one light: whoever the player picked is led to first,
 * through every quarter on the way, and then the job again.
 */

import { act, renderHook } from '@testing-library/react';
import { endWay, showWay, wayNow } from '../../../live-world/utils/Guide';
import { Goal } from '../../utils/Goal';
import { useGoalWay } from '../useGoalWay';

type Options = Parameters<typeof useGoalWay>[0];

const goal = (x: number): Goal => ({ questId: 'a', text: '', place: { id: 'yewdale', name: 'Yewdale', position: { x, y: 0 } } });
const base: Options = { on: true, goal: goal(4), locationId: null, mapId: null, maps: [], templates: new Map(), waits: false };
const set = (more: Partial<Options> = {}) => renderHook((options: Options) => useGoalWay(options), { initialProps: { ...base, ...more } });

afterEach(() => act(() => endWay()));

describe('the way to what is next', () => {
    it('is not begun again once the leader has got there, until there is another end', () => {
        const hook = set();
        expect(wayNow()).toMatchObject({ by: 'job', to: { x: 4 } });
        act(() => endWay('job'));
        hook.rerender({ ...base, goal: goal(4) });
        expect(wayNow()).toBeNull();
        hook.rerender({ ...base, goal: goal(7) });
        expect(wayNow()).toMatchObject({ by: 'job', to: { x: 7 } });
        hook.unmount();
        expect(wayNow()).toBeNull();
    });

    it('waits while somebody the player picked is led to, however the ground changes, and goes on then', () => {
        const hook = set();
        const una = { ground: 'land', to: { x: 1, y: 1 }, label: 'Una', by: 'town' };
        act(() => showWay(una));
        hook.rerender({ ...base, waits: true });
        hook.rerender({ ...base, waits: true, goal: goal(9) });
        expect(wayNow()).toEqual(una);
        act(() => endWay('town'));
        hook.rerender({ ...base, waits: true, goal: goal(9) });
        expect(wayNow()).toBeNull();
        hook.rerender({ ...base, goal: goal(9) });
        expect(wayNow()).toMatchObject({ by: 'job', to: { x: 9 } });
    });

    it('is put out and lit again by its switch', () => {
        const hook = set();
        hook.rerender({ ...base, on: false });
        expect(wayNow()).toBeNull();
        hook.rerender(base);
        expect(wayNow()).toMatchObject({ by: 'job' });
    });
});
