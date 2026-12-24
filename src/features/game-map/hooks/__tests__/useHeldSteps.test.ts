/**
 * Walking while a direction is held — at once, then at a steady pace, with no pause for the
 * operating system's key repeat and none on a change of direction.
 */

import { renderHook, act } from '@testing-library/react';
import { useHeldSteps } from '../useHeldSteps';

const STEP = 280;

const down = (key: string, repeat = false) =>
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key, repeat })); });
const up = (key: string) =>
    act(() => { window.dispatchEvent(new KeyboardEvent('keyup', { key })); });
const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

describe('useHeldSteps', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date('2026-10-14T12:00:00Z'));
    });
    afterEach(() => jest.useRealTimers());

    const mount = () => {
        const steps: Array<[number, number]> = [];
        const view = renderHook(() => useHeldSteps({ onStep: (dx, dy) => steps.push([dx, dy]), interval: STEP }));
        return { steps, view };
    };

    it('steps at once, then every interval while held, and stops when let go', () => {
        const { steps } = mount();
        down('d');
        expect(steps).toEqual([[1, 0]]);
        wait(STEP);
        expect(steps).toHaveLength(2);
        wait(STEP * 2);
        expect(steps).toHaveLength(4);
        up('d');
        wait(STEP * 3);
        expect(steps).toHaveLength(4);
    });

    it('takes no notice of the key repeating, so the pace is its own', () => {
        const { steps } = mount();
        down('d');
        for (let i = 0; i < 10; i++) down('d', true);
        expect(steps).toHaveLength(1);
    });

    it('turns as soon as a short gap has passed, not a whole stride, and never loses the turn', () => {
        const { steps } = mount();
        down('d');
        wait(60);
        down('w');
        expect(steps).toEqual([[1, 0]]);
        wait(60);
        expect(steps).toEqual([[1, 0], [0, -1]]);
        wait(STEP);
        expect(steps).toEqual([[1, 0], [0, -1], [0, -1]]);
    });

    it('steps for every tap, however quick, at the pace of the taps', () => {
        const { steps } = mount();
        down('d'); up('d');
        wait(130);
        down('d'); up('d');
        wait(130);
        down('s'); up('s');
        wait(STEP * 3);
        expect(steps).toEqual([[1, 0], [1, 0], [0, 1]]);
    });

    it('still takes the step of a tap let go before its step came round', () => {
        const { steps } = mount();
        down('d'); up('d');
        wait(20);
        down('a'); up('a');
        expect(steps).toEqual([[1, 0]]);
        wait(STEP);
        expect(steps).toEqual([[1, 0], [-1, 0]]);
    });

    it('carries on with a key still held when the newest is let go', () => {
        const { steps } = mount();
        down('d');
        down('s');
        wait(STEP);
        up('s');
        wait(STEP);
        expect(steps.slice(-2)).toEqual([[0, 1], [1, 0]]);
    });

    it('lets something else hold a direction, and stops when the window loses focus', () => {
        const { steps, view } = mount();
        act(() => view.result.current.press('pad', -1, -1));
        expect(steps).toEqual([[-1, -1]]);
        act(() => { window.dispatchEvent(new Event('blur')); });
        wait(STEP * 3);
        expect(steps).toHaveLength(1);
    });
});
