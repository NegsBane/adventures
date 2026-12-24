/**
 * A base's decor (`bases/data/Decor.ts`): banners and pennants, a trophy, plants, furnishings, a
 * fountain and a pond, lights, and the seasons' dressings. Three pictures each, by the rules in
 * `Tile.ts`. A banner, pennants and a tapestry are drawn in a plain red: the party's own colours
 * are laid over them on the map (`DungeonView`, `Party.crest`).
 */

import { TileVariants, tileSvg } from './Tile';

const variants = (ground: string, body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(ground, body),
    uncommon: tileSvg(ground, `${body}${uncommon}`),
    rare: tileSvg(ground, `${body}${uncommon}${rare}`)
});

const FLOOR = '#A08A6A';
const EARTH = '#8A7650';
const CLOTH = '#A83A2A';

/** A banner hung from a crosspiece on a pole, in the party's colours. */
export const BANNER = variants(FLOOR, `
    <rect x="14" y="4" width="2" height="24" fill="#6B4423"/><rect x="6" y="5" width="18" height="1.6" fill="#6B4423"/>
    <path d="M7 7 H23 V22 L15 26 L7 22 Z" fill="${CLOTH}" stroke="#5E2218" stroke-width="0.6"/>
    <path d="M9 9 H21 V13 H9 Z" fill="#F2E6C8" opacity="0.5"/>
`, `<circle cx="15" cy="17" r="2" fill="#F2E6C8" opacity="0.8"/>`, `<path d="M7 7 L23 7" stroke="#D9AE3A" stroke-width="1"/>`);

/** Small flags on a line, side to side. */
export const PENNANTS = variants(FLOOR, `
    <path d="M0 8 Q15 12 30 8" stroke="#6B4423" stroke-width="0.8" fill="none"/>
    ${[3, 9, 15, 21, 27].map((x, i) => `<path d="M${x - 2.5} ${8 + (i % 2) * 1.5} L${x + 2.5} ${8 + (i % 2) * 1.5} L${x} ${15 + (i % 2) * 1.5} Z" fill="${i % 2 ? '#F2E6C8' : CLOTH}" stroke="#5E2218" stroke-width="0.4"/>`).join('')}
`, `<circle cx="15" cy="24" r="0.8" fill="#D9AE3A"/>`, `<path d="M5 22 l2 -3" stroke="#6B4423" stroke-width="0.6"/>`);

/** A beast's skull on a plinth, a spear through the top. */
export const TROPHY = variants('#8F8A82', `
    <rect x="9" y="19" width="12" height="7" fill="#6E6A62" stroke="#44403A" stroke-width="0.6"/>
    <path d="M9 11 Q9 4 15 4 Q21 4 21 11 L19 17 H11 Z" fill="#E8E2D2" stroke="#8A8378" stroke-width="0.6"/>
    <g fill="#44403A"><circle cx="12.5" cy="11" r="1.6"/><circle cx="17.5" cy="11" r="1.6"/></g>
    <path d="M7 9 L10 5 M23 9 L20 5" stroke="#E8E2D2" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M26 2 L22 19" stroke="#6B4423" stroke-width="1.2"/>
`, `<circle cx="15" cy="22" r="1" fill="#D9AE3A"/>`, `<path d="M4 25 q1 -2 2 0" stroke="#5F7A3A" stroke-width="0.6" fill="none"/>`);

/** A small clipped tree in a tub. */
export const ORNAMENTAL_TREE = variants(EARTH, `
    <path d="M9 22 H21 L20 28 H10 Z" fill="#8A6038" stroke="#5E3F22" stroke-width="0.6"/>
    <rect x="14" y="14" width="2" height="8" fill="#6B4423"/>
    <circle cx="15" cy="10" r="7" fill="#3E7A3A" stroke="#2A5228" stroke-width="0.6"/>
`, `<circle cx="12" cy="9" r="0.9" fill="#E07A8A"/>`, `<circle cx="18" cy="12" r="0.9" fill="#F2E26A"/>`);

/** A plant in a clay pot. */
export const POTTED_PLANT = variants(FLOOR, `
    <path d="M10 18 H20 L19 27 H11 Z" fill="#B8693E" stroke="#7A4A2A" stroke-width="0.6"/>
    <path d="M15 18 V10 M15 14 Q10 12 9 7 M15 13 Q20 11 21 6 M15 11 Q13 7 14 4" stroke="#5FA04A" stroke-width="1.6" fill="none" stroke-linecap="round"/>
`, `<circle cx="9.5" cy="7" r="1.2" fill="#E07A8A"/>`, `<circle cx="21" cy="6" r="1.2" fill="#F2E26A"/>`);

/** A woven rug with a border, flat on the floor. */
export const RUG = variants(FLOOR, `
    <rect x="3" y="4" width="24" height="22" rx="1" fill="${CLOTH}" stroke="#5E2218" stroke-width="0.6"/>
    <rect x="6" y="7" width="18" height="16" fill="none" stroke="#F2E6C8" stroke-width="1"/>
    <path d="M15 9 L19 15 L15 21 L11 15 Z" fill="#D9AE3A" opacity="0.8"/>
`, `<path d="M3 10 h-1 M3 14 h-1 M3 18 h-1 M27 10 h1 M27 14 h1 M27 18 h1" stroke="#F2E6C8" stroke-width="0.8"/>`,
`<circle cx="15" cy="15" r="1" fill="#F2E6C8"/>`);

/** A hanging of cloth on a rod, in the party's colours. */
export const TAPESTRY = variants(FLOOR, `
    <rect x="4" y="3" width="22" height="1.6" fill="#6B4423"/>
    <path d="M5 5 H25 V24 L23 26 L21 24 L19 26 L17 24 L15 26 L13 24 L11 26 L9 24 L7 26 L5 24 Z" fill="${CLOTH}" stroke="#5E2218" stroke-width="0.6"/>
    <path d="M9 9 Q15 14 21 9 M9 15 Q15 20 21 15" stroke="#F2E6C8" stroke-width="1" fill="none"/>
`, `<circle cx="15" cy="12" r="1.2" fill="#D9AE3A"/>`, `<path d="M5 5 H25" stroke="#D9AE3A" stroke-width="1"/>`);

/** A stand of candles, lit. */
export const CANDELABRUM = variants(FLOOR, `
    <path d="M11 27 H19 L17 24 H13 Z" fill="#C8A23C" stroke="#7A5A1A" stroke-width="0.5"/>
    <rect x="14.3" y="12" width="1.4" height="12" fill="#C8A23C"/><path d="M7 14 Q15 10 23 14" stroke="#C8A23C" stroke-width="1.4" fill="none"/>
    ${[7, 15, 23].map(x => `<rect x="${x - 1}" y="${x === 15 ? 5 : 7}" width="2" height="6" fill="#F2E6C8"/><path d="M${x} ${x === 15 ? 2 : 4} q1.5 2 0 3.5 q-1.5 -1.5 0 -3.5" fill="#F0A030"/>`).join('')}
`, `<circle cx="15" cy="3" r="0.6" fill="#FFF0A0"/>`, `<path d="M9 26 q2 -1 4 0" stroke="#F2E6C8" stroke-width="0.5"/>`);

/** Shelves of books. */
export const BOOKSHELF = variants(FLOOR, `
    <rect x="4" y="3" width="22" height="24" fill="#6B4423" stroke="#3E2A16" stroke-width="0.6"/>
    ${[6, 14, 22].map(y => [6, 9, 12, 15, 18, 21].map((x, i) => `<rect x="${x}" y="${y + (i % 2)}" width="2.4" height="${6 - (i % 2)}" fill="${['#7A2A2A', '#2A4A7A', '#3A6A3A', '#8A6A2A', '#5A2A6A', '#A85A2A'][(i + y) % 6]}"/>`).join('')).join('')}
`, `<rect x="18" y="14" width="4" height="2" fill="#F2E6C8"/>`, `<circle cx="8" cy="25" r="0.8" fill="#D9AE3A"/>`);

/** Spears and a sword on a rack. */
export const WEAPON_RACK = variants(FLOOR, `
    <rect x="4" y="8" width="22" height="2" fill="#6B4423"/><rect x="4" y="20" width="22" height="2" fill="#6B4423"/>
    ${[8, 13, 18].map(x => `<rect x="${x - 0.6}" y="4" width="1.2" height="22" fill="#9A6B3F"/><path d="M${x - 1.5} 5 L${x} 1.5 L${x + 1.5} 5 Z" fill="#9AA3AD"/>`).join('')}
    <rect x="22.5" y="5" width="1.4" height="19" fill="#C9D1D9"/><rect x="20.5" y="21" width="5.4" height="1.4" fill="#6B4423"/>
`, `<circle cx="23.2" cy="25" r="1" fill="#D9AE3A"/>`, `<path d="M5 12 l2 1" stroke="#9AA3AD" stroke-width="0.6"/>`);

/** Jars on a shelf. */
export const SPICE_SHELF = variants(FLOOR, `
    <rect x="4" y="14" width="22" height="1.8" fill="#6B4423"/>
    ${[['#C47A45', 7], ['#D9AE3A', 11], ['#8A4A2A', 15], ['#5FA04A', 19], ['#B5304A', 23]].map(([c, x]) => `<rect x="${Number(x) - 1.6}" y="7" width="3.2" height="7" rx="0.8" fill="${c}" stroke="#333" stroke-width="0.4"/><rect x="${Number(x) - 1.2}" y="6" width="2.4" height="1.4" fill="#B8693E"/>`).join('')}
    <rect x="4" y="24" width="22" height="1.8" fill="#6B4423"/><rect x="8" y="19" width="6" height="5" fill="#C9A86A" stroke="#7A5430" stroke-width="0.4"/>
`, `<circle cx="20" cy="21" r="1.4" fill="#F2E26A"/>`, `<path d="M16 20 l1 3" stroke="#5FA04A" stroke-width="0.6"/>`);

/** A board with a hammer and tongs painted on it, hung out. */
export const GUILD_SIGN = variants(FLOOR, `
    <rect x="14" y="2" width="2" height="8" fill="#6B4423"/><rect x="6" y="9" width="18" height="1.4" fill="#6B4423"/>
    <rect x="6" y="11" width="18" height="14" rx="1" fill="#C9A86A" stroke="#5E3F22" stroke-width="0.6"/>
    <path d="M10 22 L17 14" stroke="#4A4D52" stroke-width="1.6"/><rect x="16" y="12" width="4" height="3" fill="#4A4D52"/>
    <path d="M12 14 L20 22 M12 22 L20 14" stroke="#9AA3AD" stroke-width="0.8"/>
`, `<circle cx="22" cy="23" r="0.8" fill="#D9AE3A"/>`, `<path d="M7 12 l2 0" stroke="#F2E6C8" stroke-width="0.6"/>`);

/** A stone basin with a jet of water. */
export const FOUNTAIN = variants('#9E9A92', `
    <ellipse cx="15" cy="20" rx="12" ry="6" fill="#8F8A82" stroke="#55514B" stroke-width="0.6"/>
    <ellipse cx="15" cy="19" rx="10" ry="4.5" fill="#4A86B5"/>
    <rect x="13.5" y="8" width="3" height="11" fill="#9E9A92" stroke="#55514B" stroke-width="0.5"/>
    <path d="M15 8 Q12 3 9 10 M15 8 Q18 3 21 10 M15 8 V3" stroke="#9CC7EA" stroke-width="1.2" fill="none" stroke-linecap="round"/>
`, `<path d="M8 20 q2 -1 4 0" stroke="#D6EBF8" stroke-width="0.6" fill="none"/>`, `<circle cx="20" cy="21" r="0.7" fill="#D6EBF8"/>`);

/** A still pool edged in stone, a lily on it. */
export const ORNAMENTAL_POND = variants(EARTH, `
    <ellipse cx="15" cy="15" rx="12" ry="9" fill="#8F8A82"/>
    <ellipse cx="15" cy="15" rx="10" ry="7" fill="#3F6F8F"/>
    <path d="M7 14 q3 -1.5 6 0 M16 18 q3 -1.5 6 0" stroke="#9CC7EA" stroke-width="0.6" fill="none"/>
    <circle cx="19" cy="12" r="2.2" fill="#5FA04A"/><circle cx="19" cy="12" r="0.8" fill="#E07A8A"/>
`, `<circle cx="10" cy="17" r="1.6" fill="#5FA04A"/>`, `<path d="M6 8 l1 -3" stroke="#5F7A3A" stroke-width="0.8"/>`);

/** Lanterns on a line, lit, side to side. */
export const LANTERN_STRING = variants(FLOOR, `
    <path d="M0 6 Q15 10 30 6" stroke="#6B4423" stroke-width="0.8" fill="none"/>
    ${[4, 11, 18, 25].map((x, i) => `<rect x="${x - 2}" y="${8 + (i % 2) * 1.5}" width="4" height="5" rx="1" fill="#F0A030" stroke="#7A5A1A" stroke-width="0.4"/><rect x="${x - 1}" y="${9.5 + (i % 2) * 1.5}" width="2" height="2" fill="#FFF0A0"/>`).join('')}
`, `<circle cx="15" cy="24" r="0.8" fill="#F0A030" opacity="0.6"/>`, `<circle cx="8" cy="22" r="0.6" fill="#FFF0A0"/>`);

/** A crystal in a brass stand, glowing. */
export const CRYSTAL_LAMP = variants(FLOOR, `
    <path d="M10 27 H20 L18 23 H12 Z" fill="#C8A23C" stroke="#7A5A1A" stroke-width="0.5"/>
    <rect x="13.8" y="17" width="2.4" height="6" fill="#C8A23C"/>
    <path d="M15 3 L20 10 L17 18 H13 L10 10 Z" fill="#B7A2E0" stroke="#6A4A9A" stroke-width="0.6"/>
    <path d="M15 5 L17 10 L15 14" stroke="#FFFFFF" stroke-width="0.8" fill="none" opacity="0.7"/>
`, `<circle cx="15" cy="10" r="6" fill="#B7A2E0" opacity="0.2"/>`, `<path d="M22 6 l1 2 l2 1 l-2 1 l-1 2 l-1 -2 l-2 -1 l2 -1 Z" fill="#FFFFFF" opacity="0.8"/>`);

/** A wreath of sheaves and leaves. */
export const WREATH = variants(FLOOR, `
    <circle cx="15" cy="15" r="9" fill="none" stroke="#C9A84A" stroke-width="4"/>
    <circle cx="15" cy="15" r="9" fill="none" stroke="#A85A2A" stroke-width="1" stroke-dasharray="2 3"/>
    ${[0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="${15 + 9 * Math.cos(a * Math.PI / 180)}" cy="${15 + 9 * Math.sin(a * Math.PI / 180)}" rx="2.2" ry="1.3" fill="#E07A2C" transform="rotate(${a} ${15 + 9 * Math.cos(a * Math.PI / 180)} ${15 + 9 * Math.sin(a * Math.PI / 180)})"/>`).join('')}
`, `<circle cx="15" cy="6" r="1.4" fill="#B5304A"/>`, `<path d="M13 24 q2 -1 4 0" stroke="#C8382A" stroke-width="1"/>`);

/** Lights on a dark bough, midwinter. */
export const MIDWINTER_LIGHTS = variants(FLOOR, `
    <path d="M3 20 Q15 8 27 20" stroke="#2A5228" stroke-width="4" fill="none"/>
    ${[6, 10, 15, 20, 24].map((x, i) => `<circle cx="${x}" cy="${[17, 13, 11, 13, 17][i]}" r="1.6" fill="${['#F2E26A', '#E07A8A', '#9CC7EA', '#F2E26A', '#E07A8A'][i]}"/>`).join('')}
`, `<circle cx="15" cy="24" r="0.8" fill="#FFFFFF"/>`, `<path d="M4 24 l1 2 l1 -2" stroke="#FFFFFF" stroke-width="0.6" fill="none"/>`);

/** A garland of spring flowers. */
export const GARLAND = variants(FLOOR, `
    <path d="M3 12 Q15 20 27 12" stroke="#5FA04A" stroke-width="3" fill="none"/>
    ${[5, 10, 15, 20, 25].map((x, i) => `<circle cx="${x}" cy="${[12.5, 15.5, 17, 15.5, 12.5][i]}" r="2" fill="${['#E07A8A', '#F2E26A', '#FFFFFF', '#F2E26A', '#E07A8A'][i]}"/>`).join('')}
`, `<circle cx="15" cy="23" r="1" fill="#B7A2E0"/>`, `<path d="M8 22 q1 -2 2 0" stroke="#5FA04A" stroke-width="0.6" fill="none"/>`);

/** Triangles of cloth on a line, summer. */
export const BUNTING = variants(FLOOR, `
    <path d="M0 7 Q15 11 30 7" stroke="#6B4423" stroke-width="0.8" fill="none"/>
    ${[3, 9, 15, 21, 27].map((x, i) => `<path d="M${x - 2.5} ${7 + (i % 2) * 1.5} L${x + 2.5} ${7 + (i % 2) * 1.5} L${x} ${13 + (i % 2) * 1.5} Z" fill="${['#F2E26A', '#4A86B5', '#E07A8A', '#5FA04A', '#F0A030'][i]}" stroke="#333" stroke-width="0.3"/>`).join('')}
`, `<circle cx="15" cy="24" r="1" fill="#F2E26A"/>`, `<path d="M22 22 l2 -2" stroke="#F0A030" stroke-width="0.8"/>`);
