/**
 * What the flat map draws of the things in a dungeon's rooms (`data/dungeon/Fittings.ts`).
 *
 * Most of them are a kind of cell that has a picture of its own: a table, a grave, a shelf. The others say what
 * they are by a word, `properties.look`, which is what the live world shows. Those are drawn here: what lies about
 * as something small over the floor, and what stands in the way on a tile of its floor.
 */

import { CELL_TYPES, CellType, RoomCell } from '../../room-editor/types/Room';

const overlay = (body: string): string =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30" preserveAspectRatio="none">${body}</svg>`)}")`;

const shade = (cx: number, cy: number, rx: number): string => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx * 0.32}" fill="#000" opacity="0.22"/>`;
const bone = (x: number, y: number, turn: number): string =>
    `<g transform="rotate(${turn} ${x} ${y})"><rect x="${x - 4}" y="${y - 0.8}" width="8" height="1.6" fill="#e9e2cc" stroke="#6b6350" stroke-width="0.4"/><circle cx="${x - 4}" cy="${y - 1}" r="1.2" fill="#e9e2cc"/><circle cx="${x - 4}" cy="${y + 1}" r="1.2" fill="#e9e2cc"/><circle cx="${x + 4}" cy="${y - 1}" r="1.2" fill="#e9e2cc"/><circle cx="${x + 4}" cy="${y + 1}" r="1.2" fill="#e9e2cc"/></g>`;
const skull = (x: number, y: number): string => `<path d="M${x - 3} ${y} a3 3 0 1 1 6 0 l-1 2 h-4 Z" fill="#e9e2cc" stroke="#6b6350" stroke-width="0.4"/><circle cx="${x - 1.2}" cy="${y}" r="0.8" fill="#3a3428"/><circle cx="${x + 1.2}" cy="${y}" r="0.8" fill="#3a3428"/>`;
const stone = (x: number, y: number, r: number, fill = '#8d867a'): string => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.75}" fill="${fill}" stroke="#4d473e" stroke-width="0.5"/>`;
const mushroom = (x: number, y: number, r: number): string => `<rect x="${x - r * 0.25}" y="${y}" width="${r * 0.5}" height="${r}" fill="#e6dcc4"/><path d="M${x - r} ${y} a${r} ${r * 0.9} 0 0 1 ${r * 2} 0 Z" fill="#b5623a" stroke="#5e2f1a" stroke-width="0.4"/>`;
const candle = (x: number, y: number): string => `<circle cx="${x}" cy="${y - 4}" r="2.6" fill="#ffd66b" opacity="0.35"/><rect x="${x - 0.8}" y="${y - 2.6}" width="1.6" height="4" fill="#efe6cf"/><path d="M${x} ${y - 2.6} q-1 -1.4 0 -3 q1 1.6 0 3 Z" fill="#ff9d2e"/>`;
const spike = (x: number, y: number, h: number, fill = '#8a8072'): string => `<path d="M${x - h * 0.24} ${y} L${x} ${y - h} L${x + h * 0.24} ${y} Z" fill="${fill}" stroke="#463f35" stroke-width="0.5"/>`;

/** What lies on a floor: drawn over whatever that is. */
const LYING: Record<string, string> = {
    bones: bone(11, 18, 25) + bone(19, 14, -40) + stone(17, 21, 1.4, '#e9e2cc'),
    skeleton: skull(9, 12) + bone(17, 14, 10) + bone(16, 19, -12) + bone(22, 19, 60),
    pebbles: stone(9, 12, 1.6) + stone(18, 9, 1.1) + stone(21, 19, 1.9) + stone(12, 21, 1.2) + stone(15, 15, 0.9),
    rubble: stone(11, 17, 4) + stone(19, 19, 3, '#7a7268') + stone(16, 12, 2.8, '#a09888') + stone(23, 13, 1.5),
    mushrooms: mushroom(10, 14, 3) + mushroom(18, 18, 2.4) + mushroom(20, 10, 1.9) + mushroom(12, 22, 1.7),
    litter: `<path d="M8 13 h7 l-1 8 h-5 Z" fill="#8a6238" stroke="#4e3519" stroke-width="0.5"/><path d="M19 17 q3 -2 5 1 l-1 4 h-4 Z" fill="#a8542f" stroke="#59290f" stroke-width="0.5"/>`,
    papers: `<rect x="8" y="11" width="6" height="7.5" fill="#efe6cf" stroke="#8b7c5a" stroke-width="0.4" transform="rotate(-18 11 15)"/><rect x="17" y="14" width="6" height="7.5" fill="#e4d8ba" stroke="#8b7c5a" stroke-width="0.4" transform="rotate(24 20 18)"/>`,
    candles: candle(10, 17) + candle(16, 21) + candle(20, 14),
    straw_mats: `<rect x="7" y="7" width="8" height="16" fill="#c9ab62" stroke="#7d6630" stroke-width="0.5" transform="rotate(8 11 15)"/><rect x="17" y="8" width="7" height="15" fill="#b89850" stroke="#7d6630" stroke-width="0.5" transform="rotate(-10 20 15)"/>`,
    cobwebs: `<g stroke="#e8e4ee" stroke-width="0.7" fill="none" opacity="0.8"><path d="M1 1 L18 6 M1 1 L13 13 M1 1 L6 18"/><path d="M9 3.4 Q8 6 7 7 Q5 8 3.5 9.8 M15 5.2 Q13 9 11 11 Q8 13 5.4 15.6"/></g>`,
    stalactites: `<g opacity="0.5">${spike(9, 6, -9)}${spike(17, 5, -13)}${spike(23, 7, -8)}</g>`,
    rug: `<rect x="3" y="5" width="24" height="20" fill="#8f3a30" stroke="#d9b45a" stroke-width="1.2"/><rect x="7" y="9" width="16" height="12" fill="none" stroke="#d9b45a" stroke-width="0.7"/>`,
    mushroom_bed: `<rect x="4" y="9" width="22" height="13" fill="#4e3a28"/>${mushroom(8, 15, 2.2)}${mushroom(14, 17, 2.4)}${mushroom(21, 15, 2)}`,
    support: `<g fill="#7a5430" stroke="#3f2a14" stroke-width="0.5"><rect x="2" y="3" width="3" height="24"/><rect x="25" y="3" width="3" height="24"/><rect x="2" y="3" width="26" height="3"/></g>`
};

/** What stands on a floor and is in the way: with a tile of that floor under it. */
const STANDING: Record<string, string> = {
    pillar: `${shade(15, 24, 8)}<rect x="8" y="21" width="14" height="4" fill="#a39b8c" stroke="#57503f" stroke-width="0.6"/><rect x="10" y="6" width="10" height="16" fill="#c2bbab" stroke="#57503f" stroke-width="0.6"/><rect x="8" y="3" width="14" height="4" fill="#a39b8c" stroke="#57503f" stroke-width="0.6"/><g stroke="#8d8574" stroke-width="0.7"><line x1="13" y1="7" x2="13" y2="21"/><line x1="17" y1="7" x2="17" y2="21"/></g>`,
    broken_pillar: `${shade(15, 24, 9)}<rect x="7" y="21" width="14" height="4" fill="#a39b8c" stroke="#57503f" stroke-width="0.6"/><path d="M9 21 V12 L12 14 L15 10 L19 13 V21 Z" fill="#c2bbab" stroke="#57503f" stroke-width="0.6"/>${stone(24, 22, 2.6, '#b5ad9d')}`,
    cave_pillar: `${shade(15, 25, 8)}<path d="M8 25 Q13 15 9 3 H21 Q17 15 22 25 Z" fill="#8a8072" stroke="#463f35" stroke-width="0.7"/>`,
    stalagmites: shade(15, 25, 10) + spike(9, 25, 15) + spike(17, 25, 20) + spike(23, 25, 11),
    boulder: `${shade(15, 24, 11)}<path d="M4 23 Q5 11 14 8 Q24 8 26 23 Z" fill="#8d867a" stroke="#4d473e" stroke-width="0.8"/><path d="M9 14 Q14 11 18 12" stroke="#b3ab9d" stroke-width="1" fill="none"/>`,
    tomb: `${shade(15, 24, 11)}<rect x="5" y="10" width="20" height="14" fill="#a59d8d" stroke="#4d473e" stroke-width="0.7"/><rect x="4" y="7" width="22" height="5" fill="#c2bbab" stroke="#4d473e" stroke-width="0.7"/><path d="M15 14 v7 M12.5 16.5 h5" stroke="#6d6557" stroke-width="1"/>`,
    throne: `${shade(15, 25, 8)}<rect x="8" y="3" width="14" height="20" rx="2" fill="#6b3a24" stroke="#d9b45a" stroke-width="0.9"/><rect x="10.5" y="6" width="9" height="9" fill="#9c2f2a"/><rect x="7" y="16" width="16" height="8" fill="#7d4a2c" stroke="#d9b45a" stroke-width="0.7"/>`,
    cage: `${shade(15, 25, 8)}<g stroke="#3e4248" stroke-width="1.3" fill="none"><path d="M7 24 V11 Q15 2 23 11 V24 Z"/><path d="M11 24 V8 M15 24 V6 M19 24 V8 M7 17 H23"/></g>`,
    stocks: `${shade(15, 25, 10)}<g fill="#7a5430" stroke="#3f2a14" stroke-width="0.6"><rect x="3" y="7" width="3" height="18"/><rect x="24" y="7" width="3" height="18"/><rect x="5" y="11" width="20" height="8"/></g><g fill="#2c1d0f"><circle cx="10" cy="15" r="1.6"/><circle cx="15" cy="15" r="2.3"/><circle cx="20" cy="15" r="1.6"/></g>`,
    cauldron: `${shade(15, 25, 9)}<path d="M6 12 H24 Q24 24 15 24 Q6 24 6 12 Z" fill="#33363b" stroke="#17191c" stroke-width="0.8"/><ellipse cx="15" cy="12" rx="9" ry="2.6" fill="#6d8a3f"/><path d="M9 27 q1 -3 3 -2 q1 -2 3 0 q2 -2 3 0 q2 -1 3 2 Z" fill="#ff9d2e"/>`,
    trunk: `${shade(15, 24, 10)}<rect x="5" y="12" width="20" height="11" fill="#7d4f2b" stroke="#3f2612" stroke-width="0.7"/><path d="M5 12 Q15 6 25 12 Z" fill="#8f5d35" stroke="#3f2612" stroke-width="0.7"/><rect x="13.5" y="12" width="3" height="4" fill="#d9b45a"/>`,
    sacks: `${shade(15, 24, 10)}<path d="M5 23 Q4 13 9 12 L8 9 H13 L12 12 Q17 13 16 23 Z" fill="#c2a878" stroke="#6e5a34" stroke-width="0.6"/><path d="M15 23 Q14 15 18 14 L17.5 12 H22 L21.5 14 Q26 15 25 23 Z" fill="#b0966a" stroke="#6e5a34" stroke-width="0.6"/>`,
    giant_mushroom: shade(15, 25, 8) + mushroom(12, 13, 8) + mushroom(22, 20, 4),
    node_game: `${shade(15, 24, 10)}${skull(10, 13)}${bone(18, 14, 20)}${bone(16, 20, -15)}${bone(9, 21, 40)}${skull(22, 20)}`
};

const drawn = new Map<string, string>();

/** The picture of what is in a cell by its word, as a CSS `url()`, or `null` where the cell's own picture says it. */
export const fittingPictureAt = (cell: Pick<RoomCell, 'properties'> | null | undefined): string | null => {
    const look = cell?.properties?.look;
    if (typeof look !== 'string' || (!LYING[look] && !STANDING[look])) return null;
    const under = cell?.properties?.under;
    const floor = CELL_TYPES[(typeof under === 'string' ? under : 'floor') as CellType]?.color ?? CELL_TYPES.floor.color;
    const key = LYING[look] ? look : `${look}:${floor}`;
    let picture = drawn.get(key);
    if (!picture) {
        picture = overlay(LYING[look] ?? `<rect width="30" height="30" fill="${floor}"/>${STANDING[look]}`);
        drawn.set(key, picture);
    }
    return picture;
};
