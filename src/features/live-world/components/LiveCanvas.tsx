import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { stage, StageState } from '../utils/Stage';
import { useFreePicture } from '../hooks/useFreePicture';
import { CardHint } from './CardHint';
import { ControlsHint } from './ControlsHint';
import './LiveWorld.css';

/** The live world's window: takes the engine's canvas in while it is on screen. */
export const LiveCanvas: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
    const frame = useRef<HTMLDivElement>(null);
    const [state, setState] = useState<StageState>(stage.state);
    const [left, setLeft] = useState(0);
    /* From the order for another place until all of it is there: nobody watches the stage being set. */
    const hidden = useSyncExternalStore(stage.watchCurtain, () => stage.hidden);

    useFreePicture(frame, state === 'ready');
    useEffect(() => stage.watch(setState), []);
    useEffect(() => stage.listen(report => { if (report.say === 'loading') setLeft(report.left); }), []);
    useEffect(() => (frame.current ? stage.show(frame.current) : undefined), []);

    return (
        <div className="live-world">
            <div className="live-frame" ref={frame} />
            {state === 'loading' && <div className="live-curtain" role="status">The world is waking…</div>}
            {state === 'ready' && (hidden || left > 0) && <div className="live-curtain" role="status">The world takes shape…</div>}
            {children}
            <ControlsHint playing={state === 'ready' && left === 0 && !hidden} />
            <CardHint playing={state === 'ready' && left === 0 && !hidden} />
        </div>
    );
};
