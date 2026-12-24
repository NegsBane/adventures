/**
 * Dressed stone, three ways. See `Tile.ts` for the rules.
 *
 * - **common**: squared grey blocks in courses, each with a lit top edge and a shadowed foot.
 * - **uncommon**: a block from another bed, a paler one, and a corner knocked off a third.
 * - **rare**: an iron ring set into the stone, with rust run down from it.
 *
 * The wall's brick is the brown wall of a house; this is the grey wall of a keep, a crypt or a
 * city's better streets. Larger blocks than the brick's, three courses to a tile rather than
 * four, so the two never read as the same wall in different colours. It tiles the same way:
 * a period of 30 both ways, and edge joints centred on the edge.
 */

import { TileVariants, tileSvg } from './Tile';

const BASE = '#9A9086';
const JOINT = '#6e665e';

/** Courses at 0, 10 and 20. Rows 0 and 2 jointed at 0, 15 and 30; row 1 at 7.5 and 22.5. */
const ASHLAR = `
    <g stroke="#b5ada2" stroke-width="0.8">
        <line x1="0" y1="1.1" x2="30" y2="1.1"/>
        <line x1="0" y1="11.1" x2="30" y2="11.1"/>
        <line x1="0" y1="21.1" x2="30" y2="21.1"/>
    </g>
    <g stroke="#857c72" stroke-width="0.9">
        <line x1="0" y1="8.9" x2="30" y2="8.9"/>
        <line x1="0" y1="18.9" x2="30" y2="18.9"/>
        <line x1="0" y1="28.9" x2="30" y2="28.9"/>
    </g>
    <g stroke="${JOINT}" stroke-width="1.1">
        <line x1="0" y1="0" x2="30" y2="0"/>
        <line x1="0" y1="10" x2="30" y2="10"/>
        <line x1="0" y1="20" x2="30" y2="20"/>
        <line x1="0" y1="30" x2="30" y2="30"/>
        <line x1="0" y1="0" x2="0" y2="10"/>
        <line x1="15" y1="0" x2="15" y2="10"/>
        <line x1="30" y1="0" x2="30" y2="10"/>
        <line x1="7.5" y1="10" x2="7.5" y2="20"/>
        <line x1="22.5" y1="10" x2="22.5" y2="20"/>
        <line x1="0" y1="20" x2="0" y2="30"/>
        <line x1="15" y1="20" x2="15" y2="30"/>
        <line x1="30" y1="20" x2="30" y2="30"/>
    </g>
`;

/** Laid before the joints, so the joints run over them. */
const ODD_BLOCKS = `
    <rect x="15" y="0" width="15" height="10" fill="#8b8278"/>
    <rect x="7.5" y="10" width="15" height="10" fill="#a8a095"/>
`;

const CHIP = `
    <polygon points="11.8,20.6 14.4,20.6 14.4,23.6 12.6,22.6" fill="${JOINT}"/>
`;

/** A tethering ring on its staple, in the middle block where nothing cuts it. */
const RING = `
    <rect x="14" y="12.2" width="2" height="2.2" fill="#2b2b2b"/>
    <path d="M15 19.5 L15.3 23 L14.9 26.5" stroke="#8a5a3a" stroke-width="1.4" opacity="0.55" fill="none"/>
    <circle cx="15" cy="16.9" r="2.9" fill="none" stroke="#3b3b3b" stroke-width="1.3"/>
    <path d="M12.6 15.6 A2.9 2.9 0 0 1 15 14" stroke="#7a7a7a" stroke-width="0.6" fill="none"/>
`;

export const MASONRY: TileVariants = {
    common: tileSvg(BASE, ASHLAR),
    uncommon: tileSvg(BASE, `${ODD_BLOCKS}${ASHLAR}${CHIP}`),
    rare: tileSvg(BASE, `${ASHLAR}${RING}`)
};
