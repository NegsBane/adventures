/**
 * Every run that has ended, best first — see `party/utils/HallOfFame.ts`.
 *
 * Two ways in, and the props say which:
 *
 * - **After a run ends**, with `onNewGame` and no `onClose`. The run is over, so there is no
 *   map to go back to, and the one way on is a new game (or another save, if there is one).
 * - **From the games menu**, any time, with `onClose`. A look at the list, and back to play.
 *
 * Reads the list itself rather than being handed it: the list belongs to no run, and loading
 * it with the run would mean reading every past ending on every load to show it to nobody.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';
import { ScoreEntry, ScoreStorage } from '../../party/utils/HallOfFame';
import { Button } from '../../../shared';
import './RunEnd.css';

interface HallOfFameProps {
    /** The run that has just ended, marked so the player can find it. */
    latestId?: string;
    /** Begin another run. Offered after a run ends. */
    onNewGame?: () => void;
    /** Open the list of saves — another run may still be in progress. */
    onOpenGames?: () => void;
    /** Back to the game. Absent when there is no game to go back to. */
    onClose?: () => void;
}

export const HallOfFame: React.FC<HallOfFameProps> = ({ latestId, onNewGame, onOpenGames, onClose }) => {
    const [scores, setScores] = useState<ScoreEntry[] | null>(null);
    const panel = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        let live = true;
        ScoreStorage.getAllScores()
            .then(found => { if (live) setScores(found); })
            .catch(loadError => {
                console.error('Failed to read the hall of fame:', loadError);
                if (live) setScores([]);
            });
        return () => { live = false; };
    }, [latestId]);

    useEffect(() => {
        panel.current?.focus();
        if (!onClose) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    return (
        <div
            className="run-end-overlay"
            role="presentation"
            onClick={event => { if (onClose && event.target === event.currentTarget) onClose(); }}
        >
            <div
                className="run-end-panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby="hall-title"
                tabIndex={-1}
                ref={panel}
            >
                <header className="run-end-head">
                    <span className="run-end-kicker">Those who went before</span>
                    <h2 id="hall-title">Hall of Fame</h2>
                </header>

                <div className="run-end-body">
                    {scores === null ? (
                        <p className="hall-empty">Reading the names…</p>
                    ) : scores.length === 0 ? (
                        <p className="hall-empty">
                            No journey has ended yet. When a party falls, its founder is
                            remembered here.
                        </p>
                    ) : (
                        <ol className="hall-list">
                            {scores.map((score, at) => (
                                <li
                                    key={score.id}
                                    className={`hall-entry ${score.id === latestId ? 'latest' : ''}`}
                                    aria-current={score.id === latestId ? 'true' : undefined}
                                >
                                    <span className="hall-rank">{at + 1}</span>
                                    <span className="hall-portrait">
                                        {/*
                                          * A likeness, not the character: the portrait reads
                                          * nothing a likeness does not carry — see `HeroLikeness`.
                                          */}
                                        <CharacterPortrait
                                            character={score.hero as Character}
                                            className="portrait-fill"
                                        />
                                    </span>
                                    <span className="hall-who">
                                        <strong>{score.hero.name}</strong>
                                        <span>
                                            Level {score.hero.level} {score.hero.race?.name}{' '}
                                            {score.hero.characterClass?.name} · fell {score.fellAt}
                                        </span>
                                        <span>
                                            {score.stats.monstersSlain} slain
                                            {' · '}{score.stats.townsFound} towns
                                            {' · '}{score.stats.dungeonsCleared} dungeons cleared
                                            {' · '}{score.endedAt.toLocaleDateString()}
                                        </span>
                                    </span>
                                    <span className="hall-days">
                                        <strong>{score.stats.daysSurvived}</strong>
                                        <span>Days survived</span>
                                    </span>
                                </li>
                            ))}
                        </ol>
                    )}
                </div>

                <footer className="run-end-foot">
                    {onOpenGames && (
                        <Button variant="secondary" onClick={onOpenGames}>
                            Other games…
                        </Button>
                    )}
                    {onClose && (
                        <Button variant="secondary" onClick={onClose}>
                            Close
                        </Button>
                    )}
                    {onNewGame && (
                        <Button variant="primary" onClick={onNewGame}>
                            Begin a new game
                        </Button>
                    )}
                </footer>
            </div>
        </div>
    );
};
