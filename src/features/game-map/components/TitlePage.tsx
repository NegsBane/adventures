/**
 * The first page: the game's name, one of the prologue's pictures, and the ways in.
 *
 * It was a white page with one button, and whoever had a game was in the middle of it at once. It is
 * drawn like the prologue (`StoryOverlay.css`): dark in either theme, with the same picture the
 * story ends on, so that the first thing a player sees and the first thing they read are one piece.
 */

import React, { useEffect, useRef } from 'react';
import { SavedGame } from '../../party/utils/Games';
import { APP_VERSION } from '../../../shared/config/version';
import './TitlePage.css';

interface TitlePageProps {
    /** The game that would go on, when there is one that can. */
    game: SavedGame | null;
    onContinue: () => void;
    onNewGame: () => void;
    /** The list of games; absent while there is none. */
    onOpenGames?: () => void;
    onOpenHallOfFame?: () => void;
    onOpenSettings: () => void;
    /** Backups: here even before there is a game, since on a new computer this is where the old ones come in. */
    onOpenBackup?: () => void;
    onOpenHelp?: () => void;
}

/** The picture under everything that comes before a game. */
export const TitleGround: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
    <div className={`title-page ${className}`}>
        <img className="title-picture" src="story/title.webp" alt="" decoding="async" />
        {children}
    </div>
);

export const TitlePage: React.FC<TitlePageProps> = ({
    game, onContinue, onNewGame, onOpenGames, onOpenHallOfFame, onOpenSettings, onOpenBackup, onOpenHelp
}) => {
    const first = useRef<HTMLButtonElement>(null);
    /* Enter goes on, without a reach for the mouse. */
    useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);

    return (
        <TitleGround>
            <main className="title-words">
                <header>
                    <h1>Adventures</h1>
                    <p className="title-line">You wake in a world that is not yours, with a promise you have not finished keeping.</p>
                </header>
                <nav className="title-ways" aria-label="Begin">
                    {game && (
                        <button type="button" className="title-way first" ref={first} onClick={onContinue}>
                            <strong>Continue</strong>
                            <span>{[game.party.name, game.day > 0 && `day ${game.day}`, game.where].filter(Boolean).join(' · ')}</span>
                        </button>
                    )}
                    <button type="button" className={`title-way${game ? '' : ' first'}`} ref={game ? undefined : first} onClick={onNewGame}>
                        <strong>New game</strong>
                        {!game && <span>Make somebody, and set out</span>}
                    </button>
                    <div className="title-more">
                        {onOpenGames && <button type="button" onClick={onOpenGames}>Games</button>}
                        {onOpenHallOfFame && <button type="button" onClick={onOpenHallOfFame}>Hall of fame</button>}
                        <button type="button" onClick={onOpenSettings}>Settings</button>
                        {onOpenBackup && <button type="button" onClick={onOpenBackup}>{game ? 'Back up / Restore' : 'Restore a backup'}</button>}
                        {onOpenHelp && <button type="button" onClick={onOpenHelp}>Help</button>}
                    </div>
                </nav>
                <footer>v{APP_VERSION}</footer>
            </main>
        </TitleGround>
    );
};
