/**
 * Point at something in a panel, and read about it: an item on a shop's shelf, an attribute on a
 * character sheet.
 *
 * ## Placed on the window, not in the panel
 *
 * The panels scroll, and a box positioned inside one is cut off at its edge — the last row's
 * details would be hidden exactly where there is most to read. So the tip is fixed to the
 * window: under the thing pointed at, or above it in the lower half of the screen, and kept inside
 * the window's sides. It never takes the pointer, so it cannot get in its own way.
 *
 * Shown on keyboard focus as well as on hover, so tabbing to a button inside reads it too.
 */

import React, { ReactNode, useCallback, useId, useState } from 'react';
import './HoverTip.css';

const TIP_WIDTH = 320;
const GAP = 6;
const MARGIN = 8;

interface Rect { top: number; bottom: number; left: number }

/** Where the tip goes for something at this rectangle, in a window this size. */
export const placeTip = (target: Rect, window: { width: number; height: number }) => {
    const width = Math.min(TIP_WIDTH, window.width - MARGIN * 2);
    const left = Math.max(MARGIN, Math.min(target.left, window.width - width - MARGIN));
    return target.top > window.height / 2
        ? { left, width, bottom: window.height - target.top + GAP }
        : { left, width, top: target.bottom + GAP };
};

/**
 * Hover tips for a list of things: spread `targetProps(thing)` onto each one, and render `tip`
 * once, anywhere. `keyOf` tells two things apart; `render` says what to show for one.
 */
export const useHoverTip = <T,>(keyOf: (value: T) => string, render: (value: T) => ReactNode) => {
    const id = useId();
    const [shown, setShown] = useState<{ value: T; left: number; width: number; top?: number; bottom?: number } | null>(null);

    const show = useCallback((value: T) => (event: React.SyntheticEvent<HTMLElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setShown({ value, ...placeTip(rect, { width: window.innerWidth, height: window.innerHeight }) });
    }, []);
    const hide = useCallback(() => setShown(null), []);

    const targetProps = (value: T) => ({
        onMouseEnter: show(value),
        onMouseLeave: hide,
        onFocus: show(value),
        onBlur: hide,
        'aria-describedby': shown && keyOf(shown.value) === keyOf(value) ? id : undefined
    });

    const tip = shown && (
        <div
            id={id}
            role="tooltip"
            className="hover-tip"
            style={{ left: shown.left, width: shown.width, top: shown.top, bottom: shown.bottom }}
        >
            {render(shown.value)}
        </div>
    );

    return { targetProps, tip };
};
