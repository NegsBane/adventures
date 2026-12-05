/**
 * A picture for each place on the overworld: settlements by size, dungeons by kind.
 *
 * They were `⌂` for every settlement and `✦` for everything else. A camp of five looked the
 * same as a city of fifteen thousand, and a barrow looked the same as a mine. Both are
 * things a player wants to know before deciding whether a place is worth the walk.
 *
 * - **Settlements** are drawn by the size tier they are named for (`TownSizes.ts`): a tent,
 *   a cottage, a cluster of roofs, a wall with a gate, and walls with towers and a keep.
 *   Walls appear at Town, the same tier the town map starts building them.
 * - **Dungeons** are drawn from the last word of their name (`PlaceNames.ts`), which is the
 *   only thing a dungeon carries that says what sort of place it is. A *Barrow* is a burial
 *   mound, a *Mine* is a hole in a hillside and a *Spire* is a tower.
 *
 * Drawn on the avatars' 30×30 grid with no background: the badge they sit in supplies one,
 * along with the ring colour that keeps a place findable on any terrain.
 */

import { BaseJoins, WorldLocation } from '../../world/types/World';
import { CALLING_HOUSE_ID } from '../../world/utils/ChunkGeneration';
import { tierFor } from '../data/TownSizes';

const svg = (body: string): string =>
    `<svg viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

/* ---- Settlements ---------------------------------------------------------- */

const CAMP = svg(`
    <polygon points="4,24 12,8 20,24" fill="#c8a165" stroke="#6b4423" stroke-width="1"/>
    <polygon points="10.5,24 12,15 13.5,24" fill="#3b2412"/>
    <line x1="12" y1="8" x2="12" y2="5" stroke="#6b4423" stroke-width="1"/>
    <rect x="20" y="23" width="7" height="1.6" fill="#5c3a1e"/>
    <path d="M23.5 23 Q21 19 23.5 15.5 Q24 19 26 20 Q26.5 22 23.5 23 Z" fill="#f08a24"/>
    <path d="M23.5 23 Q22.5 21 23.5 19 Q24.5 21 24.8 22 Z" fill="#ffd34d"/>
`);

const HAMLET = svg(`
    <rect x="7" y="15" width="12" height="10" fill="#e9dcc0" stroke="#5c3a1e" stroke-width="1"/>
    <polygon points="5,16 13,8 21,16" fill="#b5893f" stroke="#5c3a1e" stroke-width="1"/>
    <rect x="11.5" y="19" width="3" height="6" fill="#5c3a1e"/>
    <rect x="8.5" y="17.5" width="2" height="2" fill="#4a6fa5"/>
    <circle cx="24" cy="17" r="4" fill="#3f7a3a"/>
    <rect x="23.3" y="20" width="1.4" height="5" fill="#5c3a1e"/>
`);

const VILLAGE = svg(`
    <rect x="3" y="17" width="9" height="8" fill="#e9dcc0" stroke="#5c3a1e" stroke-width="1"/>
    <polygon points="2,18 7.5,12 13,18" fill="#a5452b" stroke="#5c3a1e" stroke-width="1"/>
    <rect x="18" y="17" width="9" height="8" fill="#e9dcc0" stroke="#5c3a1e" stroke-width="1"/>
    <polygon points="17,18 22.5,12 28,18" fill="#b5893f" stroke="#5c3a1e" stroke-width="1"/>
    <rect x="10" y="12" width="10" height="13" fill="#f2e8d2" stroke="#5c3a1e" stroke-width="1"/>
    <polygon points="9,13 15,6 21,13" fill="#a5452b" stroke="#5c3a1e" stroke-width="1"/>
    <rect x="13.5" y="19" width="3" height="6" fill="#5c3a1e"/>
    <rect x="14.2" y="3" width="1.6" height="4" fill="#5c3a1e"/>
`);

const TOWN = svg(`
    <polygon points="5,11 10,6 15,11" fill="#a5452b" stroke="#5c3a1e" stroke-width="0.8"/>
    <polygon points="15,10 20.5,4.5 26,10" fill="#b5893f" stroke="#5c3a1e" stroke-width="0.8"/>
    <rect x="6" y="11" width="8" height="5" fill="#e9dcc0"/>
    <rect x="16" y="10" width="9" height="6" fill="#e9dcc0"/>
    <rect x="2" y="15" width="26" height="11" fill="#9a958c" stroke="#4a4640" stroke-width="1"/>
    <rect x="2" y="13" width="3" height="2" fill="#9a958c"/>
    <rect x="8" y="13" width="3" height="2" fill="#9a958c"/>
    <rect x="19" y="13" width="3" height="2" fill="#9a958c"/>
    <rect x="25" y="13" width="3" height="2" fill="#9a958c"/>
    <path d="M11.5 26 L11.5 20 Q15 16 18.5 20 L18.5 26 Z" fill="#3b2412"/>
    <line x1="2" y1="20" x2="11" y2="20" stroke="#7d7870" stroke-width="0.6"/>
    <line x1="19" y1="20" x2="28" y2="20" stroke="#7d7870" stroke-width="0.6"/>
`);

const CITY = svg(`
    <rect x="11" y="4" width="8" height="12" fill="#b3aea4" stroke="#4a4640" stroke-width="0.8"/>
    <rect x="11" y="2.5" width="2" height="1.5" fill="#b3aea4"/>
    <rect x="14" y="2.5" width="2" height="1.5" fill="#b3aea4"/>
    <rect x="17" y="2.5" width="2" height="1.5" fill="#b3aea4"/>
    <rect x="14.6" y="0.5" width="0.8" height="3" fill="#3b2412"/>
    <polygon points="15.4,0.5 19,1.4 15.4,2.4" fill="#9c2b2b"/>
    <rect x="1" y="11" width="6" height="16" fill="#8f8a81" stroke="#4a4640" stroke-width="0.8"/>
    <polygon points="0.5,11.5 4,6 7.5,11.5" fill="#4a5a7a" stroke="#2b3448" stroke-width="0.6"/>
    <rect x="23" y="11" width="6" height="16" fill="#8f8a81" stroke="#4a4640" stroke-width="0.8"/>
    <polygon points="22.5,11.5 26,6 29.5,11.5" fill="#4a5a7a" stroke="#2b3448" stroke-width="0.6"/>
    <rect x="7" y="16" width="16" height="11" fill="#9a958c" stroke="#4a4640" stroke-width="0.8"/>
    <rect x="7" y="14.5" width="2.5" height="1.5" fill="#9a958c"/>
    <rect x="11.5" y="14.5" width="2.5" height="1.5" fill="#9a958c"/>
    <rect x="16" y="14.5" width="2.5" height="1.5" fill="#9a958c"/>
    <rect x="20.5" y="14.5" width="2.5" height="1.5" fill="#9a958c"/>
    <path d="M12 27 L12 21.5 Q15 18 18 21.5 L18 27 Z" fill="#3b2412"/>
    <rect x="3.2" y="15" width="1.6" height="2.5" fill="#2b2b2b"/>
    <rect x="25.2" y="15" width="1.6" height="2.5" fill="#2b2b2b"/>
`);

/** Size tier → picture. The eleven tiers fall into five pictures; see the file comment. */
const BY_TIER: Record<string, string> = {
    camp: CAMP,
    homestead: HAMLET,
    hamlet: HAMLET,
    village: VILLAGE,
    large_village: VILLAGE,
    small_town: VILLAGE,
    town: TOWN,
    large_town: TOWN,
    small_city: CITY,
    city: CITY,
    major_city: CITY
};

/* ---- Dungeons ------------------------------------------------------------- */

const BURIAL = svg(`
    <path d="M2 26 Q2 10 15 10 Q28 10 28 26 Z" fill="#6f7a5c" stroke="#3b4230" stroke-width="1"/>
    <rect x="9" y="15" width="12" height="11" fill="#8f8a81" stroke="#3b3a36" stroke-width="0.8"/>
    <rect x="8" y="13.5" width="14" height="2" fill="#a8a399" stroke="#3b3a36" stroke-width="0.6"/>
    <path d="M11.5 26 L11.5 20 Q15 16.5 18.5 20 L18.5 26 Z" fill="#141414"/>
    <circle cx="15" cy="22" r="2.2" fill="#e8e2cc"/>
    <rect x="13.9" y="23.6" width="2.2" height="1.5" fill="#e8e2cc"/>
    <circle cx="14.2" cy="21.8" r="0.55" fill="#141414"/>
    <circle cx="15.8" cy="21.8" r="0.55" fill="#141414"/>
`);

const CAVE = svg(`
    <polygon points="1,27 6,13 11,9 17,6 23,10 27,16 29,27" fill="#8a8072" stroke="#3b3630" stroke-width="1"/>
    <polygon points="11,9 17,6 15,13" fill="#a39886"/>
    <path d="M8 27 Q8 15 15 15 Q22 15 22 27 Z" fill="#141414"/>
    <rect x="8.5" y="15.5" width="1.4" height="11.5" fill="#6b4423"/>
    <rect x="20.1" y="15.5" width="1.4" height="11.5" fill="#6b4423"/>
    <rect x="8.5" y="15" width="13" height="1.6" fill="#6b4423"/>
    <line x1="13" y1="27" x2="14" y2="21" stroke="#5c5650" stroke-width="0.8"/>
    <line x1="17" y1="27" x2="16" y2="21" stroke="#5c5650" stroke-width="0.8"/>
`);

const FORTRESS = svg(`
    <rect x="5" y="10" width="20" height="17" fill="#77736b" stroke="#33312d" stroke-width="1"/>
    <rect x="5" y="7" width="3.5" height="3" fill="#77736b"/>
    <rect x="10.5" y="7" width="3.5" height="3" fill="#77736b"/>
    <rect x="21.5" y="7" width="3.5" height="3" fill="#77736b"/>
    <polygon points="14,10 16,7.5 18,10 21.5,10 21.5,8 19,10" fill="#77736b"/>
    <polygon points="18,10 20,12.5 22,11 25,13 25,10" fill="#4f4b45"/>
    <path d="M11.5 27 L11.5 20 Q15 16 18.5 20 L18.5 27 Z" fill="#141414"/>
    <line x1="12.3" y1="20" x2="12.3" y2="27" stroke="#5c5650" stroke-width="0.7"/>
    <line x1="14" y1="18.6" x2="14" y2="27" stroke="#5c5650" stroke-width="0.7"/>
    <line x1="16" y1="18.6" x2="16" y2="27" stroke="#5c5650" stroke-width="0.7"/>
    <line x1="17.7" y1="20" x2="17.7" y2="27" stroke="#5c5650" stroke-width="0.7"/>
    <rect x="8" y="13" width="1.6" height="3" fill="#141414"/>
    <rect x="20.4" y="15" width="1.6" height="3" fill="#141414"/>
`);

const TOWER = svg(`
    <polygon points="10,27 11,9 19,9 20,27" fill="#7f7a70" stroke="#33312d" stroke-width="1"/>
    <rect x="10" y="6" width="2.4" height="3" fill="#7f7a70"/>
    <rect x="13.8" y="6" width="2.4" height="3" fill="#7f7a70"/>
    <polygon points="17.6,9 17.6,6.5 20,8 20,9" fill="#7f7a70"/>
    <polygon points="16,9 19,9 19,12 17.5,10.5" fill="#4f4b45"/>
    <rect x="14" y="12" width="2" height="3.5" fill="#141414"/>
    <rect x="14" y="18" width="2" height="3.5" fill="#141414"/>
    <path d="M13 27 L13 24 Q15 22 17 24 L17 27 Z" fill="#141414"/>
    <rect x="4" y="25" width="5" height="2" fill="#5c5650"/>
    <rect x="21" y="24.5" width="4" height="2.5" fill="#5c5650"/>
    <circle cx="15" cy="13.5" r="0.6" fill="#7fd0ff"/>
`);

const TEMPLE = svg(`
    <polygon points="3,11 15,4 27,11" fill="#b3aea4" stroke="#4a4640" stroke-width="1"/>
    <rect x="3" y="11" width="24" height="2" fill="#a39e94" stroke="#4a4640" stroke-width="0.6"/>
    <rect x="5" y="13" width="3" height="12" fill="#cfc9bc" stroke="#6b665e" stroke-width="0.5"/>
    <rect x="11" y="13" width="3" height="12" fill="#cfc9bc" stroke="#6b665e" stroke-width="0.5"/>
    <rect x="16" y="13" width="3" height="12" fill="#cfc9bc" stroke="#6b665e" stroke-width="0.5"/>
    <polygon points="22,13 25,13 25,18 23.5,19.5 22,18" fill="#cfc9bc" stroke="#6b665e" stroke-width="0.5"/>
    <polygon points="22,25 25,25 24.5,22.5 23,23" fill="#cfc9bc" stroke="#6b665e" stroke-width="0.5"/>
    <rect x="2" y="25" width="26" height="2.5" fill="#8f8a81" stroke="#4a4640" stroke-width="0.6"/>
    <rect x="8.6" y="15" width="1.8" height="10" fill="#141414" opacity="0.55"/>
`);

/** The last word of a dungeon's name → picture. */
const BY_PLACE: Record<string, string> = {
    barrow: BURIAL, crypt: BURIAL, tomb: BURIAL, catacomb: BURIAL,
    sepulchre: BURIAL, reliquary: BURIAL, undercroft: BURIAL,
    deep: CAVE, mine: CAVE, warren: CAVE, delve: CAVE, cistern: CAVE,
    keep: FORTRESS, bastion: FORTRESS, gaol: FORTRESS, oubliette: FORTRESS, vault: FORTRESS,
    spire: TOWER, stair: TOWER,
    cloister: TEMPLE, sanctum: TEMPLE, halls: TEMPLE
};

/* ---- Landmarks ------------------------------------------------------------ */

/**
 * The Calling House: *"a low building with no windows and a great many chimneys, and one of
 * them is not a chimney."* Drawn as described, lamp and all, because it is the end of the
 * story and should not look like any other place.
 */
const CALLING_HOUSE = svg(`
    <rect x="4" y="9" width="2.4" height="8" fill="#4a4640"/>
    <rect x="8.5" y="7" width="2.4" height="10" fill="#4a4640"/>
    <rect x="13" y="10" width="2.4" height="7" fill="#4a4640"/>
    <rect x="21.5" y="8" width="2.4" height="9" fill="#4a4640"/>
    <rect x="16.8" y="4" width="3" height="13" fill="#2b2926"/>
    <rect x="16" y="3" width="4.6" height="1.6" fill="#2b2926"/>
    <circle cx="18.3" cy="2.6" r="2.2" fill="#ffd34d" opacity="0.9"/>
    <rect x="2" y="16" width="26" height="11" fill="#5f5a52" stroke="#2b2926" stroke-width="1"/>
    <rect x="13.5" y="21" width="3" height="6" fill="#141414"/>
`);

/*
 * A base, as it grows (`bases/utils/BaseLocation.markerStage`): a camp, then a camp with a tower,
 * then a walled keep, then a castle. Drawn without a ground of their own, so the country of the
 * tile shows through round and between the pieces.
 */
const PENNANT = '<line x1="15" y1="1.6" x2="15" y2="5.4" stroke="#6b5232" stroke-width="0.9"/><path d="M15 1.6 L20 3 L15 4.4" fill="#b03a2e"/>';
const TENT_ON = (x: number, y: number) => `
    <path d="M${x - 7} ${y} L${x} ${y - 13} L${x + 7} ${y} Z" fill="#d8c49a" stroke="#8a7550" stroke-width="0.8" stroke-linejoin="round"/>
    <path d="M${x} ${y - 13} L${x + 7} ${y} L${x} ${y} Z" fill="#bfa97c"/>
    <path d="M${x} ${y - 8} L${x - 2.2} ${y} L${x + 2.2} ${y} Z" fill="#3a2e22"/>
`;
const STAKES = `
    <g fill="#8a5a2e" stroke="#4e3218" stroke-width="0.5">
        <path d="M3 27 L3 19.6 L4.4 18.4 L5.8 19.6 L5.8 27 Z"/>
        <path d="M6.6 27 L6.6 20.4 L8 19.2 L9.4 20.4 L9.4 27 Z"/>
        <path d="M20.6 27 L20.6 20.4 L22 19.2 L23.4 20.4 L23.4 27 Z"/>
        <path d="M24.2 27 L24.2 19.6 L25.6 18.4 L27 19.6 L27 27 Z"/>
    </g>
    <rect x="2" y="23" width="26" height="1.2" fill="#5a3a1e"/>
`;
const TIMBER_TOWER = `
    <rect x="21" y="8" width="6" height="15" fill="#7a5430" stroke="#4e3218" stroke-width="0.6"/>
    <path d="M20 8.6 L24 4 L28 8.6 Z" fill="#6b4423"/>
    <rect x="23" y="12" width="2" height="2.4" fill="#2b1c10"/>
`;
const STONE_WALL = (y: number) => `
    <rect x="2" y="${y}" width="26" height="${27 - y}" fill="#9a958c" stroke="#5e5b56" stroke-width="0.6"/>
    <g fill="#9a958c" stroke="#5e5b56" stroke-width="0.5">${[2, 7.5, 13, 18.5, 24].map(x => `<rect x="${x}" y="${y - 2}" width="3.5" height="2.4"/>`).join('')}</g>
    <rect x="13" y="${y + 3}" width="4" height="${24 - y}" fill="#3a2e22"/>
`;
const KEEP = `
    <rect x="10" y="7" width="10" height="14" fill="#b3aea4" stroke="#5e5b56" stroke-width="0.6"/>
    <g fill="#b3aea4" stroke="#5e5b56" stroke-width="0.5"><rect x="10" y="5" width="2.6" height="2.4"/><rect x="13.7" y="5" width="2.6" height="2.4"/><rect x="17.4" y="5" width="2.6" height="2.4"/></g>
    <rect x="14" y="11" width="2" height="3" fill="#2b2926"/>
`;
const CORNER_TOWERS = `
    <g fill="#a8a39a" stroke="#5e5b56" stroke-width="0.6"><rect x="1.5" y="10" width="5" height="17"/><rect x="23.5" y="10" width="5" height="17"/></g>
    <g fill="#7a1f1f"><path d="M1 10 L4 6 L7 10 Z"/><path d="M23 10 L26 6 L29 10 Z"/></g>
`;

const BASE_STAGES: Record<number, string> = {
    1: svg(`${TENT_ON(15, 20)}${STAKES}${PENNANT}`),
    2: svg(`${TENT_ON(12, 20)}${TIMBER_TOWER}${STAKES}${PENNANT}`),
    3: svg(`${KEEP}${STONE_WALL(19)}${PENNANT}`),
    4: svg(`${KEEP}${CORNER_TOWERS}${STONE_WALL(17)}${PENNANT}`)
};

/** A tile a base has grown into: its wall, a palisade at first and stone once the base is a keep. */
const BASE_GROUNDS: Record<number, string> = {
    1: svg(STAKES),
    2: svg(`${STAKES}${TIMBER_TOWER}`),
    3: svg(STONE_WALL(21)),
    4: svg(`${CORNER_TOWERS}${STONE_WALL(19)}`)
};

/*
 * A base grown over several tiles, drawn as one place (`BaseJoins`): one wall round the whole of
 * it, along each side of a tile that faces the country, and none between its own tiles. Towers
 * where the wall turns — out, at a tile's corner, and in, where two tiles' walls meet at a third's
 * corner. A road from each tile's middle out to every side that is the base's, so each links back
 * to the keep. Timber while the base is a camp, stone once it is a keep (`markerStage`).
 *
 * Drawn edge to edge, so the wall on one tile runs on into the next. Each picture stood alone
 * before, a wall in the middle of every tile, and a base of five tiles was five small forts.
 */
const EDGE = 30;
type Side = 'n' | 'e' | 's' | 'w';
type Corner = 'ne' | 'se' | 'sw' | 'nw';
const CORNER_SIDES: Record<Corner, [Side, Side]> = { ne: ['n', 'e'], se: ['s', 'e'], sw: ['s', 'w'], nw: ['n', 'w'] };

/** The band a wall on a side takes, flush with the tile's edge. */
const band = (side: Side, thick: number) => ({
    n: { x: 0, y: 0, width: EDGE, height: thick },
    s: { x: 0, y: EDGE - thick, width: EDGE, height: thick },
    w: { x: 0, y: 0, width: thick, height: EDGE },
    e: { x: EDGE - thick, y: 0, width: thick, height: EDGE }
}[side]);

const rect = (r: { x: number; y: number; width: number; height: number }, attrs: string) =>
    `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" ${attrs}/>`;

/** A wall along one side: stakes in a row, or stone with its battlements on the outer edge. */
const wallOn = (side: Side, stone: boolean): string => {
    const thick = stone ? 4 : 3.4;
    const r = band(side, thick);
    const across = side === 'n' || side === 's';
    if (!stone) {
        const seams = Array.from({ length: 12 }, (_, i) => 1.25 + i * 2.5).map(at => across
            ? `<line x1="${at}" y1="${r.y}" x2="${at}" y2="${r.y + r.height}"/>`
            : `<line x1="${r.x}" y1="${at}" x2="${r.x + r.width}" y2="${at}"/>`).join('');
        return `${rect(r, 'fill="#8a5a2e" stroke="#4e3218" stroke-width="0.5"')}<g stroke="#4e3218" stroke-width="0.45">${seams}</g>`;
    }
    const outer = { n: r.y, s: r.y + r.height - 1.4, w: r.x, e: r.x + r.width - 1.4 }[side];
    const merlons = Array.from({ length: 8 }, (_, i) => 0.6 + i * 3.8).map(at => across
        ? `<rect x="${at}" y="${outer}" width="2.1" height="1.4"/>`
        : `<rect x="${outer}" y="${at}" width="1.4" height="2.1"/>`).join('');
    return `${rect(r, 'fill="#9a958c" stroke="#5e5b56" stroke-width="0.5"')}<g fill="#b8b3a9" stroke="#5e5b56" stroke-width="0.35">${merlons}</g>`;
};

/** A tower in a corner of the tile, where the wall turns. */
const towerIn = (corner: Corner, stone: boolean, crowned: boolean): string => {
    const size = stone ? 7 : 6;
    const x = corner === 'ne' || corner === 'se' ? EDGE - size : 0;
    const y = corner === 'se' || corner === 'sw' ? EDGE - size : 0;
    const body = rect({ x, y, width: size, height: size }, stone
        ? 'fill="#a8a39a" stroke="#5e5b56" stroke-width="0.6"'
        : 'fill="#7a5430" stroke="#4e3218" stroke-width="0.6"');
    const top = rect({ x: x + 1.5, y: y + 1.5, width: size - 3, height: size - 3 }, stone
        ? `fill="${crowned ? '#7a1f1f' : '#8d887f'}"`
        : 'fill="#6b4423"');
    return body + top;
};

/** The way through the wall, where the road out of the base meets the country. */
const gateIn = (side: Side, stone: boolean): string => {
    const thick = stone ? 4 : 3.4;
    const r = band(side, thick);
    const across = side === 'n' || side === 's';
    return rect(across ? { ...r, x: 12.5, width: 5 } : { ...r, y: 12.5, height: 5 }, 'fill="#3a2e22"');
};

/** A road from the middle of the tile out to a side. */
const roadTo = (side: Side, stone: boolean): string => {
    const end = { n: [15, 0], s: [15, EDGE], w: [0, 15], e: [EDGE, 15] }[side];
    return `<line x1="15" y1="15" x2="${end[0]}" y2="${end[1]}" stroke="${stone ? '#b5ae9f' : '#a88a5a'}" stroke-width="3.4" stroke-linecap="square"/>`;
};

/** What stands inside a tile the base has grown into: a tent, then a cottage or a field. */
const INSIDE: Record<'camp' | 'house' | 'field', string> = {
    camp: `<g transform="translate(15 15) scale(0.62) translate(-15 -15)">${TENT_ON(15, 22)}</g>`,
    house: `
        <rect x="10.5" y="14" width="9" height="7.5" fill="#e9dcc0" stroke="#5c3a1e" stroke-width="0.7"/>
        <polygon points="9,14.6 15,9.2 21,14.6" fill="#a5452b" stroke="#5c3a1e" stroke-width="0.7"/>
        <rect x="13.9" y="17.4" width="2.2" height="4.1" fill="#5c3a1e"/>
    `,
    field: `
        <rect x="9" y="9" width="12" height="12" fill="#a28d4c" stroke="#6b5a2a" stroke-width="0.6"/>
        <g stroke="#7d6a34" stroke-width="0.6">${[11, 13.5, 16, 18.5].map(x => `<line x1="${x}" y1="10" x2="${x}" y2="20"/>`).join('')}</g>
    `
};

/** The keep in the middle of the founding tile, the largest thing in the base. */
const KEEPS: Record<number, string> = {
    1: `${TENT_ON(15, 22)}${PENNANT}`,
    2: `${TENT_ON(12, 22)}${TIMBER_TOWER}${PENNANT}`,
    3: `${KEEP}${PENNANT}`,
    4: `${KEEP}${PENNANT}`
};

const joinedBaseMarker = (keep: boolean, stage: number, joins: BaseJoins, variant: number): string => {
    const stone = stage >= 3;
    const sides: Side[] = ['n', 'e', 's', 'w'];
    const open = sides.filter(side => joins[side]);
    const walled = sides.filter(side => !joins[side]);
    /* The keep's gate: on the south if that is wall, else the first wall round. */
    const gate = keep ? (walled.includes('s') ? 's' : walled[0]) : undefined;
    const corners = (Object.keys(CORNER_SIDES) as Corner[]).filter(corner => {
        const [a, b] = CORNER_SIDES[corner];
        return (!joins[a] && !joins[b]) || (joins[a] && joins[b] && !joins[corner]);
    });
    const inside = keep
        ? `<g transform="translate(15 16.5) scale(0.95) translate(-15 -15)">${KEEPS[stage]}</g>`
        : INSIDE[stone ? (variant % 2 === 0 ? 'house' : 'field') : 'camp'];
    return `<svg viewBox="0 0 30 30" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">`
        + [...open, ...(gate ? [gate] : [])].map(side => roadTo(side, stone)).join('')
        + inside
        + walled.map(side => wallOn(side, stone)).join('')
        + (gate ? gateIn(gate, stone) : '')
        + corners.map(corner => towerIn(corner, stone, stage >= 4)).join('')
        + '</svg>';
};

/** Whether a base tile's marker is drawn joined to its neighbours: it has one of the base's tiles beside it. */
export const joinsAny = (joins: BaseJoins | undefined): joins is BaseJoins =>
    !!joins && (joins.n || joins.e || joins.s || joins.w);

/**
 * A base's marker for one of its tiles: the keep on its founding tile, its wall on the rest —
 * joined to the base's tiles round it when it has any (`joins`), or standing alone.
 */
export const baseMarker = (keep: boolean, stage: number, joins?: BaseJoins, variant = 0): string => {
    const at = Math.max(1, Math.min(4, Math.round(stage)));
    if (joinsAny(joins)) return joinedBaseMarker(keep, at, joins, variant);
    return keep ? BASE_STAGES[at] : BASE_GROUNDS[at];
};

/**
 * The picture for a place on the overworld.
 *
 * A settlement saved before populations were carried has none, and gets the village: the
 * middle of the range, and the size most worlds have most of.
 */
export const locationPicture = (
    location: WorldLocation,
    /** A base's marker as one picture on its own, for a list, rather than one tile of the map (`baseMarker`). */
    alone = false
): string => {
    if (location.kind === 'city') {
        return location.population !== undefined
            ? BY_TIER[tierFor(location.population).id] ?? VILLAGE
            : VILLAGE;
    }

    if (location.kind === 'dungeon') {
        const place = location.name.trim().split(/\s+/).pop()?.toLowerCase() ?? '';
        return BY_PLACE[place] ?? CAVE;
    }

    if (location.kind === 'base') {
        const tile = location.baseTile;
        /* Which of two things stands inside a grown tile, by its place, so they are not all alike. */
        const variant = Math.abs(location.position.x * 31 + location.position.y * 17);
        return baseMarker(tile?.keep ?? true, tile?.stage ?? 1, alone ? undefined : tile?.joins, variant);
    }

    return location.id === CALLING_HOUSE_ID ? CALLING_HOUSE : TEMPLE;
};
