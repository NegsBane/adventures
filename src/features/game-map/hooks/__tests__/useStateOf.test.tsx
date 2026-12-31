import { act, renderHook } from '@testing-library/react';
import { useStateOf } from '../useStateOf';

const NOBODY: string[] = [];

describe('state that belongs to one game', () => {
    it('is empty in another game, at once', () => {
        const seen: string[][] = [];
        const { result, rerender } = renderHook(({ game }) => {
            const state = useStateOf<string[]>(game, NOBODY);
            seen.push(state[0]);
            return state;
        }, { initialProps: { game: 'first' } });
        act(() => result.current[1](['Wolpertinger', 'Wolpertinger']));
        expect(result.current[0]).toHaveLength(2);
        seen.length = 0;
        rerender({ game: 'second' });
        expect(seen.every(one => one.length === 0)).toBe(true);
        act(() => result.current[1](before => [...before, 'Kobold']));
        expect(result.current[0]).toEqual(['Kobold']);
    });
});
