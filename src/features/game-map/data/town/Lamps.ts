/**
 * The lamps a town lights at night.
 *
 * Asked for with the day and night: *"towns should have light sources, such as street lamps,
 * along roads and just outside and in a building."* So three kinds, one for each of those:
 *
 * - a **post** beside the street, every few cells along the lanes;
 * - a **lantern** on the doorstep of every building, by its door;
 * - a **lamp** inside every building that has no hearth. A hearth is a light already
 *   (`Light.lampsOn`), and a lamp beside the fire would be a second answer to one question.
 *
 * ## Written on the cell, and nothing else changes
 *
 * A lamp is `properties.lamp` on a cell that was already there. Not a cell type, because a
 * lamp post on the verge is still verge, and not a marker, because a marker is something the
 * party can use and these are only light. So a lamp never changes what can be walked on or
 * done anywhere, which is the same structural promise the road pass makes — and it means the
 * pass can run last over a finished town without breaking anything that was checked before it.
 *
 * Pure in the cells it is handed, like the rest of the generator: the same town has its lamps
 * in the same places on every visit (ADR-005), so a save written before lamps existed simply
 * finds them there, because its streets are rebuilt from the seed anyway.
 */

import { Position, RoomCell } from '../../../room-editor/types/Room';
import { RoadPlot } from './Roads';

/** The three kinds of lamp. How far each one throws its light is in `Light.LAMP_REACH`. */
export type LampKind = 'post' | 'lantern' | 'lamp';

/**
 * How far apart the street lamps stand, in cells.
 *
 * Six, against a post's reach of three: the pools touch along a straight lane and leave a
 * stretch of dark between them wherever the street bends. A town lit end to end would be a
 * town with no night in it, which is the thing being added.
 */
export const LAMP_SPACING = 6;

const STEPS: Position[] = [
    { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }
];

const inside = (plot: RoadPlot, at: Position): boolean =>
    at.x >= plot.x && at.x < plot.x + plot.width && at.y >= plot.y && at.y < plot.y + plot.height;

/** Nothing on it already: no marker, and no lamp. */
const free = (cell: RoomCell | undefined): cell is RoomCell =>
    cell !== undefined && cell.walkable && !cell.placementType && cell.properties?.lamp === undefined;

const hang = (cells: RoomCell[][], at: Position, kind: LampKind): void => {
    const cell = cells[at.y]?.[at.x];
    if (!cell) return;
    cells[at.y][at.x] = { ...cell, properties: { ...cell.properties, lamp: kind } };
};

/**
 * Light the town: a lamp in and outside each building, and posts along the streets.
 *
 * Mutates `cells`, as every other pass of the generator does.
 */
export const lightStreets = (options: { cells: RoomCell[][]; buildings: RoadPlot[] }): void => {
    const { cells, buildings } = options;
    const lit: Position[] = [];

    buildings.forEach(plot => {
        /*
         * A lantern outside each door.
         *
         * On the doorstep rather than the door, which is walked through and drawn as a door —
         * and it is the doorstep a lantern by a door actually lights.
         */
        for (let y = plot.y; y < plot.y + plot.height; y++) {
            for (let x = plot.x; x < plot.x + plot.width; x++) {
                if (cells[y]?.[x]?.type !== 'door') continue;

                const step = STEPS
                    .map(one => ({ x: x + one.x, y: y + one.y }))
                    .find(next => !inside(plot, next) && free(cells[next.y]?.[next.x]));
                if (!step) continue;

                hang(cells, step, 'lantern');
                lit.push(step);
            }
        }

        /*
         * And one lamp within, nearest the middle of the room, unless there is a fire.
         *
         * Not on a doorway, so it is never the cell a door opens onto — that is where the
         * party stands to come in, and a lamp there would be drawn under their feet.
         */
        const cellsWithin: Position[] = [];
        let hearth = false;
        for (let y = plot.y; y < plot.y + plot.height; y++) {
            for (let x = plot.x; x < plot.x + plot.width; x++) {
                const cell = cells[y]?.[x];
                if (cell?.type === 'hearth') hearth = true;
                if (cell?.type === 'door' || cell?.type === 'path') continue;
                if (STEPS.some(one => cells[y + one.y]?.[x + one.x]?.type === 'door')) continue;
                if (free(cell)) cellsWithin.push({ x, y });
            }
        }
        if (hearth || cellsWithin.length === 0) return;

        const middle = { x: plot.x + (plot.width - 1) / 2, y: plot.y + (plot.height - 1) / 2 };
        const spot = cellsWithin.reduce((best, at) =>
            Math.abs(at.x - middle.x) + Math.abs(at.y - middle.y)
                < Math.abs(best.x - middle.x) + Math.abs(best.y - middle.y) ? at : best);
        hang(cells, spot, 'lamp');
    });

    /*
     * Posts along the streets, in reading order, each at least `LAMP_SPACING` from every
     * other post and every door lantern.
     *
     * In reading order rather than drawn at random: the result is the same for the same town
     * without needing a stream of its own, and the spacing rule does the spreading.
     */
    const spaced = (at: Position): boolean => lit.every(other =>
        Math.max(Math.abs(other.x - at.x), Math.abs(other.y - at.y)) >= LAMP_SPACING);

    cells.forEach((row, y) => row.forEach((cell, x) => {
        if (cell.type !== 'path' || !free(cell)) return;
        const at = { x, y };
        if (!spaced(at)) return;
        hang(cells, at, 'post');
        lit.push(at);
    }));
};

/** The lamp on a cell, if it has one. */
export const lampOf = (cell: RoomCell | undefined): LampKind | undefined => {
    const lamp = cell?.properties?.lamp;
    return lamp === 'post' || lamp === 'lantern' || lamp === 'lamp' ? lamp : undefined;
};
