import { RefObject, useEffect } from 'react';
import { stage } from '../utils/Stage';

/** An edge of something on the page, in pixels. */
export interface Box { left: number; top: number; right: number; bottom: number }

/** What no panel covers, as parts of the picture: left, top, right, bottom. */
export type Free = [number, number, number, number];

/** Above the log and the cards, whose corners are the lower ones, and off the picture's edge. */
const USUAL: Free = [0.07, 0.16, 0.93, 0.55];
/** Never so narrow that left and right are no longer told apart. */
const LEFTMOST = 0.35;
const RIGHTMOST = 0.65;
/** From a panel, as a part of the width. */
const GAP = 0.02;

/**
 * Where the arrow of a guide may be: beside the party's portraits and the minimap with what is open under it,
 * and never in the lower half, where the log and the cards are.
 */
export const freeOf = (picture: Box, panels: { left?: Box; right?: Box }): Free => {
    const wide = picture.right - picture.left;
    const high = picture.bottom - picture.top;
    if (wide <= 0 || high <= 0) return USUAL;
    const [left, top, right, bottom] = USUAL;
    const beside = (box: Box | undefined): box is Box => box !== undefined && box.right > box.left
        && box.bottom > picture.top + top * high && box.top < picture.top + bottom * high;
    const round = (part: number) => Math.round(part * 100) / 100;
    return [
        beside(panels.left) ? round(Math.min(Math.max((panels.left.right - picture.left) / wide + GAP, left), LEFTMOST)) : left,
        top,
        beside(panels.right) ? round(Math.max(Math.min((panels.right.left - picture.left) / wide - GAP, right), RIGHTMOST)) : right,
        bottom
    ];
};

/** The box around all of these, as far as they are shown. The columns themselves reach further down, empty. */
const around = (panels: string): Box | undefined => [...document.querySelectorAll(panels)].map((one): Box => one.getBoundingClientRect())
    .filter(box => box.right > box.left && box.bottom > box.top)
    .reduce<Box | undefined>((all, box) => (all ? {
        left: Math.min(all.left, box.left), top: Math.min(all.top, box.top), right: Math.max(all.right, box.right), bottom: Math.max(all.bottom, box.bottom)
    } : box), undefined);

/** How often the page is looked at, in ms: a card opens, a window is resized. */
const LOOKS = 700;

/** Tells the stage which part of its picture the panels leave free, whenever that has changed. */
export const useFreePicture = (frame: RefObject<HTMLElement>, playing: boolean): void => {
    useEffect(() => {
        if (!playing) return undefined;
        let told = '';
        const look = () => {
            if (!frame.current) return;
            const free = freeOf(frame.current.getBoundingClientRect(), {
                left: around('.hud-top-left > *'),
                right: around('.hud-top-right > *:not(.panel-menu), .panel-menu > button, .panel-flyout, .panel-menu-list')
            });
            if (free.join() === told) return;
            told = free.join();
            stage.tell({ do: 'options', free });
        };
        look();
        const looks = setInterval(look, LOOKS);
        return () => clearInterval(looks);
    }, [frame, playing]);
};
