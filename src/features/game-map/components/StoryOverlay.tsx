/**
 * The prologue, read aloud.
 *
 * Four screens, each a picture, a voice and some words. The voice drives it: when a screen's
 * audio finishes the story moves on by itself, so a player who wants to listen never has to
 * touch anything. The last screen is where it stops — the reading ends and the screen stays
 * up until the player closes it, because the last thing it says is *stand up*, and that is a
 * decision rather than a page turn.
 *
 * Everything can be got out of. Space, Enter or the button moves on; Escape, the close cross
 * or Skip leave entirely. A prologue that could only be sat through is a prologue a returning
 * player would come to resent.
 *
 * ## Why the audio may not start
 *
 * Browsers refuse to play sound before the page has been interacted with, and a game that
 * has just been started by a click usually has been. When it has not, `play()` rejects and
 * **nothing else changes**: the story stays on screen, reads normally, and the player turns
 * the pages themselves. The sound is a way through it, not the only one.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PROLOGUE, PROLOGUE_TITLE, StoryScreen } from '../data/Prologue';
import { Button } from '../../../shared';
import './StoryOverlay.css';

interface StoryOverlayProps {
    /** The screens to show. Injectable so a test does not need the shipped audio. */
    screens?: StoryScreen[];
    /** Called when the player is finished with it, however they finished. */
    onClose: () => void;
}

export const StoryOverlay: React.FC<StoryOverlayProps> = ({
    screens = PROLOGUE,
    onClose
}) => {
    const [at, setAt] = useState(0);
    const panel = useRef<HTMLDivElement | null>(null);
    const voice = useRef<HTMLAudioElement | null>(null);

    const screen = screens[at];
    const last = at === screens.length - 1;

    const onward = useCallback(() => {
        setAt(current => Math.min(current + 1, screens.length - 1));
    }, [screens.length]);

    /*
     * The voice, and the page turning itself when the voice is done.
     *
     * Re-armed whenever the screen changes rather than kept as one long playlist: a player
     * who pressed on early has to interrupt the reading, and the simplest way for that to be
     * true is for each screen to own its own sound.
     */
    useEffect(() => {
        const sound = voice.current;
        if (!sound || !screen) return;

        sound.src = screen.audio;
        sound.currentTime = 0;

        const whenDone = (): void => { if (!last) onward(); };
        sound.addEventListener('ended', whenDone);

        /*
         * Started, where starting is possible at all.
         *
         * `play()` is specified to return a promise and does not always: older browsers
         * return `undefined`, and so does jsdom, which raises *not implemented* on the way
         * past. The first version wrote `play().catch(...)` and took the whole prologue down
         * with it — a blank overlay with no controls, found by playing the game rather than
         * by reading it.
         *
         * Refused autoplay is not an error worth showing anybody either: the story reads
         * perfectly well in silence and the player turns the pages themselves.
         */
        try {
            const started = sound.play() as Promise<void> | undefined;
            if (started && typeof started.catch === 'function') {
                started.catch(() => undefined);
            }
        } catch {
            /* No sound here. The words are still the words. */
        }

        return () => {
            sound.removeEventListener('ended', whenDone);
            sound.pause();
        };
    }, [screen, last, onward]);

    useEffect(() => {
        panel.current?.focus();

        const onKeyDown = (event: KeyboardEvent): void => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
                return;
            }

            if (event.key === ' ' || event.key === 'Enter') {
                event.preventDefault();
                if (last) onClose(); else onward();
            }
        };

        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [last, onward, onClose]);

    if (!screen) return null;

    return (
        <div className="story-overlay" role="presentation">
            <div
                className="story-panel"
                role="dialog"
                aria-modal="true"
                aria-label={PROLOGUE_TITLE}
                tabIndex={-1}
                ref={panel}
            >
                <header className="story-head">
                    <span className="story-book">{PROLOGUE_TITLE}</span>
                    <h2>{screen.title}</h2>

                    <button
                        type="button"
                        className="story-close"
                        aria-label="Close the prologue"
                        onClick={onClose}
                    >
                        ✕
                    </button>
                </header>

                {/*
                  * The picture is 1376×768 and is shown at whatever the window will spare.
                  * `cover` rather than `contain`: a letterboxed plate reads as a mistake, and
                  * these are all composed with the subject away from the edges.
                  */}
                <div className="story-plate">
                    <img src={screen.image} alt="" />
                </div>

                <div className="story-words" aria-live="polite">
                    {screen.body.map((line, index) => (
                        <p key={index}>{line}</p>
                    ))}
                </div>

                <footer className="story-foot">
                    {/* Where you are in it, which a story with a voice badly needs. */}
                    <ol className="story-pips" aria-label={`Screen ${at + 1} of ${screens.length}`}>
                        {screens.map((one, index) => (
                            <li
                                key={one.id}
                                className={index === at ? 'now' : index < at ? 'past' : ''}
                            />
                        ))}
                    </ol>

                    <Button variant="secondary" size="small" onClick={onClose}>
                        {last ? 'Exit' : 'Skip'}
                    </Button>

                    <Button
                        variant="primary"
                        size="small"
                        onClick={() => (last ? onClose() : onward())}
                    >
                        {last ? 'Stand up' : 'Continue'}
                    </Button>
                </footer>

                <audio ref={voice} preload="auto" />
            </div>
        </div>
    );
};
