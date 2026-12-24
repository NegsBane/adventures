/**
 * Floor, three ways. See `Tile.ts` for the rules.
 *
 * - **common**: near plain, a few faint specks.
 * - **uncommon**: the same, scuffed: a worn patch and a couple of scratches.
 * - **rare**: a hairline crack, and a few stalks of dropped straw.
 *
 * The quietest tile in the game, on purpose. Floor is most of every map (nearly fifteen
 * thousand cells in the catalogue's designs alone) and the ground every token, marker and
 * ring is read against, so anything louder than this would be noise under everything. It is
 * the floor of a cottage and of a crypt alike, so nothing here says wood or stone.
 */

import { TileVariants, tileSvg } from './Tile';

const BASE = '#DEB887';

const SPECKS = `
    <g fill="#d0a978">
        <circle cx="6" cy="8" r="0.5"/>
        <circle cx="21.5" cy="5" r="0.4"/>
        <circle cx="14" cy="17" r="0.45"/>
        <circle cx="25" cy="22.5" r="0.5"/>
        <circle cx="8.5" cy="24.5" r="0.4"/>
    </g>
    <g fill="#e6c79d">
        <circle cx="17" cy="10" r="0.5"/>
        <circle cx="4.5" cy="16" r="0.4"/>
        <circle cx="19" cy="26" r="0.45"/>
    </g>
`;

const SCUFF = `
    <ellipse cx="13" cy="13.5" rx="7" ry="4.5" fill="#d3ad7e" opacity="0.45"/>
    <g stroke="#c9a273" stroke-width="0.4" stroke-linecap="round" opacity="0.8">
        <line x1="9" y1="12" x2="14" y2="13.2"/>
        <line x1="11" y1="15" x2="17.5" y2="15.8"/>
    </g>
`;

const CRACK_AND_STRAW = `
    <path d="M5 20 L8.5 18.6 L10.2 20 L14 18.2" stroke="#bf9867" stroke-width="0.55" fill="none"/>
    <g stroke-linecap="round">
        <line x1="17" y1="9" x2="23.5" y2="11.5" stroke="#d9b45e" stroke-width="0.6"/>
        <line x1="18" y1="11.8" x2="24" y2="9.8" stroke="#c9a14f" stroke-width="0.55"/>
        <line x1="16.5" y1="11" x2="21.5" y2="13.6" stroke="#e3c472" stroke-width="0.5"/>
    </g>
`;

export const FLOOR: TileVariants = {
    common: tileSvg(BASE, SPECKS),
    uncommon: tileSvg(BASE, `${SPECKS}${SCUFF}`),
    rare: tileSvg(BASE, `${SPECKS}${CRACK_AND_STRAW}`)
};
