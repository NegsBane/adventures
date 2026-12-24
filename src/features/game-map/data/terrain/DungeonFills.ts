/**
 * What fills a gap in a dungeon: lava, ice, crystal, fungus and roots (`elements/Fills.ts`).
 * See `Tile.ts`.
 *
 * A fill is the same drawing as a river, a band through the floor, filled with something else,
 * and every one of them blocks movement. So each has to look like something you cannot walk
 * on: a molten crust, a frozen fall, a seam of shards, a mass of caps, a tangle of roots.
 *
 * Fills come in bands, so each is drawn to join. Lava's glowing seams and ice's pale ground run
 * to the edges; the crystal and fungus masses fill their cells; and the roots are a connected
 * pattern in the way the fence is not: every root crosses the tile's edge at one of eight fixed
 * points, the same eight on every tile, so a root leaving one cell always finds the root
 * entering the next.
 */

import { TileVariants, tileSvg } from './Tile';

/* ---- Lava ------------------------------------------------------------------ */

const LAVA = '#C4501E';

/** Crust plates, inset from the edges so the glowing seams run from one tile into the next. */
const plates = (pts: string[]): string => `
    <g fill="#3a1c12" stroke="#5a2a16" stroke-width="0.6">
        ${pts.map(p => `<polygon points="${p}"/>`).join('')}
    </g>
`;

const BROAD_PLATES = plates([
    '2,2 13,1.6 14.6,10 9,13.6 1.6,11',
    '16.4,1.6 28,2.4 28.4,12 18,13 15.6,8',
    '1.6,13.6 10,15.6 12.6,27.6 2.4,28.4',
    '12.6,15 27.6,14.4 28.4,28 14.8,28.6'
]);

const SMALL_PLATES = plates([
    '2,2 10,1.8 11,8 3,9.6',
    '12.6,1.8 20,2.4 19,9 12.4,9.8',
    '21.6,2 28,2.4 28.2,10.6 21,10.4',
    '2,11.6 9.6,11 10.6,19 2.4,19.4',
    '12.4,11.6 19.4,11 19.6,18.6 12.2,19',
    '21.4,12.4 28.2,12 28,19.6 21.4,20.6',
    '2.4,21.4 10.4,21 9.8,28.2 2.2,28',
    '12.4,20.8 19.4,20.6 20,28.4 11.8,28',
    '21.6,22.6 28,21.8 28.2,28.2 21,28.4'
]);

/** The hottest line down the middle of each seam. */
const GLOW = `
    <g stroke="#ffb347" stroke-width="0.7" opacity="0.9" fill="none">
        <path d="M0 13 L9 14.4 L14.4 12 L28 13.4 L30 13.2"/>
        <path d="M15 0 L15.2 9 L13.8 15 L13.6 28 L14 30"/>
    </g>
`;

const BUBBLE = `
    <circle cx="20" cy="20" r="4.6" fill="#ff8a2a"/>
    <circle cx="20" cy="20" r="3" fill="#ffd34d"/>
    <circle cx="20" cy="20" r="5.4" fill="none" stroke="#ffb347" stroke-width="0.6"/>
    <g fill="#ffd34d">
        <circle cx="25.6" cy="16" r="0.6"/>
        <circle cx="14.6" cy="15.6" r="0.5"/>
        <circle cx="23.4" cy="25.4" r="0.5"/>
    </g>
`;

export const LAVA_TILES: TileVariants = {
    common: tileSvg(LAVA, `${BROAD_PLATES}${GLOW}`),
    uncommon: tileSvg(LAVA, `${SMALL_PLATES}<g opacity="0.7">${GLOW}</g>`),
    rare: tileSvg(LAVA, `${BROAD_PLATES}${GLOW}${BUBBLE}`)
};

/* ---- Ice ------------------------------------------------------------------- */

const ICE = '#9FC4D8';

const CLEAR_ICE = `
    <g fill="#93bbd1">
        <polygon points="5,6 12,4 13,11 6,12.5"/>
        <polygon points="17,18 25,16 26,24 18,25.5"/>
    </g>
    <g fill="#b4d2e3">
        <polygon points="16,4 25,5 22,10 15.6,9"/>
        <polygon points="4,17 11,16 12,22 5,24"/>
    </g>
    <g stroke="#e2eff7" stroke-width="0.5" fill="none">
        <path d="M3 14 L9 13 L13 15.4 L20 13 L27 14.6"/>
        <path d="M13 15.4 L14.6 21 L13 27"/>
    </g>
`;

/** Frost feathers: fern-like strokes, growing from a crack. */
const FEATHER = (x: number, y: number, turn: number): string => `
    <g transform="rotate(${turn} ${x} ${y})" stroke="#f4f9fc" stroke-width="0.5" fill="none" stroke-linecap="round">
        <line x1="${x}" y1="${y}" x2="${x + 8}" y2="${y}"/>
        ${[1.5, 3.5, 5.5].map(d => `<line x1="${x + d}" y1="${y}" x2="${x + d + 1.4}" y2="${y - 1.6}"/><line x1="${x + d}" y1="${y}" x2="${x + d + 1.4}" y2="${y + 1.6}"/>`).join('')}
    </g>
`;

const FROST = `${FEATHER(5, 8, -20)}${FEATHER(16, 20, 25)}${FEATHER(18, 7, 10)}`;

/** A fish caught in the ice, dim under the surface. */
const FROZEN_FISH = `
    <g opacity="0.75">
        <path d="M9 16 Q14 11 20 15 L24 12 L23.4 16.4 L24.2 20 L20 17 Q14 21 9 16 Z" fill="#4a6a80"/>
        <circle cx="11.6" cy="15.4" r="0.6" fill="#d4e6f0"/>
    </g>
    <g stroke="#eef6fb" stroke-width="0.6" fill="none">
        <path d="M3 24 L9 23 L13 25"/>
        <path d="M18 4 L21 7.4 L26 6.6"/>
    </g>
`;

export const ICE_TILES: TileVariants = {
    common: tileSvg(ICE, CLEAR_ICE),
    uncommon: tileSvg(ICE, `${CLEAR_ICE}${FROST}`),
    rare: tileSvg(ICE, `<g fill="#c4dcea"><polygon points="16,4 25,5 22,10 15.6,9"/></g>${FROZEN_FISH}`)
};

/* ---- Crystal --------------------------------------------------------------- */

const CRYSTAL = '#7FB7C4';

/** A shard from the front: a lit face and a shaded one, pointing up. */
const shard = (x: number, base: number, width: number, height: number, lean = 0): string => {
    const top = x + lean;
    return `
        <polygon points="${x - width / 2},${base} ${top},${base - height} ${x},${base}" fill="#c8eef5" stroke="#4f8a9a" stroke-width="0.4"/>
        <polygon points="${x},${base} ${top},${base - height} ${x + width / 2},${base}" fill="#6aa3b2" stroke="#4f8a9a" stroke-width="0.4"/>
    `;
};

const BED_ROCK = `
    <g fill="#5f8f9c">
        <ellipse cx="15" cy="27" rx="13" ry="2.4"/>
    </g>
`;

const CLUSTER = `
    ${BED_ROCK}
    ${shard(8, 27, 5, 13, -1)}
    ${shard(15, 27.5, 6, 20, 0.5)}
    ${shard(22, 27, 5, 14, 1.4)}
    ${shard(11.5, 28, 3.5, 8, -1.6)}
    ${shard(19, 28, 3.4, 9, 1)}
`;

const LARGE_CLUSTER = `
    ${BED_ROCK}
    ${shard(9, 27.5, 8, 18, -2)}
    ${shard(20, 27.5, 9, 24, 1.5)}
    ${shard(4.6, 28, 4, 8, -1.4)}
    ${shard(26, 28, 4, 9, 1.4)}
`;

const GLOWING = `
    <circle cx="15" cy="16" r="10" fill="#e8fbff" opacity="0.25"/>
    ${BED_ROCK}
    ${shard(8, 27, 5, 13, -1)}
    ${shard(22, 27, 5, 14, 1.4)}
    <polygon points="12,27.5 15.5,6.5 15,27.5" fill="#f4feff" stroke="#9fe8f8" stroke-width="0.5"/>
    <polygon points="15,27.5 15.5,6.5 18.4,27.5" fill="#bff4ff" stroke="#9fe8f8" stroke-width="0.5"/>
`;

export const CRYSTAL_TILES: TileVariants = {
    common: tileSvg(CRYSTAL, CLUSTER),
    uncommon: tileSvg(CRYSTAL, LARGE_CLUSTER),
    rare: tileSvg(CRYSTAL, GLOWING)
};

/* ---- Fungus ---------------------------------------------------------------- */

const FUNGUS = '#8A9B5B';

/** A cap from above: rim, a lit side, and a few spots. */
const cap = (x: number, y: number, r: number, fill: string, spot = '#efe4c8'): string => `
    <circle cx="${x + r * 0.25}" cy="${y + r * 0.25}" r="${r}" fill="#4f5a32" opacity="0.5"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#3f4a28" stroke-width="0.4"/>
    <circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.45}" fill="#ffffff" opacity="0.18"/>
    <circle cx="${x + r * 0.3}" cy="${y - r * 0.1}" r="${r * 0.14}" fill="${spot}"/>
    <circle cx="${x - r * 0.2}" cy="${y + r * 0.35}" r="${r * 0.12}" fill="${spot}"/>
`;

const MAT = `
    <g fill="#7a8a4e">
        <circle cx="6" cy="22" r="3"/>
        <circle cx="24" cy="8" r="2.6"/>
        <circle cx="21" cy="25" r="2.4"/>
    </g>
`;

const CAPS = `
    ${MAT}
    ${cap(9, 9, 5.4, '#c8a878')}
    ${cap(20, 17, 6.4, '#a8784a')}
    ${cap(8, 21, 3.4, '#c8a878')}
    ${cap(23, 6, 2.6, '#a8784a')}
    ${cap(14, 25.5, 2.4, '#c8a878')}
`;

const MORE_KINDS = `
    ${MAT}
    ${cap(9, 9, 5.4, '#c8a878')}
    ${cap(20, 17, 6.4, '#7a5a8a', '#d8c8e8')}
    ${cap(8, 21, 3.4, '#b84a3a')}
    ${cap(23, 6, 2.6, '#a8784a')}
    ${cap(14, 25.5, 2.4, '#7a5a8a', '#d8c8e8')}
    ${cap(25, 26, 2, '#b84a3a')}
`;

const GLOWING_CAP = `
    ${MAT}
    ${cap(9, 9, 5.4, '#c8a878')}
    ${cap(8, 21, 3.4, '#c8a878')}
    ${cap(23, 6, 2.6, '#a8784a')}
    <circle cx="20" cy="18" r="9.5" fill="#9cf0ff" opacity="0.22"/>
    <circle cx="20" cy="18" r="6" fill="#6fd6e6" stroke="#2f7a86" stroke-width="0.5"/>
    <circle cx="18.6" cy="16.6" r="2.4" fill="#d8fbff" opacity="0.7"/>
    <circle cx="22" cy="19.6" r="0.8" fill="#eaffff"/>
`;

export const FUNGUS_TILES: TileVariants = {
    common: tileSvg(FUNGUS, CAPS),
    uncommon: tileSvg(FUNGUS, MORE_KINDS),
    rare: tileSvg(FUNGUS, GLOWING_CAP)
};

/* ---- Roots ----------------------------------------------------------------- */

const ROOTS = '#6B4F2A';

/**
 * Four roots, each from one fixed edge point to another: left and right at 8 and 21, top and
 * bottom at 9 and 22. Every one of the eight points is used, on every tile, so whatever is
 * next door a root runs on into it.
 */
const ROOT_PATHS = [
    'M0 8 C9 9 16 18 30 21',
    'M0 21 C5 22 8 25 9 30',
    'M9 0 C12 9 20 18 22 30',
    'M22 0 C22 4 25 7 30 8'
];

const tangle = (width: number): string => `
    <g fill="none" stroke-linecap="round">
        ${ROOT_PATHS.map(d => `<path d="${d}" stroke="#3b2a14" stroke-width="${width + 1.2}"/>`).join('')}
        ${ROOT_PATHS.map(d => `<path d="${d}" stroke="#8a6a3e" stroke-width="${width}"/>`).join('')}
        ${ROOT_PATHS.map(d => `<path d="${d}" stroke="#a8844e" stroke-width="${width * 0.3}" opacity="0.7"/>`).join('')}
    </g>
    <g fill="none" stroke="#7a5a32" stroke-width="0.8" stroke-linecap="round">
        <path d="M6 10 Q4 14 5 16"/>
        <path d="M17 15 Q21 12 24 13"/>
        <path d="M15 22 Q12 24 12 27"/>
    </g>
`;

const KNOT = `
    <ellipse cx="15.6" cy="15.6" rx="5" ry="4" fill="#3b2a14"/>
    <ellipse cx="15" cy="15" rx="4.6" ry="3.6" fill="#8a6a3e"/>
    <g fill="none" stroke="#5a4222" stroke-width="0.6">
        <ellipse cx="15" cy="15" rx="3" ry="2.2"/>
        <ellipse cx="15" cy="15" rx="1.4" ry="1"/>
    </g>
`;

/** A root curled round a gem it grew over. */
const GEM = `
    <polygon points="15,10.6 18.6,13.6 17.2,18.4 12.8,18.4 11.4,13.6" fill="#2fbf6a" stroke="#14602f" stroke-width="0.5"/>
    <polygon points="15,10.6 18.6,13.6 15,14.6 11.4,13.6" fill="#8af0b0"/>
    <path d="M10 18 Q9 12 15 9.8 Q21 12 20 18" fill="none" stroke="#3b2a14" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M10 18 Q9 12 15 9.8 Q21 12 20 18" fill="none" stroke="#8a6a3e" stroke-width="1.6" stroke-linecap="round"/>
`;

export const ROOT_TILES: TileVariants = {
    common: tileSvg(ROOTS, tangle(2.4)),
    uncommon: tileSvg(ROOTS, `${tangle(2.4)}${KNOT}`),
    rare: tileSvg(ROOTS, `${tangle(2.4)}${GEM}`)
};
