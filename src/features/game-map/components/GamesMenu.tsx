/**
 * The games menu: a hamburger at the left end of the map's title bar.
 *
 * It was a button on the party card, which went when the left-hand sidebar did. The
 * question it answers — *which run am I in, and how do I get to another* — is a question
 * about the whole game rather than about anybody in it, so it belongs on the bar above the
 * map, where the game's own controls are.
 *
 * The name of the run heads the menu. A party **is** a save (`party/utils/Games.ts`), so
 * the party's name is the game's name, and with more than one in storage it is worth
 * saying which one this is before offering the others.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useEscape } from '../../../shared';

interface GamesMenuProps {
    gameName: string;
    /** Open the list of saves — switch, rename, delete. */
    onOpenGames: () => void;
    /** Begin another run, leaving this one where it is. */
    onNewGame: () => void;
    /** Open the settings — see `SettingsDialog`. */
    onOpenSettings: () => void;
    /** Open the runs that have ended — see `HallOfFame`. */
    onOpenHallOfFame?: () => void;
}

export const GamesMenu: React.FC<GamesMenuProps> = ({
    gameName, onOpenGames, onNewGame, onOpenSettings, onOpenHallOfFame
}) => {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (event: MouseEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        };
        /* `pointerdown` as well: the live world keeps a press for itself, and no `mousedown` comes of it. */
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('pointerdown', onPointerDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('pointerdown', onPointerDown);
        };
    }, [open]);

    useEscape(() => setOpen(false), open);

    const choose = (action: () => void) => () => {
        setOpen(false);
        action();
    };

    return (
        <div className="games-menu" ref={rootRef}>
            <button
                type="button"
                className="hud-button games-menu-toggle"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label="Games"
                title="Switch games, begin another, or change settings"
                onClick={() => setOpen(value => !value)}
            >
                ☰
            </button>

            {open && (
                <div className="games-menu-list" role="menu" aria-label="Games">
                    <p className="games-menu-current" title="The game you are playing">
                        {gameName}
                    </p>
                    <button type="button" role="menuitem" onClick={choose(onOpenGames)}>
                        Switch games…
                    </button>
                    <button type="button" role="menuitem" onClick={choose(onNewGame)}>
                        Begin a new game
                    </button>
                    {onOpenHallOfFame && (
                        <button type="button" role="menuitem" onClick={choose(onOpenHallOfFame)}>
                            Hall of fame…
                        </button>
                    )}
                    <button type="button" role="menuitem" onClick={choose(onOpenSettings)}>
                        Settings…
                    </button>
                </div>
            )}
        </div>
    );
};
