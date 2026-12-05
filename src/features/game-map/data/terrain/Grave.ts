/**
 * A grave, three ways. See `Tile.ts` for the rules.
 *
 * - **common**: a plain headstone over a mound of earth.
 * - **uncommon**: an older stone, lettered and cracked.
 * - **rare**: flowers left on the mound, and moss on the stone.
 *
 * The base is the plot rather than the stone's grey: dug earth reads as a grave on the floor
 * of a crypt and in the grass of a churchyard alike, and graves stand in both about as often.
 */

import { TileVariants, tileSvg } from './Tile';

const EARTH = '#7d6a4f';

const MOUND = `
    <ellipse cx="15" cy="22.5" rx="9" ry="5" fill="#6b5a42"/>
    <ellipse cx="15" cy="21.6" rx="7.4" ry="3.6" fill="#8a7656"/>
`;

const STONE = `
    <path d="M10.6 19 L10.6 8.6 Q15 3.4 19.4 8.6 L19.4 19 Z" fill="#5e5e5e" transform="translate(0.9 0.7)"/>
    <path d="M10.6 19 L10.6 8.6 Q15 3.4 19.4 8.6 L19.4 19 Z" fill="#a3a3a3" stroke="#5e5e5e" stroke-width="0.7"/>
    <path d="M11.6 9.2 Q15 5.2 18.4 9.2" stroke="#c4c4c4" stroke-width="0.6" fill="none"/>
`;

const LETTERING = `
    <g stroke="#6e6e6e" stroke-width="0.7">
        <line x1="12.6" y1="11" x2="17.4" y2="11"/>
        <line x1="13.2" y1="13" x2="16.8" y2="13"/>
        <line x1="12.6" y1="15" x2="17.4" y2="15"/>
    </g>
    <path d="M17.8 7.6 L16.6 10.2 L17.4 11.6 L16.4 14" stroke="#4e4e4e" stroke-width="0.6" fill="none"/>
`;

/** A five-petalled flower, centred on (x, y). */
const flower = (x: number, y: number, petal: string): string => `
    <g fill="${petal}">
        <circle cx="${x}" cy="${y - 1.1}" r="0.95"/>
        <circle cx="${x + 1.05}" cy="${y - 0.35}" r="0.95"/>
        <circle cx="${x + 0.65}" cy="${y + 0.9}" r="0.95"/>
        <circle cx="${x - 0.65}" cy="${y + 0.9}" r="0.95"/>
        <circle cx="${x - 1.05}" cy="${y - 0.35}" r="0.95"/>
    </g>
    <circle cx="${x}" cy="${y}" r="0.6" fill="#f2c94c"/>
`;

const TRIBUTE = `
    <g fill="#5f8a3e">
        <ellipse cx="11.4" cy="18.2" rx="1.6" ry="1"/>
        <ellipse cx="18.6" cy="17.2" rx="1.2" ry="0.8"/>
        <ellipse cx="13" cy="8.4" rx="1.1" ry="0.7"/>
    </g>
    <path d="M14 24 L17 21.5 M15 24.4 L18.6 22.6" stroke="#3f6b30" stroke-width="0.7"/>
    ${flower(17.4, 21.2, '#c0392b')}
    ${flower(19.4, 22.8, '#f4f1e8')}
`;

export const GRAVE: TileVariants = {
    common: tileSvg(EARTH, `${MOUND}${STONE}`),
    uncommon: tileSvg(EARTH, `${MOUND}${STONE}${LETTERING}`),
    rare: tileSvg(EARTH, `${MOUND}${STONE}${TRIBUTE}`)
};
