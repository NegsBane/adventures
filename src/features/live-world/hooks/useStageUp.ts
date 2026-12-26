import { useEffect, useRef, useState } from 'react';
import { stage } from '../utils/Stage';

/** Every dialog the game opens over the map. While one is up, the world holds its breath. */
const DIALOGS = '.modal-overlay, [role="dialog"], [role="alertdialog"], .town-map-dialog, .story-overlay';

/** Whether a dialog is open right now: for whoever must not act behind one. */
export const dialogIsOpen = (): boolean => document.querySelector(DIALOGS) !== null;

/** Whether a dialog is open anywhere on the page, whoever opened it. */
export const useDialogOpen = (): boolean => {
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const look = () => setOpen(document.querySelector(DIALOGS) !== null);
        const watcher = new MutationObserver(look);
        watcher.observe(document.body, { childList: true, subtree: true });
        look();
        return () => watcher.disconnect();
    }, []);
    return open;
};

/**
 * Holds the world still while the player is elsewhere: in a dialog, or with the mouse let go (Esc)
 * to use what is around the picture. A click on the world goes on.
 */
export const usePause = (): { paused: boolean; released: boolean } => {
    const dialog = useDialogOpen();
    const [released, setReleased] = useState(false);
    const paused = dialog || released;
    const before = useRef(false);

    useEffect(() => stage.listen(report => {
        /* A dialog has only borrowed it: the world goes on by itself when that closes. */
        if (report.say === 'mouse') setReleased(!report.on && document.querySelector(DIALOGS) === null);
    }), []);

    useEffect(() => {
        if (before.current === paused) return;
        before.current = paused;
        stage.tell({ do: 'pause', on: paused, mouse: !paused });
        if (!paused) stage.focus();
    }, [paused]);

    /* The canvas asks for the mouse again when it is clicked; the world only has to hear of it. */
    useEffect(() => {
        if (!released || dialog) return undefined;
        const onDown = (event: PointerEvent) => {
            if ((event.target as HTMLElement | null)?.classList.contains('live-canvas')) setReleased(false);
        };
        window.addEventListener('pointerdown', onDown);
        return () => window.removeEventListener('pointerdown', onDown);
    }, [released, dialog]);

    return { paused, released };
};
