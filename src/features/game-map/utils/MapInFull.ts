/**
 * How a place's map is shown in large (`components/BigMap`): only the part the party knows, as large as
 * the window has room for, with a name at whatever can be used there.
 *
 * It used to be the corner's picture made a little larger: a floor of a hundred cells of which three rooms
 * were known was three stamps in a black field.
 */

import { Position } from '../../room-editor/types/Room';

/** A piece of a map, in cells. */
export interface Part { x: number; y: number; width: number; height: number }

/** Dark cells left around what is known, so that one sees where it goes on. */
const MARGIN = 3;
/** Never closer than this many cells across: a first room as large as the window tells nothing. */
const LEAST = { width: 36, height: 22 };
/** Screen pixels of a cell at the most. */
const LARGEST_CELL = 60;

/** The part of a map with everything on it that the party has seen; all of it where nothing is hidden. */
export const knownPart = (explored: Set<string> | null | undefined, width: number, height: number): Part => {
    const whole = { x: 0, y: 0, width, height };
    if (!explored || explored.size === 0) return whole;
    let [left, top, right, bottom] = [width, height, -1, -1];
    explored.forEach(key => {
        const [x, y] = key.split(',').map(Number);
        if (x < 0 || y < 0 || x >= width || y >= height) return;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
    });
    if (right < 0) return whole;

    const span = (from: number, to: number, least: number, all: number): [number, number] => {
        const size = Math.min(all, Math.max(least, to - from + 1 + 2 * MARGIN));
        const start = Math.round((from + to + 1 - size) / 2);
        return [Math.max(0, Math.min(all - size, start)), size];
    };
    const [x, w] = span(left, right, LEAST.width, width);
    const [y, h] = span(top, bottom, LEAST.height, height);
    return { x, y, width: w, height: h };
};

/** Screen pixels for each cell, so that the part just fits. */
export const cellToFill = (part: Part, room: { width: number; height: number }): number =>
    Math.max(1, Math.min(LARGEST_CELL, room.width / part.width, room.height / part.height));

/** What the dialog leaves for a map in large: the window less its frame, its title and a line under the map. */
export const roomInDialog = (viewport: { width: number; height: number } | null): { width: number; height: number } => ({
    width: Math.max(280, (viewport?.width ?? 1280) * 0.95 - 56),
    height: Math.max(200, (viewport?.height ?? 720) * 0.95 - 150)
});

/** Something to use on the map, by name. */
export interface Landmark { label: string; at: Position }

const beside = (a: Landmark, b: Landmark): boolean =>
    a.label === b.label && Math.max(Math.abs(a.at.x - b.at.x), Math.abs(a.at.y - b.at.y)) <= 1;

/** What stands on ground the party has seen, each once: a gate is several cells wide, and a camp's whole rim is the way out. */
export const landmarksOf = (spots: Landmark[], explored: Set<string> | null | undefined): Landmark[] => {
    const left = spots.filter(one => !explored || explored.has(`${one.at.x},${one.at.y}`));
    const out: Landmark[] = [];
    while (left.length > 0) {
        const together = [left.shift()!];
        for (let at = 0; at < together.length; at++) {
            for (let other = left.length - 1; other >= 0; other--) {
                if (beside(together[at], left[other])) together.push(...left.splice(other, 1));
            }
        }
        /* Its name stands at the middle one of them, as they were listed: somewhere on it, and not in the air between. */
        const listed = [...together].sort((a, b) => a.at.y - b.at.y || a.at.x - b.at.x);
        const { label, at } = listed[Math.floor((listed.length - 1) / 2)];
        out.push({ label, at });
    }
    return out;
};
