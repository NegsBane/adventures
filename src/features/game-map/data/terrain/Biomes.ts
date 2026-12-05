/**
 * The overworld's nine biomes, three ways each. See `Tile.ts` for the rules, which hold here
 * unchanged: full bleed on the biome's own colour (`world/types/Biome.ts`), detail kept off the
 * edges so a forest of any shape joins, and drawn in daylight.
 *
 * An overworld tile is a day's walk rather than a few paces, so these are drawn as a map-maker
 * would draw country rather than as ground seen from above: a forest is massed treetops, a
 * mountain is a peak, the sea is swell. They are the same size on screen as a map cell (up to
 * 64 px), so the same line weights read.
 *
 * Everything drawn over a biome (a town's badge, the party's token, the minimap) is unchanged
 * and sits on top.
 */

import { Biome } from '../../../world/types/Biome';
import { TileVariants, tileSvg } from './Tile';

/* ---- Ocean ----------------------------------------------------------------- */

const SWELL = `
    <g fill="none" stroke-linecap="round">
        <path d="M3 8 Q8 5.5 13 8 T23 8" stroke="#2c4f7a" stroke-width="1"/>
        <path d="M8 17 Q13 14.5 18 17 T28 17" stroke="#2c4f7a" stroke-width="1"/>
        <path d="M2 25 Q7 22.5 12 25 T22 25" stroke="#2c4f7a" stroke-width="1"/>
        <path d="M3 7.2 Q8 4.7 13 7.2" stroke="#3a6390" stroke-width="0.6"/>
        <path d="M8 16.2 Q13 13.7 18 16.2" stroke="#3a6390" stroke-width="0.6"/>
    </g>
`;

/** Foam on the crests: flat streaks along the swell. Arcs read as gulls. */
const WHITECAPS = `
    <g stroke="#dfe9f3" stroke-width="0.9" stroke-linecap="round">
        <line x1="10" y1="7.2" x2="14.4" y2="7.2"/>
        <line x1="15.6" y1="7.6" x2="17" y2="7.6"/>
        <line x1="21" y1="16.2" x2="25.4" y2="16.2"/>
        <line x1="5" y1="24.2" x2="9" y2="24.2"/>
        <line x1="10.2" y1="24.6" x2="11.4" y2="24.6"/>
    </g>
`;

/**
 * A whale's tail going under, with the splash round it. A sail was the first idea, but the
 * party's boat is a sail; a small dark tail on its own read as a bird.
 */
const FLUKE = `
    <ellipse cx="15" cy="21" rx="6.4" ry="1.8" fill="none" stroke="#dfe9f3" stroke-width="0.8"/>
    <ellipse cx="15" cy="21" rx="3.6" ry="1" fill="#2c4f7a"/>
    <path d="M13.6 21 L14 15 Q10 11.6 6.4 12.6 Q8.4 13 9.4 14.6 Q11.4 15.6 14.2 16.4
             L15 15.8 L15.8 16.4 Q18.6 15.6 20.6 14.6 Q21.6 13 23.6 12.6 Q20 11.6 16 15 L16.4 21 Z"
        fill="#0f1d30" stroke="#5a7aa0" stroke-width="0.5"/>
    <g fill="#dfe9f3">
        <circle cx="8" cy="18.6" r="0.6"/><circle cx="22.4" cy="18.4" r="0.6"/><circle cx="19.6" cy="17.4" r="0.4"/>
    </g>
`;

/* ---- Coast ----------------------------------------------------------------- */

const SHALLOWS = `
    <g fill="#5f90b8">
        <ellipse cx="9" cy="9" rx="5" ry="2.6"/>
        <ellipse cx="21" cy="19" rx="5.6" ry="2.8"/>
        <ellipse cx="8" cy="23" rx="3.4" ry="1.8"/>
    </g>
    <g fill="none" stroke="#6e9cc2" stroke-width="0.7" stroke-linecap="round">
        <path d="M14 13 Q17 11.6 20 13"/>
        <path d="M4 16 Q7 14.6 10 16"/>
    </g>
`;

const FOAM = `
    <g fill="none" stroke="#e8f1f8" stroke-width="0.8" stroke-linecap="round" opacity="0.85">
        <path d="M4 12 Q9 9.8 14 12 T24 12"/>
        <path d="M7 27 Q12 24.8 17 27 T26 26.6"/>
    </g>
`;

const ROCKS = `
    <g fill="#5a5a5a" stroke="#3a3a3a" stroke-width="0.5">
        <polygon points="11,17 14,13.6 17,14.6 18.4,18 14,19.4"/>
        <polygon points="19.6,19 21.6,17.2 23.6,18.4 23,20.4"/>
    </g>
    <g fill="none" stroke="#e8f1f8" stroke-width="0.7" stroke-linecap="round">
        <path d="M9.6 19.6 Q14 21.6 19 19.8"/>
        <path d="M18.6 21 Q21.6 22.2 24.6 20.6"/>
    </g>
`;

/* ---- Grassland ------------------------------------------------------------- */

const MEADOW = `
    <g stroke="#6a8a3e" stroke-width="0.8" stroke-linecap="round">
        <line x1="6" y1="9" x2="6.6" y2="7"/>
        <line x1="20" y1="6" x2="19.4" y2="4.2"/>
        <line x1="13" y1="17" x2="13.6" y2="15.2"/>
        <line x1="24" y1="23" x2="23.4" y2="21.2"/>
        <line x1="8" y1="25" x2="8.5" y2="23.3"/>
    </g>
    <g stroke="#93b35e" stroke-width="0.7" stroke-linecap="round">
        <line x1="16" y1="10" x2="16.4" y2="8.6"/>
        <line x1="4" y1="17" x2="4.4" y2="15.6"/>
        <line x1="20" y1="27" x2="20.4" y2="25.6"/>
    </g>
`;

const TUFTS = `
    <g stroke="#55752f" stroke-width="1" stroke-linecap="round" fill="none">
        <path d="M10 14 Q9.4 11 8 9.6 M10 14 Q10.2 10.6 11 9 M10 14 Q11.4 11.6 13 10.6"/>
        <path d="M21 22 Q20.4 19 19 17.6 M21 22 Q21.2 18.6 22 17 M21 22 Q22.4 19.6 24 18.6"/>
    </g>
`;

const WILDFLOWERS = `
    <g fill="#f4f1e8"><circle cx="9" cy="10" r="1"/><circle cx="20" cy="20" r="1"/><circle cx="15" cy="24" r="0.9"/></g>
    <g fill="#e6c34a"><circle cx="17" cy="9" r="1"/><circle cx="8" cy="20" r="0.9"/></g>
    <g fill="#c06a9a"><circle cx="23" cy="13" r="0.9"/><circle cx="12" cy="15" r="0.9"/></g>
`;

/* ---- Forest ---------------------------------------------------------------- */

const treetop = (x: number, y: number, r: number): string => `
    <circle cx="${x + r * 0.3}" cy="${y + r * 0.3}" r="${r}" fill="#1c3a22"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="#3a6e42"/>
    <circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.45}" fill="#4f8a55"/>
`;

const CANOPY = [
    [7, 7, 4], [16, 5.5, 3.6], [24, 8, 3.8], [11, 15, 4.2], [21, 16, 4],
    [6, 23, 3.8], [15, 24, 4], [24, 24, 3.6]
].map(([x, y, r]) => treetop(x, y, r)).join('');

const CLEARING = `
    ${[[7, 7, 4], [16, 5.5, 3.6], [24, 8, 3.8], [6, 23, 3.8], [24, 24, 3.6], [5.6, 15, 3]]
        .map(([x, y, r]) => treetop(x, y, r)).join('')}
    <ellipse cx="16" cy="17.6" rx="6" ry="4.6" fill="#6a8a3e"/>
    <g stroke="#55752f" stroke-width="0.7" stroke-linecap="round">
        <line x1="14" y1="17" x2="14.4" y2="15.6"/><line x1="18" y1="19" x2="18.4" y2="17.6"/>
    </g>
`;

/** One pine standing above the rest. */
const PINE = `
    ${CANOPY}
    <polygon points="16,3 10,22 22,22" fill="#14301a" transform="translate(1 1)" opacity="0.6"/>
    <polygon points="15,3 10.4,13 12.4,13 9,21 21,21 17.6,13 19.6,13" fill="#1f4a2a" stroke="#14301a" stroke-width="0.5"/>
    <rect x="14.2" y="21" width="1.6" height="3" fill="#4a3220"/>
`;

/* ---- Hills ----------------------------------------------------------------- */

/** A rolling fold: lit on the left of its crest, shaded on the right. */
const fold = (x: number, y: number, w: number): string => `
    <path d="M${x - w} ${y} Q${x} ${y - w * 0.9} ${x + w} ${y} Z" fill="#9a8a5c"/>
    <path d="M${x} ${y - w * 0.45} Q${x + w * 0.6} ${y - w * 0.3} ${x + w} ${y} L${x} ${y} Z" fill="#76683f"/>
    <path d="M${x - w} ${y} Q${x} ${y - w * 0.9} ${x + w} ${y}" fill="none" stroke="#5e5232" stroke-width="0.7"/>
`;

const FOLDS = `${fold(10, 13, 7)}${fold(21, 25, 7.4)}`;

const SCRUB = `
    <g fill="#5a6e34">
        <circle cx="9" cy="7.4" r="1.4"/><circle cx="11.4" cy="7" r="1.1"/>
        <circle cx="20.4" cy="19" r="1.3"/><circle cx="22.6" cy="18.6" r="1"/>
    </g>
`;

const STANDING_STONE = `
    ${fold(9, 25, 6)}
    <ellipse cx="18" cy="21" rx="4" ry="1.4" fill="#5e5232" opacity="0.7"/>
    <path d="M15.6 21 L16 9.4 Q17.4 7.6 19 9.2 L19.8 21 Z" fill="#9a968e" stroke="#4e4a44" stroke-width="0.6"/>
    <path d="M16.6 10.4 L17 19.4" stroke="#b9b4aa" stroke-width="0.6"/>
`;

/* ---- Mountains ------------------------------------------------------------- */

/** A peak: a lit face, a shaded face, and snow on the top. */
const peak = (x: number, base: number, w: number, h: number): string => `
    <polygon points="${x - w},${base} ${x},${base - h} ${x + w},${base}" fill="#8a8a8a"/>
    <polygon points="${x},${base - h} ${x + w},${base} ${x + w * 0.1},${base}" fill="#545454"/>
    <polygon points="${x - w * 0.32},${base - h * 0.68} ${x},${base - h} ${x + w * 0.32},${base - h * 0.68} ${x + w * 0.12},${base - h * 0.6} ${x - w * 0.08},${base - h * 0.7}" fill="#eef2f4"/>
    <polygon points="${x - w},${base} ${x},${base - h} ${x + w},${base}" fill="none" stroke="#3e3e3e" stroke-width="0.6"/>
`;

const CAIRN = `
    <g fill="#9a968e" stroke="#4e4a44" stroke-width="0.4">
        <ellipse cx="22" cy="25.6" rx="2.6" ry="1.2"/>
        <ellipse cx="22" cy="23.8" rx="2" ry="1"/>
        <ellipse cx="22" cy="22.2" rx="1.4" ry="0.8"/>
        <ellipse cx="22" cy="20.9" rx="0.9" ry="0.6"/>
    </g>
`;

/* ---- Desert ---------------------------------------------------------------- */

/** A dune: a long crest with its shaded lee side. */
const dune = (x: number, y: number, w: number): string => `
    <path d="M${x - w} ${y} Q${x - w * 0.2} ${y - 4} ${x + w * 0.3} ${y - 2.6} Q${x + w * 0.7} ${y - 1.6} ${x + w} ${y}" fill="#a8894a"/>
    <path d="M${x - w} ${y} Q${x - w * 0.2} ${y - 4} ${x + w * 0.3} ${y - 2.6}" fill="none" stroke="#e0c98a" stroke-width="0.7"/>
`;

const DUNES = `${dune(12, 11, 8)}${dune(19, 22, 8.6)}${dune(6, 28, 3.6)}`;

const OUTCROP = `
    ${dune(9, 26, 6)}
    <polygon points="13,18 15,11 19.6,10 22.6,14 21.6,19" fill="#8a6a44" stroke="#5a4428" stroke-width="0.6"/>
    <polygon points="15,11 19.6,10 18,14.4" fill="#a8845a"/>
`;

const DESERT_SKULL = `
    ${dune(9, 26, 6)}
    <path d="M12 13.4 Q9.6 12 8.6 14 Q10.4 13.6 12.2 14.6" fill="#ece4cf" stroke="#b9ad8c" stroke-width="0.35"/>
    <path d="M18 13.4 Q20.4 12 21.4 14 Q19.6 13.6 17.8 14.6" fill="#ece4cf" stroke="#b9ad8c" stroke-width="0.35"/>
    <path d="M12 13.8 Q15 11.8 18 13.8 L17.2 17.6 Q15 19.4 12.8 17.6 Z" fill="#f2ecdc" stroke="#b9ad8c" stroke-width="0.4"/>
    <g fill="#6e6248"><ellipse cx="13.9" cy="15" rx="0.8" ry="0.9"/><ellipse cx="16.1" cy="15" rx="0.8" ry="0.9"/></g>
`;

/* ---- Swamp ----------------------------------------------------------------- */

const reeds = (x: number, y: number): string => `
    <g stroke="#7a8a4a" stroke-width="0.7" stroke-linecap="round">
        <line x1="${x}" y1="${y}" x2="${x - 0.8}" y2="${y - 4}"/>
        <line x1="${x + 1}" y1="${y}" x2="${x + 1.2}" y2="${y - 4.6}"/>
        <line x1="${x + 2}" y1="${y}" x2="${x + 2.8}" y2="${y - 3.6}"/>
    </g>
    <g fill="#5a4428"><ellipse cx="${x + 1.2}" cy="${y - 4.4}" rx="0.4" ry="1"/></g>
`;

const POOL = (x: number, y: number, rx: number, ry: number): string =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#2e3e2e"/><path d="M${x - rx * 0.5} ${y - ry * 0.3} Q${x} ${y - ry * 0.7} ${x + rx * 0.4} ${y - ry * 0.3}" stroke="#5a6e5a" stroke-width="0.5" fill="none"/>`;

const MARSH = `${POOL(10, 11, 5, 2.6)}${POOL(21, 22, 4.6, 2.4)}${reeds(19, 11)}${reeds(6, 24)}${reeds(14, 18)}`;
const MORE_POOLS = `${POOL(10, 11, 5, 2.6)}${POOL(21, 22, 4.6, 2.4)}${POOL(21, 8, 3.4, 1.8)}${POOL(8, 23, 3.6, 2)}${reeds(14, 18)}${reeds(25, 15)}`;

const DEAD_TREE = `
    ${POOL(10, 22, 5, 2.4)}
    ${reeds(22, 25)}
    <g stroke="#3a2e22" stroke-linecap="round" fill="none">
        <path d="M17 22 L16.4 10" stroke-width="1.6"/>
        <path d="M16.6 14 L12.6 9.6 L11.4 10.4" stroke-width="0.9"/>
        <path d="M16.5 12 L20.4 8 L21.6 8.8" stroke-width="0.9"/>
        <path d="M16.4 10 L15.6 6.4" stroke-width="0.8"/>
    </g>
`;

/* ---- Tundra ---------------------------------------------------------------- */

const FROST = `
    <g fill="#a6b3bc">
        <ellipse cx="8" cy="9" rx="3.6" ry="1.6"/>
        <ellipse cx="21" cy="20" rx="4" ry="1.8"/>
    </g>
    <g fill="#e4ecf2">
        <circle cx="16" cy="7" r="0.6"/><circle cx="12" cy="16" r="0.5"/>
        <circle cx="25" cy="11" r="0.5"/><circle cx="7" cy="23" r="0.6"/>
    </g>
    <g stroke="#93a2ad" stroke-width="0.6" stroke-linecap="round">
        <line x1="13" y1="23" x2="13.4" y2="21.8"/><line x1="24" y1="26" x2="24.4" y2="24.8"/>
    </g>
`;

const ICE_PATCHES = `
    <g fill="#d6e8f2" stroke="#a6c6d8" stroke-width="0.5">
        <polygon points="10,12 16,11 17,15 11,16.4"/>
        <polygon points="18,22 23,21.4 24,25 19,26"/>
    </g>
`;

const BOULDER = `
    <ellipse cx="16.4" cy="19" rx="6" ry="2" fill="#7a8890" opacity="0.6"/>
    <path d="M10 18.6 Q10 11 15.4 10.6 Q21 11 21.4 18.6 Z" fill="#8a8a86" stroke="#4e4e4a" stroke-width="0.6"/>
    <path d="M12 12.6 Q14 11.4 16 11.6 Q14.4 12.4 13 14.4 Z" fill="#e8eef2"/>
`;

/* ---- The table ------------------------------------------------------------- */

export const BIOME_TILES: Record<Biome, TileVariants> = {
    [Biome.Ocean]: {
        common: tileSvg('#1e3a5f', SWELL),
        uncommon: tileSvg('#1e3a5f', `${SWELL}${WHITECAPS}`),
        rare: tileSvg('#1e3a5f', `${SWELL}${FLUKE}`)
    },
    [Biome.Coast]: {
        common: tileSvg('#4a7ba7', SHALLOWS),
        uncommon: tileSvg('#4a7ba7', `${SHALLOWS}${FOAM}`),
        rare: tileSvg('#4a7ba7', `${SHALLOWS}${ROCKS}`)
    },
    [Biome.Grassland]: {
        common: tileSvg('#7c9c4a', MEADOW),
        uncommon: tileSvg('#7c9c4a', `${MEADOW}${TUFTS}`),
        rare: tileSvg('#7c9c4a', `${MEADOW}${WILDFLOWERS}`)
    },
    [Biome.Forest]: {
        common: tileSvg('#2d5a35', CANOPY),
        uncommon: tileSvg('#2d5a35', CLEARING),
        rare: tileSvg('#2d5a35', PINE)
    },
    [Biome.Hills]: {
        common: tileSvg('#8a7a4e', FOLDS),
        uncommon: tileSvg('#8a7a4e', `${FOLDS}${SCRUB}`),
        rare: tileSvg('#8a7a4e', STANDING_STONE)
    },
    [Biome.Mountains]: {
        common: tileSvg('#6b6b6b', peak(15, 26, 12, 21)),
        uncommon: tileSvg('#6b6b6b', `${peak(10, 25, 8, 15)}${peak(20, 27, 9, 20)}`),
        rare: tileSvg('#6b6b6b', `${peak(13, 26, 11, 20)}${CAIRN}`)
    },
    [Biome.Desert]: {
        common: tileSvg('#c2a35d', DUNES),
        uncommon: tileSvg('#c2a35d', OUTCROP),
        rare: tileSvg('#c2a35d', DESERT_SKULL)
    },
    [Biome.Swamp]: {
        common: tileSvg('#4a5d3a', MARSH),
        uncommon: tileSvg('#4a5d3a', MORE_POOLS),
        rare: tileSvg('#4a5d3a', DEAD_TREE)
    },
    [Biome.Tundra]: {
        common: tileSvg('#b8c4cc', FROST),
        uncommon: tileSvg('#b8c4cc', `${FROST}${ICE_PATCHES}`),
        rare: tileSvg('#b8c4cc', `${FROST}${BOULDER}`)
    }
};
