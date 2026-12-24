/**
 * What each figure on a map is doing: a blow, a spell or a skill it has just used; walking, if it
 * has just moved; otherwise standing idle, facing the player.
 *
 * Worked out from what the map already says rather than told step by step. A figure that is in a
 * different cell from last time has walked, and faces the way it went (`Rig.facingFor`) until a
 * moment passes with no more steps. An action is reported by the play session
 * (`usePlaySession.motions`) and plays once through, then the figure goes back to whatever it was
 * doing.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Position } from '../../room-editor/types/Room';
import { Facing, SpriteAnimationName } from '../types';
import { facingFor } from '../utils/Rig';

/** Something a figure did that has an animation of its own, and when. */
export interface FigureAction {
    kind: 'melee' | 'cast' | 'skill';
    /** When it happened, which also tells one blow from the next. */
    at: number;
}

export interface FigureState {
    animation: SpriteAnimationName;
    facing: Facing;
    /** The step it is part-way through, for the figure to slide from the cell it left. */
    step?: { dx: number; dy: number; at: number };
    /**
     * The way it last went left or right, kept through steps straight up or down: for what is
     * only ever seen side-on — a horse, a boat (`MountedFigure`). Left until it has gone either.
     */
    side: 'left' | 'right';
}

/** How long after the last step a figure stands at rest again. */
export const SETTLE_MS = 650;

/** How long each action plays: once through its animation. */
export const ACTION_MS: Record<FigureAction['kind'], number> = { melee: 1300, cast: 1700, skill: 1800 };


export const useFigureMotion = (
    figures: Array<{ id: string; position: Position }>,
    actions: Record<string, FigureAction> = {},
    /** How long each figure's actions last, where it is not the usual — a bow shot is longer. */
    lengthOf: (id: string, kind: FigureAction['kind']) => number = (_, kind) => ACTION_MS[kind]
): (id: string) => FigureState => {
    const last = useRef(new Map<string, Position>());
    const sides = useRef(new Map<string, 'left' | 'right'>());
    const [walks, setWalks] = useState<Record<string, { facing: Facing; until: number; dx: number; dy: number; at: number }>>({});
    const [, setTick] = useState(0);

    const signature = figures.map(one => `${one.id}:${one.position.x},${one.position.y}`).join('|');
    /* Before the browser paints, so a figure is never seen in its new cell before it slides there. */
    useLayoutEffect(() => {
        const now = Date.now();
        const moved: Record<string, { facing: Facing; until: number; dx: number; dy: number; at: number }> = {};
        figures.forEach(one => {
            const before = last.current.get(one.id);
            last.current.set(one.id, one.position);
            if (!before) return;
            const dx = one.position.x - before.x;
            const dy = one.position.y - before.y;
            if (dx === 0 && dy === 0) return;
            if (dx !== 0) sides.current.set(one.id, dx < 0 ? 'left' : 'right');
            moved[one.id] = { facing: facingFor(Math.sign(dx), Math.sign(dy)), until: now + SETTLE_MS, dx, dy, at: now };
        });
        if (Object.keys(moved).length > 0) setWalks(previous => ({ ...previous, ...moved }));
    }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

    /* Wake when the next walk settles or the next action ends, so the figure goes back to rest. */
    const now = Date.now();
    const ends = [
        ...Object.values(walks).map(walk => walk.until),
        ...Object.entries(actions).map(([id, action]) => action.at + lengthOf(id, action.kind))
    ].filter(end => end > now);
    const next = ends.length > 0 ? Math.min(...ends) : null;
    useEffect(() => {
        if (next === null) return;
        const wake = window.setTimeout(() => setTick(tick => tick + 1), next - Date.now() + 20);
        return () => window.clearTimeout(wake);
    }, [next]);

    return (id: string): FigureState => {
        const side = sides.current.get(id) ?? 'left';
        const action = actions[id];
        if (action && now < action.at + lengthOf(id, action.kind)) {
            return { animation: action.kind, facing: 'front', side };
        }
        const walk = walks[id];
        if (walk && now < walk.until) {
            return { animation: 'travel', facing: walk.facing, step: { dx: walk.dx, dy: walk.dy, at: walk.at }, side };
        }
        return { animation: 'idle', facing: 'front', side };
    };
};
