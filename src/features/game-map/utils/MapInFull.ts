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

/** What the dialog leaves for a map in large: the window less its frame, its title and a line under the map. `line`: pixels of another one there. */
export const roomInDialog = (viewport: { width: number; height: number } | null, line = 0): { width: number; height: number } => ({
    width: Math.max(280, (viewport?.width ?? 1280) * 0.95 - 56),
    height: Math.max(200, (viewport?.height ?? 720) * 0.95 - 150 - line)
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

const NEXT: Position[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
/** From so many unseen cells on there is more to find than the corner of a room. */
const MORE = 12;

/**
 * Where a floor goes on beyond what the party has seen: one spot for each such opening, at the edge of what is known.
 *
 * A door nobody had come near was as dark as the rock around it, and so a floor of which one room was missing looked
 * finished, with no way down. `passes`: whether one can walk there, as far as the party knows: a secret door that
 * nobody has noticed is a wall here too.
 */
export const leadsOn = (
    size: { width: number; height: number },
    passes: (at: Position) => boolean,
    explored: Set<string> | null | undefined
): Position[] => {
    if (!explored || explored.size === 0) return [];
    const key = (at: Position): string => `${at.x},${at.y}`;
    const around = (at: Position): Position[] => NEXT.map(one => ({ x: at.x + one.x, y: at.y + one.y }))
        .filter(one => one.x >= 0 && one.y >= 0 && one.x < size.width && one.y < size.height && passes(one));

    /* How large the unseen ground is that each unseen cell belongs to. */
    const sizes = new Map<string, number>();
    const ground = (from: Position): number => {
        const known = sizes.get(key(from));
        if (known !== undefined) return known;
        const seen = new Set([key(from)]);
        const left = [from];
        while (left.length > 0) {
            around(left.pop()!).forEach(one => {
                if (seen.has(key(one)) || explored.has(key(one))) return;
                seen.add(key(one));
                left.push(one);
            });
        }
        seen.forEach(one => sizes.set(one, seen.size));
        return seen.size;
    };

    const edge = new Map<string, Position>();
    explored.forEach(one => {
        const [x, y] = one.split(',').map(Number);
        const at = { x, y };
        if (passes(at) && around(at).some(next => !explored.has(key(next)) && ground(next) >= MORE)) edge.set(one, at);
    });

    /* A wide opening, or a room seen halfway, is one place to go on from. */
    const spots: Position[] = [];
    while (edge.size > 0) {
        const [first] = edge.values();
        edge.delete(key(first));
        const together = [first];
        for (let i = 0; i < together.length; i++) {
            for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
                const other = edge.get(`${together[i].x + dx},${together[i].y + dy}`);
                if (other && edge.delete(key(other))) together.push(other);
            }
        }
        together.sort((a, b) => a.x - b.x || a.y - b.y);
        spots.push(together[Math.floor(together.length / 2)]);
    }
    return spots;
};

export type Side = 'right' | 'left' | 'below' | 'above';

/** On which side of its spot each name stands, so that no two lie over each other, nor over a mark or whoever leads. `cell`: screen pixels of one. */
export const sidesOf = (landmarks: Landmark[], cell: number, part: Part, marks: Position[] = [], you?: Position): Side[] => {
    const HEIGHT = 20, GAP = 10;
    const boxes: Array<[number, number, number, number]> = landmarks.map(({ at }) => {
        const [x, y] = [(at.x + 0.5) * cell, (at.y + 0.5) * cell];
        return [x - 6, y - 6, x + 6, y + 6];
    });
    marks.forEach(at => boxes.push([(at.x + 0.5) * cell - 10, (at.y + 0.5) * cell - 10, (at.x + 0.5) * cell + 10, (at.y + 0.5) * cell + 10]));
    if (you) boxes.push([(you.x + 0.5) * cell - 18, (you.y + 0.5) * cell - 30, (you.x + 0.5) * cell + 18, (you.y + 0.5) * cell + 8]);
    return landmarks.map(({ label, at }, index) => {
        const [x, y] = [(at.x + 0.5) * cell, (at.y + 0.5) * cell];
        const wide = 14 + 7 * label.length;
        const places: Array<[Side, [number, number, number, number]]> = [
            ['right', [x + GAP, y - HEIGHT / 2, x + GAP + wide, y + HEIGHT / 2]],
            ['left', [x - GAP - wide, y - HEIGHT / 2, x - GAP, y + HEIGHT / 2]],
            ['below', [x - wide / 2, y + GAP, x + wide / 2, y + GAP + HEIGHT]],
            ['above', [x - wide / 2, y - GAP - HEIGHT, x + wide / 2, y - GAP]]
        ];
        const [side, box] = places.find(([, [left, top, right, bottom]]) =>
            left >= part.x * cell && right <= (part.x + part.width) * cell
            && boxes.every((other, i) => i === index || right <= other[0] || left >= other[2] || bottom <= other[1] || top >= other[3])) ?? places[0];
        boxes.push(box);
        return side;
    });
};
