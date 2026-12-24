/**
 * Wall, three ways. See `Tile.ts` for the rules, and `utils/TerrainPictures.ts` for how a
 * cell picks one.
 *
 * - **common**: plain brickwork, running bond.
 * - **uncommon**: the same, with a couple of bricks a different firing and a hairline crack.
 * - **rare**: a patch of moss across the lower courses, and a brick with a corner knocked off.
 *
 * Brick rather than dressed stone because the wall is brown in `CELL_TYPES` and is the wall
 * of every building in a town as well as of a dungeon. Dressed stone and bare rock are
 * terrains of their own (`masonry`, `rock`).
 *
 * ## Why it tiles
 *
 * Four courses of 7.5 in a 30 tile, with the bond's period 30 wide, so the pattern lines up
 * with itself across every edge. The mortar on a tile's edge is drawn centred on the edge,
 * so half of it is on each side and two tiles together make one joint of the usual width.
 */

import { TileVariants, tileSvg } from './Tile';

const BASE = '#8B4513';
const MORTAR = '#5a2c0c';

/** Courses and joints. Rows 0 and 2 are jointed at 0, 15 and 30; rows 1 and 3 at 7.5 and 22.5. */
const BOND = `
    <g stroke="#a3592a" stroke-width="0.6" opacity="0.7">
        <line x1="0" y1="1.2" x2="30" y2="1.2"/>
        <line x1="0" y1="8.7" x2="30" y2="8.7"/>
        <line x1="0" y1="16.2" x2="30" y2="16.2"/>
        <line x1="0" y1="23.7" x2="30" y2="23.7"/>
    </g>
    <g stroke="${MORTAR}" stroke-width="1.2">
        <line x1="0" y1="0" x2="30" y2="0"/>
        <line x1="0" y1="7.5" x2="30" y2="7.5"/>
        <line x1="0" y1="15" x2="30" y2="15"/>
        <line x1="0" y1="22.5" x2="30" y2="22.5"/>
        <line x1="0" y1="30" x2="30" y2="30"/>
        <line x1="0" y1="0" x2="0" y2="7.5"/>
        <line x1="15" y1="0" x2="15" y2="7.5"/>
        <line x1="30" y1="0" x2="30" y2="7.5"/>
        <line x1="7.5" y1="7.5" x2="7.5" y2="15"/>
        <line x1="22.5" y1="7.5" x2="22.5" y2="15"/>
        <line x1="0" y1="15" x2="0" y2="22.5"/>
        <line x1="15" y1="15" x2="15" y2="22.5"/>
        <line x1="30" y1="15" x2="30" y2="22.5"/>
        <line x1="7.5" y1="22.5" x2="7.5" y2="30"/>
        <line x1="22.5" y1="22.5" x2="22.5" y2="30"/>
    </g>
`;

/** Two bricks from another kiln: one darker, one paler. Drawn before the mortar. */
const ODD_BRICKS = `
    <rect x="15" y="0" width="15" height="7.5" fill="#76390f"/>
    <rect x="7.5" y="22.5" width="15" height="7.5" fill="#9a5222"/>
`;

const CRACK = `
    <path d="M18.5 9 L20 11.2 L19.2 12.6 L20.4 14.4" stroke="#4a240a" stroke-width="0.7" fill="none"/>
`;

/** Moss across the lower courses, kept off the edges, and a brick with a corner gone. */
const MOSS = `
    <polygon points="15.6,15.6 19.5,15.6 18,18.5 15.6,19" fill="#3d1f08"/>
    <g fill="#4f6b2a">
        <ellipse cx="11" cy="25.8" rx="5.5" ry="2.6"/>
        <ellipse cx="17.5" cy="26.6" rx="4" ry="2"/>
        <ellipse cx="8" cy="22.4" rx="2.5" ry="1.9"/>
    </g>
    <g fill="#6f8f3c">
        <circle cx="10.5" cy="24.6" r="1.3"/>
        <circle cx="16" cy="26" r="1.1"/>
        <circle cx="7.4" cy="21.6" r="0.9"/>
        <circle cx="13.6" cy="21.4" r="0.7"/>
    </g>
`;

export const WALL: TileVariants = {
    common: tileSvg(BASE, BOND),
    uncommon: tileSvg(BASE, `${ODD_BRICKS}${BOND}${CRACK}`),
    rare: tileSvg(BASE, `${ODD_BRICKS}${BOND}${MOSS}`)
};
