/**
 * Walking while a direction is held: a step at once, then one every `interval`, for as long as it is.
 *
 * Stepping on each `keydown` leaves the pace to the operating system's key repeat, which waits
 * half a second or so after the first press before it repeats at all — so holding a key took one
 * step, stood still, and then set off. And a new direction pressed part-way through a step was
 * dropped by anything throttling the steps, and waited out the same delay.
 *
 * So the keys say only what is held, and a loop of its own takes the steps:
 *
 * - **A fresh press steps at once** — or, just after a step, as soon as `tapGap` has passed:
 *   a short wait, not a whole stride, so tapping is as quick as it was and a change of direction
 *   is taken straight away.
 * - **A tap always counts.** A key pressed and let go before its step came round still takes it.
 * - **The newest key wins**; let it go, and whatever is still held carries on.
 * - **Key repeat is ignored**, so the pace is `interval` on every machine.
 *
 * `press` and `release` let something other than the keyboard hold a direction — a button on
 * screen, held down with the pointer.
 */

import { useCallback, useEffect, useRef } from 'react';
import { MOVEMENT_KEYS } from './useDirectionalInput';
import { isTypingTarget } from '../../../shared/utils/KeyTargets';

interface Held {
    id: string;
    x: number;
    y: number;
}

export const useHeldSteps = (options: {
    onStep: (dx: number, dy: number) => void;
    /** Milliseconds between steps while a direction is held. */
    interval: number;
    /** The least time between one step and a fresh press's step. A little under half a stride. */
    tapGap?: number;
    enabled?: boolean;
    /**
     * Take the keys before anything else on the page can have them — for a dialog over the map,
     * which would otherwise walk the party underneath as well.
     */
    capture?: boolean;
    /** Leave the keys alone for now — something is open over the map that walking would be behind. */
    refuse?: () => boolean;
}): { press: (id: string, dx: number, dy: number) => void; release: (id: string) => void } => {
    const { interval, enabled = true, capture = false } = options;
    const tapGap = options.tapGap ?? Math.round(interval * 0.4);
    const onStep = useRef(options.onStep);
    onStep.current = options.onStep;
    const refuse = useRef(options.refuse);
    refuse.current = options.refuse;

    const held = useRef<Held[]>([]);
    /** Presses whose step has not been taken yet: a tap let go too soon still gets one. */
    const owed = useRef<Held[]>([]);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const last = useRef(-Infinity);

    const stop = () => {
        clearTimeout(timer.current);
        timer.current = undefined;
    };

    /** Take the next step when it is due: a press still owed one first, then whatever is held. */
    const pump = useCallback((gap: number) => {
        stop();
        const next = owed.current[0] ?? held.current[held.current.length - 1];
        if (!next) return;
        const wait = last.current + gap - Date.now();
        if (wait > 0) {
            timer.current = setTimeout(() => pump(gap), wait);
            return;
        }
        last.current = Date.now();
        owed.current = owed.current.filter(one => one !== next);
        onStep.current(next.x, next.y);
        timer.current = setTimeout(() => pump(interval), interval);
    }, [interval]);

    const press = useCallback((id: string, dx: number, dy: number) => {
        const pressed = { id, x: dx, y: dy };
        held.current = [...held.current.filter(one => one.id !== id), pressed];
        owed.current = [...owed.current.filter(one => one.id !== id), pressed];
        pump(tapGap);
    }, [pump, tapGap]);

    const release = useCallback((id: string) => {
        held.current = held.current.filter(one => one.id !== id);
        if (held.current.length === 0 && owed.current.length === 0) stop();
    }, []);

    useEffect(() => {
        if (!enabled) return;
        const keyOf = (event: KeyboardEvent) => event.key.toLowerCase();

        const onDown = (event: KeyboardEvent) => {
            if (isTypingTarget(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
            const move = MOVEMENT_KEYS[keyOf(event)];
            if (!move || refuse.current?.()) return;
            event.preventDefault();
            if (capture) event.stopPropagation();
            if (event.repeat) return;
            press(`key:${keyOf(event)}`, move.x, move.y);
        };
        const onUp = (event: KeyboardEvent) => {
            if (!MOVEMENT_KEYS[keyOf(event)]) return;
            if (capture) event.stopPropagation();
            release(`key:${keyOf(event)}`);
        };
        /* A key let go while the window was not looking would otherwise walk for ever. */
        const letGo = () => {
            held.current = [];
            owed.current = [];
            stop();
        };

        window.addEventListener('keydown', onDown, { capture });
        window.addEventListener('keyup', onUp, { capture });
        window.addEventListener('blur', letGo);
        return () => {
            window.removeEventListener('keydown', onDown, { capture });
            window.removeEventListener('keyup', onUp, { capture });
            window.removeEventListener('blur', letGo);
            letGo();
        };
    }, [enabled, capture, press, release]);

    return { press, release };
};
