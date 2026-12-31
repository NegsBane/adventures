/**
 * Houses in rows, side by side along the streets of a town, wall to wall in its middle and with
 * gardens between them outside.
 *
 * `Homes.ts` picks streets by chance, which left the square of a large town with five houses around
 * it and rows out by the wall. Here the streets are gone through from the middle outward, and along
 * each the houses follow one another until an alley. So where a town has more street than houses, it
 * is its rim that stays open.
 *
 * ## Nobody is shut in
 *
 * A row has open ground all around it, and no two rows share a wall. So whatever could be walked to
 * before a row stood there still can be, around its end.
 */

import { WALK_UP } from '../../game-map/utils/Relief';
import { Rng } from '../../../shared/utils/Rng';
import type { Home } from './Homes';

/** The ground houses are to stand on, in cells of the stage. */
export interface Ground {
    width: number;
    height: number;
    /** Whether a house may stand on a cell, a street, and whatever people walk over beside a house. */
    free(x: number, y: number): boolean;
    street(x: number, y: number): boolean;
    passable(x: number, y: number): boolean;
    level(x: number, y: number): number;
    /** 0: nothing. 1: something lies or stands there. From 2 on: a house, each row with a number of its own. */
    taken: Int16Array;
    /** How far out of the middle of town a cell lies: 0 in its middle, 1 where the gardens begin. */
    out(x: number, y: number): number;
}

/** Kinds of house: how wide and deep, how often in the middle and outside, how many at most, and among how many. */
const KINDS = [
    { kind: 'Buildings/House', wide: 3, deep: 3, inner: 12, outer: 8, most: 999, from: 0 },
    { kind: 'Buildings/House', wide: 4, deep: 3, inner: 7, outer: 4, most: 999, from: 0 },
    { kind: 'Buildings/TowerHouse', wide: 3, deep: 3, inner: 2, outer: 0.5, most: 6, from: 8 },
    { kind: 'Buildings/Barn', wide: 4, deep: 4, inner: 0, outer: 3, most: 7, from: 0 },
    { kind: 'Buildings/Shop', wide: 3, deep: 3, inner: 4, outer: 0.5, most: 9, from: 10 },
    { kind: 'Buildings/Smithy', wide: 4, deep: 3, inner: 0.7, outer: 1, most: 2, from: 14 },
    { kind: 'Buildings/Tavern', wide: 4, deep: 4, inner: 1, outer: 0.5, most: 2, from: 18 },
    { kind: 'Buildings/Temple', wide: 3, deep: 4, inner: 0.7, outer: 0.3, most: 1, from: 14 }
];
/** From a street cell to the lot behind it, and which way the door looks then. */
const SIDES = [{ dx: 0, dy: -1, door: 0 }, { dx: -1, dy: 0, door: 1 }, { dx: 0, dy: 1, door: 2 }, { dx: 1, dy: 0, door: 3 }];
/** How much the ground of a lot may rise from one side to the other, in levels, and with the step around it. */
const STEEPEST = 2;
const STEEPEST_AROUND = 3;
/** The longest row in the middle, and outside. */
const LONGEST = 7;
const LONGEST_OUTSIDE = 3;

/** Adds houses to those that stand there, until there are `wanted`. */
export const buildRows = (ground: Ground, homes: Home[], wanted: number, rng: Rng): void => {
    const { width, height, taken, level } = ground;
    const count = new Map<string, number>();
    homes.forEach(one => count.set(one.kind, (count.get(one.kind) ?? 0) + 1));
    let row = 2 + homes.length;

    /** Whether a lot is free, and the ground around it open; but for its neighbors in the row, whose wall it may touch. */
    const fits = (x: number, y: number, w: number, h: number): boolean => {
        if (x < 1 || y < 1 || x + w >= width || y + h >= height) return false;
        let lowest = Infinity, highest = -Infinity, least = Infinity, most = -Infinity;
        for (let cy = y - 1; cy <= y + h; cy++) {
            for (let cx = x - 1; cx <= x + w; cx++) {
                const beside = cy < y || cx < x || cy === y + h || cx === x + w;
                const here = taken[cy * width + cx];
                if (here === row && beside) continue;
                if (here > 1 || (here === 1 && !beside)) return false;
                if (!(beside ? ground.passable(cx, cy) : ground.free(cx, cy))) return false;
                lowest = Math.min(lowest, level(cx, cy));
                highest = Math.max(highest, level(cx, cy));
                if (!beside) { least = Math.min(least, level(cx, cy)); most = Math.max(most, level(cx, cy)); }
                /* And no ledge runs through it or around it: people walk around a house. */
                if ((cx >= x && Math.abs(level(cx, cy) - level(cx - 1, cy)) > WALK_UP) || (cy >= y && Math.abs(level(cx, cy) - level(cx, cy - 1)) > WALK_UP)) return false;
            }
        }
        return most - least <= STEEPEST && highest - lowest <= STEEPEST_AROUND;
    };

    /** A house whose lot begins at a place along the street, `along` counted from the street's cell. Which kind it is, chance says, and then whatever fits. */
    const build = (sx: number, sy: number, side: typeof SIDES[number], out: number): Home | null => {
        const inner = 1 - out;
        const open = KINDS.filter(one => wanted >= one.from && (count.get(one.kind) ?? 0) < one.most)
            .map(value => ({ value, weight: value.inner * inner + value.outer * out })).filter(one => one.weight > 0);
        for (const { value: one } of [{ value: rng.pickWeighted(open) }, { value: KINDS[0] }]) {
            const w = side.dx === 0 ? one.wide : one.deep, h = side.dx === 0 ? one.deep : one.wide;
            const x = side.dx === 0 ? sx : side.dx < 0 ? sx - w : sx + 1;
            const y = side.dx === 0 ? (side.dy < 0 ? sy - h : sy + 1) : sy;
            const step = side.dx === 0 ? { x: x + Math.floor((w - 1) / 2), y: sy } : { x: sx, y: y + Math.floor((h - 1) / 2) };
            if (!ground.street(step.x, step.y) || !fits(x, y, w, h)) continue;
            for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) taken[cy * width + cx] = row;
            count.set(one.kind, (count.get(one.kind) ?? 0) + 1);
            const home = { kind: one.kind, x, y, w, h, door: side.door, luck: rng.int(0, 99999) };
            homes.push(home);
            return home;
        }
        return null;
    };

    const streets: Array<{ x: number; y: number; out: number; turn: number }> = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (ground.street(x, y)) streets.push({ x, y, out: Math.min(1, ground.out(x, y)), turn: rng.next() });
    /* From the middle outward, and not in circles: what lies about as far out comes in any order. */
    streets.sort((a, b) => (a.out + a.turn * 0.25) - (b.out + b.turn * 0.25) || a.y - b.y || a.x - b.x);

    for (const street of streets) {
        if (homes.length >= wanted) return;
        const { out } = street;
        for (const side of rng.shuffle([...SIDES])) {
            if (homes.length >= wanted) return;
            const first = build(street.x, street.y, side, out);
            if (!first) continue;
            const long = rng.int(2, out > 0.8 ? LONGEST_OUTSIDE : LONGEST);
            /* On along the street in both directions, wall to wall or with a step between. */
            for (const way of [1, -1]) {
                let last = first;
                for (let k = 1; k < long && homes.length < wanted; k++) {
                    const step: number = rng.next() < out * 0.8 ? 1 : 0;
                    let next: Home | null = null;
                    for (const gap of [step, step + 1]) {
                        const x: number = side.dx !== 0 ? street.x : way > 0 ? last.x + last.w + gap : last.x - 3 - gap;
                        const y: number = side.dx === 0 ? street.y : way > 0 ? last.y + last.h + gap : last.y - 3 - gap;
                        next = build(x, y, side, out);
                        if (next) break;
                    }
                    if (!next) break;
                    last = next;
                }
            }
            row++;
        }
    }
};
