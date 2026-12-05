/**
 * What a room is furnished with: crates, shelving, barrels, tables, beds, hearths, counters,
 * altars, statues and notice boards. See `Tile.ts` for the rules.
 *
 * One file for the ten rather than one each, because they share a light, a floor and a
 * handful of parts (planks, a shadow, a candle), and keeping those in one place is what makes
 * a tavern's furniture look as if it came from one workshop.
 *
 * ## Bases
 *
 * - **On the floor's tan:** crate, shelf, barrel, bed, altar, statue, board. Each of these
 *   stands on plain floor far more often than on anything else (see the plan's table).
 * - **Edge to edge, on their own wood:** table and counter. Both come in blocks of cells, and
 *   a top that runs to the edge is what makes a block one table or one counter rather than a
 *   row of small ones.
 * - **On its own brick:** the hearth, which is built into the wall as often as it stands in a
 *   room, and is the hearth's red in `CELL_TYPES`.
 *
 * Everything is lit from the top left, with a short shadow down and to the right, the same
 * light as the rubble and the grave.
 */

import { TileVariants, tileSvg } from './Tile';

/** `CELL_TYPES.floor`. */
const FLOOR = '#DEB887';
const SHADOW = '#b8925f';

/* ---- Shared parts ---------------------------------------------------------- */

const candle = (x: number, y: number): string => `
    <ellipse cx="${x + 0.6}" cy="${y + 4.6}" rx="1.6" ry="0.7" fill="#000" opacity="0.18"/>
    <rect x="${x - 0.9}" y="${y}" width="1.8" height="4.4" rx="0.4" fill="#f2ead2" stroke="#b9ad8c" stroke-width="0.3"/>
    <ellipse cx="${x}" cy="${y - 1.4}" rx="0.8" ry="1.3" fill="#ffcf4d"/>
    <ellipse cx="${x}" cy="${y - 1.1}" rx="0.35" ry="0.7" fill="#fff4c2"/>
`;

/* ---- Crate ----------------------------------------------------------------- */

/** A crate from above: square, planked, braced corner to corner. */
const crate = (x: number, y: number, size: number): string => {
    const s = size;
    return `
        <rect x="${x + 1.4}" y="${y + 1.4}" width="${s}" height="${s}" fill="${SHADOW}"/>
        <rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#9C7A4E" stroke="#5c4428" stroke-width="0.8"/>
        <g stroke="#7d6038" stroke-width="0.5">
            <line x1="${x}" y1="${y + s / 3}" x2="${x + s}" y2="${y + s / 3}"/>
            <line x1="${x}" y1="${y + (2 * s) / 3}" x2="${x + s}" y2="${y + (2 * s) / 3}"/>
        </g>
        <line x1="${x + 1}" y1="${y + 1}" x2="${x + s - 1}" y2="${y + s - 1}" stroke="#6b5030" stroke-width="1.4"/>
        <polyline points="${x + 0.7},${y + s - 0.7} ${x + 0.7},${y + 0.7} ${x + s - 0.7},${y + 0.7}" fill="none" stroke="#b39466" stroke-width="0.5"/>
    `;
};

const STRAW = `
    <g stroke="#e3c472" stroke-width="0.6" stroke-linecap="round">
        <line x1="8" y1="11" x2="14" y2="9"/>
        <line x1="9" y1="13" x2="15.5" y2="12.5"/>
        <line x1="11" y1="10" x2="13" y2="15"/>
        <line x1="14" y1="11" x2="18" y2="13.8"/>
    </g>
`;

export const CRATE: TileVariants = {
    common: tileSvg(FLOOR, crate(6, 6, 17)),
    uncommon: tileSvg(FLOOR, `${crate(3.5, 9, 14)}${crate(14, 3.5, 12)}`),
    rare: tileSvg(FLOOR, `
        <rect x="7.4" y="7.4" width="17" height="17" fill="${SHADOW}"/>
        <rect x="6" y="6" width="17" height="17" fill="#3b2a16" stroke="#5c4428" stroke-width="0.8"/>
        ${STRAW}
        <g transform="rotate(-14 20 10)">
            <rect x="12" y="2.5" width="17" height="6" fill="#9C7A4E" stroke="#5c4428" stroke-width="0.8"/>
            <line x1="12.5" y1="5.5" x2="28.5" y2="5.5" stroke="#7d6038" stroke-width="0.5"/>
        </g>
    `)
};

/* ---- Shelf ----------------------------------------------------------------- */

/**
 * A run of shelving seen from above: a board across the cell, edge to edge, so shelving along
 * a wall is one long run. What is on it changes; the board does not.
 */
const SHELF_BOARD = `
    <rect x="0" y="20" width="30" height="2.4" fill="${SHADOW}"/>
    <rect x="0" y="7" width="30" height="13" fill="#6E5236"/>
    <rect x="0" y="7" width="30" height="1" fill="#8a6a48"/>
    <rect x="0" y="19" width="30" height="1" fill="#4f3a24"/>
`;

/** Jars and a box, with a gap at 11 for whatever stands there: a green jar, or the bottle. */
const JARS_AROUND = `
    <g stroke="#3b2a16" stroke-width="0.5">
        <circle cx="5" cy="13.5" r="2.6" fill="#b5893f"/>
        <rect x="15" y="10" width="5" height="5.5" fill="#c9a875"/>
        <circle cx="24" cy="13.5" r="2.8" fill="#9c6b3b"/>
    </g>
    <g fill="#f2ead2" opacity="0.6">
        <circle cx="4.2" cy="12.6" r="0.6"/>
        <circle cx="23.2" cy="12.6" r="0.6"/>
    </g>
`;

const JARS = `${JARS_AROUND}<circle cx="11" cy="12.5" r="2" fill="#7a9a6a" stroke="#3b2a16" stroke-width="0.5"/>`;

const BOOKS = `
    <g stroke="#2b2014" stroke-width="0.35">
        <rect x="2" y="9" width="2.2" height="9" fill="#7a2e2e"/>
        <rect x="4.2" y="9.6" width="2" height="8.4" fill="#2e4a7a"/>
        <rect x="6.2" y="9" width="2.4" height="9" fill="#5a6b2e"/>
        <rect x="8.6" y="10" width="1.8" height="8" fill="#8a6a2e"/>
        <rect x="13" y="9.4" width="2.2" height="8.6" fill="#4a2e5a"/>
        <rect x="15.2" y="9" width="2.4" height="9" fill="#7a2e2e"/>
        <rect x="17.6" y="9.8" width="2" height="8.2" fill="#2e6a6a"/>
        <rect x="23" y="9" width="2.2" height="9" fill="#8a6a2e"/>
        <rect x="25.2" y="9.6" width="2.2" height="8.4" fill="#2e4a7a"/>
    </g>
    <rect x="20.6" y="10.4" width="2" height="7.6" fill="#5a6b2e" stroke="#2b2014" stroke-width="0.35" transform="rotate(14 21.6 14.2)"/>
`;

const GLOWING_BOTTLE = `
    ${JARS_AROUND}
    <circle cx="11" cy="13" r="4.4" fill="#9cff8a" opacity="0.25"/>
    <circle cx="11" cy="13" r="2.4" fill="#5fd36a" stroke="#2b5a2e" stroke-width="0.5"/>
    <circle cx="10.3" cy="12.2" r="0.7" fill="#e8ffe0"/>
`;

export const SHELF: TileVariants = {
    common: tileSvg(FLOOR, `${SHELF_BOARD}${JARS}`),
    uncommon: tileSvg(FLOOR, `${SHELF_BOARD}${BOOKS}`),
    rare: tileSvg(FLOOR, `${SHELF_BOARD}${GLOWING_BOTTLE}`)
};

/* ---- Barrel ---------------------------------------------------------------- */

/** A barrel from above: the head, its staves, and two hoops. */
const barrel = (cx: number, cy: number, r: number): string => `
    <circle cx="${cx + 1.3}" cy="${cy + 1.3}" r="${r}" fill="${SHADOW}"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#7A5230" stroke="#3b2414" stroke-width="0.8"/>
    <circle cx="${cx}" cy="${cy}" r="${r - 1.2}" fill="none" stroke="#4a4a52" stroke-width="1"/>
    <circle cx="${cx}" cy="${cy}" r="${r * 0.62}" fill="#8f6440"/>
    <g stroke="#6b4626" stroke-width="0.45">
        <line x1="${cx - r * 0.62}" y1="${cy}" x2="${cx + r * 0.62}" y2="${cy}"/>
        <line x1="${cx - r * 0.5}" y1="${cy - r * 0.35}" x2="${cx + r * 0.5}" y2="${cy - r * 0.35}"/>
        <line x1="${cx - r * 0.5}" y1="${cy + r * 0.35}" x2="${cx + r * 0.5}" y2="${cy + r * 0.35}"/>
    </g>
    <circle cx="${cx - r * 0.3}" cy="${cy - r * 0.3}" r="${r * 0.12}" fill="#3b2414"/>
`;

const TAP = `
    <ellipse cx="25" cy="22" rx="3" ry="1.6" fill="#7a5a3a" opacity="0.55"/>
    <rect x="22" y="13.3" width="4.5" height="1.8" rx="0.5" fill="#8a8a92" stroke="#4a4a52" stroke-width="0.4"/>
    <rect x="25.6" y="12.6" width="1.4" height="3.2" fill="#6a6a72"/>
    <circle cx="26.3" cy="17.4" r="0.6" fill="#c99a3c"/>
    <circle cx="26.3" cy="19.4" r="0.45" fill="#c99a3c"/>
`;

export const BARREL: TileVariants = {
    common: tileSvg(FLOOR, barrel(14.5, 14.5, 9)),
    uncommon: tileSvg(FLOOR, `${barrel(10, 10.5, 7)}${barrel(20.5, 20, 6.4)}`),
    rare: tileSvg(FLOOR, `${barrel(13.5, 14.2, 8.6)}${TAP}`)
};

/* ---- Table ----------------------------------------------------------------- */

const TABLE_WOOD = '#A0522D';

/** A plank top, edge to edge both ways, so a block of table cells is one table. */
const TABLE_TOP = `
    <g stroke="#7d3f22" stroke-width="0.6">
        <line x1="0" y1="7.5" x2="30" y2="7.5"/>
        <line x1="0" y1="15" x2="30" y2="15"/>
        <line x1="0" y1="22.5" x2="30" y2="22.5"/>
    </g>
    <g stroke="#b86a40" stroke-width="0.5" opacity="0.8">
        <line x1="0" y1="8.4" x2="30" y2="8.4"/>
        <line x1="0" y1="15.9" x2="30" y2="15.9"/>
        <line x1="0" y1="23.4" x2="30" y2="23.4"/>
        <line x1="0" y1="0.9" x2="30" y2="0.9"/>
    </g>
    <g stroke="#8a4626" stroke-width="0.4" opacity="0.7">
        <path d="M4 3.5 Q9 2.8 14 3.6"/>
        <path d="M16 11 Q21 10.2 26 11.2"/>
        <path d="M6 19 Q11 18.4 15 19.2"/>
        <path d="M18 26.5 Q22 25.8 26 26.6"/>
    </g>
`;

const RUNNER = `
    <rect x="0" y="10" width="30" height="10" fill="#e8e0cc"/>
    <rect x="0" y="10" width="30" height="0.8" fill="#9c2b2b"/>
    <rect x="0" y="19.2" width="30" height="0.8" fill="#9c2b2b"/>
    <g stroke="#d4cab2" stroke-width="0.4">
        <line x1="0" y1="13.3" x2="30" y2="13.3"/>
        <line x1="0" y1="16.6" x2="30" y2="16.6"/>
    </g>
`;

const SUPPER = `
    <ellipse cx="18.6" cy="16.6" rx="5.4" ry="4.4" fill="#000" opacity="0.15"/>
    <ellipse cx="18" cy="16" rx="5.2" ry="4.2" fill="#e9e4d8" stroke="#a9a08c" stroke-width="0.5"/>
    <ellipse cx="18" cy="16" rx="3.2" ry="2.5" fill="#d9d2c0"/>
    <ellipse cx="17.2" cy="15.6" rx="1.6" ry="1" fill="#c48a4a"/>
    <circle cx="19.2" cy="16.8" r="0.9" fill="#7a9a3a"/>
    ${candle(8, 9)}
`;

export const TABLE: TileVariants = {
    common: tileSvg(TABLE_WOOD, TABLE_TOP),
    uncommon: tileSvg(TABLE_WOOD, `${TABLE_TOP}${RUNNER}`),
    rare: tileSvg(TABLE_WOOD, `${TABLE_TOP}${SUPPER}`)
};

/* ---- Bed ------------------------------------------------------------------- */

const BED_FRAME = `
    <rect x="6.6" y="3.4" width="18" height="25" fill="${SHADOW}"/>
    <rect x="5" y="2" width="18" height="25" rx="1" fill="#7a4a22" stroke="#4a2c12" stroke-width="0.7"/>
    <rect x="6.4" y="3.4" width="15.2" height="22.2" fill="#e8e0cc"/>
    <rect x="7.6" y="4.4" width="12.8" height="5" rx="2" fill="#f7f3ea" stroke="#cfc6b0" stroke-width="0.5"/>
`;

const BLANKET = `
    <rect x="6.4" y="11" width="15.2" height="14.6" fill="#CDBBA0"/>
    <rect x="6.4" y="11" width="15.2" height="1.6" fill="#b8a688"/>
    <g stroke="#b8a688" stroke-width="0.4">
        <line x1="6.4" y1="17" x2="21.6" y2="17"/>
        <line x1="6.4" y1="21.5" x2="21.6" y2="21.5"/>
    </g>
`;

/** Thrown back: the blanket folded down to the foot, the sheet showing. */
const THROWN_BACK = `
    <rect x="6.4" y="18.5" width="15.2" height="7.1" fill="#CDBBA0"/>
    <path d="M6.4 18.5 L21.6 18.5 L21.6 20.2 Q14 21.6 6.4 20.2 Z" fill="#b8a688"/>
    <path d="M9 12 Q13 13.5 18 12.2" stroke="#d4ccb8" stroke-width="0.5" fill="none"/>
`;

const CAT = `
    <ellipse cx="15.6" cy="19.6" rx="4.6" ry="3.4" fill="#000" opacity="0.12"/>
    <ellipse cx="15" cy="19" rx="4.4" ry="3.2" fill="#d98a3a"/>
    <path d="M10.8 19.6 Q10 23.4 14.6 22.4" stroke="#d98a3a" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <circle cx="17.6" cy="17.6" r="2" fill="#e39a4a"/>
    <polygon points="16.2,16.4 16.6,14.6 17.6,16" fill="#e39a4a"/>
    <polygon points="18.2,15.8 19.4,14.6 19.4,16.6" fill="#e39a4a"/>
    <g stroke="#a8601e" stroke-width="0.4">
        <line x1="12" y1="18" x2="14" y2="17.6"/>
        <line x1="12.4" y1="20" x2="14.6" y2="19.8"/>
    </g>
`;

export const BED: TileVariants = {
    common: tileSvg(FLOOR, `${BED_FRAME}${BLANKET}`),
    uncommon: tileSvg(FLOOR, `${BED_FRAME}${THROWN_BACK}`),
    rare: tileSvg(FLOOR, `${BED_FRAME}${BLANKET}${CAT}`)
};

/* ---- Hearth ---------------------------------------------------------------- */

const HEARTH_BRICK = '#B5462B';

/** Brick round a fire pit. The bond lines stop at the pit, which sits in the middle. */
const HEARTH_SURROUND = `
    <g stroke="#8a3220" stroke-width="0.8">
        <line x1="0" y1="0" x2="30" y2="0"/>
        <line x1="0" y1="6" x2="30" y2="6"/>
        <line x1="0" y1="24" x2="30" y2="24"/>
        <line x1="0" y1="30" x2="30" y2="30"/>
        <line x1="7.5" y1="0" x2="7.5" y2="6"/>
        <line x1="22.5" y1="0" x2="22.5" y2="6"/>
        <line x1="0" y1="24" x2="0" y2="30"/>
        <line x1="15" y1="24" x2="15" y2="30"/>
        <line x1="30" y1="24" x2="30" y2="30"/>
        <line x1="0" y1="6" x2="0" y2="24"/>
        <line x1="30" y1="6" x2="30" y2="24"/>
    </g>
    <rect x="5" y="7.5" width="20" height="15" rx="1.5" fill="#6b5e54" stroke="#3b332c" stroke-width="0.8"/>
    <rect x="6.6" y="9" width="16.8" height="12" rx="1" fill="#1e1612"/>
`;

const EMBERS = `
    <g fill="#5a2a14">
        <rect x="9" y="15.5" width="12" height="2" rx="1" transform="rotate(-8 15 16.5)"/>
        <rect x="9.5" y="14" width="11" height="2" rx="1" transform="rotate(10 15 15)"/>
    </g>
    <g fill="#e8662a">
        <circle cx="12" cy="17" r="0.9"/>
        <circle cx="15.5" cy="16" r="0.7"/>
        <circle cx="18.5" cy="17.4" r="0.8"/>
    </g>
    <g fill="#ffb347" opacity="0.8">
        <circle cx="13.5" cy="18.2" r="0.5"/>
        <circle cx="17" cy="18.6" r="0.5"/>
    </g>
`;

const FLAME = `
    <ellipse cx="15" cy="15.5" rx="7" ry="5" fill="#ff8a2a" opacity="0.25"/>
    <path d="M15 20 Q10 17 12.5 13 Q13 15.5 14.4 15 Q13.6 11.5 16 10 Q15.6 13 17.6 14.4 Q19 12.6 18.6 11.8 Q21.2 15.8 15 20 Z" fill="#f08a24"/>
    <path d="M15 19.4 Q12.8 17.6 14 15.4 Q14.6 16.8 15.4 16.4 Q15.2 14.6 16.4 13.6 Q16.6 15.6 17.4 16.4 Q17.6 18.6 15 19.4 Z" fill="#ffd34d"/>
`;

const POT = `
    <line x1="7" y1="10" x2="23" y2="10" stroke="#2b2b2b" stroke-width="1"/>
    <line x1="15" y1="10" x2="15" y2="12" stroke="#2b2b2b" stroke-width="0.7"/>
    <ellipse cx="15" cy="15" rx="4.6" ry="3.6" fill="#2f2f33" stroke="#151517" stroke-width="0.6"/>
    <ellipse cx="15" cy="14.2" rx="3.4" ry="2.2" fill="#8a6a3a"/>
    <g fill="#f2ead2" opacity="0.6">
        <circle cx="13.6" cy="13.8" r="0.5"/>
        <circle cx="16.2" cy="14.4" r="0.4"/>
    </g>
`;

export const HEARTH: TileVariants = {
    common: tileSvg(HEARTH_BRICK, `${HEARTH_SURROUND}${EMBERS}`),
    uncommon: tileSvg(HEARTH_BRICK, `${HEARTH_SURROUND}${EMBERS}${FLAME}`),
    rare: tileSvg(HEARTH_BRICK, `${HEARTH_SURROUND}${EMBERS}${FLAME}${POT}`)
};

/* ---- Counter --------------------------------------------------------------- */

const COUNTER_WOOD = '#7B4A2A';

/** Edge to edge, like the table, and darker: a counter is worked on, a table is eaten at. */
const COUNTER_TOP = `
    <g stroke="#5e3820" stroke-width="0.6">
        <line x1="0" y1="10" x2="30" y2="10"/>
        <line x1="0" y1="20" x2="30" y2="20"/>
    </g>
    <g stroke="#94603c" stroke-width="0.5" opacity="0.8">
        <line x1="0" y1="10.9" x2="30" y2="10.9"/>
        <line x1="0" y1="20.9" x2="30" y2="20.9"/>
        <line x1="0" y1="0.9" x2="30" y2="0.9"/>
    </g>
    <g stroke="#6a3f24" stroke-width="0.4" opacity="0.7">
        <path d="M3 5 Q9 4.3 15 5.1"/>
        <path d="M14 15 Q20 14.3 27 15.2"/>
        <path d="M5 25.5 Q11 24.8 17 25.6"/>
    </g>
`;

const LEDGER_AND_SCALES = `
    <rect x="4.6" y="6.4" width="11" height="8" fill="#000" opacity="0.18"/>
    <rect x="4" y="5.8" width="5.2" height="7.6" fill="#f2ead2" stroke="#8a7d5f" stroke-width="0.4"/>
    <rect x="9.2" y="5.8" width="5.2" height="7.6" fill="#ebe2c8" stroke="#8a7d5f" stroke-width="0.4"/>
    <g stroke="#7a6e58" stroke-width="0.35">
        <line x1="5" y1="7.6" x2="8.2" y2="7.6"/>
        <line x1="5" y1="9.2" x2="8.2" y2="9.2"/>
        <line x1="5" y1="10.8" x2="7.6" y2="10.8"/>
        <line x1="10.2" y1="7.6" x2="13.4" y2="7.6"/>
        <line x1="10.2" y1="9.2" x2="12.8" y2="9.2"/>
    </g>
    <line x1="18" y1="20" x2="27" y2="20" stroke="#c9a43a" stroke-width="0.9"/>
    <rect x="22" y="17" width="1" height="6" fill="#a8862a"/>
    <circle cx="18.4" cy="20" r="2.3" fill="#d4af37" stroke="#7a5c12" stroke-width="0.4"/>
    <circle cx="26.6" cy="20" r="2.3" fill="#d4af37" stroke="#7a5c12" stroke-width="0.4"/>
`;

const COINS_AND_BELL = `
    <g fill="#d4af37" stroke="#7a5c12" stroke-width="0.4">
        <circle cx="7" cy="16" r="1.6"/>
        <circle cx="9.6" cy="17.4" r="1.6"/>
        <circle cx="8" cy="18.8" r="1.6"/>
        <circle cx="11.6" cy="15.2" r="1.4"/>
    </g>
    <ellipse cx="21.6" cy="16" rx="4" ry="3.2" fill="#000" opacity="0.18"/>
    <circle cx="21" cy="15.4" r="3.6" fill="#c9a43a" stroke="#7a5c12" stroke-width="0.5"/>
    <circle cx="21" cy="15.4" r="1.6" fill="#e8c86a"/>
    <circle cx="21" cy="15.4" r="0.6" fill="#7a5c12"/>
`;

export const COUNTER: TileVariants = {
    common: tileSvg(COUNTER_WOOD, COUNTER_TOP),
    uncommon: tileSvg(COUNTER_WOOD, `${COUNTER_TOP}${LEDGER_AND_SCALES}`),
    rare: tileSvg(COUNTER_WOOD, `${COUNTER_TOP}${COINS_AND_BELL}`)
};

/* ---- Altar ----------------------------------------------------------------- */

/** A slab across the cell, edge to edge left and right, so a two-cell altar is one slab. */
const ALTAR_SLAB = `
    <rect x="0" y="22.6" width="30" height="2.4" fill="${SHADOW}"/>
    <rect x="0" y="6" width="30" height="16.6" fill="#D9C27A"/>
    <rect x="0" y="6" width="30" height="1.2" fill="#efdca0"/>
    <rect x="0" y="21.2" width="30" height="1.4" fill="#b39c56"/>
    <rect x="0" y="9.5" width="30" height="9.6" fill="none" stroke="#c4ac64" stroke-width="0.6"/>
`;

const ALTAR_CLOTH = `
    <rect x="4" y="6" width="22" height="16.6" fill="#7a2e3e"/>
    <rect x="4" y="6" width="22" height="1.2" fill="#9c4256"/>
    <path d="M15 10.6 L15 18 M11.6 13.4 L18.4 13.4" stroke="#d4af37" stroke-width="1"/>
`;

const OFFERING = `
    <circle cx="15" cy="14.2" r="6" fill="#fff2b0" opacity="0.3"/>
    <ellipse cx="15" cy="14.6" rx="4" ry="2.8" fill="#8a7a6a" stroke="#4a3f34" stroke-width="0.5"/>
    <ellipse cx="15" cy="14.2" rx="2.8" ry="1.7" fill="#ffe28a"/>
    <ellipse cx="14.4" cy="13.8" rx="1" ry="0.6" fill="#fffbe6"/>
`;

export const ALTAR: TileVariants = {
    common: tileSvg(FLOOR, ALTAR_SLAB),
    uncommon: tileSvg(FLOOR, `${ALTAR_SLAB}${candle(7, 10.6)}${candle(23, 10.6)}`),
    rare: tileSvg(FLOOR, `${ALTAR_SLAB}${ALTAR_CLOTH}${OFFERING}`)
};

/* ---- Statue ---------------------------------------------------------------- */

/** Seen from the front, like the headstone: a robed figure on a plinth. */
const STATUE_FIGURE = `
    <ellipse cx="16" cy="27.4" rx="9" ry="1.6" fill="#000" opacity="0.18"/>
    <rect x="7" y="22" width="16" height="5.4" fill="#9a958c" stroke="#5e5a54" stroke-width="0.6"/>
    <rect x="7" y="22" width="16" height="1.2" fill="#c4bfb4"/>
    <path d="M10.6 22 L11.6 12.6 Q15 10.8 18.4 12.6 L19.4 22 Z" fill="#B9B4A8" stroke="#6e6a62" stroke-width="0.6"/>
    <path d="M12 13 L11 18.6 L13 18 Z M18 13 L19 18.6 L17 18 Z" fill="#a39e92"/>
    <circle cx="15" cy="9.2" r="2.8" fill="#c4bfb4" stroke="#6e6a62" stroke-width="0.6"/>
    <path d="M13.4 19 L15 13.6 L16.6 19" stroke="#9a958c" stroke-width="0.6" fill="none"/>
`;

const WEATHERING = `
    <path d="M17.6 13.6 L16.8 16 L17.6 17.2 L16.6 20" stroke="#6e6a62" stroke-width="0.5" fill="none"/>
    <g fill="#5f7a3e">
        <ellipse cx="9.6" cy="24.6" rx="2.4" ry="1.3"/>
        <ellipse cx="20.6" cy="25.6" rx="1.8" ry="1"/>
        <ellipse cx="11.6" cy="20.6" rx="1" ry="1.4"/>
    </g>
    <circle cx="14" cy="8.4" r="0.8" fill="#5f7a3e" opacity="0.8"/>
`;

const BIRD = `
    <path d="M13.6 5.8 Q15.6 3.6 18.2 4.8 L19.8 4.2 L18.6 5.6 Q17.6 6.8 15 6.6 Z" fill="#2b2b33"/>
    <circle cx="17.6" cy="4.6" r="0.35" fill="#f2ead2"/>
    <line x1="15.2" y1="6.5" x2="15" y2="7.2" stroke="#c9a43a" stroke-width="0.4"/>
    <line x1="16.2" y1="6.6" x2="16.2" y2="7.2" stroke="#c9a43a" stroke-width="0.4"/>
`;

export const STATUE: TileVariants = {
    common: tileSvg(FLOOR, STATUE_FIGURE),
    uncommon: tileSvg(FLOOR, `${STATUE_FIGURE}${WEATHERING}`),
    rare: tileSvg(FLOOR, `${STATUE_FIGURE}${BIRD}`)
};

/* ---- Board ----------------------------------------------------------------- */

/** A notice board on two posts, from the front. */
const BOARD_FRAME = `
    <ellipse cx="16" cy="27.6" rx="10" ry="1.4" fill="#000" opacity="0.16"/>
    <rect x="7" y="15" width="1.8" height="12.6" fill="#5c3a1e"/>
    <rect x="21.2" y="15" width="1.8" height="12.6" fill="#5c3a1e"/>
    <rect x="4" y="4" width="22" height="15" fill="#8b6a45" stroke="#4a3220" stroke-width="0.8"/>
    <rect x="4" y="4" width="22" height="1.2" fill="#a8845a"/>
    <polygon points="3,4.4 15,1.6 27,4.4" fill="#5c3a1e"/>
`;

const notice = (x: number, y: number, w: number, h: number, tilt = 0): string => `
    <g transform="rotate(${tilt} ${x + w / 2} ${y + h / 2})">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f2ead2" stroke="#b9ad8c" stroke-width="0.3"/>
        <line x1="${x + 0.8}" y1="${y + 1.6}" x2="${x + w - 0.8}" y2="${y + 1.6}" stroke="#8a7d5f" stroke-width="0.35"/>
        <line x1="${x + 0.8}" y1="${y + 2.8}" x2="${x + w - 1.4}" y2="${y + 2.8}" stroke="#8a7d5f" stroke-width="0.35"/>
        <circle cx="${x + w / 2}" cy="${y + 0.6}" r="0.45" fill="#9c2b2b"/>
    </g>
`;

const WANTED = `
    <g transform="rotate(3 18.5 11.5)">
        <rect x="14.6" y="6" width="8" height="11" fill="#efe2bc" stroke="#a8986a" stroke-width="0.3"/>
        <rect x="15.6" y="6.8" width="6" height="1" fill="#6b1a12"/>
        <circle cx="18.6" cy="11" r="1.8" fill="#c9a875" stroke="#4a3220" stroke-width="0.4"/>
        <path d="M16.4 15 Q18.6 12.8 20.8 15" fill="#4a3220"/>
        <line x1="15.6" y1="16" x2="21.6" y2="16" stroke="#6b1a12" stroke-width="0.4"/>
    </g>
`;

export const BOARD: TileVariants = {
    common: tileSvg(FLOOR, `${BOARD_FRAME}${notice(6.5, 7, 6, 5, -4)}${notice(16, 9, 6.5, 6, 3)}`),
    uncommon: tileSvg(FLOOR, `${BOARD_FRAME}${notice(5.5, 6, 6, 5, -4)}${notice(13, 6.5, 5.5, 5, 2)}${notice(19.5, 7, 5, 6, -2)}${notice(8, 12.4, 7, 5, 3)}${notice(16.5, 12.8, 6, 5, -3)}`),
    rare: tileSvg(FLOOR, `${BOARD_FRAME}${notice(6, 7, 6, 5, -4)}${notice(7, 12.6, 5.5, 4.6, 2)}${WANTED}`)
};
