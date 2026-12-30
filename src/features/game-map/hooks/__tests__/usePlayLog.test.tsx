/** The log belongs to one run: it is carried from place to place in it, and never into another. */

import { act, renderHook } from '@testing-library/react';
import { entry } from '../usePlaySession';
import { usePlayLog } from '../usePlayLog';

type Options = Parameters<typeof usePlayLog>[0];

describe('the log of a run', () => {
    it('begins with what the save kept, and goes on with what the map writes', () => {
        const kept = [entry('You come to Yewdale.')];
        const keep = jest.fn();
        const hook = renderHook((options: Options) => usePlayLog(options), { initialProps: { partyId: 'a', kept, awards: [], newRunId: null, keep } });
        expect(hook.result.current.full).toEqual(kept);
        expect(hook.result.current.initial).toBe(kept);
        expect(hook.result.current.resumed).toBe(true);
        /* Nothing new was said, so nothing is written. */
        expect(keep).not.toHaveBeenCalled();

        const more = entry('Una has work.');
        act(() => hook.result.current.receive([...kept, more]));
        expect(hook.result.current.full).toEqual([...kept, more]);
        expect(hook.result.current.resumed).toBe(false);
        expect(keep).toHaveBeenCalledWith('a', [...kept, more]);
    });

    it('shows nothing of the game before in another one, on the road as well', () => {
        const keep = jest.fn();
        const base = { awards: [], newRunId: null, keep };
        const hook = renderHook((options: Options) => usePlayLog(options), { initialProps: { ...base, partyId: 'a', kept: [] as Options['kept'] } });
        act(() => hook.result.current.receive([entry('Wren opens the chest.')]));
        const theirs = [entry('Aldis makes camp.')];
        hook.rerender({ ...base, partyId: 'b', kept: theirs });
        expect(hook.result.current.full).toEqual(theirs);
        expect(keep).not.toHaveBeenCalledWith('b', expect.anything());
    });

    it('leaves the first line of a new run to its first map', () => {
        const hook = renderHook(() => usePlayLog({ partyId: 'a', kept: NONE, awards: NONE, newRunId: 'a', keep: () => undefined }));
        expect(hook.result.current.initial).toBeUndefined();
    });
});

const NONE: Options['kept'] = [];
