import { RefObject, useLayoutEffect, useState } from 'react';

/** What lies over the world and is there to be read or pressed: a hint never covers any of it. */
const CARDS = [
    '.work-card', '.try-list', '.live-hint', '.live-card-hint', '.live-wind', '.panel-flyout', '.panel-menu-list',
    /* The menu's own box reaches down to the readout, empty: only its button counts. */
    '.hud-top-left > *', '.hud-top-right > *:not(.panel-menu)', '.panel-menu > button', '.hud-bottom-left > .log-card', '.hud-bottom-left .action-group', '.hud-bottom-right > *'
].join(', ');

/** Air between two cards, in pixels. */
const APART = 6;

const LOOK_MS = 300;

type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

export const covers = (a: Box, b: Box): boolean =>
    a.left < b.right + APART && b.left < a.right + APART && a.top < b.bottom + APART && b.top < a.bottom + APART;

/**
 * The first of these places (class names) where a card lies on no other card, or null while there is
 * none: then it is not shown. The cards around it come and go with the place and the window, and
 * each has a corner of its own, so where there is room is measured rather than known.
 */
export const useFreePlace = (card: RefObject<HTMLElement>, places: readonly string[], shown: boolean): string | null => {
    const [place, setPlace] = useState<string | null>(places[0]);

    useLayoutEffect(() => {
        if (!shown) return undefined;
        const look = () => {
            const own = card.current;
            if (!own) return;
            const others = [...document.querySelectorAll<HTMLElement>(CARDS)]
                .map(one => one.getBoundingClientRect()).filter(box => box.width > 0 && box.height > 0);
            /* Tried where it would stand, and put back before anything is painted. */
            const now = places.filter(one => own.classList.contains(one));
            const free = places.find(one => {
                own.classList.remove(...places);
                own.classList.add(one);
                const box = own.getBoundingClientRect();
                return !others.some(other => covers(box, other));
            }) ?? null;
            own.classList.remove(...places);
            own.classList.add(...now);
            setPlace(free);
        };
        look();
        const clock = window.setInterval(look, LOOK_MS);
        window.addEventListener('resize', look);
        return () => {
            window.clearInterval(clock);
            window.removeEventListener('resize', look);
        };
    }, [card, places, shown]);

    return place;
};
