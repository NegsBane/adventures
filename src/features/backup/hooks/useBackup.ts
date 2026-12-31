/**
 * The way through a backup, there and back: what the dialog shows, and what its buttons do.
 *
 * Kept here rather than in the dialog, because the page under it may change while it is open: a game
 * read again from storage takes the whole screen for a moment, and the dialog with it.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { BackupError } from '../utils/Format';
import { BackupFile, backUpEverything, backUpGame, saveToDisk } from '../utils/Export';
import { bringBack, Choice, openBackup, Opened } from '../utils/Import';

export type Step =
    /** Both ways, side by side. */
    | { at: 'start' }
    /** Something is being done: said in `doing`. */
    | { at: 'busy'; doing: string }
    /** What is in the file, and what to do with it. */
    | { at: 'look'; opened: Opened }
    /** Asked once more, before everything here goes. */
    | { at: 'sure'; opened: Opened }
    /** Brought back: these games, by id. */
    | { at: 'done'; partyIds: string[]; all: boolean };

interface BackupWays {
    /** The game that is open, if one is. */
    currentPartyId: string | null;
    flushSession: () => Promise<void>;
    forgetUnsaved: () => void;
    gamesChanged: (running: boolean) => Promise<void>;
    /** Start the game over, from what is stored now. The page loaded again, but for the tests. */
    startOver?: () => void;
}

export interface BackupFlow {
    isOpen: boolean;
    open: () => void;
    close: () => void;
    step: Step;
    /** What came of the last thing that was asked for, good or bad. */
    note: { text: string; bad: boolean } | null;
    back: () => void;
    saveAll: () => void;
    saveGame: (partyId: string) => void;
    read: (file: File) => void;
    bring: (opened: Opened, choices: Record<string, Choice>) => void;
    askReplaceAll: (opened: Opened) => void;
    replaceAll: (opened: Opened) => void;
}

/** Over the start that follows a full restore, so that it can say what came back. */
const RESTORED = 'adventures.restored';
/** `GameMap.TITLE_LEFT`: after a full restore the game begins on its title page, as on a new computer. */
const TITLE_LEFT = 'adventures.title.left';

const restoredBefore = (): string[] | null => {
    try {
        const said: unknown = JSON.parse(window.sessionStorage.getItem(RESTORED) ?? 'null');
        window.sessionStorage.removeItem(RESTORED);
        return Array.isArray(said) ? said.filter((one): one is string => typeof one === 'string') : null;
    } catch {
        return null;
    }
};

const inWords = (error: unknown): string => {
    if (error instanceof BackupError) return error.message;
    console.error('A backup went wrong:', error);
    return 'That did not work, and nothing here was changed. The browser’s console says more.';
};

const START: Step = { at: 'start' };

export const useBackup = ({ currentPartyId, flushSession, forgetUnsaved, gamesChanged, startOver }: BackupWays): BackupFlow => {
    const [isOpen, setOpen] = useState(false);
    const [step, setStep] = useState<Step>(START);
    const [note, setNote] = useState<BackupFlow['note']>(null);
    /* One thing at a time: a second press while the first is at work does nothing. */
    const busy = useRef(false);

    /* After the start and not while drawing, which React may do twice: the note is read only once. */
    useEffect(() => {
        const partyIds = restoredBefore();
        if (!partyIds) return;
        setStep({ at: 'done', partyIds, all: true });
        setOpen(true);
    }, []);

    /** Does one thing, and goes to `after` when it fails. */
    const run = useCallback((doing: string, after: Step, work: () => Promise<void>) => {
        if (busy.current) return;
        busy.current = true;
        setNote(null);
        setStep({ at: 'busy', doing });
        void work()
            .catch(error => {
                setStep(after);
                setNote({ text: inWords(error), bad: true });
            })
            .finally(() => { busy.current = false; });
    }, []);

    const save = useCallback((make: () => Promise<BackupFile>) => {
        const after = step.at === 'busy' ? START : step;
        run('Making the backup…', after, async () => {
            await flushSession();
            const file = await make();
            saveToDisk(file);
            setStep(after);
            setNote({ text: file.said, bad: false });
        });
    }, [step, run, flushSession]);

    const bring = useCallback((opened: Opened, choices: Record<string, Choice>) => {
        run('Bringing it back…', { at: 'look', opened }, async () => {
            await flushSession();
            const { change, games } = await bringBack(opened, choices);
            const replacedRunning = currentPartyId !== null && choices[currentPartyId] === 'replace';
            if (replacedRunning) forgetUnsaved();
            /* What the running game has read may be old now: who can be set out as, and what the runs have made. */
            await gamesChanged(currentPartyId === null || replacedRunning || change.put.items.length > 0
                || change.put.characters.some(one => one.partyId === undefined && one.controlType !== 'monster'));
            setStep({ at: 'done', partyIds: games.map(one => one.partyId), all: false });
        });
    }, [run, flushSession, forgetUnsaved, gamesChanged, currentPartyId]);

    const replaceAll = useCallback((opened: Opened) => {
        run('Bringing it all back…', { at: 'sure', opened }, async () => {
            await flushSession();
            const { games } = await bringBack(opened, 'everything');
            /* Everything on the screen is of a game that is gone, its settings too: begin again. */
            forgetUnsaved();
            try {
                window.sessionStorage.setItem(RESTORED, JSON.stringify(games.map(one => one.partyId)));
                window.sessionStorage.removeItem(TITLE_LEFT);
            } catch {
                /* Then it is not said what came back, and that is all. */
            }
            (startOver ?? (() => window.location.reload()))();
        });
    }, [run, flushSession, forgetUnsaved, startOver]);

    return {
        isOpen, step, note,
        open: useCallback(() => {
            if (!busy.current) { setStep(START); setNote(null); }
            setOpen(true);
        }, []),
        /* Not in the middle of a write: it cannot be stopped, and it would end unseen. */
        close: useCallback(() => { if (!busy.current) { setOpen(false); setStep(START); setNote(null); } }, []),
        back: useCallback(() => { setStep(START); setNote(null); }, []),
        saveAll: useCallback(() => save(backUpEverything), [save]),
        saveGame: useCallback((partyId: string) => save(() => backUpGame(partyId)), [save]),
        read: useCallback((file: File) => run('Reading the file…', START, async () => {
            await flushSession();
            setStep({ at: 'look', opened: await openBackup(file) });
        }), [run, flushSession]),
        bring,
        askReplaceAll: useCallback((opened: Opened) => { setNote(null); setStep({ at: 'sure', opened }); }, []),
        replaceAll
    };
};
