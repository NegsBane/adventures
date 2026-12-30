import React, { useEffect, useRef, useState } from 'react';
import { stage } from '../utils/Stage';

/** The stage says it as 0 to 100 (`pose.wind`): below this much of it, there is something to watch. */
const FULL = 0.98;

/** Told in steps this large: the bar moves smoothly by itself, and the page is not drawn for every breath. */
const STEP = 0.04;

/** The breath of whoever is led, while it is not full: what sprinting, dodging and heavy blows take. */
export const Breath: React.FC = () => {
    const [breath, setBreath] = useState(1);
    const told = useRef(1);

    useEffect(() => stage.listen(report => {
        if (report.say !== 'pose') return;
        const now = Math.max(0, Math.min(1, report.wind / 100));
        if (Math.abs(now - told.current) <= STEP && (now >= FULL) === (told.current >= FULL)) return;
        told.current = now;
        setBreath(now);
    }), []);

    if (breath >= FULL) return null;
    return (
        <div className="live-wind" role="meter" aria-label="Breath" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(breath * 100)}>
            <span style={{ width: `${breath * 100}%` }} />
        </div>
    );
};
