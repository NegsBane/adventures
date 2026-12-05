/**
 * Moving things a cell at a time without jumping: the camera over the map, and the figures on it.
 *
 * ## The world, and a camera over it
 *
 * The map draws only the window of cells on screen, and the window moves a cell each time the
 * party steps. Snapping it read as a pause after every step. Sliding the grid back by hand, and
 * sliding each figure out of the cell it left, fought each other on quick steps — the figures
 * restarted their slide every step while the grid carried on — and shook.
 *
 * So the map is placed as part of a larger *world*: the grid sits at its window's place in it
 * (`place`), and the world is moved the other way (`world`) so the window lands on screen. The two
 * cancel when nothing moves. When the window moves a cell, the grid's place jumps and the world's
 * offset follows with a CSS transition, so the ground glides. Figures sit in the same world at
 * their own cells and glide there the same way — the one the camera follows moves exactly as the
 * camera does and holds still in the middle, and a step taken mid-glide just retargets it.
 *
 * ## When to glide
 *
 * A move of up to three cells glides, a step's length a cell; a bigger one — arriving on a map, a
 * portal — is not, because a glide across half a map is a lurch, not a walk. The choice is made in
 * the same render as the move, so the first step from rest glides as well as the rest.
 */

import { useEffect, useRef } from 'react';
import { Position } from '../../room-editor/types/Room';

/** How far, in cells, something can move in one go and still glide. */
const MOST = 3;

const stillPlease = (): boolean =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * For each thing that moves, the CSS `transition` duration (ms) its latest move should take: a
 * step's length per cell, or 0 to snap. Held between renders, so a render mid-glide keeps it going.
 */
export const useGlides = (
    things: Array<{ id: string; at: Position }>,
    stepMs: number,
    tile: number
): Map<string, number> => {
    const seen = useRef(new Map<string, { at: Position; ms: number; tile: number }>());
    const glides = new Map<string, number>();
    things.forEach(({ id, at }) => {
        const before = seen.current.get(id);
        if (!before || before.tile !== tile || stillPlease()) {
            glides.set(id, 0);
            return;
        }
        const cells = Math.max(Math.abs(at.x - before.at.x), Math.abs(at.y - before.at.y));
        glides.set(id, cells === 0 ? before.ms : cells <= MOST ? stepMs * cells : 0);
    });

    useEffect(() => {
        const next = new Map<string, { at: Position; ms: number; tile: number }>();
        things.forEach(({ id, at }) => next.set(id, { at, ms: glides.get(id) ?? 0, tile }));
        seen.current = next;
    });

    return glides;
};

/**
 * The camera: where the grid sits in the world, and how the world is moved so the grid's window is
 * on screen — gliding when the window moves a little. `origin` is the window's top-left cell.
 */
export const useCamera = (origin: Position | null, tile: number, stepMs: number): {
    world: React.CSSProperties;
    place: React.CSSProperties;
} => {
    const at = origin ?? { x: 0, y: 0 };
    const ms = useGlides([{ id: 'camera', at }], stepMs, tile).get('camera') ?? 0;
    return {
        world: {
            transform: `translate(${-at.x * tile}px, ${-at.y * tile}px)`,
            transition: ms > 0 ? `transform ${ms}ms linear` : 'none'
        },
        place: { left: at.x * tile, top: at.y * tile }
    };
};
