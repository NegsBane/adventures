/**
 * A base's farm (`bases/data/Crops.ts`, `bases/utils/Farming.ts`, `bases/utils/Animals.ts`):
 * tilled soil, a field of each crop, an irrigation channel, a coop and a barn. Three pictures
 * each, by the rules in `Tile.ts`. Fields are drawn in rows that run across, as a tilled field is.
 */

import { TileVariants, tileSvg } from './Tile';

const variants = (ground: string, body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(ground, body),
    uncommon: tileSvg(ground, `${body}${uncommon}`),
    rare: tileSvg(ground, `${body}${uncommon}${rare}`)
});

const SOIL = '#6E5034';
/** Furrows: dark lines of turned earth, edge to edge so the rows of a field join. */
const FURROWS = `<g stroke="#4E3722" stroke-width="1.6"><line x1="0" y1="5" x2="30" y2="5"/><line x1="0" y1="12.5" x2="30" y2="12.5"/><line x1="0" y1="20" x2="30" y2="20"/><line x1="0" y1="27.5" x2="30" y2="27.5"/></g>`;
const CLOD = `<ellipse cx="9" cy="16" rx="1.4" ry="0.9" fill="#8A6A48"/>`;

/** Turned earth in furrows, waiting for seed. */
export const TILLED_SOIL = variants(SOIL, FURROWS, CLOD, `<circle cx="22" cy="9" r="0.8" fill="#9E9A92"/>`);

/** A row of a crop along each furrow: `plant(x, y)` draws one. */
const field = (plant: (x: number, y: number) => string, uncommon: string, rare: string): TileVariants => {
    const rows = [3, 10.5, 18, 25.5].flatMap(y => [4, 11.5, 19, 26.5].map(x => plant(x, y))).join('');
    return variants(SOIL, `${FURROWS}${rows}`, uncommon, rare);
};

export const GRAIN_FIELD = field(
    (x, y) => `<path d="M${x} ${y + 3} V${y - 2.5} M${x - 1.5} ${y + 3} L${x - 2} ${y - 1.5} M${x + 1.5} ${y + 3} L${x + 2} ${y - 1.5}" stroke="#C9A84A" stroke-width="0.9"/><ellipse cx="${x}" cy="${y - 2.6}" rx="0.8" ry="1.5" fill="#E2C25A"/>`,
    `<ellipse cx="15" cy="15" rx="0.9" ry="1.6" fill="#E2C25A"/>`, `<circle cx="22" cy="22" r="0.9" fill="#C8382A"/>`);
export const VEGETABLE_FIELD = field(
    (x, y) => `<path d="M${x} ${y + 2} Q${x - 3} ${y - 1} ${x - 1} ${y - 2.5} Q${x} ${y} ${x} ${y + 2} Q${x} ${y} ${x + 1} ${y - 2.5} Q${x + 3} ${y - 1} ${x} ${y + 2} Z" fill="#5FA04A" stroke="#3E6E30" stroke-width="0.4"/>`,
    `<circle cx="11.5" cy="12" r="1.2" fill="#E07A2C"/>`, `<circle cx="19" cy="20" r="1.6" fill="#9CC86A" stroke="#3E6E30" stroke-width="0.4"/>`);
export const HERB_FIELD = field(
    (x, y) => `<path d="M${x} ${y + 2} V${y - 2} M${x} ${y} L${x - 2} ${y - 1.5} M${x} ${y} L${x + 2} ${y - 1.5}" stroke="#6FAF5A" stroke-width="1"/><circle cx="${x}" cy="${y - 2.4}" r="0.7" fill="#B7A2E0"/>`,
    `<circle cx="19" cy="9.5" r="0.7" fill="#F2E26A"/>`, `<circle cx="4" cy="16.5" r="0.7" fill="#F2E26A"/>`);
export const MUSHROOM_BED = variants('#4E3A28', `<g fill="#5E4630"><rect x="0" y="2" width="30" height="5"/><rect x="0" y="12" width="30" height="5"/><rect x="0" y="22" width="30" height="5"/></g>`
    + [[5, 6], [13, 5.5], [22, 6.5], [8, 16], [18, 15.5], [26, 16], [4, 26], [14, 25.5], [23, 26]].map(([x, y]) =>
        `<path d="M${x - 2.4} ${y} Q${x - 2.4} ${y - 3} ${x} ${y - 3} Q${x + 2.4} ${y - 3} ${x + 2.4} ${y} Z" fill="#D9C9A8" stroke="#8A6A48" stroke-width="0.4"/><rect x="${x - 0.6}" y="${y}" width="1.2" height="1.6" fill="#EFE6D2"/>`).join(''),
    `<circle cx="13" cy="4" r="0.4" fill="#FFFFFF"/>`, `<path d="M20 22 Q20 20 21.5 20 Q23 20 23 22 Z" fill="#C8382A"/>`);
export const BERRY_BUSHES = field(
    (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="#3E7A3A" stroke="#2A5228" stroke-width="0.4"/><circle cx="${x - 1}" cy="${y - 0.5}" r="0.7" fill="#7A2A4A"/><circle cx="${x + 1}" cy="${y + 0.8}" r="0.7" fill="#7A2A4A"/>`,
    `<circle cx="12" cy="10" r="0.7" fill="#C8382A"/>`, `<circle cx="20" cy="19" r="0.7" fill="#2A3A8A"/>`);
export const VINE_ROWS = variants(SOIL, `${FURROWS}<g stroke="#7A5A3A" stroke-width="1.2"><line x1="0" y1="8" x2="30" y2="8"/><line x1="0" y1="23" x2="30" y2="23"/></g>`
    + [8, 23].flatMap(y => [5, 15, 25].map(x => `<path d="M${x - 4} ${y} Q${x} ${y - 4} ${x + 4} ${y}" stroke="#5FA04A" stroke-width="1.4" fill="none"/><circle cx="${x}" cy="${y + 2}" r="1.3" fill="#6A3A7A"/>`)).join(''),
    `<circle cx="10" cy="25.5" r="1.1" fill="#6A3A7A"/>`, `<circle cx="20" cy="10.5" r="1.1" fill="#9CC86A"/>`);
export const DESERT_ORCHARD = variants('#C9A86A', `<g fill="#B8945A"><circle cx="7" cy="25" r="1"/><circle cx="23" cy="5" r="1"/></g>`
    + [[8, 9], [22, 20]].map(([x, y]) => `<rect x="${x - 0.8}" y="${y}" width="1.6" height="6" fill="#7A5A3A"/><circle cx="${x}" cy="${y - 1}" r="5" fill="#6A8A3A" stroke="#4A6A2A" stroke-width="0.5"/><circle cx="${x - 2}" cy="${y}" r="1" fill="#B5304A"/><circle cx="${x + 2}" cy="${y - 2}" r="1" fill="#D98A3A"/>`).join(''),
    `<circle cx="15" cy="16" r="1.2" fill="#9CC86A"/>`, `<circle cx="4" cy="15" r="0.9" fill="#B5304A"/>`);

/** A ditch of water across the ground, banked with earth: runs edge to edge. */
export const IRRIGATION_CHANNEL = variants('#7A6A4A', `<rect x="0" y="10" width="30" height="10" fill="#5E4A30"/><rect x="0" y="11.5" width="30" height="7" fill="#4A86B5"/>`
    + `<path d="M3 15 q3 -1.5 6 0 M17 14 q3 -1.5 6 0" stroke="#9CC7EA" stroke-width="0.6" fill="none"/>`,
    `<path d="M10 17 q2 -1 4 0" stroke="#9CC7EA" stroke-width="0.5" fill="none"/>`, `<path d="M24 8 q1 -2 2 0" stroke="#5F7A3A" stroke-width="0.7" fill="none"/>`);

const EARTH = '#8A7650';
/** A little hen house on legs, a ramp to its door. */
export const COOP = variants(EARTH, `<path d="M5 13 L15 5 L25 13 Z" fill="#9A3A2A" stroke="#5E2218" stroke-width="0.6"/>`
    + `<rect x="7" y="13" width="16" height="9" fill="#C9A06A" stroke="#7A5430" stroke-width="0.6"/><rect x="13" y="16" width="4" height="6" fill="#4A2F18"/>`
    + `<g stroke="#7A5430" stroke-width="1.2"><line x1="8" y1="22" x2="8" y2="26"/><line x1="22" y1="22" x2="22" y2="26"/></g><path d="M13 22 L9 27" stroke="#A07C4C" stroke-width="1.4"/>`,
    `<ellipse cx="25" cy="26" rx="2" ry="1.5" fill="#F2EDE2" stroke="#9A8A72" stroke-width="0.4"/>`,
    `<circle cx="5" cy="25" r="0.6" fill="#E8D9A8"/>`);
/** A tall red barn, a big door crossed with boards. */
export const BARN = variants(EARTH, `<path d="M3 13 L8 5 H22 L27 13 Z" fill="#7A2A20" stroke="#4A1810" stroke-width="0.6"/>`
    + `<rect x="4" y="13" width="22" height="14" fill="#A83A2A" stroke="#5E2218" stroke-width="0.6"/><rect x="10" y="16" width="10" height="11" fill="#7A2A20" stroke="#F2EDE2" stroke-width="0.8"/>`
    + `<path d="M10 16 L20 27 M20 16 L10 27" stroke="#F2EDE2" stroke-width="0.8"/><circle cx="15" cy="9.5" r="1.5" fill="#F2EDE2"/>`,
    `<ellipse cx="27" cy="27.5" rx="2" ry="1" fill="#D8BF6A"/>`, `<path d="M5 9 q1 -2 2 0" stroke="#D8BF6A" stroke-width="0.6" fill="none"/>`);

/** Panes of glass in a frame of leading: a greenhouse's wall. Panes join edge to edge. */
const panes = (frame: string, glass: string, shine: string) =>
    `<rect x="0" y="0" width="30" height="30" fill="${frame}"/>`
    + [[1.5, 1.5], [16, 1.5], [1.5, 16], [16, 16]].map(([x, y]) => `<rect x="${x}" y="${y}" width="12.5" height="12.5" fill="${glass}"/>`).join('')
    + `<path d="M3.5 11 L11 3.5 M18 11 L25.5 3.5 M3.5 25.5 L11 18" stroke="${shine}" stroke-width="1" opacity="0.8"/>`;
export const GLASS_WALL = variants('#5E6E6A', panes('#5E6E6A', '#9CC7EA', '#E8F6FF'),
    `<circle cx="24" cy="23" r="1.2" fill="#6FAF5A"/>`, `<path d="M20 20 l3 3" stroke="#E8F6FF" stroke-width="0.6"/>`);
export const CRYSTAL_WALL = variants('#A8A49A', panes('#A8A49A', '#C9E8F2', '#FFFFFF') + `<g fill="#9C6BDF"><circle cx="15" cy="15" r="1.4"/></g>`,
    `<circle cx="7.5" cy="22" r="0.8" fill="#FFFFFF"/>`, `<path d="M22 6 l1 2 l2 1 l-2 1 l-1 2 l-1 -2 l-2 -1 l2 -1 Z" fill="#FFFFFF"/>`);
