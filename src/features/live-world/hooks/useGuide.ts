import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { Position } from '../../room-editor/types/Room';
import { endWay, showWay, Way, wayNow, wayOrder, watchWay } from '../utils/Guide';
import { stage } from '../utils/Stage';

/**
 * Leading the way, for whoever has something to lead to (`utils/Guide.ts`): one way at a time.
 *
 * `by` names who asks (`'job'`, `'town'`). `ground` is where the way is: `OPEN_COUNTRY`, or the
 * id of the map, with `to` in that map's own cells. To a cell on another map of the same town:
 * `legTo`. In the flat game nothing is led, and nothing breaks.
 */
export const useGuide = (by: string, ground: string | null): {
    /** The way that is shown now, whoever asked for it. */
    way: Way | null;
    /** Whether it is the one asked for here. */
    leading: boolean;
    lead: (to: Position, label: string, inside?: boolean) => void;
    /** Ends it, if it is the one asked for here. */
    stop: () => void;
} => {
    const way = useSyncExternalStore(watchWay, wayNow);
    const lead = useCallback((to: Position, label: string, inside?: boolean) => {
        if (ground !== null) showWay({ ground, to: { x: to.x, y: to.y }, label, by, inside });
    }, [by, ground]);
    const stop = useCallback(() => endWay(by), [by]);
    return { way, leading: way?.by === by, lead, stop };
};

/**
 * The other half: a view of the live world shows the way that belongs to its ground.
 *
 * Told again for each new stage, which knows nothing of the one before. The stage says when the
 * leader has got there, and has ended it by itself then.
 */
export const useGuideOnStage = (ground: string, standing: boolean, at: (to: Position) => [number, number]): void => {
    const way = useSyncExternalStore(watchWay, wayNow);
    const here = standing && way?.ground === ground ? way : null;
    const where = useRef(at);
    where.current = at;
    const shown = useRef<Way | null>(null);

    /* A new stage has no way on it, whatever was shown on the last one. */
    useEffect(() => { if (!standing) shown.current = null; }, [standing]);

    useEffect(() => {
        if (here === shown.current) return;
        shown.current = here;
        stage.tell(wayOrder(here, where.current));
    }, [here]);

    useEffect(() => stage.listen(report => {
        if (report.say !== 'guided' || !shown.current) return;
        const by = shown.current.by;
        shown.current = null;
        endWay(by);
    }), []);

    /* Out of the picture: the next view begins without one. */
    useEffect(() => () => {
        if (shown.current) stage.tell(wayOrder(null, where.current));
        shown.current = null;
    }, []);
};
