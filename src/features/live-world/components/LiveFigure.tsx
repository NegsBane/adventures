import React, { useEffect, useRef, useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { stage, StageState } from '../utils/Stage';
import { armsKey, Part, showCamera, showChange, showKey, showOver, showParty, showPlace } from '../utils/Showing';
import './LiveWorld.css';

interface LiveFigureProps {
    character: Character;
    /** What of them is looked at: the camera goes there by itself. */
    part?: Part;
    /** In their underclothes, to see the body: only here, not in the game. */
    undressed?: boolean;
    /** What is shown until the figure is there, and if the world cannot be started: their flat figure. */
    children?: React.ReactNode;
}

/** Radians a second: once around in some twenty seconds. */
const TURN = 0.3;

/** A little to one side at first: a face is read better at an angle than straight on. */
const FIRST = 0.35;

/** How far a press of a turning button goes. */
const STEP = Math.PI / 4;

/** Radians for each pixel that a hand drags. */
const DRAG = 0.011;

const [NEAREST, FARTHEST] = [3, 0.6];
const HIGHEST = 0.9;

/** From where each part is seen best. */
const SIDE_OF: Partial<Record<Part, number>> = { back: Math.PI - 0.3, side: Math.PI / 2, eyes: 0.12, mouth: 0.2, face: 0.3 };

const still = (): boolean =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Somebody as they will look in the world, turning slowly on a small stage (`Showing.ts`).
 *
 * It takes the engine's one canvas in, like any view of the world, and starts the engine if it
 * was not running: the game that follows finds it up already. Nobody can steer the figure: a
 * hand on the picture turns it, and the wheel or two fingers come nearer. The engine itself gets
 * neither mouse nor keyboard, so the form around it keeps both.
 */
export const LiveFigure: React.FC<LiveFigureProps> = ({ character, part = 'body', undressed = false, children }) => {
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
    const zoom = useRef(1);
    const tilt = useRef(0.05);
    const partNow = useRef(part);
    partNow.current = part;
    const turningNow = useRef(turning);
    turningNow.current = turning;
    const key = showKey(character, undressed);
    const shown = useRef(character);
    shown.current = character;
    const bare = useRef(undressed);
    bare.current = undressed;

    /** What the world was last told of them, and whether it is still at it. Only one change is asked for at a time. */
    const told = useRef({ key: '', arms: '', n: 0, busy: false });

    const camera = (turn: number, to = angle.current) =>
        stage.tell(showCamera(turn, to, { part: partNow.current, zoom: zoom.current, tilt: tilt.current }));

    const tellChange = () => {
        const now = told.current;
        const wanted = showKey(shown.current, bare.current);
        if (now.busy || wanted === now.key) return;
        const arms = armsKey(shown.current, bare.current);
        if (!now.key || arms !== now.arms) {
            told.current = { ...now, key: wanted, arms };
            stage.tell(showParty(shown.current, bare.current));
            return;
        }
        told.current = { key: wanted, arms, n: now.n + 1, busy: true };
        stage.tell(showChange(shown.current, now.n + 1, bare.current));
    };
    const tell = useRef(tellChange);
    tell.current = tellChange;

    useEffect(() => stage.watch(setState), []);

    useEffect(() => {
        const box = frame.current;
        if (!box) return undefined;
        /* The picture is only to look at: no clicks, no keys, nothing for a screen reader to enter. */
        box.setAttribute('inert', '');
        const forget = stage.listen(report => {
            if (report.say === 'stands') setStands(true);
            if (report.say === 'loading') setThere(report.left === 0);
            if (report.say === 'dressed' && report.n === told.current.n) {
                told.current.busy = false;
                tell.current();
            }
        });
        const leave = stage.show(box, true);
        stage.tell(showPlace(), showCamera(still() ? 0 : TURN, FIRST, { part: partNow.current, zoom: 1, tilt: tilt.current }));
        return () => {
            forget();
            stage.tell(showOver());
            leave();
        };
    }, []);

    /* They come when the clearing stands, and change whenever they look different. */
    useEffect(() => {
        if (stands) tell.current();
    }, [stands, key]);

    /* The camera only begins to go around once somebody is there to go around. */
    useEffect(() => {
        if (there) since.current = performance.now();
    }, [there]);

    /** Where the camera is by now. */
    const settle = (): number => {
        const now = performance.now();
        if (turningNow.current) angle.current += TURN * (now - since.current) / 1000;
        since.current = now;
        return angle.current;
    };

    const hold = () => {
        settle();
        turningNow.current = false;
        setTurning(false);
    };

    /* What is being changed is looked at, from where it is seen, and stays in the picture. */
    const firstPart = useRef(true);
    useEffect(() => {
        if (firstPart.current) {
            firstPart.current = false;
            if (part === 'body') return;
        }
        settle();
        if (part === 'body') {
            camera(turningNow.current ? TURN : 0);
            return;
        }
        zoom.current = 1;
        tilt.current = 0.03;
        hold();
        angle.current = SIDE_OF[part] ?? FIRST;
        camera(0);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the part changes
    }, [part]);

    const turnBy = (by: number) => {
        hold();
        angle.current += by;
        camera(0);
    };

    const zoomBy = (by: number) => {
        zoom.current = Math.min(NEAREST, Math.max(FARTHEST, zoom.current * by));
        settle();
        camera(turningNow.current ? TURN : 0);
    };

    const goOn = () => {
        settle();
        turningNow.current = !turning;
        setTurning(!turning);
        camera(turning ? 0 : TURN);
    };

    /** Fingers or the mouse on the picture, by pointer. */
    const hands = useRef(new Map<number, { x: number; y: number }>());
    const apart = (): number => {
        const [a, b] = [...hands.current.values()];
        return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const down = (event: React.PointerEvent<HTMLDivElement>) => {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        hands.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    };
    const move = (event: React.PointerEvent<HTMLDivElement>) => {
        const was = hands.current.get(event.pointerId);
        if (!was) return;
        const before = apart();
        hands.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (hands.current.size === 1) {
            if (event.clientX === was.x && event.clientY === was.y) return;
            hold();
            angle.current -= (event.clientX - was.x) * DRAG;
            tilt.current = Math.min(HIGHEST, Math.max(-HIGHEST, tilt.current + (event.clientY - was.y) * DRAG * 0.6));
            camera(0);
        } else if (before > 0) zoomBy(apart() / before);
    };
    const up = (event: React.PointerEvent<HTMLDivElement>) => {
        hands.current.delete(event.pointerId);
    };

    /* React's own wheel events cannot keep the page from scrolling. */
    const touch = useRef<HTMLDivElement>(null);
    const zoomNow = useRef(zoomBy);
    zoomNow.current = zoomBy;
    useEffect(() => {
        const box = touch.current;
        if (!box) return undefined;
        const wheel = (event: WheelEvent) => {
            event.preventDefault();
            zoomNow.current(Math.exp(-event.deltaY * 0.0012));
        };
        box.addEventListener('wheel', wheel, { passive: false });
        return () => box.removeEventListener('wheel', wheel);
    }, []);

    const failed = state === 'failed';
    const waiting = !failed && !there;

    return (
        <div className="live-figure">
            <div className="live-figure-picture" role="img" aria-label={`${character.name}, as they will look in the world`}>
                {!failed && <div className="live-frame" ref={frame} />}
                <div className="live-figure-touch" ref={touch} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
                {(failed || waiting) && <div className="live-figure-meanwhile">{children}</div>}
            </div>
            {waiting && <p className="live-figure-note" role="status">Their figure in the world is on its way…</p>}
            {!failed && there && (
                <div className="live-figure-turn" role="group" aria-label="Turn the figure">
                    <button type="button" onClick={() => turnBy(-STEP)} aria-label="Turn to the left">⟲</button>
                    <button type="button" onClick={goOn} aria-pressed={turning}>{turning ? 'Hold still' : 'Keep turning'}</button>
                    <button type="button" onClick={() => turnBy(STEP)} aria-label="Turn to the right">⟳</button>
                    <button type="button" onClick={() => zoomBy(1 / 1.25)} aria-label="Farther away">−</button>
                    <button type="button" onClick={() => zoomBy(1.25)} aria-label="Nearer">+</button>
                </div>
            )}
        </div>
    );
};
