/**
 * The end of a run: who it was, where they fell, and what it came to.
 *
 * Shown when the whole party is down and the run is played under the `'end'` rule — see
 * `GameSession.onDefeat`. Closing it is what ends the run (`useGameSession.endRun`), so a
 * reload while it is open shows it again rather than losing it.
 *
 * Nothing on it is clickable but the way on, and Enter takes it too. Escape does nothing: it is
 * not a dialog with a cancel, there is nowhere to go back to, and whoever presses it in the fight
 * that kills them would never see how the run went.
 */

import React, { useEffect, useRef } from 'react';
import { Character } from '../../character-builder/types/Character';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';
import { RunStats, epitaphFor } from '../../party/utils/HallOfFame';
import { formatPrice } from '../../items/types/Item';
import { Button, useEscape } from '../../../shared';
import './RunEnd.css';

interface GameOverDialogProps {
    partyName: string;
    hero: Character;
    fellAt: string;
    stats: RunStats;
    /** On to the hall of fame. */
    onContinue: () => void;
}

/** A key pressed sooner than this was meant for the fight, not for a screen nobody could have read. */
const UNREAD_MS = 1500;

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

export const GameOverDialog: React.FC<GameOverDialogProps> = ({
    partyName, hero, fellAt, stats, onContinue
}) => {
    const panel = useRef<HTMLDivElement | null>(null);

    const goOn = useRef(onContinue);
    goOn.current = onContinue;
    useEffect(() => {
        panel.current?.focus();
        const since = performance.now();
        const onKeyDown = (event: KeyboardEvent) => {
            /* On its button, Enter presses that. A key held since before repeats, and is no answer either. */
            if (event.key !== 'Enter' || event.target instanceof HTMLButtonElement) return;
            event.preventDefault();
            if (!event.repeat && performance.now() - since >= UNREAD_MS) goOn.current();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);
    /* It hears Escape, so that nothing under it does. */
    useEscape(() => undefined);

    const tally: Array<{ value: React.ReactNode; label: string; headline?: boolean }> = [
        { value: stats.daysSurvived, label: plural(stats.daysSurvived, 'Day survived', 'Days survived'), headline: true },
        { value: stats.monstersSlain, label: plural(stats.monstersSlain, 'Monster slain', 'Monsters slain') },
        { value: stats.townsFound, label: plural(stats.townsFound, 'Town discovered', 'Towns discovered') },
        { value: stats.dungeonsFound, label: plural(stats.dungeonsFound, 'Dungeon discovered', 'Dungeons discovered') },
        { value: stats.dungeonsCleared, label: plural(stats.dungeonsCleared, 'Dungeon cleared', 'Dungeons cleared') },
        { value: stats.quartersTaken, label: plural(stats.quartersTaken, 'Quarter taken', 'Quarters taken') },
        { value: stats.questsCompleted, label: plural(stats.questsCompleted, 'Job finished', 'Jobs finished') },
        { value: stats.fragmentsFound, label: plural(stats.fragmentsFound, 'Lore fragment found', 'Lore fragments found') },
        { value: stats.regionsExplored, label: plural(stats.regionsExplored, 'Region explored', 'Regions explored') },
        { value: stats.companions, label: plural(stats.companions, 'Companion gathered', 'Companions gathered') },
        { value: stats.highestLevel, label: 'Highest level' },
        { value: formatPrice(stats.purse), label: 'In the purse' }
    ];

    return (
        <div className="run-end-overlay" role="presentation">
            <div
                className="run-end-panel"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="run-end-title"
                tabIndex={-1}
                ref={panel}
            >
                <header className="run-end-head">
                    <span className="run-end-kicker">The party has fallen</span>
                    <h2 id="run-end-title">{partyName} is over</h2>
                </header>

                <div className="run-end-body">
                    <div className="run-end-hero">
                        <span className="run-end-portrait">
                            <CharacterPortrait character={hero} className="portrait-fill" />
                        </span>
                        <div className="run-end-who">
                            <strong>{hero.name}</strong>
                            <span>
                                Level {hero.level} {hero.race?.name} {hero.characterClass?.name}
                                {' · '}fell {fellAt}
                            </span>
                            <p className="run-end-epitaph">{epitaphFor(stats)}</p>
                        </div>
                    </div>

                    <ul className="run-end-stats" aria-label="How the journey went">
                        {tally.map(one => (
                            <li key={one.label} className={`run-end-stat ${one.headline ? 'headline' : ''}`}>
                                <strong>{one.value}</strong>
                                <span>{one.label}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <footer className="run-end-foot">
                    <span className="run-end-hint">
                        This journey goes into the hall of fame. A new one begins from there.
                    </span>
                    <Button variant="primary" onClick={onContinue}>
                        To the hall of fame
                    </Button>
                </footer>
            </div>
        </div>
    );
};
