import React, { useEffect, useRef, useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { stage, StageState } from '../utils/Stage';
import { showCamera, showKey, showOver, showParty, showPlace } from '../utils/Showing';
import './LiveWorld.css';

interface LiveFigureProps {
    character: Character;
    /** What is shown until the figure is there, and if the world cannot be started: their flat figure. */
    children?: React.ReactNode;
}

/** Radians a second: once around in some twenty seconds. */
const TURN = 0.3;

/** A little to one side at first: a face is read better at an angle than straight on. */
const FIRST = 0.35;

/** How far a press of a turning button goes. */
const STEP = Math.PI / 4;

const still = (): boolean =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Somebody as they will look in the world, turning slowly on a small stage (`Showing.ts`).
 *
 * It takes the engine's one canvas in, like any view of the world, and starts the engine if it
 * was not running: the game that follows finds it up already. Nobody can steer the figure, and
 * the picture is closed to the mouse and the keyboard, so the form around it keeps both.
 */
export const LiveFigure: React.FC<LiveFigureProps> = ({ character, children }) => {
    const frame = useRef<HTMLDivElement>(null);
    const [state, setState] = useState<StageState>(stage.state);
    /** The clearing is up, and wants its one person. */
    const [stands, setStands] = useState(false);
    /** They are there, and dressed. */
    const [there, setThere] = useState(false);
    const [turning, setTurning] = useState(() => !still());
    /** Where the camera stood when it was last told, and when that was: it has gone on by itself since. */
    const angle = useRef(FIRST);
    const since = useRef(0);
    const key = showKey(character);
    const shown = useRef(character);
    shown.current = character;

    useEffect(() => stage.watch(setState), []);

    useEffect(() => {
        const box = frame.current;
        if (!box) return undefined;
        /* The picture is only to look at: no clicks, no keys, nothing for a screen reader to enter. */
        box.setAttribute('inert', '');
        const forget = stage.listen(report => {
            if (report.say === 'stands') setStands(true);
            if (report.say === 'loading') setThere(report.left === 0);
        });
        const leave = stage.show(box, true);
        stage.tell(showPlace(), showCamera(still() ? 0 : TURN, FIRST));
        return () => {
            forget();
            stage.tell(showOver());
            leave();
        };
    }, []);

    /* They come when the clearing stands, and again whenever they look different. */
    useEffect(() => {
        if (stands) stage.tell(showParty(shown.current));
    }, [stands, key]);

    /* The camera only begins to go around once somebody is there to go around. */
    useEffect(() => {
        if (there) since.current = performance.now();
    }, [there]);

    /** Where the camera is by now. */
    const settle = (): number => {
        const now = performance.now();
        if (turning) angle.current += TURN * (now - since.current) / 1000;
        since.current = now;
        return angle.current;
    };

    const turnBy = (by: number) => {
        angle.current = settle() + by;
        setTurning(false);
        stage.tell(showCamera(0, angle.current));
    };

    const goOn = () => {
        const at = settle();
        setTurning(!turning);
        stage.tell(showCamera(turning ? 0 : TURN, at));
    };

    const failed = state === 'failed';
    const waiting = !failed && !there;

    return (
        <div className="live-figure">
            <div className="live-figure-picture" role="img" aria-label={`${character.name}, as they will look in the world`}>
                {!failed && <div className="live-frame" ref={frame} />}
                {(failed || waiting) && <div className="live-figure-meanwhile">{children}</div>}
            </div>
            {waiting && <p className="live-figure-note" role="status">Their figure in the world is on its way…</p>}
            {!failed && there && (
                <div className="live-figure-turn" role="group" aria-label="Turn the figure">
                    <button type="button" onClick={() => turnBy(-STEP)} aria-label="Turn to the left">⟲</button>
                    <button type="button" onClick={goOn} aria-pressed={turning}>{turning ? 'Hold still' : 'Keep turning'}</button>
                    <button type="button" onClick={() => turnBy(STEP)} aria-label="Turn to the right">⟳</button>
                </div>
            )}
        </div>
    );
};
