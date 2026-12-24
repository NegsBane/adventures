import React, { useEffect, useRef, useState } from 'react';
import { stage, StageState } from '../utils/Stage';
import './LiveWorld.css';

/** The live world's window: takes the engine's canvas in while it is on screen. */
export const LiveCanvas: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
    const frame = useRef<HTMLDivElement>(null);
    const [state, setState] = useState<StageState>(stage.state);

    useEffect(() => stage.watch(setState), []);
    useEffect(() => (frame.current ? stage.show(frame.current) : undefined), []);

    return (
        <div className="live-world">
            <div className="live-frame" ref={frame} />
            {state === 'loading' && <div className="live-curtain" role="status">The world is waking…</div>}
            {children}
        </div>
    );
};
