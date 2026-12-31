import { Dispatch, SetStateAction, useCallback, useState } from 'react';

/**
 * State that belongs to one game, and is gone with it.
 *
 * Plain state outlives the game it was made in, because the screen stays when another game is opened:
 * those who had killed one character stood around the next one on their first steps, and killed them too.
 * What was set under another `owner` reads as `first`, from the very first drawing on.
 *
 * `first` has to be the same value each time: a constant, not a new list.
 */
export const useStateOf = <T>(owner: string | null, first: T): [T, Dispatch<SetStateAction<T>>] => {
    const [held, setHeld] = useState<{ owner: string | null; value: T }>({ owner, value: first });
    const set = useCallback<Dispatch<SetStateAction<T>>>(action => setHeld(before => {
        const now = before.owner === owner ? before.value : first;
        return { owner, value: typeof action === 'function' ? (action as (value: T) => T)(now) : action };
    }), [owner, first]);
    return [held.owner === owner ? held.value : first, set];
};
