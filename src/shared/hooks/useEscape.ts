import { useEffect, useRef } from 'react';

/**
 * Escape, for every window of the game: the topmost one hears it, and nobody else.
 *
 * Each window listened for the key itself, so one press could close two of them, or none where a
 * window had forgotten to listen. There is one listener now, and whatever opened last is on top.
 */

type Close = () => void;

const open: Array<{ current: Close }> = [];

/** Fields that hold words, and lists that drop down: Escape gets out of the field first. */
const HOLDS_WORDS = 'select, textarea, [contenteditable="true"], '
    + 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"])';

const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const top = open[open.length - 1];
    if (!top) return;
    /*
     * Nobody else hears it. It is heard on the way down to where the keyboard is, because the live
     * world keeps the keyboard while a window is open, and takes the key for itself.
     */
    event.preventDefault();
    event.stopPropagation();
    /* Held down, it closes one window, not all of them. */
    if (event.repeat) return;
    const at = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(HOLDS_WORDS) : null;
    if (at) {
        at.blur();
        return;
    }
    top.current();
};

/** While `active`, Escape calls `close`, unless another window has opened over this one. */
export const useEscape = (close: Close, active = true): void => {
    const latest = useRef(close);
    latest.current = close;

    useEffect(() => {
        if (!active) return undefined;
        if (open.length === 0) window.addEventListener('keydown', onKey, { capture: true });
        open.push(latest);
        return () => {
            open.splice(open.indexOf(latest), 1);
            if (open.length === 0) window.removeEventListener('keydown', onKey, { capture: true });
        };
    }, [active]);
};
