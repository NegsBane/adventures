/**
 * A bench, three ways. See `Tile.ts` for the rules.
 *
 * - **common**: a plank seat seen from above, its shadow on the floor below it.
 * - **uncommon**: the same seat, worn, with a knot in the middle plank.
 * - **rare**: somebody has left a tankard on it.
 *
 * A thing standing on the ground rather than ground itself, so the base is the floor it
 * stands on (two thirds of the benches in the catalogue have plain floor beside them), not
 * the bench's own brown. The planks run edge to edge, so a row of bench cells is one long
 * bench, and a column of them is a set of pews.
 */

import { TileVariants, tileSvg } from './Tile';

/** `CELL_TYPES.floor`, which is what a bench stands on. */
const FLOOR = '#DEB887';

const SEAT = `
    <rect x="0" y="20.5" width="30" height="2.2" fill="#c49d6c"/>
    <rect x="0" y="9" width="30" height="11.5" fill="#6b5535"/>
    <rect x="0" y="9.4" width="30" height="3.3" fill="#8B6F47"/>
    <rect x="0" y="13.2" width="30" height="3.3" fill="#957850"/>
    <rect x="0" y="17" width="30" height="3.3" fill="#8B6F47"/>
    <g stroke="#a3875d" stroke-width="0.5">
        <line x1="0" y1="10" x2="30" y2="10"/>
        <line x1="0" y1="13.8" x2="30" y2="13.8"/>
        <line x1="0" y1="17.6" x2="30" y2="17.6"/>
    </g>
`;

const WEAR = `
    <ellipse cx="14" cy="14.9" rx="1.6" ry="0.9" fill="#6b5535"/>
    <ellipse cx="14" cy="14.9" rx="0.7" ry="0.4" fill="#4f3e26"/>
    <g stroke="#7a6240" stroke-width="0.4">
        <line x1="5" y1="11" x2="11" y2="11.3"/>
        <line x1="19" y1="18.6" x2="26" y2="18.3"/>
    </g>
`;

/** A pewter tankard, seen from above: rim, ale, and the handle off to one side. */
const TANKARD = `
    <ellipse cx="20.6" cy="16.6" rx="2.9" ry="2.6" fill="#4f3e26" opacity="0.5"/>
    <rect x="22.2" y="13.6" width="2.8" height="1.4" rx="0.6" fill="#8d8d96"/>
    <circle cx="20" cy="14.8" r="2.6" fill="#a9a9b2" stroke="#5a5a64" stroke-width="0.6"/>
    <circle cx="20" cy="14.8" r="1.8" fill="#c99a3c"/>
    <circle cx="19.5" cy="14.3" r="0.6" fill="#f2e2b0"/>
`;

export const BENCH: TileVariants = {
    common: tileSvg(FLOOR, SEAT),
    uncommon: tileSvg(FLOOR, `${SEAT}${WEAR}`),
    rare: tileSvg(FLOOR, `${SEAT}${TANKARD}`)
};
