import { renderHook, act } from '@testing-library/react';
import { useDirectionalInput, MOVEMENT_KEYS } from '../useDirectionalInput';

/*
 * A key pressed and let go, a moment after the last: walking is paced (`useHeldSteps`), so presses
 * with no time between them would queue rather than step at once — which no hand can do anyway.
 */
const press = (key: string, init: Partial<KeyboardEventInit> = {}) => {
    act(() => { jest.advanceTimersByTime(400); });
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    act(() => {
        window.dispatchEvent(event);
        window.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
    });
    return event;
};

describe('useDirectionalInput', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    describe('WASD + QEZC', () => {
        it('maps the cardinals', () => {
            const onStep = jest.fn();
            renderHook(() => useDirectionalInput(onStep));

            press('w'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 0, y: -1 }));
            press('s'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 0, y: 1 }));
            press('a'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: -1, y: 0 }));
            press('d'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 1, y: 0 }));
        });

        it('maps the diagonals', () => {
            const onStep = jest.fn();
            renderHook(() => useDirectionalInput(onStep));

            press('q'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: -1, y: -1 }));
            press('e'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 1, y: -1 }));
            press('z'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: -1, y: 1 }));
            press('c'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 1, y: 1 }));
        });

        it('accepts upper case', () => {
            const onStep = jest.fn();
            renderHook(() => useDirectionalInput(onStep));

            press('W');
            expect(onStep).toHaveBeenCalledWith(expect.objectContaining({ x: 0, y: -1 }));
        });
    });

    describe('arrows + navigation cluster', () => {
        it('maps the cardinals', () => {
            const onStep = jest.fn();
            renderHook(() => useDirectionalInput(onStep));

            press('ArrowUp'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 0, y: -1 }));
            press('ArrowDown'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 0, y: 1 }));
            press('ArrowLeft'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: -1, y: 0 }));
            press('ArrowRight'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 1, y: 0 }));
        });

        it('maps the diagonals', () => {
            const onStep = jest.fn();
            renderHook(() => useDirectionalInput(onStep));

            press('Home'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: -1, y: -1 }));
            press('PageUp'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 1, y: -1 }));
            press('End'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: -1, y: 1 }));
            press('PageDown'); expect(onStep).toHaveBeenLastCalledWith(expect.objectContaining({ x: 1, y: 1 }));
        });

        /** The right-hand set must mirror the left exactly, or the layouts are not equivalent. */
        it('mirrors the WASD/QEZC layout exactly', () => {
            const pairs: Array<[string, string]> = [
                ['w', 'arrowup'], ['s', 'arrowdown'], ['a', 'arrowleft'], ['d', 'arrowright'],
                ['q', 'home'], ['e', 'pageup'], ['z', 'end'], ['c', 'pagedown']
            ];
            pairs.forEach(([left, right]) => {
                expect(MOVEMENT_KEYS[right]).toEqual(MOVEMENT_KEYS[left]);
            });
        });
    });

    describe('behaviour', () => {
        it('ignores unrelated keys', () => {
            const onStep = jest.fn();
            renderHook(() => useDirectionalInput(onStep));

            ['x', 'Enter', ' ', 'Escape', '1'].forEach(key => press(key));
            expect(onStep).not.toHaveBeenCalled();
        });

        it('prevents the default so arrows do not scroll the page', () => {
            renderHook(() => useDirectionalInput(jest.fn()));
            expect(press('ArrowDown').defaultPrevented).toBe(true);
            expect(press('PageDown').defaultPrevented).toBe(true);
        });

        it('leaves non-movement keys alone', () => {
            renderHook(() => useDirectionalInput(jest.fn()));
            expect(press('Tab').defaultPrevented).toBe(false);
        });

        it('ignores keys with a modifier, so shortcuts still work', () => {
            const onStep = jest.fn();
            renderHook(() => useDirectionalInput(onStep));

            press('w', { ctrlKey: true });
            press('d', { metaKey: true });
            press('a', { altKey: true });
            expect(onStep).not.toHaveBeenCalled();
        });

        it('does not steal keys while typing in a field', () => {
            const onStep = jest.fn();
            renderHook(() => useDirectionalInput(onStep));

            const input = document.createElement('input');
            document.body.appendChild(input);
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true }));

            expect(onStep).not.toHaveBeenCalled();
            document.body.removeChild(input);
        });

        it('does nothing when disabled', () => {
            const onStep = jest.fn();
            renderHook(() => useDirectionalInput(onStep, false));

            press('w');
            expect(onStep).not.toHaveBeenCalled();
        });

        it('unbinds on unmount', () => {
            const onStep = jest.fn();
            const { unmount } = renderHook(() => useDirectionalInput(onStep));

            unmount();
            press('w');
            expect(onStep).not.toHaveBeenCalled();
        });
    });
});
