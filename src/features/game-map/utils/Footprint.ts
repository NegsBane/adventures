/**
 * How much of the map a creature covers.
 *
 * Everything on a map stood on exactly one cell until the Gargantuan size: a creature so big it
 * covers four, two by two. `MapEntity.span` says so — absent is one, the way every saved entity
 * already is — and `MapEntity.position` stays the one cell it has always been, now the
 * **top-left** of the square. So a creature still has one position to move, to save and to glide
 * from, and everything that asks *who is on this cell* asks here instead of comparing positions.
 *
 * ## What follows from four cells
 *
 * - **It blocks all four.** `MapGrid.entityAt` answers for any cell of the square, so nobody
 *   walks through its haunch and a click on any part of it is a click on it.
 * - **It needs all four to stand.** `MapGrid.isEnterable`, asked on behalf of a creature this
 *   big, checks the whole square — and refuses a doorway, a stair or a way out in any of it.
 *   A corridor one cell wide therefore cannot hold it, and neither can a door: a gargantuan
 *   creature cannot leave the lair it was put in, which is what the lair's size is for.
 * - **It is near you if any of it is.** Distances to it are taken from its nearest cell
 *   (`nearestCellOf`, `gapBetween`), so a blow at its flank lands and its reach is measured from
 *   its edge rather than its corner.
 */

import { Position } from '../../room-editor/types/Room';

/** Two cells a side: the Gargantuan size. */
export const GARGANTUAN_SPAN = 2;

/** How far a gargantuan creature reaches with its own body: a cell further than anyone else. */
export const GARGANTUAN_REACH = 2;

interface Spanned { position: Position; span?: number }

/** Cells a side: one for nearly everything. */
export const spanOf = (entity: { span?: number }): number => Math.max(1, Math.floor(entity.span ?? 1));

/** The cells a creature covers if it stands with its top-left at `at`. */
export const squareAt = (at: Position, span: number): Position[] => {
    const cells: Position[] = [];
    for (let dy = 0; dy < span; dy++) {
        for (let dx = 0; dx < span; dx++) cells.push({ x: at.x + dx, y: at.y + dy });
    }
    return cells;
};

/** Every cell a creature covers. */
export const footprintOf = (entity: Spanned): Position[] => squareAt(entity.position, spanOf(entity));

/** Whether a creature covers this cell. */
export const occupies = (entity: Spanned, at: Position): boolean => {
    const span = spanOf(entity);
    return at.x >= entity.position.x && at.x < entity.position.x + span
        && at.y >= entity.position.y && at.y < entity.position.y + span;
};

/** The cell of a creature nearest to `from`: where a blow aimed at it from there would land. */
export const nearestCellOf = (entity: Spanned, from: Position): Position => {
    const span = spanOf(entity);
    return {
        x: Math.min(entity.position.x + span - 1, Math.max(entity.position.x, from.x)),
        y: Math.min(entity.position.y + span - 1, Math.max(entity.position.y, from.y))
    };
};

/** How many steps lie between two creatures, edge to edge (Chebyshev, as everything moves). */
export const gapBetween = (a: Spanned, b: Spanned): number => {
    const near = nearestCellOf(a, b.position);
    const far = nearestCellOf(b, near);
    const back = nearestCellOf(a, far);
    return Math.max(Math.abs(back.x - far.x), Math.abs(back.y - far.y));
};

/**
 * Each creature once, however many of its cells something covered.
 *
 * A burst over a gargantuan covers up to four of its cells, and asking the grid about each of
 * them names it four times — four helpings of fire for one creature. Every area effect
 * resolves through this.
 */
export const distinctEntities = <T extends { id: string }>(entities: T[]): T[] =>
    entities.filter((one, at, all) => all.findIndex(other => other.id === one.id) === at);
