/**
 * The few keys nobody can guess, shown in the first minutes of the first game in three dimensions.
 *
 * Each goes when it has been done once, all of them when they are sent away or when the first
 * minutes are over, and then they never come back. Help has them all (F1).
 */

import { Report } from '../types';

export type ControlId = 'walk' | 'look' | 'use' | 'strike' | 'mouse' | 'help';

export const CONTROLS: Array<{ id: ControlId; keys: string[]; does: string }> = [
    { id: 'walk', keys: ['W', 'A', 'S', 'D'], does: 'walk' },
    { id: 'look', keys: ['Mouse'], does: 'look around' },
    { id: 'use', keys: ['E'], does: 'use, open, speak' },
    { id: 'strike', keys: ['Left button'], does: 'strike' },
    { id: 'mouse', keys: ['Esc'], does: 'have the mouse back' },
    { id: 'help', keys: ['F1'], does: 'help, with all the keys' }
];

/** So long, in seconds of play, they are shown at the most. */
export const FIRST_MINUTES = 6 * 60;

/** How far somebody has to go, in tiles, and to turn, in radians, to have done it. */
const FAR = 1.5;
const ROUND = 1.2;

const turned = (from: number, to: number): number => Math.abs(Math.atan2(Math.sin(to - from), Math.cos(to - from)));

/** Listens to the stage, and says what the player has just done of these for the first time. */
export const createLesson = (): ((report: Report) => ControlId | null) => {
    let from: { x: number; y: number } | null = null;
    let yaw: number | null = null;
    let round = 0;
    let went = 0;
    let had = false;
    return report => {
        switch (report.say) {
            case 'pose': {
                const step = from ? Math.hypot(report.x - from.x, report.y - from.y) : 0;
                /* Another place, or carried there: that is no walk. */
                if (step < 2) went += step;
                if (yaw !== null) round += turned(yaw, report.yaw);
                from = { x: report.x, y: report.y };
                yaw = report.yaw;
                if (went >= FAR) {
                    went = -Infinity;
                    return 'walk';
                }
                if (round >= ROUND) {
                    round = -Infinity;
                    return 'look';
                }
                return null;
            }
            case 'use': return 'use';
            case 'mouse': {
                const letGo = had && !report.on;
                had = report.on;
                return letGo ? 'mouse' : null;
            }
            default: return null;
        }
    };
};
