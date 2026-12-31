/**
 * A town that stands close: the third layout (`CityGeneration.TOWN_LAYOUT`).
 *
 * The plot stream gives each building some six hundred cells of ground, and three quarters of a
 * large town was bare grass: seventy-five meters from one shop to the next. What is built there is
 * right, and so is the order it was built in; it only stands too far apart. So nothing about the
 * stream changes. Each of its sites keeps its size, its ring and its number, and with them
 * everything that is decided from those, which is what the town has in it; and then it is drawn in
 * toward the middle.
 *
 * ## The same town, however large it gets
 *
 * A site is drawn in by a fixed share of its way, and stops at the nearest ground that the sites
 * **before** it have left. It knows nothing of those that come after, and nothing of how many people
 * live there: so a town still contains the village it was (`PlotStream`), house for house.
 */

import { CellType, Position, RoomCell } from '../../../room-editor/types/Room';
import { PlotSite, STRETCH_X, STRETCH_Y } from './PlotStream';

/** How much of its way from the middle a site keeps: more of it farther out, where gardens are. */
const KEEPS_NEAR = 0.42;
const KEEPS_FAR = 0.54;
/** So many cells from the middle a site counts as far out. */
const FAR_OUT = 90;
/** Open ground between two sites: two lanes' width in the old town, and one more outside. */
const gapFor = (ring: number): number => (ring <= 2 ? 2 : 3);

/** Every step around a point, the nearest first: a site that finds its ground taken goes to the next that is free. */
const STEPS: Position[] = (() => {
    const steps: Position[] = [];
    for (let y = -40; y <= 40; y++) for (let x = -48; x <= 48; x++) steps.push({ x, y });
    const far = (at: Position): number => (at.x / STRETCH_X) ** 2 + (at.y / STRETCH_Y) ** 2;
    return steps.sort((a, b) => far(a) - far(b) || a.y - b.y || a.x - b.x);
})();

const crowds = (a: PlotSite, b: PlotSite): boolean => {
    const gap = Math.max(gapFor(a.ring), gapFor(b.ring));
    return a.x - gap < b.x + b.width && a.x + a.width + gap > b.x
        && a.y - gap < b.y + b.height && a.y + a.height + gap > b.y;
};

/** The sites of a town, drawn in toward its middle. The same ones in the same order, and each as large as it was. */
export const drawnTogether = (sites: PlotSite[]): PlotSite[] => {
    const placed: PlotSite[] = [];
    sites.forEach((site, nth) => {
        /* The first is the square, and the middle of the town stays where it is. */
        if (nth === 0) { placed.push(site); return; }
        const middle = { x: site.x + site.width / 2, y: site.y + site.height / 2 };
        const out = Math.min(1, Math.hypot(middle.x / STRETCH_X, middle.y / STRETCH_Y) / FAR_OUT);
        const keeps = KEEPS_NEAR + (KEEPS_FAR - KEEPS_NEAR) * out;
        const wish = { x: Math.round(middle.x * keeps - site.width / 2), y: Math.round(middle.y * keeps - site.height / 2) };
        for (const step of STEPS) {
            const here = { ...site, x: wish.x + step.x, y: wish.y + step.y };
            if (placed.some(other => crowds(here, other))) continue;
            placed.push(here);
            return;
        }
        placed.push(site);
    });
    return placed;
};

/* ---- Lanes ---------------------------------------------------------------- */

/** No open ground is farther from a street than this: a house and the garden behind it, and then the next lane. */
const REACH = 5;
/** The other end of a lane comes out so far from the first one, or it is no way through. */
const APART = 14;
/** A bound on how many lanes one map gets. */
const MOST_LANES = 60;

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Lanes through the ground that the streets have left alone.
 *
 * The streets are a tree (`Roads.ts`): the shortest that joins every door. Between its branches lay
 * whole meadows that no way led to, and so no house could stand there. Here the ground farthest from
 * any street gets a lane to the nearest one, and on from there to another street on its far side,
 * again and again until none is far from one. Lanes that lead through make blocks of a town's ground,
 * and a second way around to most doors.
 *
 * As the streets do, it paves only verge that has nothing on it, so no cell changes whether it can be
 * walked on.
 */
export const openLanes = (cells: RoomCell[][], verge: CellType): void => {
    const height = cells.length, width = cells[0]?.length ?? 0;
    const open = (i: number): boolean => {
        const cell = cells[Math.floor(i / width)][i % width];
        return cell.type === verge && cell.placementType === undefined && cell.walkable;
    };
    const paved = (i: number): boolean => cells[Math.floor(i / width)][i % width].type === 'path';
    const lay = (i: number): void => { cells[Math.floor(i / width)][i % width] = { type: 'path', walkable: true }; };
    /** How far each cell is from the `from`, over open ground, and the step back. */
    const spread = (from: number[], enter: (i: number) => boolean): { far: Int32Array; back: Int32Array; order: number[] } => {
        const far = new Int32Array(width * height).fill(-1), back = new Int32Array(width * height).fill(-1);
        const order = [...from];
        from.forEach(i => { far[i] = 0; });
        for (let k = 0; k < order.length; k++) {
            const x = order[k] % width, y = Math.floor(order[k] / width);
            SIDES.forEach(([dx, dy]) => {
                const nx = x + dx, ny = y + dy, next = ny * width + nx;
                if (nx < 0 || ny < 0 || nx >= width || ny >= height || far[next] >= 0 || !enter(next)) return;
                far[next] = far[order[k]] + 1;
                back[next] = order[k];
                order.push(next);
            });
        }
        return { far, back, order };
    };

    for (let lane = 0; lane < MOST_LANES; lane++) {
        const streets: number[] = [];
        for (let i = 0; i < width * height; i++) if (paved(i)) streets.push(i);
        if (streets.length === 0) return;
        const { far, back, order } = spread(streets, open);
        const start = order[order.length - 1];
        if (far[start] <= REACH) return;

        const first: number[] = [];
        for (let i = start; i >= 0 && !paved(i); i = back[i]) first.push(i);
        const end = back[first[first.length - 1]];
        /* On from there, away from where it came from, to the nearest street that is another one. */
        const mine = new Set(first);
        const beside = (i: number): boolean => [...SIDES.map(([dx, dy]) => i + dx + dy * width)].some(one => mine.has(one) && one !== start);
        const other = spread([start], i => paved(i) || (open(i) && !mine.has(i) && !beside(i)));
        const out = other.order.find(i => paved(i)
            && Math.abs(i % width - end % width) + Math.abs(Math.floor(i / width) - Math.floor(end / width)) >= APART);
        first.forEach(lay);
        /* (Along streets on the way there it is that street.) */
        if (out !== undefined && other.far[out] <= Math.max(APART, far[start]) * 3) for (let i = out; i >= 0; i = other.back[i]) if (!paved(i)) lay(i);
    }
};
