import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Work that takes a moment, and is always finished.
 *
 * Closing the sheet used to stop it without a word, two seconds before the dish was done. Whoever
 * goes away now — another tab, another bench, the sheet closed — gets what was begun at once:
 * the wait is only there to be watched, and there is nobody left to watch it. Finished then and
 * not later, because the packs are known now, and two seconds on they may be others.
 *
 * `finish` is told whether anybody still sees the bench.
 */
export const useWorkInHand = <T>(ms: number): {
    inHand: T | null;
    begin: (what: T, finish: (seen: boolean) => void) => void;
} => {
    const [inHand, setInHand] = useState<T | null>(null);
    const pending = useRef<{ timer: ReturnType<typeof setTimeout>; finish: (seen: boolean) => void } | null>(null);

    useEffect(() => () => {
        const left = pending.current;
        pending.current = null;
        if (!left) return;
        clearTimeout(left.timer);
        left.finish(false);
    }, []);

    const begin = useCallback((what: T, finish: (seen: boolean) => void) => {
        if (pending.current) return;
        setInHand(what);
        pending.current = {
            finish,
            timer: setTimeout(() => {
                pending.current = null;
                finish(true);
                setInHand(null);
            }, ms)
        };
    }, [ms]);

    return { inHand, begin };
};
