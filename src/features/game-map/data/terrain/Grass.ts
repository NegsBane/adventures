/**
 * Grass, three ways. See `Tile.ts` for the rules, and `utils/TerrainPictures.ts` for how a
 * cell picks one.
 *
 * - **common**: a few short blades on the base green, barely there, so a meadow reads as
 *   a meadow rather than as a pattern.
 * - **uncommon**: a tuft.
 * - **rare**: a pair of wildflowers in the grass.
 *
 * Every variant fills the tile edge to edge with the same base green as `CELL_TYPES.grass`,
 * so neighbouring cells join without a seam whichever variant each one drew.
 */

import { TileVariants, tileSvg } from './Tile';

/** `CELL_TYPES.grass`, and the ground a tree, a fence or a flower bed stands on. */
export const GRASS_BASE = '#5E8C4A';
const BASE = GRASS_BASE;

/**
 * The scatter of blades every variant has, so the three read as the same ground. Shared with
 * the things that stand on grass, so they stand on the same meadow.
 */
export const BLADES = `
    <g stroke="#4f7d3e" stroke-width="0.8" stroke-linecap="round">
        <line x1="5.5" y1="9" x2="6.2" y2="6.8"/>
        <line x1="21" y1="6.5" x2="20.4" y2="4.5"/>
        <line x1="24.6" y1="23.5" x2="24" y2="21.5"/>
        <line x1="8" y1="26.5" x2="8.6" y2="24.6"/>
    </g>
    <g stroke="#6c9c57" stroke-width="0.7" stroke-linecap="round">
        <line x1="14" y1="13" x2="14.5" y2="11.4"/>
        <line x1="27" y1="12" x2="26.6" y2="10.4"/>
        <line x1="3" y1="18" x2="3.5" y2="16.4"/>
    </g>
`;

const TUFT = `
    <g stroke="#3f6b30" stroke-width="1.1" stroke-linecap="round" fill="none">
        <path d="M15 21.5 Q14 16.5 11.5 13.5"/>
        <path d="M15 21.5 Q15 15.5 15.6 11.5"/>
        <path d="M15 21.5 Q16.5 16.5 19 14"/>
        <path d="M15 21.5 Q13 18.5 10 18"/>
        <path d="M15 21.5 Q17.5 19 20.5 18.6"/>
    </g>
    <g stroke="#7fb062" stroke-width="0.8" stroke-linecap="round" fill="none">
        <path d="M15.2 21 Q15.4 17 16.6 13.5"/>
        <path d="M14.8 21 Q13.6 18 12 16"/>
    </g>
`;

/** A five-petalled flower, centred on (x, y). */
export const flower = (x: number, y: number, petal: string): string => `
    <line x1="${x}" y1="${y + 1}" x2="${x - 0.4}" y2="${y + 4}" stroke="#3f6b30" stroke-width="0.8"/>
    <g fill="${petal}">
        <circle cx="${x}" cy="${y - 1.3}" r="1.1"/>
        <circle cx="${x + 1.25}" cy="${y - 0.4}" r="1.1"/>
        <circle cx="${x + 0.8}" cy="${y + 1.05}" r="1.1"/>
        <circle cx="${x - 0.8}" cy="${y + 1.05}" r="1.1"/>
        <circle cx="${x - 1.25}" cy="${y - 0.4}" r="1.1"/>
    </g>
    <circle cx="${x}" cy="${y}" r="0.75" fill="#f2c94c"/>
`;

export const GRASS: TileVariants = {
    common: tileSvg(BASE, BLADES),
    uncommon: tileSvg(BASE, `${BLADES}${TUFT}`),
    rare: tileSvg(BASE, `
        ${BLADES}
        <g stroke="#3f6b30" stroke-width="1" stroke-linecap="round" fill="none">
            <path d="M18 23 Q17.5 19.5 16 17.5"/>
            <path d="M18 23 Q18.6 19 20.2 17"/>
            <path d="M18 23 Q19.8 21 22 20.8"/>
        </g>
        ${flower(11, 12, '#f4f1e8')}
        ${flower(20.5, 16, '#c9a7e8')}
    `)
};
