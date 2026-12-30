import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRemembered } from '../../../shared/hooks/useRemembered';
import { ControlId, CONTROLS, createLesson, FIRST_MINUTES } from '../utils/Controls';
import { useFreePlace } from '../hooks/useFreePlace';
import { PlayedBefore } from '../hooks/PlayedBefore';
import { dialogIsOpen } from '../hooks/useStageUp';
import { stage } from '../utils/Stage';

interface Learnt { done: ControlId[]; seconds: number; over: boolean }
const NOTHING: Learnt = { done: [], seconds: 0, over: false };

/** Where they may stand, the best first: the corner, along the lower edge, or the right edge. */
const PLACES = ['in-the-corner', 'along-the-edge', 'at-the-side'] as const;

/**
 * The keys for the first minutes (`utils/Controls.ts`), wherever they lie on no other card. Not for
 * somebody who has played for a while (`PlayedBefore`): they know them, on another machine as well.
 */
export const ControlsHint: React.FC<{ playing: boolean }> = ({ playing }) => {
    const playedBefore = useContext(PlayedBefore);
    const card = useRef<HTMLElement>(null);
    const [saved, setLearnt] = useRemembered<Learnt>('adventures.live.controls', NOTHING);
    const learnt = { ...NOTHING, ...saved };
    const latest = useRef(learnt);
    latest.current = learnt;
    /* What has just been done stays a moment with its tick, so that it is seen to be done. */
    const [ticked, setTicked] = useState<ControlId[]>([]);

    const change = useCallback((next: Partial<Learnt>) => {
        latest.current = { ...latest.current, ...next };
        setLearnt(latest.current);
    }, [setLearnt]);

    const over = learnt.over || playedBefore;
    /* Said once for all: a new game does not make them a beginner again. */
    useEffect(() => { if (playedBefore && !latest.current.over) change({ over: true }); }, [playedBefore, change]);
    useEffect(() => {
        if (over || !playing) return undefined;
        const did = (id: ControlId | null) => {
            if (!id || latest.current.done.includes(id)) return;
            setTicked(before => [...before, id]);
            window.setTimeout(() => setTicked(before => before.filter(one => one !== id)), 1600);
            change({ done: [...latest.current.done, id] });
        };
        const lesson = createLesson();
        const forget = stage.listen(report => { if (!dialogIsOpen()) did(lesson(report)); });
        const onDown = (event: PointerEvent) => {
            if (event.button === 0 && document.pointerLockElement) did('strike');
        };
        const onKey = (event: KeyboardEvent) => { if (event.key === 'F1') did('help'); };
        window.addEventListener('pointerdown', onDown, { capture: true });
        window.addEventListener('keydown', onKey);
        const clock = window.setInterval(() => {
            if (dialogIsOpen() || document.hidden) return;
            const seconds = latest.current.seconds + 5;
            change({ seconds, over: seconds >= FIRST_MINUTES });
        }, 5000);
        return () => {
            forget();
            window.removeEventListener('pointerdown', onDown, { capture: true });
            window.removeEventListener('keydown', onKey);
            window.clearInterval(clock);
        };
    }, [over, playing, change]);

    const shown = CONTROLS.filter(one => !learnt.done.includes(one.id) || ticked.includes(one.id));
    const allDone = shown.length === 0;
    useEffect(() => { if (allDone && !over) change({ over: true }); }, [allDone, over, change]);

    const visible = !over && playing && !allDone;
    const place = useFreePlace(card, PLACES, visible);

    if (!visible) return null;
    return (
        <aside ref={card} className={`live-controls ${place ?? `${PLACES[0]} no-room`}`} aria-label="The keys to begin with">
            <button type="button" className="live-controls-close" aria-label="Do not show these again" title="Do not show these again" onClick={() => change({ over: true })}>✕</button>
            <ul>
                {shown.map(one => (
                    <li key={one.id} className={learnt.done.includes(one.id) ? 'done' : undefined}>
                        <span className="live-controls-keys">{one.keys.map(key => <kbd key={key}>{key}</kbd>)}</span>
                        <span>{one.does}{learnt.done.includes(one.id) ? ' ✓' : ''}</span>
                    </li>
                ))}
            </ul>
        </aside>
    );
};
