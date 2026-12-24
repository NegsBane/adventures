/**
 * What a dungeon is built from at the two ends of the construction scale: cave floor at the
 * rough end, mosaic and warped stone at the far one (`elements/Materials.ts`). See `Tile.ts`.
 *
 * - **Cave floor** (`silt`) is the walkable ground of levels 0 and 1, beside bare rock. Quiet,
 *   like every floor.
 * - **Mosaic** is the floor of levels 7 and 8. It is a pattern laid across the floor, so it is
 *   drawn to join: tesserae on a three-unit grid that runs off every edge, a diamond in the
 *   middle of each tile, and a quarter of another diamond in each corner, so where four tiles
 *   meet the quarters make a whole.
 * - **Warped stone** is the wall of level 8, the one that *"ought not to be possible"*. Courses
 *   like dressed stone's, but curved: every course still meets the tile's edge at the same
 *   heights (0, 10, 20, 30), so a wall of it joins, and only what happens in between is wrong.
 */

import { TileVariants, tileSvg } from './Tile';

/* ---- Cave floor ------------------------------------------------------------ */

/** `CELL_TYPES.silt`, and the ground a territory's marking is laid on (`Markings.ts`). */
export const SILT = '#6B6154';

export const GRIT = `
    <g fill="#5d5448">
        <circle cx="6" cy="7" r="0.6"/>
        <circle cx="22" cy="5" r="0.5"/>
        <circle cx="14" cy="18" r="0.55"/>
        <circle cx="25" cy="23" r="0.6"/>
        <circle cx="8" cy="25" r="0.5"/>
    </g>
    <g fill="#7b7163">
        <circle cx="17" cy="10" r="0.6"/>
        <circle cx="4.5" cy="16" r="0.5"/>
        <circle cx="20" cy="27" r="0.5"/>
        <ellipse cx="11" cy="12" rx="1" ry="0.7"/>
    </g>
`;

const PUDDLE = `
    <ellipse cx="15.5" cy="15.5" rx="6.5" ry="3.8" fill="#4a5258"/>
    <ellipse cx="15.5" cy="15.5" rx="6.5" ry="3.8" fill="none" stroke="#5a5048" stroke-width="0.6"/>
    <path d="M11.5 14.4 Q14 13.2 16.5 14" stroke="#8a9aa4" stroke-width="0.6" fill="none" stroke-linecap="round"/>
`;

/** A few small pale caps, the ones that grow on any damp floor (not the fungal fill). */
const PALE_CAPS = `
    <g fill="#5d5448" opacity="0.6">
        <ellipse cx="13.6" cy="17.4" rx="2" ry="0.7"/>
        <ellipse cx="18.4" cy="16.4" rx="1.6" ry="0.6"/>
    </g>
    <g stroke="#cfc7b6" stroke-width="0.6">
        <line x1="13" y1="14.5" x2="13" y2="17"/>
        <line x1="17.8" y1="13.8" x2="17.8" y2="16"/>
        <line x1="15.6" y1="16" x2="15.6" y2="18"/>
    </g>
    <g fill="#ece4d2" stroke="#b9ad98" stroke-width="0.3">
        <ellipse cx="13" cy="14.3" rx="1.8" ry="1"/>
        <ellipse cx="17.8" cy="13.6" rx="1.4" ry="0.8"/>
        <ellipse cx="15.6" cy="15.9" rx="1.1" ry="0.6"/>
    </g>
`;

export const CAVE_FLOOR: TileVariants = {
    common: tileSvg(SILT, GRIT),
    uncommon: tileSvg(SILT, `${GRIT}${PUDDLE}`),
    rare: tileSvg(SILT, `${GRIT}${PALE_CAPS}`)
};

/* ---- Mosaic ---------------------------------------------------------------- */

const MOSAIC = '#C2A878';

const diamond = (cx: number, cy: number, r: number, fill: string): string =>
    `<polygon points="${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}" fill="${fill}"/>`;

/** The figure: a terracotta diamond with a cream heart, and blue-grey quarters at the corners. */
const FIGURE = `
    ${diamond(15, 15, 9, '#a0603a')}
    ${diamond(15, 15, 4.5, '#ece0bc')}
    ${diamond(0, 0, 6, '#6b7f8f')}
    ${diamond(30, 0, 6, '#6b7f8f')}
    ${diamond(0, 30, 6, '#6b7f8f')}
    ${diamond(30, 30, 6, '#6b7f8f')}
`;

/** The grid the tesserae are set in, every three units, running off all four edges. */
const TESSERAE = `
    <g stroke="#9c845a" stroke-width="0.35" opacity="0.9">
        ${Array.from({ length: 11 }, (_, i) => `<line x1="${i * 3}" y1="0" x2="${i * 3}" y2="30"/>`).join('')}
        ${Array.from({ length: 11 }, (_, i) => `<line x1="0" y1="${i * 3}" x2="30" y2="${i * 3}"/>`).join('')}
    </g>
`;

/** A few tesserae gone, the bed showing where they were. On whole grid squares, never an edge. */
const MISSING = `
    <g fill="#5a4a36">
        <rect x="6" y="9" width="3" height="3"/>
        <rect x="9" y="9" width="3" height="3"/>
        <rect x="9" y="12" width="3" height="3"/>
        <rect x="21" y="18" width="3" height="3"/>
        <rect x="18" y="24" width="3" height="3"/>
    </g>
`;

/** Part of a medallion: rings of gold and terracotta, and a star, laid over the middle. */
const MEDALLION = `
    <circle cx="15" cy="15" r="10" fill="#a0603a"/>
    <circle cx="15" cy="15" r="8" fill="#d4b04a"/>
    <circle cx="15" cy="15" r="6" fill="#2f4a6a"/>
    <polygon points="15,9.6 16.4,13.6 20.4,13.6 17.2,16 18.4,20 15,17.6 11.6,20 12.8,16 9.6,13.6 13.6,13.6" fill="#ece0bc"/>
`;

export const MOSAIC_TILES: TileVariants = {
    common: tileSvg(MOSAIC, `${FIGURE}${TESSERAE}`),
    uncommon: tileSvg(MOSAIC, `${FIGURE}${MISSING}${TESSERAE}`),
    rare: tileSvg(MOSAIC, `${FIGURE}${MEDALLION}${TESSERAE}`)
};

/* ---- Warped stone ---------------------------------------------------------- */

const WARPED = '#6A4C93';

/**
 * Courses that bow and joints that lean. Each course meets both edges at 0, 10, 20 or 30, as
 * dressed stone's do, so a wall of warped stone joins; it is only between the edges that the
 * geometry goes wrong.
 */
const WARPED_COURSES = `
    <g fill="#5d4284">
        <path d="M0 10 Q8 6 15 11 T30 10 L30 20 Q22 24 15 19 T0 20 Z"/>
    </g>
    <g fill="none" stroke="#7d5fa8" stroke-width="0.7" opacity="0.8">
        <path d="M0 1.2 Q8 -1 15 2.4 T30 1.2"/>
        <path d="M0 11.2 Q8 7.2 15 12.2 T30 11.2"/>
        <path d="M0 21.2 Q8 25 15 20.4 T30 21.2"/>
    </g>
    <g fill="none" stroke="#3f2a62" stroke-width="1.1">
        <path d="M0 0 Q8 -2 15 1.4 T30 0"/>
        <path d="M0 10 Q8 6 15 11 T30 10"/>
        <path d="M0 20 Q8 24 15 19 T30 20"/>
        <path d="M0 30 Q8 32 15 28.6 T30 30"/>
        <path d="M13 1.4 Q16 6 14.4 10.8"/>
        <path d="M5 8.2 Q2 14 6.6 21.6"/>
        <path d="M23 11 Q27 15 22 21"/>
        <path d="M16 19.2 Q12.6 24 16.6 29.2"/>
    </g>
`;

const VEINS = `
    <g fill="none" stroke="#b98ad8" stroke-width="0.5" opacity="0.7">
        <path d="M7 4 Q9 6.5 8 8.5"/>
        <path d="M19 13 Q20.5 15.5 19.4 17.8"/>
        <path d="M8 23 Q10 25.5 9.4 27.6"/>
    </g>
`;

const RUNE = `
    <circle cx="15" cy="15" r="5.6" fill="#c89aff" opacity="0.18"/>
    <g fill="none" stroke="#d8b8ff" stroke-width="0.8" stroke-linecap="round">
        <circle cx="15" cy="15" r="3.4"/>
        <path d="M15 11.6 L15 18.4 M12.2 13.2 L17.8 16.8"/>
    </g>
`;

/** An eye in the stone, wide open, with a slit pupil. */
const EYE = `
    <path d="M8 15 Q15 8.4 22 15 Q15 21.6 8 15 Z" fill="#3f2a62"/>
    <path d="M9 15 Q15 9.6 21 15 Q15 20.4 9 15 Z" fill="#efe6f4"/>
    <circle cx="15" cy="15" r="3.6" fill="#a04ad0"/>
    <circle cx="15" cy="15" r="3.6" fill="none" stroke="#5a2a7a" stroke-width="0.5"/>
    <ellipse cx="15" cy="15" rx="0.8" ry="2.8" fill="#14081e"/>
    <circle cx="13.8" cy="13.6" r="0.7" fill="#ffffff"/>
`;

export const WARPED_STONE: TileVariants = {
    common: tileSvg(WARPED, `${WARPED_COURSES}${VEINS}`),
    uncommon: tileSvg(WARPED, `${WARPED_COURSES}${VEINS}${RUNE}`),
    rare: tileSvg(WARPED, `${WARPED_COURSES}${EYE}`)
};
