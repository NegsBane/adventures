/**
 * Water, three ways. See `Tile.ts` for the rules.
 *
 * - **common**: still water with a few short ripple lines.
 * - **uncommon**: the same, catching the light in two glints.
 * - **rare**: rings spreading where a fish has just risen.
 *
 * Still, for now: whether water moves is step 10 of the plan. The ripples are kept off the
 * edges so a pool of any shape joins without a seam, and stay square as pools are today;
 * shorelines would want the connected tiles of step 5.
 */

import { TileVariants, tileSvg } from './Tile';

const BASE = '#3E6F9E';

const RIPPLES = `
    <g stroke="#5b8bb8" stroke-width="0.8" stroke-linecap="round" fill="none">
        <path d="M4 7 Q6.5 5.8 9 7"/>
        <path d="M17 5 Q19.5 3.8 22 5"/>
        <path d="M10 16 Q12.5 14.8 15 16"/>
        <path d="M21 20 Q23.5 18.8 26 20"/>
        <path d="M5 25 Q7.5 23.8 10 25"/>
    </g>
    <g stroke="#34618c" stroke-width="0.7" stroke-linecap="round" fill="none">
        <path d="M13 9.5 Q15 10.5 17 9.5"/>
        <path d="M22 13 Q24 14 26 13"/>
        <path d="M14 24 Q16 25 18 24"/>
    </g>
`;

/** A four-pointed sparkle. A line with a dot on it read as a tiny boat. */
const glint = (x: number, y: number, r: number): string => `
    <polygon points="${x},${y - r} ${x + r * 0.28},${y - r * 0.28} ${x + r},${y} ${x + r * 0.28},${y + r * 0.28} ${x},${y + r} ${x - r * 0.28},${y + r * 0.28} ${x - r},${y} ${x - r * 0.28},${y - r * 0.28}" fill="#e6f1fa"/>
`;

const GLINTS = `${glint(8.5, 12, 1.6)}${glint(20.5, 25, 1.2)}`;

const RISE = `
    <g fill="none" stroke-linecap="round">
        <ellipse cx="15" cy="15" rx="2.2" ry="1.4" stroke="#bcd6ec" stroke-width="0.9"/>
        <ellipse cx="15" cy="15" rx="5" ry="3.2" stroke="#8fb5d8" stroke-width="0.8"/>
        <ellipse cx="15" cy="15" rx="8.4" ry="5.4" stroke="#6b98c4" stroke-width="0.7"/>
    </g>
    <circle cx="15" cy="15" r="0.7" fill="#eef6fc"/>
`;

export const WATER: TileVariants = {
    common: tileSvg(BASE, RIPPLES),
    uncommon: tileSvg(BASE, `${RIPPLES}${GLINTS}`),
    rare: tileSvg(BASE, `
        <g stroke="#5b8bb8" stroke-width="0.8" stroke-linecap="round" fill="none">
            <path d="M4 7 Q6.5 5.8 9 7"/>
            <path d="M21 24 Q23.5 22.8 26 24"/>
        </g>
        ${RISE}
    `)
};
