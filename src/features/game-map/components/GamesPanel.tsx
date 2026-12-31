/**
 * The saves, as a list you can move between.
 *
 * A party is a save — see `party/utils/Games.ts` — so a card here is one party, its world and
 * whatever has happened to it. The card has to answer *which one is this* without being
 * opened, because that is the whole job: a list of six identical rows saying "Party" is a
 * list nobody can use.
 *
 * So each card says who is in it, what day it is, and where they are standing. Those three
 * are what a player remembers a run by.
 */

import React, { useState } from 'react';
import { SavedGame } from '../../party/utils/Games';
import { Button, useEscape } from '../../../shared';
import { counted } from '../../../shared/utils/Words';

interface GamesPanelProps {
    games: SavedGame[];
    /** The run currently loaded, so its card can say so. */
    currentPartyId: string | null;
    onSwitch: (partyId: string) => void;
    onDelete: (partyId: string) => void;
    onRename: (partyId: string, name: string) => void;
    /** Show the new-game screen. */
    onNew: () => void;
    onClose: () => void;
    /** Save one game as a file, and open the backups — see `features/backup`. */
    onExport?: (partyId: string) => void;
    onOpenBackup?: () => void;
    /** What came of the last export. */
    exported?: string | null;
}

/** *3 days ago*, which is how long ago a player thinks in. */
const since = (when: Date): string => {
    const days = Math.floor((Date.now() - when.getTime()) / 86_400_000);
    if (days <= 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 30) return `${days} days ago`;
    return when.toLocaleDateString();
};

export const GamesPanel: React.FC<GamesPanelProps> = ({
    games, currentPartyId, onSwitch, onDelete, onRename, onNew, onClose, onExport, onOpenBackup, exported
}) => {
    /**
     * Which card has asked to be deleted.
     *
     * Confirmed in place rather than through a browser `confirm`, which cannot be styled,
     * cannot be cancelled with Escape reliably, and reads like the page has broken. Deleting
     * a game takes a world and a party and everybody who only existed in it, so it is worth
     * one more click.
     */
    const [doomed, setDoomed] = useState<string | null>(null);
    const [renaming, setRenaming] = useState<string | null>(null);
    const [draft, setDraft] = useState('');
    useEscape(onClose);

    return (
        <div className="games-panel" role="dialog" aria-label="Games">
            <header className="games-header">
                <h3>Games</h3>
                <span className="games-hint">
                    Every party is its own world. Switching loses nothing either side.
                </span>
                <Button variant="secondary" size="small" onClick={onClose}>Close</Button>
            </header>

            <ul className="games-list">
                {games.map(game => {
                    const current = game.party.id === currentPartyId;

                    /* Named in the marching order, and not found in storage. */
                    const lost = game.party.marchingOrder.length - game.members.length;

                    return (
                        <li
                            key={game.party.id}
                            className={`game-card ${current ? 'current' : ''}`}
                        >
                            <div className="game-what">
                                {renaming === game.party.id ? (
                                    <form
                                        className="game-rename"
                                        onSubmit={event => {
                                            event.preventDefault();
                                            onRename(game.party.id, draft);
                                            setRenaming(null);
                                        }}
                                    >
                                        <input
                                            value={draft}
                                            aria-label="Name this game"
                                            autoFocus
                                            onChange={event => setDraft(event.target.value)}
                                            onBlur={() => setRenaming(null)}
                                        />
                                    </form>
                                ) : (
                                    <button
                                        type="button"
                                        className="game-name"
                                        title="Rename"
                                        onClick={() => {
                                            setDraft(game.party.name);
                                            setRenaming(game.party.id);
                                        }}
                                    >
                                        {game.party.name}
                                    </button>
                                )}

                                <span className="game-where">
                                    {game.day > 0 ? `Day ${game.day} · ` : ''}{game.where}
                                </span>

                                {/*
                                  * *Nobody yet* and *nobody we can find* are different
                                  * facts and looked identical. A party with names in its
                                  * marching order and no characters behind them is a
                                  * broken save, and saying "Nobody yet" about it tells
                                  * the player their run is empty when it is unreadable.
                                  */}
                                <span className={`game-who ${lost > 0 ? 'lost' : ''}`}>
                                    {game.members.length > 0
                                        ? game.members.map(one => one.name).join(', ')
                                        : lost > 0
                                            ? `${counted(lost, 'member')} could not be read`
                                            : 'Nobody yet'}
                                </span>

                                <span className="game-when">
                                    Played {since(game.lastPlayed)}
                                    {current ? ' · open now' : ''}
                                </span>
                            </div>

                            <div className="game-actions">
                                {/*
                                  * Openable even when it is the one already open.
                                  *
                                  * Hiding the button on the current game read as tidy and
                                  * was the one thing a player in trouble needed: a save
                                  * that loaded badly is a save the game believes is
                                  * loaded, so there was no way to ask for it again.
                                  * Reported as *unable to select the one save game*.
                                  *
                                  * Reloading what is already open is a no-op when nothing
                                  * is wrong, and the only way back when something is.
                                  */}
                                <Button
                                    variant={current ? 'secondary' : 'primary'}
                                    size="small"
                                    title={current
                                        ? 'Read this game from storage again'
                                        : 'Put this game in front of you'}
                                    onClick={() => onSwitch(game.party.id)}
                                >
                                    {current ? 'Reload' : 'Open'}
                                </Button>

                                {onExport && (
                                    <Button
                                        variant="secondary"
                                        size="small"
                                        title="Save this game as a file, to keep or to open on another computer"
                                        onClick={() => onExport(game.party.id)}
                                    >
                                        Export
                                    </Button>
                                )}

                                {doomed === game.party.id ? (
                                    <>
                                        <Button
                                            variant="danger"
                                            size="small"
                                            onClick={() => {
                                                onDelete(game.party.id);
                                                setDoomed(null);
                                            }}
                                        >
                                            Delete for good
                                        </Button>
                                        <Button
                                            variant="secondary"
                                            size="small"
                                            onClick={() => setDoomed(null)}
                                        >
                                            Keep it
                                        </Button>
                                    </>
                                ) : (
                                    <Button
                                        variant="secondary"
                                        size="small"
                                        title="Delete this game, its world and everybody in it"
                                        onClick={() => setDoomed(game.party.id)}
                                    >
                                        Delete
                                    </Button>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ul>

            <footer className="games-footer">
                <Button variant="primary" size="small" onClick={onNew}>
                    Begin another journey
                </Button>
                <span className="games-hint">
                    A new game gets a new world. This one stays exactly as it is.
                </span>
            </footer>

            {onOpenBackup && (
                <footer className="games-footer">
                    <Button variant="secondary" size="small" onClick={onOpenBackup}>
                        Back up / Restore…
                    </Button>
                    <span className="games-hint" role="status">
                        {exported ?? 'Games are kept in this browser only. A backup is a file that is yours.'}
                    </span>
                </footer>
            )}
        </div>
    );
};
