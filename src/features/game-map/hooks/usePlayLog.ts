import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mergeLog } from '../utils/LogLines';
import type { PlayLogEntry } from './usePlaySession';

interface PlayLogOptions {
    partyId: string | null;
    /** The lines the save had. Another list each time a game is opened. */
    kept: PlayLogEntry[];
    /** What the run itself says (`useGameSession.awards`): what was given, and what happens on the road. */
    awards: PlayLogEntry[];
    /** The run that was begun in this sitting: its first map opens the log with a line of its own. */
    newRunId: string | null;
    /** Keeps the last lines with the save. */
    keep: (partyId: string, lines: PlayLogEntry[]) => void;
}

/** The same lines, as far as anybody can see: a log only ever grows at its end, or in its last line. */
const same = (a: PlayLogEntry[], b: PlayLogEntry[]): boolean =>
    a.length === b.length && a[a.length - 1]?.id === b[b.length - 1]?.id;

/**
 * The play log, held over the views that write it.
 *
 * It belongs to one run: carried from place to place within it, never into another one. That is
 * asked on the way in rather than reset by an effect, because a map view reads its first lines
 * while it is drawn, before any effect has run. A run that is opened begins with what its save kept.
 */
export const usePlayLog = ({ partyId, kept, awards, newRunId, keep }: PlayLogOptions) => {
    const [held, setHeld] = useState<{ of: PlayLogEntry[] | null; lines: PlayLogEntry[] }>({ of: null, lines: [] });
    const own = held.of === kept;
    const lines = own ? held.lines : kept;

    /** The map's log, as `PlayView.onLog` hands it over. */
    const receive = useCallback((next: PlayLogEntry[]) => setHeld({ of: kept, lines: next }), [kept]);

    const full = useMemo(() => mergeLog(lines, awards), [lines, awards]);

    const last = useRef(kept);
    useEffect(() => {
        if (!partyId || full.length === 0 || same(full, last.current) || same(full, kept)) return;
        last.current = full;
        keep(partyId, full);
    }, [partyId, full, kept, keep]);

    return {
        /** Every line, oldest first. */
        full,
        receive,
        /** What the next map view starts with; undefined for a new run, which writes its own first line. */
        initial: !own && kept.length === 0 && newRunId !== null && newRunId === partyId ? undefined : lines,
        /** Whether that is what the save kept: the party has not come to the place just now, it was there. */
        resumed: !own && kept.length > 0
    };
};
