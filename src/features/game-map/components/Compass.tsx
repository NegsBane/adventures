/**
 * A tiny compass in the upper left corner of the overland's minimap (`utils/Compass.ts`).
 *
 * The top of the dial is the way the player looks in the live world; the needle with the N points
 * to north from there. It hears the camera's turn from the stage itself, five times a second, so
 * nothing else in the game is drawn again when the player looks around.
 *
 * It takes no clicks: the minimap under it is a button that opens the large map.
 */

import React, { useEffect, useState } from 'react';
import { stage } from '../../live-world/utils/Stage';
import { needleTurn, turnedToward, wayOf } from '../utils/Compass';

export const Compass: React.FC = () => {
    const [seen, setSeen] = useState({ turn: 0, way: wayOf(0) as string });

    useEffect(() => stage.listen(report => {
        if (report.say !== 'pose') return;
        const yaw = Number(report.yaw);
        setSeen(before => {
            const turn = turnedToward(before.turn, needleTurn(yaw));
            /* Standing still, it tells the same again and again: nothing to draw. */
            return Math.abs(turn - before.turn) < 0.5 ? before : { turn, way: wayOf(yaw) };
        });
    }), []);

    return (
        <span className="minimap-compass" role="img" aria-label={`Compass: you are looking ${seen.way}.`}>
            <svg viewBox="-16 -16 32 32" width="32" height="32" aria-hidden="true" focusable="false">
                <circle className="compass-face" r="15" />
                {/* The way the player looks is always the top of the dial. */}
                <path className="compass-ahead" d="M0 -15.5 L2.4 -12.4 L-2.4 -12.4 Z" />
                <g className="compass-rose" style={{ transform: `rotate(${seen.turn}deg)` }}>
                    <path className="compass-south" d="M0 8 L2.7 0 L-2.7 0 Z" />
                    <path className="compass-north" d="M0 -5 L2.7 0 L-2.7 0 Z" />
                    {/* The letter goes around with the needle, and stays upright. */}
                    <g transform="translate(0 -8.6)">
                        <text className="compass-letter" style={{ transform: `rotate(${-seen.turn}deg)` }}>N</text>
                    </g>
                </g>
            </svg>
        </span>
    );
};
