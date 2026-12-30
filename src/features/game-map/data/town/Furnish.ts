/**
 * Beds, tables and a fire for whoever lets rooms.
 *
 * A building draws its shape from a pool it shares with others (`Families.ts`): a guesthouse is a
 * house from the outside, and so it was one on the inside too, with one bed for the people who live
 * there, or a hall with crates in it. What it *is* was decided by the settlement and not by the
 * drawing, so its furniture is made to match here, over whatever drawing it got: enough beds for
 * guests, a table with a bench to it, and a hearth.
 *
 * Nothing that stands there is taken away, and nothing is put where somebody has to pass: every
 * piece goes down only if the rest of the floor stays in one piece, and never before a door.
 */

import { Position } from '../../../room-editor/types/Room';
import { Rng } from '../../../../shared/utils/Rng';

export interface Rooms {
    /** What a cell is, by its type; nothing beyond the map. */
    kindAt: (at: Position) => string | undefined;
    /** Cells of floor that have to stay as they are: somebody stands there, or something lies there. */
    keeps: (at: Position) => boolean;
    put: (at: Position, kind: 'bed' | 'table' | 'bench' | 'hearth') => void;
}

const FLOOR = new Set(['floor', 'planks', 'rug']);
/** What one finds inside a house. Whoever walks from cell to cell of these stays within its walls. */
const INDOORS = new Set([...FLOOR, 'door', 'table', 'bed', 'hearth', 'crate', 'barrel', 'shelf', 'counter', 'chest', 'bench', 'bookshelf', 'stool', 'machine', 'potted_plant']);
const SIDES: Position[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
const MOST_CELLS = 260;

const beside = (at: Position, side: Position): Position => ({ x: at.x + side.x, y: at.y + side.y });
const key = (at: Position): string => `${at.x},${at.y}`;

/** The roles that have guests under their roof. */
export const LODGING_ROLES: ReadonlySet<string> = new Set(['host', 'innkeeper']);

/** Furnish the house in which somebody stands who lets rooms. `from`: where they stand. */
export const furnishLodging = (rooms: Rooms, from: Position, rng: Rng): void => {
    const kinds = new Map<string, string>();
    const cells: Position[] = [];
    const queue = [from];
    while (queue.length > 0 && cells.length < MOST_CELLS) {
        const at = queue.shift()!;
        const kind = rooms.kindAt(at);
        if (kinds.has(key(at)) || !kind || !INDOORS.has(kind)) continue;
        kinds.set(key(at), kind);
        cells.push(at);
        SIDES.forEach(side => queue.push(beside(at, side)));
    }
    const kindOf = (at: Position): string => kinds.get(key(at)) ?? 'wall';
    const isOpen = (at: Position): boolean => FLOOR.has(kindOf(at)) || kindOf(at) === 'door';
    const count = (kind: string): number => cells.filter(at => kindOf(at) === kind).length;

    /** Whether all of the floor and the doors can still be walked with something on this cell. */
    const passes = (closed: Position): boolean => {
        const open = cells.filter(at => isOpen(at) && key(at) !== key(closed));
        if (open.length === 0) return false;
        const seen = new Set([key(open[0])]);
        const walk = [open[0]];
        while (walk.length > 0) {
            const at = walk.pop()!;
            SIDES.map(side => beside(at, side)).forEach(next => {
                if (!isOpen(next) || key(next) === key(closed) || seen.has(key(next))) return;
                seen.add(key(next));
                walk.push(next);
            });
        }
        return seen.size === open.length;
    };
    const free = (at: Position): boolean => FLOOR.has(kindOf(at)) && !rooms.keeps(at)
        && SIDES.every(side => kindOf(beside(at, side)) !== 'door') && passes(at);
    /* (Outside of its rooms is a wall: a kind that is not there reads as one.) */
    const walls = (at: Position): number => SIDES.filter(side => kindOf(beside(at, side)) === 'wall').length;
    const put = (at: Position, kind: Parameters<Rooms['put']>[1]): void => {
        kinds.set(key(at), kind);
        rooms.put(at, kind);
    };
    const place = (kind: Parameters<Rooms['put']>[1], fits: (at: Position) => boolean, worth: (at: Position) => number = () => 0): Position | null => {
        const spots = cells.filter(at => fits(at) && free(at));
        if (spots.length === 0) return null;
        const scored = spots.map(at => ({ at, worth: worth(at) + rng.next() * 0.5 }));
        const best = scored.reduce((most, one) => (one.worth > most.worth ? one : most)).at;
        put(best, kind);
        return best;
    };
    const near = (at: Position, kind: string): boolean => SIDES.some(side => kindOf(beside(at, side)) === kind);
    const far = (at: Position, kind: string): number => cells.filter(one => kindOf(one) === kind)
        .reduce((least, one) => Math.min(least, Math.abs(one.x - at.x) + Math.abs(one.y - at.y)), 9);

    const room = cells.filter(at => FLOOR.has(kindOf(at))).length + count('bed') + count('table');
    if (count('hearth') === 0) place('hearth', at => walls(at) > 0, at => (walls(at) === 1 ? 1 : 0));
    /* Beds along the walls, corners first, and a step between them. */
    for (let beds = count('bed'); beds < Math.max(2, Math.min(7, Math.round(room / 8))); beds++) {
        if (!place('bed', at => walls(at) > 0 && !near(at, 'bed') && !near(at, 'hearth'), at => walls(at) + Math.min(3, far(at, 'table')) * 0.3)) break;
    }
    for (let tables = count('table'); tables < Math.max(1, Math.min(4, Math.round(room / 16))); tables++) {
        if (!place('table', at => !near(at, 'bed'), at => Math.min(4, far(at, 'bed')) - walls(at) * 2)) break;
    }
    /* And somewhere to sit at each of them. */
    for (let benches = count('bench'); benches < Math.max(1, Math.min(4, count('table'))); benches++) {
        if (!place('bench', at => near(at, 'table'), at => Math.min(4, far(at, 'bench')) * 0.4 + walls(at))) break;
    }
};
