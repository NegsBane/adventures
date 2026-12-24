import { useCallback, useState } from 'react';

/**
 * A small piece of interface state that survives being unmounted.
 *
 * For preferences about how the game is *shown* rather than about the run: which section is
 * collapsed, which tab was open. The distinction matters — everything belonging to a save goes
 * through `EntityStore` and its IndexedDB store, and putting a collapsed panel in there would
 * make a cosmetic choice part of the run, portable to another machine and restorable from a
 * backup. It is neither of those things.
 *
 * ## Why not `useState`
 *
 * The sidebar renders only its active tab, so a panel is unmounted the moment the player looks
 * at anything else. Plain state resets on every visit, which for a collapsed list means it is
 * collapsed exactly until you need it and open again the next time you come back — worse than
 * not offering it.
 *
 * ## Failing quietly is deliberate
 *
 * Storage can be unavailable (private browsing, a full quota, a browser that has been told to
 * refuse). None of those should cost the player the feature, so a read that fails returns the
 * fallback and a write that fails is dropped. The worst case is the old behaviour.
 */
export const useRemembered = <T>(key: string, fallback: T): [T, (value: T) => void] => {
    const [value, setValue] = useState<T>(() => {
        try {
            const stored = window.localStorage.getItem(key);
            return stored === null ? fallback : (JSON.parse(stored) as T);
        } catch {
            return fallback;
        }
    });

    const remember = useCallback((next: T) => {
        setValue(next);
        try {
            window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
            // A preference that cannot be saved is still a preference for this session.
        }
    }, [key]);

    return [value, remember];
};
