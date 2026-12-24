/**
 * What a party builds at a base (`bases/data/TileRecipes.ts`), where the game had no picture
 * of its own for it. Three pictures each, by the rules in `Tile.ts`: the plain one most of the
 * time, a little more on the uncommon one, something worth a glance on the rare one.
 *
 * Everything else a base builds reuses a picture the game already draws: a flagstone floor is
 * paving, a stone wall is masonry, a brick wall is the wall, a mosaic is mosaic, and a bed, a
 * table, a shelf, a bench, a crate and a fence are the furnishings they always were.
 */

import { TileVariants, tileSvg } from './Tile';

/* ---- Ground and roads ------------------------------------------------------ */

/** Tamped earth: a dirt floor or a dirt road. */
const EARTH = '#8A7650';
const EARTH_SPECKS = `
    <g fill="#7a6644">
        <circle cx="6" cy="7" r="0.7"/><circle cx="21" cy="11" r="0.6"/><circle cx="12" cy="22" r="0.7"/>
        <circle cx="25" cy="25" r="0.5"/>
    </g>
`;
const EARTH_RUTS = `<path d="M0 12 Q15 10 30 12 M0 19 Q15 17 30 19" stroke="#76633f" stroke-width="0.9" fill="none" opacity="0.7"/>`;
const EARTH_STONE = `<ellipse cx="18" cy="16" rx="2" ry="1.4" fill="#a0978a" stroke="#6b6154" stroke-width="0.4"/>`;

export const DIRT: TileVariants = {
    common: tileSvg(EARTH, EARTH_SPECKS),
    uncommon: tileSvg(EARTH, `${EARTH_SPECKS}${EARTH_RUTS}`),
    rare: tileSvg(EARTH, `${EARTH_SPECKS}${EARTH_STONE}`)
};

/** Boards laid end to end, the joints staggered. */
const WOOD = '#A87A4A';
const BOARDS = `
    <g stroke="#7a5430" stroke-width="0.7">
        <line x1="0" y1="7.5" x2="30" y2="7.5"/><line x1="0" y1="15" x2="30" y2="15"/>
        <line x1="0" y1="22.5" x2="30" y2="22.5"/>
        <line x1="10" y1="0" x2="10" y2="7.5"/><line x1="22" y1="7.5" x2="22" y2="15"/>
        <line x1="6" y1="15" x2="6" y2="22.5"/><line x1="18" y1="22.5" x2="18" y2="30"/>
    </g>
`;
const KNOT = `<ellipse cx="15" cy="11" rx="1.4" ry="0.8" fill="#7a5430"/>`;
const NAILS = `<g fill="#3b3b3b"><circle cx="9" cy="3.8" r="0.4"/><circle cx="11" cy="3.8" r="0.4"/><circle cx="21" cy="11.2" r="0.4"/><circle cx="23" cy="11.2" r="0.4"/></g>`;

export const PLANKS: TileVariants = {
    common: tileSvg(WOOD, BOARDS),
    uncommon: tileSvg(WOOD, `${BOARDS}${KNOT}`),
    rare: tileSvg(WOOD, `${BOARDS}${KNOT}${NAILS}`)
};

/** Loose gravel: a scatter of small stones. */
const GRAVEL_BASE = '#9A958C';
const PEBBLES = `
    <g fill="#837e75">
        <circle cx="4" cy="5" r="1"/><circle cx="11" cy="9" r="0.9"/><circle cx="19" cy="4" r="1.1"/>
        <circle cx="26" cy="12" r="0.9"/><circle cx="7" cy="17" r="1.1"/><circle cx="15" cy="21" r="0.9"/>
        <circle cx="23" cy="24" r="1"/><circle cx="3" cy="27" r="0.8"/><circle cx="28" cy="29" r="0.7"/>
    </g>
    <g fill="#b3aea4"><circle cx="13" cy="14" r="0.8"/><circle cx="22" cy="17" r="0.7"/><circle cx="8" cy="25" r="0.7"/></g>
`;
const WEED = `<path d="M17 28 L16 24 M17 28 L18.5 24.5 M17 28 L17.5 23.5" stroke="#5f8a3a" stroke-width="0.8"/>`;
const PUDDLE = `<ellipse cx="10" cy="11" rx="3.4" ry="1.6" fill="#7f9fb0" opacity="0.7"/>`;

export const GRAVEL: TileVariants = {
    common: tileSvg(GRAVEL_BASE, PEBBLES),
    uncommon: tileSvg(GRAVEL_BASE, `${PEBBLES}${WEED}`),
    rare: tileSvg(GRAVEL_BASE, `${PEBBLES}${PUDDLE}`)
};

/** Rounded setts in rows. */
const SETT_BASE = '#6a665f';
const setts = (fill: string) => `
    <g fill="${fill}" stroke="#55514a" stroke-width="0.5">
        ${[0, 1, 2, 3, 4].map(row => [0, 1, 2, 3].map(col => {
            const x = col * 7.5 + (row % 2 ? 3.75 : 0);
            return `<rect x="${x + 0.6}" y="${row * 6 + 0.6}" width="6.3" height="4.8" rx="1.6"/>`;
        }).join('')).join('')}
    </g>
`;
const ODD_SETT = `<rect x="15.6" y="12.6" width="6.3" height="4.8" rx="1.6" fill="#958a7a" stroke="#55514a" stroke-width="0.5"/>`;

export const COBBLES: TileVariants = {
    common: tileSvg(SETT_BASE, setts('#7e7a74')),
    uncommon: tileSvg(SETT_BASE, `${setts('#7e7a74')}${ODD_SETT}`),
    rare: tileSvg(SETT_BASE, `${setts('#7e7a74')}${ODD_SETT}${WEED}`)
};

/* ---- Walls ----------------------------------------------------------------- */

/** Upright logs, sharpened at the top, the bark side out. */
const LOG_BASE = '#4a321c';
const logs = (fill: string) => `
    <g fill="${fill}" stroke="#3b2412" stroke-width="0.6">
        ${[0, 1, 2, 3, 4].map(i => `<path d="M${i * 6 + 0.4} 30 L${i * 6 + 0.4} 4 L${i * 6 + 3} 0.6 L${i * 6 + 5.6} 4 L${i * 6 + 5.6} 30 Z"/>`).join('')}
    </g>
    <rect x="0" y="12" width="30" height="1.6" fill="#3b2412"/>
`;
const LASHING = `<rect x="0" y="22" width="30" height="1.4" fill="#8a6a3a"/>`;
const MOSS_ON_LOG = `<ellipse cx="9" cy="26" rx="2.2" ry="1.2" fill="#5f8a3a" opacity="0.8"/>`;

export const TIMBER_WALL: TileVariants = {
    common: tileSvg(LOG_BASE, logs('#6B4A2A')),
    uncommon: tileSvg(LOG_BASE, `${logs('#6B4A2A')}${LASHING}`),
    rare: tileSvg(LOG_BASE, `${logs('#6B4A2A')}${LASHING}${MOSS_ON_LOG}`)
};

/** Heavy boards held by iron straps and rivets. */
const IRON_BASE = '#4a3220';
const BANDED = `
    <g stroke="#3b2412" stroke-width="0.6">
        <line x1="7.5" y1="0" x2="7.5" y2="30"/><line x1="15" y1="0" x2="15" y2="30"/><line x1="22.5" y1="0" x2="22.5" y2="30"/>
    </g>
    <g fill="#5A5E66"><rect x="0" y="5" width="30" height="3"/><rect x="0" y="21" width="30" height="3"/></g>
    <g fill="#9aa0a8"><circle cx="4" cy="6.5" r="0.7"/><circle cx="11" cy="6.5" r="0.7"/><circle cx="19" cy="6.5" r="0.7"/><circle cx="26" cy="6.5" r="0.7"/>
    <circle cx="4" cy="22.5" r="0.7"/><circle cx="11" cy="22.5" r="0.7"/><circle cx="19" cy="22.5" r="0.7"/><circle cx="26" cy="22.5" r="0.7"/></g>
`;
const RUST = `<path d="M11 8 Q12 11 11.4 13" stroke="#8a4a2a" stroke-width="0.8" fill="none" opacity="0.8"/>`;
const STUD = `<circle cx="15" cy="14.5" r="1.6" fill="#7a7e86" stroke="#3e4248" stroke-width="0.5"/>`;

export const IRON_WALL: TileVariants = {
    common: tileSvg(IRON_BASE, `<rect width="30" height="30" fill="#6b4a2a"/>${BANDED}`),
    uncommon: tileSvg(IRON_BASE, `<rect width="30" height="30" fill="#6b4a2a"/>${BANDED}${RUST}`),
    rare: tileSvg(IRON_BASE, `<rect width="30" height="30" fill="#6b4a2a"/>${BANDED}${STUD}`)
};

/* ---- Stores ---------------------------------------------------------------- */

/** On the ground they stand on, as `Tile.ts` asks: a store stands on earth. */
const STAND = '#8A7650';

/** A rack of sawn timber, ends towards you. */
const RACK = `
    <rect x="3" y="4" width="2" height="23" fill="#5a3a1e"/><rect x="25" y="4" width="2" height="23" fill="#5a3a1e"/>
    <g fill="#c8955a" stroke="#7a5430" stroke-width="0.5">
        ${[0, 1, 2].map(row => [0, 1, 2, 3].map(col =>
            `<circle cx="${8 + col * 4.7}" cy="${9 + row * 6.5}" r="2.2"/>`).join('')).join('')}
    </g>
`;
const RINGS = `<g fill="none" stroke="#7a5430" stroke-width="0.3"><circle cx="8" cy="9" r="1"/><circle cx="17.4" cy="15.5" r="1"/></g>`;
const AXE_LEANT = `<line x1="27" y1="27" x2="22" y2="18" stroke="#6b4423" stroke-width="1"/><path d="M21 17 L24 16 L23.4 19.4 Z" fill="#9aa0a8"/>`;

export const LUMBER_RACK: TileVariants = {
    common: tileSvg(STAND, RACK),
    uncommon: tileSvg(STAND, `${RACK}${RINGS}`),
    rare: tileSvg(STAND, `${RACK}${RINGS}${AXE_LEANT}`)
};

/** A plank bin heaped with ore and stone. */
const BIN = `
    <path d="M4 12 L26 12 L24 27 L6 27 Z" fill="#7a5430" stroke="#4a3220" stroke-width="0.7"/>
    <g fill="#6e6a64" stroke="#4a4640" stroke-width="0.4">
        <circle cx="9" cy="11" r="2.4"/><circle cx="14" cy="9.6" r="2.8"/><circle cx="19.6" cy="10.6" r="2.4"/><circle cx="23" cy="11.6" r="1.6"/>
    </g>
    <line x1="5" y1="19" x2="25" y2="19" stroke="#4a3220" stroke-width="0.6"/>
`;
const ORE_GLINT = `<g fill="#c87a3a"><circle cx="14" cy="9" r="0.8"/><circle cx="20" cy="10.4" r="0.6"/></g>`;
const SPILLED = `<g fill="#6e6a64"><circle cx="27" cy="27" r="1"/><circle cx="3.6" cy="28" r="0.8"/></g>`;

export const ORE_BIN: TileVariants = {
    common: tileSvg(STAND, BIN),
    uncommon: tileSvg(STAND, `${BIN}${ORE_GLINT}`),
    rare: tileSvg(STAND, `${BIN}${ORE_GLINT}${SPILLED}`)
};

/** A small raised granary: a thatched roof on posts over the store. */
const GRANARY_BODY = `
    <rect x="7" y="22" width="2" height="6" fill="#5a3a1e"/><rect x="21" y="22" width="2" height="6" fill="#5a3a1e"/>
    <rect x="6" y="13" width="18" height="10" fill="#b89a5a" stroke="#7a6034" stroke-width="0.6"/>
    <path d="M3 14 L15 3 L27 14 Z" fill="#d6b56a" stroke="#9a7a3a" stroke-width="0.7"/>
    <g stroke="#9a7a3a" stroke-width="0.4"><line x1="9" y1="11" x2="15" y2="5"/><line x1="21" y1="11" x2="15" y2="5"/></g>
    <rect x="13" y="16" width="4" height="7" fill="#5a3a1e"/>
`;
const SACK = `<path d="M24 27 Q23 22 26 21.5 Q29 22 28 27 Z" fill="#d8c49a" stroke="#8a7550" stroke-width="0.4"/>`;
const BIRD = `<path d="M18 5 Q19 4 20 5 Q21 4 22 5" stroke="#3b2412" stroke-width="0.5" fill="none"/>`;

export const GRANARY: TileVariants = {
    common: tileSvg(STAND, GRANARY_BODY),
    uncommon: tileSvg(STAND, `${GRANARY_BODY}${SACK}`),
    rare: tileSvg(STAND, `${GRANARY_BODY}${SACK}${BIRD}`)
};
