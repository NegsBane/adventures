import { useRef } from 'react';
import { Position } from '../../room-editor/types/Room';
import { Steady, steadied } from '../utils/Places';

/**
 * Something that is worked out for the tile under the party, as the live world shows it: it does
 * not change back and forth at every step along a border (`Places.steadied`).
 */
export const useSteady = <T>(value: T, at: Position, day: number): T => {
    const seen = useRef<Steady<T> | null>(null);
    seen.current = steadied(seen.current, value, at, day);
    return seen.current.shown;
};
