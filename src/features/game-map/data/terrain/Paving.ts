/**
 * Paving, three ways. See `Tile.ts` for the rules, and `utils/TerrainPictures.ts` for how a
 * cell picks one.
 *
 * - **common**: square flagstones, laid staggered.
 * - **uncommon**: the same, with a stone or two of another colour and a cracked one.
 * - **rare**: weeds come up where four joints meet, with a loose pebble beside them.
 *
 * ## Why it tiles
 *
 * Stones half a tile square, two courses to a tile, the second course shifted by half a
 * stone: the pattern repeats every 30 in both directions. Joints on a tile's edge are
 * centred on the edge, as the wall's mortar is, so two tiles make one joint between them.
 */

import { TileVariants, tileSvg } from './Tile';

const BASE = '#A99B85';
const JOINT = '#857a66';

const FLAGS = `
    <g stroke="#bcb09b" stroke-width="0.7" opacity="0.8">
        <line x1="0" y1="1.3" x2="30" y2="1.3"/>
        <line x1="0" y1="16.3" x2="30" y2="16.3"/>
    </g>
    <g stroke="${JOINT}" stroke-width="1.1">
        <line x1="0" y1="0" x2="30" y2="0"/>
        <line x1="0" y1="15" x2="30" y2="15"/>
        <line x1="0" y1="30" x2="30" y2="30"/>
        <line x1="0" y1="0" x2="0" y2="15"/>
        <line x1="15" y1="0" x2="15" y2="15"/>
        <line x1="30" y1="0" x2="30" y2="15"/>
        <line x1="7.5" y1="15" x2="7.5" y2="30"/>
        <line x1="22.5" y1="15" x2="22.5" y2="30"/>
    </g>
`;

/** A darker stone and a paler one, laid before the joints so the joints run over them. */
const ODD_STONES = `
    <rect x="15" y="0" width="15" height="15" fill="#9d907a"/>
    <rect x="7.5" y="15" width="15" height="15" fill="#b4a790"/>
`;

const CRACK = `
    <path d="M3.5 4 L6 6.8 L5.2 8.6 L7.8 11.5" stroke="#7a6f5c" stroke-width="0.7" fill="none"/>
`;

/** Weeds where four joints meet (inside the tile, never on its edge), and a pebble. */
const WEEDS = `
    <g stroke="#4f7a3a" stroke-width="1" stroke-linecap="round" fill="none">
        <path d="M15 15.5 Q13.8 12 11.6 10.4"/>
        <path d="M15 15.5 Q15.2 11.6 16.4 9.4"/>
        <path d="M15 15.5 Q17.2 12.8 19.6 12.2"/>
        <path d="M15 15.5 Q12.6 14.6 10.8 15.6"/>
    </g>
    <g stroke="#7aa35a" stroke-width="0.7" stroke-linecap="round" fill="none">
        <path d="M15.1 15 Q15.6 12.4 16.2 11"/>
        <path d="M14.9 15 Q13.6 13 12.4 12"/>
    </g>
    <ellipse cx="21.5" cy="21" rx="1.7" ry="1.2" fill="#8f8473"/>
    <ellipse cx="21.1" cy="20.6" rx="0.8" ry="0.5" fill="#c4b8a3"/>
`;

export const PAVING: TileVariants = {
    common: tileSvg(BASE, FLAGS),
    uncommon: tileSvg(BASE, `${ODD_STONES}${FLAGS}${CRACK}`),
    rare: tileSvg(BASE, `${FLAGS}${WEEDS}`)
};
