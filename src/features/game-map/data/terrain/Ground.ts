/**
 * Open ground away from the meadows: sand and snow. See `Tile.ts`.
 *
 * Both are verges as well as wilderness. Sand is the ground round a coastal or desert town and
 * under a fight in the dunes; snow is the same for the tundra (`TownThemes.ts`,
 * `WildernessMaps.ts`). Walkable, and as quiet as the floor for the same reason: tokens stand
 * on it.
 */

import { TileVariants, tileSvg } from './Tile';

/* ---- Sand ------------------------------------------------------------------ */

const SAND = '#D4C08A';

/** Wind ripples: a dark trough and a lit crest, kept off the edges. */
const RIPPLES = `
    <g fill="none" stroke-linecap="round">
        <path d="M4 7 Q9 5 14 7 T23 7" stroke="#c2ad74" stroke-width="0.8"/>
        <path d="M4 6.2 Q9 4.2 14 6.2 T23 6.2" stroke="#e2d2a2" stroke-width="0.5"/>
        <path d="M7 16 Q12 14 17 16 T26 16" stroke="#c2ad74" stroke-width="0.8"/>
        <path d="M7 15.2 Q12 13.2 17 15.2 T26 15.2" stroke="#e2d2a2" stroke-width="0.5"/>
        <path d="M3.5 24.5 Q8.5 22.5 13.5 24.5 T22.5 24.5" stroke="#c2ad74" stroke-width="0.8"/>
        <path d="M3.5 23.7 Q8.5 21.7 13.5 23.7 T22.5 23.7" stroke="#e2d2a2" stroke-width="0.5"/>
    </g>
`;

const SHELL_AND_PEBBLES = `
    <g fill="#a8966a">
        <ellipse cx="9" cy="11" rx="1.1" ry="0.8"/>
        <ellipse cx="22" cy="20" rx="1.3" ry="0.9"/>
        <ellipse cx="25" cy="11.5" rx="0.8" ry="0.6"/>
    </g>
    <path d="M17 19.5 L14.6 22.6 Q17 24 19.4 22.6 Z" fill="#f1e4d0" stroke="#bfa98a" stroke-width="0.4"/>
    <g stroke="#cdb898" stroke-width="0.35">
        <line x1="17" y1="19.8" x2="15.6" y2="22.8"/>
        <line x1="17" y1="19.8" x2="17" y2="23.4"/>
        <line x1="17" y1="19.8" x2="18.4" y2="22.8"/>
    </g>
`;

/** A bleached skull, half sunk, horns and all: something did not make it across. */
const SKULL = `
    <ellipse cx="15.6" cy="17.4" rx="5" ry="2" fill="#bfa974" opacity="0.6"/>
    <path d="M11 10.5 Q8 9 7 11.5 Q9 11 11.2 12" fill="#ece4cf" stroke="#b9ad8c" stroke-width="0.4"/>
    <path d="M19 10.5 Q22 9 23 11.5 Q21 11 18.8 12" fill="#ece4cf" stroke="#b9ad8c" stroke-width="0.4"/>
    <path d="M11 11 Q15 8.6 19 11 L18 16 Q15 18.4 12 16 Z" fill="#f2ecdc" stroke="#b9ad8c" stroke-width="0.5"/>
    <g fill="#6e6248">
        <ellipse cx="13.4" cy="12.6" rx="1" ry="1.1"/>
        <ellipse cx="16.6" cy="12.6" rx="1" ry="1.1"/>
        <ellipse cx="14.4" cy="15.6" rx="0.35" ry="0.5"/>
        <ellipse cx="15.6" cy="15.6" rx="0.35" ry="0.5"/>
    </g>
`;

export const SAND_TILES: TileVariants = {
    common: tileSvg(SAND, RIPPLES),
    uncommon: tileSvg(SAND, `${RIPPLES}${SHELL_AND_PEBBLES}`),
    rare: tileSvg(SAND, `
        <path d="M4 7 Q9 5 14 7 T23 7" stroke="#c2ad74" stroke-width="0.8" fill="none"/>
        <path d="M3.5 24.5 Q8.5 22.5 13.5 24.5 T22.5 24.5" stroke="#c2ad74" stroke-width="0.8" fill="none"/>
        ${SKULL}
    `)
};

/* ---- Snow ------------------------------------------------------------------ */

const SNOW = '#DCE6EE';

/** Soft blue hollows and a little sparkle. */
const HOLLOWS = `
    <g fill="#cbd8e4">
        <ellipse cx="9" cy="9" rx="4.5" ry="2.2"/>
        <ellipse cx="21" cy="19" rx="5" ry="2.4"/>
        <ellipse cx="8" cy="23" rx="3" ry="1.4"/>
    </g>
    <g fill="#ffffff">
        <circle cx="17" cy="7" r="0.5"/>
        <circle cx="12.5" cy="15" r="0.4"/>
        <circle cx="24" cy="26" r="0.45"/>
        <circle cx="4.5" cy="15.5" r="0.4"/>
    </g>
`;

const DRIFTS = `
    <g fill="none" stroke-linecap="round">
        <path d="M3.5 13 Q10 9.5 17 12.5 T27 11" stroke="#bccbd9" stroke-width="0.9"/>
        <path d="M3.5 12.2 Q10 8.7 17 11.7 T27 10.2" stroke="#f4f8fb" stroke-width="0.6"/>
        <path d="M6 27 Q13 23.5 20 26 T26.5 25" stroke="#bccbd9" stroke-width="0.8"/>
    </g>
`;

/** A line of paw prints crossing the snow, kept clear of the edges. */
const paw = (x: number, y: number): string => `
    <g fill="#9fb2c4">
        <ellipse cx="${x}" cy="${y + 0.6}" rx="0.9" ry="0.75"/>
        <circle cx="${x - 0.9}" cy="${y - 0.6}" r="0.35"/>
        <circle cx="${x - 0.3}" cy="${y - 0.95}" r="0.35"/>
        <circle cx="${x + 0.35}" cy="${y - 0.95}" r="0.35"/>
        <circle cx="${x + 0.95}" cy="${y - 0.6}" r="0.35"/>
    </g>
`;

const TRACKS = [[5, 24], [8, 21.5], [10, 18], [13, 15.5], [15, 12], [18, 9.5], [20, 6], [23, 4.5]]
    .map(([x, y]) => paw(x, y)).join('');

export const SNOW_TILES: TileVariants = {
    common: tileSvg(SNOW, HOLLOWS),
    uncommon: tileSvg(SNOW, `${HOLLOWS}${DRIFTS}`),
    rare: tileSvg(SNOW, `${HOLLOWS}${TRACKS}`)
};
