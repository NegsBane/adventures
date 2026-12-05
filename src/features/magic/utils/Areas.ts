/**
 * What ground a spell covers.
 *
 * The shape is the half of a spell that makes it a *decision*. A fireball that hits one goblin
 * is a differently coloured arrow; a fireball that covers four cells is a question about where
 * to put it — and, because the party stands on cells too, about what it will cost.
 *
 * ## Every shape is clipped by line of sight
 *
 * Not by distance alone. A blast that curls around a corner to reach something the caster
 * cannot see would be a spell that ignores walls, and the party would learn to aim through
 * them. The same supercover walk `Awareness.hasLineOfSight` uses does the clipping, so **the
 * wall that stops an arrow stops a fireball**, and there is one notion of "can this reach
 * there" in the codebase rather than two that drift.
 *
 * ## Where sight is measured from is a fact about the shape
 *
 * A `circle` is the blast *arriving somewhere* and spreading from there, so its cells are
 * judged from the cell it was aimed at. A `cone` or a `burst` comes off the caster, so theirs
 * are judged from the caster. Getting this backwards produces a fireball that spreads through
 * the wall it was thrown at, which looks like a rendering bug and is not.
 */

import { Position } from '../../room-editor/types/Room';
import { MapGrid } from '../../game-map/utils/MapGrid';
import { hasLineOfSight, SIGHT_RANGE } from '../../game-map/utils/Awareness';
import { Shape, ShapeKind } from '../types/Spell';

/** Chebyshev distance — matches how everything moves and sees here. */
const stride = (a: Position, b: Position): number =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * Where a shape's line of sight is measured from.
 *
 * Exported because the renderer wants the same answer when it previews the shape: a preview
 * drawn from a different origin than the cast resolves from would be a promise the resolver
 * does not keep.
 */
export const coverageOrigin = (shape: Shape, from: Position, at: Position): Position =>
    shape.kind === 'cone' || shape.kind === 'burst' ? from : at;

/**
 * Whether a cell falls inside a cone.
 *
 * A cone on a square grid has to be defined by *something*, and the obvious candidates are bad:
 * a triangle of hardcoded offsets only works for the four cardinal directions, and a widening
 * rectangle is a rectangle. An angle works in all eight directions with one rule — a cell is in
 * the cone when the direction to it is within 45° of the direction the caster aimed, which
 * gives a 90° spread that is recognisably a cone at every orientation.
 */
const withinCone = (from: Position, aim: Position, cell: Position): boolean => {
    const aimX = aim.x - from.x;
    const aimY = aim.y - from.y;
    const cellX = cell.x - from.x;
    const cellY = cell.y - from.y;

    const aimLength = Math.hypot(aimX, aimY);
    const cellLength = Math.hypot(cellX, cellY);

    // The caster's own cell is never in their own cone, and a cast with no direction has none.
    if (aimLength === 0 || cellLength === 0) return false;

    const cosine = (aimX * cellX + aimY * cellY) / (aimLength * cellLength);

    // cos 45° — the half-angle. Nudged down so cells exactly on the edge are included rather
    // than excluded by floating-point drift, which would make a cone flicker as it turned.
    return cosine >= 0.7071 - 1e-6;
};

/**
 * The cells a line covers.
 *
 * Walked rather than measured, because a line is the one shape whose extent depends on what is
 * in the way: it stops at the first wall. The walk is the same supercover step `hasLineOfSight`
 * uses, so a line and the sight along it agree about where the wall is.
 */
const lineCells = (from: Position, aim: Position, length: number, grid: MapGrid): Position[] => {
    const dx = Math.abs(aim.x - from.x);
    const dy = Math.abs(aim.y - from.y);
    if (dx === 0 && dy === 0) return [];

    const stepX = from.x < aim.x ? 1 : -1;
    const stepY = from.y < aim.y ? 1 : -1;

    let x = from.x;
    let y = from.y;
    let error = dx - dy;

    const cells: Position[] = [];

    for (let step = 0; step < length; step++) {
        const doubled = error * 2;
        if (doubled > -dy) { error -= dy; x += stepX; }
        if (doubled < dx) { error += dx; y += stepY; }

        // Stops *at* the wall rather than in it: the wall is not covered and nothing past it is.
        if (!grid.isWalkable({ x, y })) break;
        cells.push({ x, y });
    }

    return cells;
};

/**
 * Every cell a spell covers when cast from `from` at `at`.
 *
 * Always includes the aimed cell for a single-target spell, even if it holds a wall — refusing
 * to aim at a wall is the caster's business (`canStrike`), not the shape's, and a shape that
 * silently returned nothing would look like a spell that failed for no reason.
 */
export const cellsCovered = (
    shape: Shape,
    from: Position,
    at: Position,
    grid: MapGrid
): Position[] => {
    if (shape.kind === 'single') return [at];
    if (shape.kind === 'line') return lineCells(from, at, shape.length, grid);

    const origin = coverageOrigin(shape, from, at);
    const reach = shape.kind === 'cone' ? shape.length : shape.radius;

    /* Bounded by the reach, which is bounded by `SIGHT_RANGE` — a shape cannot outrun sight. */
    const span = Math.min(reach, SIGHT_RANGE);
    const cells: Position[] = [];

    for (let y = origin.y - span; y <= origin.y + span; y++) {
        for (let x = origin.x - span; x <= origin.x + span; x++) {
            const cell = { x, y };
            if (stride(origin, cell) > span) continue;

            /*
             * Solid rock is not covered. A blast in a room does not fill the wall, and lighting
             * the wall in the preview would make the shape unreadable at exactly the moment the
             * player is trying to read it.
             */
            if (!grid.isWalkable(cell)) continue;

            if (shape.kind === 'cone' && !withinCone(from, at, cell)) continue;

            // The origin sees its own cell; `hasLineOfSight` says so, and says no through walls.
            if (!hasLineOfSight(grid, origin, cell, span)) continue;

            cells.push(cell);
        }
    }

    return cells;
};

/**
 * Whether a payload reaches this faction.
 *
 * **Fire burns whoever is standing in it.** An area damage spell that politely avoided the
 * party would be a spell with no decision in it, and the whole point of a shape is choosing
 * where to put it — so friendly fire is real, and the preview says so before the click.
 *
 * A kindness goes only to your own. Not for balance: a blessing spreading to the goblins would
 * read as a bug, and `Mass Mending` healing the room is not a trade-off anybody would weigh.
 */
export const reaches = (kindness: boolean, friendly: boolean): boolean =>
    kindness ? friendly : true;

/**
 * Whether a caster is caught by their own spell.
 *
 * A **burst** is defined as centred on the caster — it comes off them — so it does not hurt
 * them, any more than swinging a sword cuts the arm holding it. Without this, `Thunderclap`
 * reliably damaged the person who cast it, which made a two-focus spell strictly worse than
 * doing nothing.
 *
 * Every other shape can still catch its caster, and should: a `circle` aimed at your own
 * feet is a mistake you made, and excluding you from it would turn "aim at yourself" into a
 * free safe blast. A `cone` and a `line` never include the origin cell to begin with.
 *
 * Kindness is unaffected — `Bless` and `Mass Mending` are bursts and are meant to include
 * the person casting them.
 */
export const catchesCaster = (kindness: boolean, shape: ShapeKind): boolean =>
    kindness || shape !== 'burst';
