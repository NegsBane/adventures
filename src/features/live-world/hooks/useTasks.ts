import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Things that happened, dealt with one at a time, each after the game has taken in the one before.
 *
 * The engine can say in one breath that two goblins fell and the leader stepped onto a stair. Each
 * of these changes the saved session, and a change made from a render that has not yet seen the
 * last one would undo it. So each waits for the render that follows the one before it.
 */
export const useTasks = <Task>(handle: (task: Task) => void): ((task: Task) => void) => {
    const waiting = useRef<Task[]>([]);
    const [, again] = useState(0);

    // eslint-disable-next-line react-hooks/exhaustive-deps -- after every render, one task each
    useEffect(() => {
        if (waiting.current.length === 0) return;
        const next = waiting.current.shift()!;
        handle(next);
        again(count => count + 1);
    });

    return useCallback((task: Task) => {
        waiting.current.push(task);
        again(count => count + 1);
    }, []);
};
