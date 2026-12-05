/**
 * Pictures for the items the category generators had no drawing for.
 *
 * ## Why
 *
 * Each generator (`WeaponIconGenerator`, `MiscCategoriesIconGenerator`, …) draws the items it
 * has a design for, and every other item in its category fell through to a coloured square with
 * the item's first letter on it. Two hundred did: glass marbles were an orange square with a G.
 * These are drawings of each, consulted before the generators (`ItemIconService.getItemIcon`).
 *
 * ## How they are drawn
 *
 * In the generators' style: a 30 × 30 picture, flat colours, a dark outline. Most are put
 * together from a few shared parts (a rod with an outline, a pouch, a bottle, a scroll, a
 * quiver, a book), so a family of items reads as one and each member as itself: six spell
 * scrolls are one scroll with six seals, five quivers one quiver with five arrowheads.
 *
 * Keyed by the catalogue's exact name. A finer copy (`Uncommon Leather Whip`, `Tiers.ts`) is
 * drawn as the plain one.
 *
 * Pure.
 */

const O = '#333';

/* A small palette, so the families agree. */
const WOOD = '#9A6B3F';
const DARKWOOD = '#6B4423';
const IRON = '#9AA3AD';
const STEEL = '#C9D1D9';
const DARK = '#4A4D52';
const LEATHER = '#8B5E3C';
const DARKLEATHER = '#5E3B22';
const ROPE = '#C9A86A';
const GOLD = '#D9AE3A';
const BRASS = '#C8A23C';
const SILVER = '#D6DCE2';
const COPPER = '#C47A45';
const GLASS = '#BFE6F2';
const STONE = '#9E9A92';
const FLINT = '#6E6A66';
const CLAY = '#B8693E';
const PAPER = '#F1E6C8';

const svg = (body: string): string =>
    `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

/** A straight piece with an outline: a haft, a pole, a bar. */
const rod = (x1: number, y1: number, x2: number, y2: number, fill: string, w = 2.4): string =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${O}" stroke-width="${w + 1.3}" stroke-linecap="round"/>`
    + `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;
const poly = (points: string, fill: string, sw = 0.8): string =>
    `<polygon points="${points}" fill="${fill}" stroke="${O}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const path = (d: string, fill: string, sw = 0.8): string =>
    `<path d="${d}" fill="${fill}" stroke="${O}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
/** A line with no fill: a cord, a crease, a highlight. */
const line = (d: string, colour: string, w = 0.8): string =>
    `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circle = (cx: number, cy: number, r: number, fill: string, sw = 0.8): string =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${O}" stroke-width="${sw}"/>`;
const dot = (cx: number, cy: number, r: number, fill: string): string =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, sw = 0.8): string =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${O}" stroke-width="${sw}"/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, rx = 0, sw = 0.8): string =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${O}" stroke-width="${sw}"/>`;
/** Cord wound round a joint: what holds a crude tool together. */
const lashing = (x: number, y: number, angle = 0): string =>
    `<g transform="rotate(${angle} ${x} ${y})">${rect(x - 2.2, y - 2, 4.4, 4, ROPE, 1, 0.6)}`
    + `${line(`M${x - 2.2} ${y - 0.7}h4.4M${x - 2.2} ${y + 0.7}h4.4`, '#8A6E3A', 0.5)}</g>`;
/** A flame, at a place and a size. */
const flame = (cx: number, cy: number, s = 1, outer = '#F07A1A', inner = '#FFD34D'): string =>
    path(`M${cx} ${cy - 5 * s} Q${cx + 4 * s} ${cy - 1 * s} ${cx + 2.6 * s} ${cy + 2 * s} Q${cx} ${cy + 3.6 * s} ${cx - 2.6 * s} ${cy + 2 * s} Q${cx - 4 * s} ${cy - 1 * s} ${cx} ${cy - 5 * s}Z`, outer, 0.6)
    + path(`M${cx} ${cy - 2 * s} Q${cx + 1.8 * s} ${cy} ${cx + 1 * s} ${cy + 1.6 * s} Q${cx} ${cy + 2.4 * s} ${cx - 1 * s} ${cy + 1.6 * s} Q${cx - 1.8 * s} ${cy} ${cx} ${cy - 2 * s}Z`, inner, 0.3);
/** A four-pointed glint. */
const sparkle = (cx: number, cy: number, s = 1, colour = '#FFF6C2'): string =>
    path(`M${cx} ${cy - 3 * s}L${cx + 0.8 * s} ${cy - 0.8 * s}L${cx + 3 * s} ${cy}L${cx + 0.8 * s} ${cy + 0.8 * s}L${cx} ${cy + 3 * s}L${cx - 0.8 * s} ${cy + 0.8 * s}L${cx - 3 * s} ${cy}L${cx - 0.8 * s} ${cy - 0.8 * s}Z`, colour, 0.4);
/** A snowflake-ish star of ice. */
const frost = (cx: number, cy: number, s = 1): string =>
    line(`M${cx} ${cy - 3 * s}V${cy + 3 * s}M${cx - 2.6 * s} ${cy - 1.5 * s}L${cx + 2.6 * s} ${cy + 1.5 * s}M${cx - 2.6 * s} ${cy + 1.5 * s}L${cx + 2.6 * s} ${cy - 1.5 * s}`, '#2F7FB5', 1.1);
/** A leaf, pointing up and to the right. */
const leaf = (cx: number, cy: number, s = 1, fill = '#5FA04A', angle = 0): string =>
    `<g transform="rotate(${angle} ${cx} ${cy})">${path(`M${cx} ${cy + 3 * s} Q${cx - 3 * s} ${cy} ${cx} ${cy - 3.5 * s} Q${cx + 3 * s} ${cy} ${cx} ${cy + 3 * s}Z`, fill, 0.6)}${line(`M${cx} ${cy + 3 * s}V${cy - 2.5 * s}`, '#3E6E30', 0.5)}</g>`;

/* ---------------------------------------------------------------------------------------- */
/* Shared parts                                                                               */
/* ---------------------------------------------------------------------------------------- */

/** A drawstring pouch, with what shows at its mouth. */
const pouch = (fill: string, tie = ROPE, extra = ''): string =>
    path('M10.5 12 Q6.5 15 7 20.5 Q7.8 26.5 15 26.5 Q22.2 26.5 23 20.5 Q23.5 15 19.5 12 Z', fill)
    + path('M11 9.5 Q15 8 19 9.5 L19.5 12.2 Q15 13.4 10.5 12.2 Z', fill)
    + line('M10.6 12.2 Q15 13.6 19.4 12.2', tie, 1.4)
    + line('M19 12.4 q2.5 1.2 2.2 3.6', tie, 1) + extra;

/** A sack, tied at the neck. */
const sack = (fill: string, extra = ''): string =>
    path('M9 11 Q5 17 6.5 23 Q8 27 15 27 Q22 27 23.5 23 Q25 17 21 11 Z', fill)
    + path('M11 6 L13.5 10 L16.5 10 L19 6 L16.5 7.5 L15 5.5 L13.5 7.5 Z', fill)
    + rect(11.5, 9.6, 7, 2, ROPE, 1, 0.6) + extra;

/** A glass bottle of a shape, holding a liquid. */
const bottle = (shape: 'round' | 'vial' | 'tall' | 'flat', liquid: string, extra = ''): string => {
    switch (shape) {
        case 'round':
            return path('M12.5 6 h5 v5 Q24 13.5 23.5 19.5 Q22.5 26.5 15 26.5 Q7.5 26.5 6.5 19.5 Q6 13.5 12.5 11 Z', GLASS)
                + path('M8 18.5 Q15 16.5 22 18.5 Q21.5 25 15 25 Q8.5 25 8 18.5 Z', liquid, 0.5)
                + rect(12, 3.5, 6, 3, '#B07A4A', 1) + line('M10 14 Q9 16 9.3 18', '#FFFFFF', 1) + extra;
        case 'vial':
            return path('M12 7 h6 v16 Q18 27 15 27 Q12 27 12 23 Z', GLASS)
                + path('M12.4 14 h5.2 v9 Q17.6 26.2 15 26.2 Q12.4 26.2 12.4 23 Z', liquid, 0.5)
                + rect(11.4, 4, 7.2, 3.2, '#B07A4A', 1) + line('M13.4 9 V20', '#FFFFFF', 0.9) + extra;
        case 'tall':
            return path('M13 4 h4 v5 Q21 11 21 15 V24 Q21 27 18 27 H12 Q9 27 9 24 V15 Q9 11 13 9 Z', GLASS)
                + path('M9.5 16 H20.5 V24 Q20.5 26.3 18 26.3 H12 Q9.5 26.3 9.5 24 Z', liquid, 0.5)
                + rect(12.5, 2.5, 5, 2.5, '#B07A4A', 1) + line('M11 14 V21', '#FFFFFF', 1) + extra;
        case 'flat':
            return path('M9 9 h12 Q23 9 23 11 V24 Q23 27 20 27 H10 Q7 27 7 24 V11 Q7 9 9 9 Z', SILVER)
                + rect(12.5, 5, 5, 4.2, DARK, 1) + line('M9.5 12 V23', '#FFFFFF', 1) + rect(10, 14, 10, 7, LEATHER, 1, 0.6) + extra;
    }
};

/** A rolled scroll, with a seal and a picture on the sheet. */
const scroll = (seal: string, mark = ''): string =>
    rect(7, 7, 16, 16, PAPER, 1)
    + rect(5.5, 5, 19, 3.6, '#E3D2A6', 1.8) + rect(5.5, 21.4, 19, 3.6, '#E3D2A6', 1.8)
    + line('M10 11 h7M10 13.5 h5', '#B9A57A', 0.7)
    + circle(19.5, 22.5, 2.6, seal) + line('M18.6 24.6 l-1 3M20.4 24.6 l1 3', seal, 1.2) + mark;

/** A closed book, its cover and what is tooled on it. */
const book = (cover: string, mark = '', clasp = GOLD): string =>
    path('M7 6 H22 Q23.5 6 23.5 7.5 V25.5 H8.5 Q7 25.5 7 24 Z', cover)
    + rect(8.5, 23.2, 15, 2.6, PAPER, 0.5, 0.6)
    + line('M9.5 6.5 V23', '#00000040', 1.2)
    + rect(21.5, 13.5, 3, 3, clasp, 0.5, 0.6) + mark;

/** A quiver of arrows, their heads out. */
const quiver = (head: (x: number, y: number) => string, body = LEATHER): string => {
    const shafts = [[11, 3.5], [15, 2.5], [19, 4]].map(([x, y]) => rod(x, 14, x, y + 3, WOOD, 1) + head(x, y)).join('');
    return shafts + path('M8 12 H22 L20.5 27 H9.5 Z', body) + line('M8.5 15 H21.5', DARKLEATHER, 1) + line('M9 22 H21', DARKLEATHER, 1)
        + line('M8 13 Q4 19 9.5 26', ROPE, 1.1);
};
const broadhead = (x: number, y: number) => poly(`${x},${y - 1} ${x + 2.4},${y + 3} ${x},${y + 2} ${x - 2.4},${y + 3}`, IRON);
const bodkin = (x: number, y: number) => poly(`${x},${y - 1.5} ${x + 1},${y + 3} ${x - 1},${y + 3}`, DARK);
const fireHead = (x: number, y: number) => flame(x, y + 1, 0.55);
const frostHead = (x: number, y: number) => poly(`${x},${y - 1.5} ${x + 1.7},${y + 3} ${x - 1.7},${y + 3}`, '#9BE0FF') + dot(x, y + 1.5, 0.5, '#FFFFFF');
const silverHead = (x: number, y: number) => poly(`${x},${y - 1} ${x + 2},${y + 3} ${x - 2},${y + 3}`, SILVER) + dot(x - 0.4, y + 1.2, 0.4, '#FFFFFF');

/** A case of crossbow bolts, their heads showing. */
const boltCase = (head: string, lid = DARKWOOD, mark = ''): string =>
    [10.5, 15, 19.5].map(x => rod(x, 12, x, 6, WOOD, 1.2) + `<g transform="translate(${x} 5)">${head}</g>`).join('')
    + rect(7, 11, 16, 15, lid, 1.5) + rect(7, 11, 16, 3, '#00000033', 0.5, 0) + rect(13, 17, 4, 3, BRASS, 0.5, 0.6) + mark;

/** A short haft with a head: a tool or weapon from below-left to above-right. */
const hafted = (head: string, haft = WOOD, from: [number, number] = [8, 26], to: [number, number] = [20, 8]): string =>
    rod(from[0], from[1], to[0], to[1], haft, 2.3) + head;

/** A staff with something at its head. */
const staff = (head: string, wood = WOOD): string => rod(10, 27, 19, 7, wood, 2.2) + head;

/** A ring, of a metal, with a stone. */
const ring = (metal: string, stone: string, extra = ''): string =>
    `<circle cx="15" cy="18" r="7" fill="none" stroke="${O}" stroke-width="4.4"/>`
    + `<circle cx="15" cy="18" r="7" fill="none" stroke="${metal}" stroke-width="3"/>`
    + path('M11 10 L15 6 L19 10 L15 13 Z', stone) + line('M13.5 8.8 L15 7.6', '#FFFFFF', 0.7) + extra;

/** A boot, side on, with a cuff. */
const boot = (fill: string, cuff: string, extra = ''): string =>
    path('M9 5 H17 V18 L24 20.5 Q26 21.5 25.5 24 V26 H8 V24 Z', fill)
    + rect(8.4, 4, 9.2, 4, cuff, 1.2) + line('M8 24 H25.5', O, 0.8) + extra;

/** A bowl, from the side, with what is in it. */
const bowl = (fill: string, contents: string, extra = ''): string =>
    path('M5 15 H25 Q24 25 15 25 Q6 25 5 15 Z', fill) + ellipse(15, 15, 10, 2.6, contents) + extra;

/** A hand-held blade on a hilt, point up. */
const knife = (blade = STEEL, grip = DARKLEATHER, guard = BRASS): string =>
    path('M15 3 Q18.5 9 17.5 17 H12.5 Q12 9 15 3 Z', blade) + line('M15 5 V16', '#FFFFFF', 0.7)
    + rect(10, 16.6, 10, 2.2, guard, 1) + rect(13, 18.6, 4, 7, grip, 1) + circle(15, 26.5, 1.6, guard);

/** A coil of rope or cord, with a free end. */
const coil = (fill = ROPE, extra = ''): string =>
    ellipse(15, 17, 9, 7, 'none', 2.6) + `<ellipse cx="15" cy="17" rx="9" ry="7" fill="none" stroke="${fill}" stroke-width="1.8"/>`
    + `<ellipse cx="15" cy="17" rx="5.5" ry="4" fill="none" stroke="${O}" stroke-width="2.6"/><ellipse cx="15" cy="17" rx="5.5" ry="4" fill="none" stroke="${fill}" stroke-width="1.8"/>`
    + line('M22 21 Q26 24 24 27', O, 2.6) + line('M22 21 Q26 24 24 27', fill, 1.8) + extra;

/** A small box with a lid, and a mark on it. */
const box = (fill: string, mark = '', lid = '#00000026'): string =>
    rect(5, 11, 20, 14, fill, 1.5) + rect(4.5, 9, 21, 4.5, fill, 1.5) + rect(4.5, 9, 21, 4.5, lid, 1.5, 0) + mark;

/** A link of chain, at a place. */
const link = (cx: number, cy: number, angle: number, metal = IRON): string =>
    `<ellipse cx="${cx}" cy="${cy}" rx="2.6" ry="1.6" fill="none" stroke="${O}" stroke-width="2.2" transform="rotate(${angle} ${cx} ${cy})"/>`
    + `<ellipse cx="${cx}" cy="${cy}" rx="2.6" ry="1.6" fill="none" stroke="${metal}" stroke-width="1.2" transform="rotate(${angle} ${cx} ${cy})"/>`;
const chain = (points: Array<[number, number]>, metal = IRON): string =>
    points.map(([x, y], i) => link(x, y, i % 2 ? 90 : 0, metal)).join('');

/** A cloak, hood up, of a cloth. */
const cloak = (fill: string, lining: string, extra = ''): string =>
    path('M15 3 Q21 3 21.5 9 Q26 16 25.5 27 H4.5 Q4 16 8.5 9 Q9 3 15 3 Z', fill)
    + path('M15 5.5 Q19 5.5 19 9.5 Q19 12.5 15 12.5 Q11 12.5 11 9.5 Q11 5.5 15 5.5 Z', lining)
    + line('M15 12.5 V27M10 14 Q8.5 20 8 27M20 14 Q21.5 20 22 27', '#00000040', 0.8) + extra;

/* ---------------------------------------------------------------------------------------- */
/* The pictures                                                                               */
/* ---------------------------------------------------------------------------------------- */

const lute = (body = '#C98A4B'): string =>
    rod(17, 15, 25, 4, DARKWOOD, 2.6) + path('M23.5 2 L27.5 3.5 L26 6.5 L22.5 5 Z', DARKWOOD)
    + path('M15 11 Q22 13 20 21 Q17.5 28 10 26.5 Q3.5 24.5 4.5 17 Q6 10 15 11 Z', body)
    + circle(12.5, 18.5, 2.2, '#3A2414') + line('M9 23 L24 5', '#EDE3C8', 0.4) + line('M10 23.6 L24.6 5.6', '#EDE3C8', 0.4);

const potionPictures: Record<string, string> = {
    'Draught of Mending': bottle('round', '#D9363E', sparkle(19.5, 20.5, 0.7) + path('M14 19 h2 v-2 h1.6 v2 h2 v1.6 h-2 v2 h-1.6 v-2 h-2 Z', '#FFFFFF', 0.3)),
    'Flask of Fire': bottle('round', '#F07A1A', flame(15, 21, 0.6, '#FFD34D', '#FFFFFF')),
    'Vial of Venom': bottle('vial', '#4FB33A', dot(15, 19, 1.1, '#1E4A16') + dot(14.3, 18.6, 0.3, '#C9F0B0') + dot(15.7, 18.6, 0.3, '#C9F0B0')),
    'Antidote': bottle('vial', '#5BC7C0', path('M14.2 16.5 h1.6 v2 h2 v1.6 h-2 v2 h-1.6 v-2 h-2 v-1.6 h2 Z', '#FFFFFF', 0.3)),
    'Cleansing Draught': bottle('tall', '#9FD8F5', sparkle(15, 20, 0.8, '#FFFFFF')),
    'Alcohol (cleaning wounds)': bottle('tall', '#D8B45A', rect(10.5, 17, 9, 5, PAPER, 0.5, 0.5) + line('M12 19.5 h6', '#B23A3A', 1)),
    'Perfume vial (rare)': path('M15 9 Q22 12 21 18 Q20 24 15 24 Q10 24 9 18 Q8 12 15 9 Z', '#F6C8E4') + path('M11 18 Q15 16 19 18 Q18.5 22.5 15 22.5 Q11.5 22.5 11 18 Z', '#E58CC0', 0.5)
        + rect(13.5, 6, 3, 3.4, GOLD, 0.5) + circle(15, 4.5, 1.8, '#E58CC0') + line('M11 14 Q10.5 16 11 17', '#FFFFFF', 0.8),
    'Exploding Potion': bottle('round', '#8C3BBF', line('M17.5 4 Q21 1 23 3', O, 1) + sparkle(23.5, 3, 0.8, '#FFD34D') + dot(13, 21, 0.9, '#E2B8FF') + dot(17, 22.5, 0.7, '#E2B8FF')),
    'Greek Fire': path('M10 10 h10 Q24 14 23 21 Q22 27 15 27 Q8 27 7 21 Q6 14 10 10 Z', CLAY) + rect(11.5, 6.5, 7, 4, CLAY, 1) + line('M8 17 h14', '#7A3A1C', 1)
        + flame(15, 4.5, 0.75) + line('M10 21 Q15 23 20 21', '#7A3A1C', 0.8),
    'Flask (for alcohol)': bottle('flat', '')
};

const scrollPictures: Record<string, string> = {
    'Scroll of Lightning': scroll('#3F6FB5', poly('13,9.5 17.5,9.5 15,13.5 18,13.5 12,20 14,15 11.5,15', '#F2C230', 0.6)),
    'Scroll of Webs': scroll('#6B6B6B', line('M9 10 L21 20M21 10 L9 20M15 9 V21M8.5 15 H21.5', '#8C8C8C', 0.6) + line('M11.5 12.5 Q15 11.5 18.5 12.5 Q19.5 15 18.5 17.5 Q15 18.5 11.5 17.5 Q10.5 15 11.5 12.5', '#8C8C8C', 0.6)),
    'Scroll of Blessing': scroll('#C9A227', circle(15, 14.5, 2.6, '#F2C94C', 0.5) + line('M15 9.5 V10.8M15 18.2 V19.5M10 14.5 H11.3M18.7 14.5 H20M11.5 11 l1 1M17.5 17 l1 1M18.5 11 l-1 1M12.5 17 l-1 1', '#E0A82E', 0.8)),
    'Scroll of Unmaking': scroll('#5B2A86', circle(15, 14.5, 4, '#2A143E', 0.6) + line('M11 14.5 Q15 9 19 14.5 Q15 20 11 14.5', '#B98AE6', 0.6)),
    'Scroll of Absolution': scroll('#E8E8E8', path('M14 9.5 h2 v3 h3 v2 h-3 v5.5 h-2 v-5.5 h-3 v-2 h3 Z', '#F2D06B', 0.5)),
    'Scroll of the Ice Wall': scroll('#2F7FB5', rect(10, 12, 3.4, 7, '#BDEBFF', 0, 0.5) + rect(13.4, 10.5, 3.4, 8.5, '#9BDCF7', 0, 0.5) + rect(16.8, 12.5, 3.4, 6.5, '#BDEBFF', 0, 0.5)),
    'Paper sheets / Scrolls': rect(9, 9, 15, 18, PAPER, 0.5) + rect(7.5, 7, 15, 18, '#F7EED8', 0.5) + line('M10 11 h9M10 13.5 h9M10 16 h7M10 18.5 h9', '#C7B58A', 0.6)
        + rect(4, 4, 8, 3, '#E3D2A6', 1.5) + rect(4, 4, 3, 13, '#E3D2A6', 1.5),
    'Official writs / Charters': scroll('#B32B2B', line('M10 16 h8', '#B9A57A', 0.7) + line('M10 18 h6', '#B9A57A', 0.7) + rect(16, 23, 2, 5, '#B32B2B', 0, 0.4)),
    'Base Charter': scroll('#C9A227', path('M11 18 V11.5 h1.6 v1.6 h1.6 v-1.6 h1.6 v1.6 h1.6 v-1.6 h1.6 V18 Z', '#8C6A3E', 0.5) + rect(14, 15.5, 2, 2.5, '#3A2414', 0.6, 0.3) + line('M13 9 V11.3', O, 0.6) + poly('13,9 16,9.8 13,10.6', '#B32B2B', 0.4))
};

const magicPictures: Record<string, string> = {
    'Wand of Embers': rod(7, 25, 21, 9, '#5A2E1A', 1.8) + flame(22.5, 7, 0.7) + dot(19, 4, 0.7, '#FFD34D') + dot(25, 11, 0.6, '#FF8C3A'),
    'Wand of Holding': rod(7, 25, 21, 9, '#3B2A52', 1.8) + circle(22, 8, 2.4, '#9C6BDF') + `<circle cx="22" cy="8" r="4.6" fill="none" stroke="#B48AF0" stroke-width="0.8" stroke-dasharray="1.6 1.2"/>`,
    'Rod of Winter': rod(8, 26, 19, 11, SILVER, 2.4) + poly('19,4 22,9 19,14 16,9', '#BDEBFF') + frost(19, 9, 0.7) + circle(8, 26, 1.6, '#2F7FB5'),
    'Rod of Repulsion': rod(8, 26, 19, 11, BRASS, 2.4) + circle(20, 9, 2.6, '#E04848') + `<path d="M24 4 Q27 9 24 14M26 2.5 Q30 9 26 15.5" fill="none" stroke="#E04848" stroke-width="0.9"/>`,
    'Staff of Healing': staff(circle(20, 6, 3.6, '#E8F7E0') + path('M19 3.6 h2 v1.4 h1.4 v2 h-1.4 v1.4 h-2 v-1.4 h-1.4 v-2 h1.4 Z', '#3FA34D', 0.4), '#B98A55'),
    'Staff of Quickening': staff(circle(20, 6, 3.6, '#F7E39A') + line('M20 6 V3.8M20 6 L21.8 7', O, 0.8) + line('M14.5 4 Q16 1.5 18 2M25.5 8 Q24 10.5 22 10', '#E0A82E', 0.8)),
    'Fire Staff': staff(flame(20, 6, 0.95), '#7A3A22'),
    'Ice Staff': staff(poly('20,1.5 23.5,6 20,11 16.5,6', '#BDEBFF') + frost(20, 6, 0.6), '#7C8FA6'),
    'Earth Staff': staff(poly('17,3 22,2 24,6 21,10 16.5,8.5', '#A07850') + dot(20, 5.5, 1.1, '#5FA04A'), DARKWOOD),
    "Druid's Staff": staff(path('M17 9 Q16 4 20 3 Q24 4 23 9', 'none', 1.6) + line('M17 9 Q16 4 20 3 Q24 4 23 9', '#7A5A30', 1) + leaf(17, 5, 0.6, '#5FA04A', -30) + leaf(23, 5.5, 0.6, '#79B85A', 30) + leaf(20, 2.5, 0.6, '#5FA04A', 0), '#7A5A30'),
    'Eldritch Flame': path('M6 27 Q5 22 8 20 L10 17 Q10.6 15.6 11.8 16.4 L12 19 L13 15 Q13.8 13.8 15 14.6 L14.8 19 L16.6 15.6 Q17.8 15 18.2 16.4 L17 20.5 L19.4 18.8 Q20.8 18.4 20.8 19.8 L17 25 Q15 27.5 12 27.5 Z', '#E2C2A2') + flame(14.5, 9, 1.3, '#8E44D9', '#E2B8FF') + sparkle(22, 5, 0.6, '#E2B8FF') + sparkle(7, 8, 0.5, '#E2B8FF'),
    'Ring of Giant Strength': ring(GOLD, '#C0392B', line('M9.5 22.5 l2 -1.5M20.5 22.5 l-2 -1.5', '#9C7A24', 0.8)),
    'Salamander Band': ring(COPPER, '#F07A1A', flame(15, 18, 0.45)),
    'Circlet of the Adept': `<ellipse cx="15" cy="17" rx="11" ry="5" fill="none" stroke="${O}" stroke-width="3.6"/><ellipse cx="15" cy="17" rx="11" ry="5" fill="none" stroke="${SILVER}" stroke-width="2.2"/>`
        + path('M12.5 12 L15 7.5 L17.5 12 L15 14 Z', '#3F8FD9') + line('M14 10 L15 8.6', '#FFFFFF', 0.6),
    'Amulet of the Steadfast': line('M7 3 Q15 14 23 3', GOLD, 1.2) + path('M10 13 H20 V18 Q20 24 15 26.5 Q10 24 10 18 Z', '#5B6E86') + path('M15 14.5 L17.5 17 L15 22 L12.5 17 Z', GOLD, 0.6),
    'Cloak of the Quick': cloak('#3E8E5A', '#2A5E3C', path('M18 18 Q23 15 26 17 Q23 18 25 20 Q22 20 21 22 Z', '#E8F2E0', 0.5)),
    'Spellbook': book('#3B3F8C', sparkle(15.5, 14.5, 1.6, '#E8D27A')),
    'Notebook or field journal': book(LEATHER, line('M7 13 H23.5', DARKLEATHER, 1.6) + rect(21, 12, 4.5, 3.4, DARKLEATHER, 0.5, 0.5), BRASS)
};

const weaponPictures: Record<string, string> = {
    'Boomerang': path('M5 22 Q8 7 22 5 Q24 7 22 9 Q12 10 9 24 Q6 25 5 22 Z', '#B8834A') + line('M8 20 Q11 10 20 7.5', '#7A4A20', 0.7),
    'Magic-infused Javelin': rod(5, 27, 22, 7, WOOD, 1.8) + poly('22,7 26.5,2.5 24.6,8.6', STEEL) + sparkle(24.5, 9, 0.9, '#9FE2FF') + sparkle(13, 18, 0.6, '#9FE2FF'),
    'Leather Whip': rect(4, 20, 8, 3.4, DARKLEATHER, 1.4) + line('M12 21.5 Q22 20 23 14 Q24 7 16 7 Q9 7.5 11 12 Q13 15 19 13', O, 2.4) + line('M12 21.5 Q22 20 23 14 Q24 7 16 7 Q9 7.5 11 12 Q13 15 19 13', LEATHER, 1.4),
    'Cat-o-Nine-Tails': rod(5, 25, 12, 18, DARKLEATHER, 2.6) + [[-6, 0], [-3, 2], [0, 3], [3, 2], [6, 0]].map(([dx, dy]) => line(`M12 18 Q${17 + dx / 2} ${12 + dy} ${20 + dx} ${5 + dy}`, LEATHER, 0.9) + dot(20 + dx, 5 + dy, 0.8, DARKLEATHER)).join(''),
    'Chain Whip': rect(4, 21, 7, 3.4, DARKLEATHER, 1.4) + chain([[13, 21.5], [16, 19.5], [18.5, 16.5], [20, 13], [20.5, 9.5], [19.5, 6]]),
    'Spiked Chain': chain([[6, 24], [9, 22], [12, 20], [15, 18], [18, 16], [21, 14]]) + poly('22,10 25,13 21,13.5', DARK) + poly('3,25 6,27.5 6.5,23', DARK) + poly('23.5,11 27,10.5 25,14', DARK),
    'Weighted Chain': chain([[6, 8], [8.5, 11], [11, 14], [13.5, 17], [16, 20]]) + circle(20.5, 23.5, 4, DARK) + dot(19, 22, 1, '#7C8288'),
    'Brass Knuckles': [8, 12.5, 17, 21.5].map(x => circle(x, 13, 2.4, 'none', 2.4) + `<circle cx="${x}" cy="13" r="2.4" fill="none" stroke="${BRASS}" stroke-width="1.4"/>`).join('')
        + path('M5.5 15.5 H24 Q25 21 20 22 H10 Q5 21 5.5 15.5 Z', BRASS) + line('M8 19 h14', '#9C7A24', 0.7),
    'Iron Claws': path('M8 15 H22 V25 Q15 27.5 8 25 Z', LEATHER) + [10, 14, 18].map(x => poly(`${x},15 ${x + 3},15 ${x + 3.5},4`, IRON)).join(''),
    'Wolverine Claws': path('M7 16 Q7 25 15 25 Q23 25 23 16 Z', '#C69C7A') + rect(6, 14, 18, 4, DARK, 1.5) + [9.5, 15, 20.5].map(x => poly(`${x - 1},14 ${x + 1},14 ${x + 0.4},2`, STEEL)).join(''),
    'Spiked Gauntlets': path('M7 12 Q7 6 12 6 H19 Q23 6 23 12 V20 H7 Z', IRON) + rect(6.5, 19, 17, 7, DARK, 1) + [9, 13, 17, 21].map(x => poly(`${x - 1.2},7 ${x + 1.2},7 ${x},2.5`, STEEL)).join(''),
    'Razor Claws': path('M6 18 Q15 13 24 18 V24 Q15 27 6 24 Z', DARKLEATHER) + [9, 13.5, 18].map(x => path(`M${x} 18 Q${x + 1} 9 ${x + 6} 4 Q${x + 2.5} 10 ${x + 2.5} 17 Z`, STEEL, 0.7)).join(''),
    'Katars': path('M15 2 L18.5 16 H11.5 Z', STEEL) + line('M15 4 V15', '#FFFFFF', 0.7) + rect(10.5, 16, 9, 2, BRASS, 0.5) + rect(10.5, 18, 2, 9, BRASS, 0.5) + rect(17.5, 18, 2, 9, BRASS, 0.5) + rect(11.5, 21, 7, 2, DARKLEATHER, 0.5),
    'Kama': rod(9, 27, 15, 10, WOOD, 2.4) + path('M14 11 Q17 3 26 5 Q20 7 17.5 12.5 Z', STEEL),
    'Bolas': circle(7, 23, 3, STONE) + circle(23, 23, 3, STONE) + circle(15, 6, 3, STONE) + line('M15 9 L15 16 L9 21.5M15 16 L21 21.5', ROPE, 1),
    'Net': rect(5, 5, 20, 20, 'none', 1, 0) + line('M5 5 L25 5 L25 25 L5 25 Z M5 10 H25M5 15 H25M5 20 H25M10 5 V25M15 5 V25M20 5 V25', ROPE, 0.9) + [5, 25].flatMap(x => [5, 25].map(y => circle(x, y, 1.4, STONE, 0.5))).join(''),
    'Blowgun': rod(4, 25, 24, 5, '#B8A060', 2.6) + line('M7 22 l2 2M12 17 l2 2M17 12 l2 2', '#7A6430', 0.8) + rod(22, 10, 27, 5, STEEL, 0.6) + poly('20.5,11.5 22.5,9.5 22,12', '#D85050', 0.4),
    'Sling': line('M4 6 Q9 14 12 20M26 6 Q21 14 18 20', LEATHER, 1.2) + path('M11 19 Q15 25 19 19 Q15 21 11 19 Z', LEATHER) + circle(15, 19.5, 2, STONE) + circle(4, 6, 1.2, DARKLEATHER, 0.5),
    'Catapult Stone': path('M6 17 Q5 9 13 7 Q22 5 25 13 Q27 22 18 25 Q8 27 6 17 Z', STONE) + line('M11 12 Q14 10 17 11M9 19 l3 1M19 18 l3 -2', '#7E7A73', 0.8),
    'Sling / Pouch for stones': pouch(LEATHER, ROPE, circle(13, 11.5, 1.6, STONE, 0.5) + circle(16.5, 11, 1.6, STONE, 0.5)),
    'Quiver of Broadhead Arrows': quiver(broadhead),
    'Quiver of Bodkin Arrows': quiver(bodkin),
    'Quiver of Fire Arrows': quiver(fireHead, '#7A3A22'),
    'Quiver of Frost Arrows': quiver(frostHead, '#3E5A78'),
    'Quiver of Silvered Arrows': quiver(silverHead, '#4A4D66'),
    'Case of Steel Bolts': boltCase(poly('0,-1.5 1.5,2 -1.5,2', STEEL, 0.6)),
    'Case of Barbed Bolts': boltCase(poly('0,-1.5 2,2 0.6,1 0,2.5 -0.6,1 -2,2', IRON, 0.6)),
    'Case of Incendiary Bolts': boltCase(flame(0, 0.5, 0.45), '#7A3A22'),
    'Case of Thunder Quarrels': boltCase(poly('-0.5,-2 1.5,-2 0.3,0.4 1.6,0.4 -1,3.5 -0.2,1.2 -1.4,1.2', '#F2C230', 0.5), '#3E4E6E'),
    'Pouch of Lead Shot': pouch('#7A6A58', ROPE, circle(13, 11.6, 1.4, '#6B7078', 0.5) + circle(15.8, 11.2, 1.4, '#6B7078', 0.5) + circle(18, 12, 1.2, '#6B7078', 0.5)),
    'Pouch of Riverworn Stones': pouch('#6E8A6A', ROPE, ellipse(13, 11.7, 1.9, 1.3, '#B9B2A4', 0.5) + ellipse(16.6, 11.2, 1.7, 1.2, '#8E9A9E', 0.5)),
    'Roll of Venomed Needles': path('M5 13 H25 V21 H5 Z', LEATHER) + [8, 11, 14, 17, 20, 23].map(x => rod(x, 19, x, 6, STEEL, 0.6) + dot(x, 6, 0.9, '#4FB33A')).join('') + line('M5 17 H25', DARKLEATHER, 1) + circle(5, 17, 4, DARKLEATHER),
    'Bandolier of Throwing Knives': line('M3 24 L27 6', O, 6) + line('M3 24 L27 6', LEATHER, 4.6) + [[9, 19.5], [14, 15.8], [19, 12.1]].map(([x, y]) =>
        `<g transform="rotate(-37 ${x} ${y})">${path(`M${x} ${y - 9} L${x + 1.6} ${y - 2} H${x - 1.6} Z`, STEEL, 0.6)}${rect(x - 1, y - 2, 2, 4, DARK, 0.4, 0.5)}</g>`).join(''),
    'Lute': lute(),
    'Musical instrument (lute, flute, etc.)': lute('#B57A3E') + rod(6, 6, 16, 24, '#D8B36A', 1.6) + dot(9, 11.5, 0.5, O) + dot(10.6, 14.4, 0.5, O)
};

const wearPictures: Record<string, string> = {
    'Reflection Shield': circle(15, 15, 11, '#C9D1D9', 1) + circle(15, 15, 8.5, '#E9EEF3', 0.6) + line('M9.5 11 Q12 8 16 8.5', '#FFFFFF', 1.4) + circle(15, 15, 2, '#C9D1D9', 0.6),
    'Dragon Scale Shield': path('M5 5 H25 V13 Q25 23 15 27.5 Q5 23 5 13 Z', '#3F7F4A')
        + [[10, 9], [15, 9], [20, 9], [12.5, 13], [17.5, 13], [10, 17], [15, 17], [20, 17], [12.5, 21], [17.5, 21]].map(([x, y]) => path(`M${x - 2.2} ${y} Q${x} ${y + 3.2} ${x + 2.2} ${y}`, '#5FA65E', 0.5)).join(''),
    "Traveler's cloak / Hood": cloak('#7A5A3A', '#4E3822', circle(15, 13.5, 1.2, BRASS, 0.5)),
    'Fur-lined gloves / boots': boot(LEATHER, '#EADBC2', line('M8.6 6 h9M8.6 7.4 h9', '#CDBA98', 0.5)),
    'Silk Slippers': path('M4 20 Q4 14 12 14 H22 Q27 15 27 19 Q27 23 20 23 H8 Q4 23 4 20 Z', '#E59BC2') + path('M14 14 Q19 13 22 14 Q26 17 22 18 Q17 18 14 14 Z', '#C46A9A') + circle(23, 16, 1, GOLD, 0.4),
    'Muffled Boots': boot('#4E4A44', '#3A3632', line('M8.5 12 H17M8.5 15 H17M8.5 18 H17.5', '#8E877A', 1.2)),
    "Wizard's Hat": path('M15 2 Q18 9 22 20 H8 Q12 9 15 2 Z', '#3B4FA6') + ellipse(15, 21, 12, 3.4, '#2E3D82') + sparkle(14, 12, 0.8, '#F2D06B') + dot(17.5, 16, 0.8, '#F2D06B'),
    "Monk's Headband": `<ellipse cx="15" cy="14" rx="10" ry="5" fill="none" stroke="${O}" stroke-width="4.4"/><ellipse cx="15" cy="14" rx="10" ry="5" fill="none" stroke="#E8892C" stroke-width="3"/>`
        + path('M22 17 Q25 21 23 26 L21.5 25.5 Q23 21 20.5 18 Z', '#E8892C') + path('M23.5 16 Q27.5 19 27 24 L25.5 24 Q25.5 20 22.5 17.5 Z', '#E8892C'),
    'Leaf Crown': `<ellipse cx="15" cy="17" rx="10" ry="5" fill="none" stroke="#6B4A2A" stroke-width="1.6"/>`
        + [[5, 16, -70], [8, 13, -40], [12, 11.5, -15], [18, 11.5, 15], [22, 13, 40], [25, 16, 70], [9, 21, -120], [21, 21, 120]].map(([x, y, a], i) => leaf(x, y, 0.75, i % 2 ? '#79B85A' : '#5FA04A', a)).join(''),
    'Bandana / Mask / Scarf': path('M4 9 H26 L15 25 Z', '#C23A3A') + dot(10, 12, 0.9, '#FFFFFF') + dot(15, 15, 0.9, '#FFFFFF') + dot(20, 12, 0.9, '#FFFFFF') + dot(15, 20, 0.9, '#FFFFFF')
        + path('M4 9 Q1 11 2 15 L4.5 13 Z', '#C23A3A', 0.6) + path('M26 9 Q29 11 28 15 L25.5 13 Z', '#C23A3A', 0.6),
    'Black cloth / Hood (stealth wear)': path('M15 3 Q24 4 24 15 Q24 24 20 27 H10 Q6 24 6 15 Q6 4 15 3 Z', '#2A2A30') + path('M15 8 Q20 8 20 14 Q20 20 15 20 Q10 20 10 14 Q10 8 15 8 Z', '#0E0E12') + rect(11, 12.5, 8, 2.2, '#3A3A44', 1, 0.4) + dot(13, 13.6, 0.6, '#E8E8E8') + dot(17, 13.6, 0.6, '#E8E8E8'),
    'Handkerchief': path('M6 8 L24 6 L22 24 L5 22 Z', '#FAFAF5') + line('M7 10 L22.4 8.3 L20.8 22.3 L6.6 20.5 Z', '#9FB9D9', 0.6) + path('M5 22 L8.5 18 L12 23 Z', '#EDEDE4', 0.5),
    'Camouflage netting': line('M4 6 L26 4 L26 24 L4 26 Z M4 13 L26 11M4 20 L26 18M11 5 L11 25M18 4.5 L18 25', '#5C6E3A', 1) + leaf(8, 9, 0.7, '#6E8A3A', 20) + leaf(21, 15, 0.7, '#556B2F', -30) + leaf(14, 22, 0.7, '#7E9A4A', 60) + leaf(22, 7, 0.6, '#6E8A3A', 0),
    'Blanket (wool or fur)': path('M4 9 H26 V15 Q15 13 4 15 Z', '#B5543A') + path('M4 15 Q15 13 26 15 V24 H4 Z', '#9C4530') + line('M4 18 H26M4 21 H26M10 9 V24M20 9 V24', '#E8C27A', 0.7),
    'Bed mat / Sleeping pad': rect(4, 8, 14, 14, '#7E8E5A', 1.5) + circle(20.5, 15, 6.5, '#7E8E5A') + circle(20.5, 15, 4, '#6B7A4A', 0.6) + circle(20.5, 15, 1.6, '#5A6840', 0.6) + rect(14, 7.2, 2, 15.6, LEATHER, 0.4, 0.5),
    'Blanket roll': rect(4, 9, 22, 12, '#B5543A', 6) + ellipse(25, 15, 3, 6, '#9C4530') + ellipse(25, 15, 1.6, 3.4, '#E8C27A', 0.5) + rect(9, 8, 2.4, 14, LEATHER, 0.5, 0.6) + rect(17, 8, 2.4, 14, LEATHER, 0.5, 0.6),
    'Disguise materials (face paint, wigs)': path('M6 10 Q6 4 13 4 Q20 4 20 10 Q20 15 13 18 Q6 15 6 10 Z', '#F2E6D8') + ellipse(10.5, 9.5, 1.6, 1, '#2A2A2A', 0.4) + ellipse(15.5, 9.5, 1.6, 1, '#2A2A2A', 0.4) + line('M10.5 13.5 Q13 15 15.5 13.5', '#C23A3A', 0.9)
        + circle(21, 21, 3, '#D94F4F') + circle(15.5, 24, 2.6, '#3F8FD9') + circle(25, 25, 2.4, '#E8C341')
};

const foodPictures: Record<string, string> = {
    'Steamed Mussels': bowl('#C9B79C', '#E8D9A8', [[9.5, 12.5, -25], [15, 11, 5], [20.5, 12.5, 30]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${ellipse(x, y, 2.6, 4, '#2E2F4A', 0.6)}${ellipse(x, y + 0.6, 1.4, 2.4, '#E8892C', 0.4)}</g>`).join('') + line('M11 6 q1 -2 0 -4M19 6 q1 -2 0 -4', '#BFBFBF', 0.7)),
    'Grilled River Fish': path('M4 15 Q10 8 19 12 L25 7 L24 15 L25 23 L19 18 Q10 22 4 15 Z', '#B9884A') + line('M9 11.5 l-1.5 7M12.5 10.5 l-2 9M16 11 l-2 8.5', '#5E3B22', 1.2) + circle(7, 14, 0.9, O),
    'Salted Sardines': rect(4, 9, 22, 14, '#B9C2CC', 3) + rect(5.5, 10.5, 19, 11, '#DDE3E8', 2, 0.5)
        + [12.5, 16, 19.5].map(y => path(`M7 ${y} Q12 ${y - 2.2} 19 ${y} L23 ${y - 1.5} L23 ${y + 1.5} L19 ${y} Q12 ${y + 2.2} 7 ${y} Z`, '#8C98A4', 0.5)).join('') + dot(12, 13.5, 0.6, '#FFFFFF') + dot(15, 18.5, 0.6, '#FFFFFF'),
    'Oyster Stew': bowl('#8C6A4A', '#E8D2A0', ellipse(15, 13.5, 3.5, 2, '#D9D2C4', 0.5) + dot(15, 13.4, 1, '#F6F1E7') + dot(10, 15, 0.8, '#5FA04A') + dot(20, 15, 0.8, '#E08A3A')),
    'Clam Broth': bowl('#C9B79C', '#E6D59A', path('M11 15 Q11 10 15 10 Q19 10 19 15 Z', '#D6C9B0', 0.6) + line('M13 15 L14 10.5M15 15 V10M17 15 L16 10.5', '#A89A80', 0.5) + dot(9, 15, 0.7, '#5FA04A')),
    'Rations (dried meat, hardtack, fruit)': rect(4, 13, 13, 10, '#E2C792', 1) + [7, 10.5, 14].flatMap(x => [16, 20].map(y => dot(x, y, 0.6, '#B89A5E'))).join('')
        + path('M15 8 L25 6 L26 12 L16 14 Z', '#8B3A2A') + line('M17 10 L24 8.5', '#5E2218', 0.7) + circle(22, 21, 3, '#B5545A') + circle(20, 24, 2.4, '#C9705A')
};

/*
 * Seeds for a base's fields (`bases/data/Crops.ts`): a paper packet tied with cord, a sprout
 * drawn on its face, and what is inside spilled at its foot. Cuttings are a bundle of stems.
 */
const packet = (face: string, spill: string): string =>
    path('M8 6 H22 L23 25 Q15 27.5 7 25 Z', PAPER) + line('M8 9.5 H22', '#B9A57A', 0.7) + rect(12.5, 4.6, 5, 2.4, ROPE, 1, 0.5) + face + spill;
const sprout = (colour = '#5FA04A'): string => line('M15 22 V15', '#3E6E30', 1) + leaf(13, 15, 0.8, colour, -40) + leaf(17, 14, 0.8, colour, 40);
const grains = (fill: string, at: Array<[number, number]>): string => at.map(([x, y]) => ellipse(x, y, 1.1, 0.7, fill, 0.4)).join('');
const cuttings = (bark: string, bud: string): string =>
    rod(9, 26, 19, 6, bark, 1.6) + rod(12, 26, 22, 8, bark, 1.6) + rod(15, 27, 24, 11, bark, 1.6)
    + rect(11.5, 17, 7, 3, ROPE, 1, 0.5) + leaf(19.5, 6.5, 0.7, bud, 30) + leaf(22.5, 8.5, 0.7, bud, 40) + leaf(24.5, 11, 0.7, bud, 50);

const seedPictures: Record<string, string> = {
    'Seed Grain': packet(sprout('#C9A84A') + line('M15 13 V11', '#C9A84A', 1.2), grains('#D9B95A', [[5, 27], [8, 28], [24, 27.5], [26, 26]])),
    'Vegetable Seeds': packet(sprout() + circle(15, 20, 2, '#E07A2C', 0.5), grains('#8C6A3A', [[5, 27.5], [25, 27]])),
    'Herb Seeds': packet(sprout('#7FB86A') + dot(13, 12, 0.8, '#B7A2E0') + dot(17, 11.5, 0.8, '#B7A2E0'), grains('#5E4A2A', [[6, 27.5], [24.5, 27.5]])),
    'Mushroom Spawn': path('M7 10 H23 V25 Q15 27.5 7 25 Z', '#8C6A4A') + line('M7 13 H23', '#5E3B22', 0.7)
        + path('M10 21 Q10 16 14 16 Q18 16 18 21 Z', '#D9C9A8', 0.6) + rect(13, 21, 2, 3, '#EFE6D2', 0.5, 0.5)
        + path('M16 23 Q16 19.5 19 19.5 Q22 19.5 22 23 Z', '#C9A880', 0.6) + dot(12, 19, 0.6, '#FFFFFF'),
    'Berry Cuttings': cuttings(DARKWOOD, '#5FA04A') + circle(8, 22, 1.4, '#7A2A4A', 0.5) + circle(10, 24, 1.2, '#7A2A4A', 0.5),
    'Vine Cuttings': cuttings('#7A5A3A', '#6FAF4A') + line('M20 6 q3 -2 4 1', '#6FAF4A', 0.8) + circle(7.5, 23, 1.3, '#6A3A7A', 0.5) + circle(9, 25.4, 1.3, '#6A3A7A', 0.5),
    'Desert Fruit Seeds': packet(sprout('#8FAF4A') + circle(15, 20.5, 2.2, '#B5304A', 0.5) + dot(14.3, 19.8, 0.5, '#F6C2C8'), grains('#C9A06A', [[5, 27.5], [25, 27.5]]))
};

const gearPictures: Record<string, string> = {
    'Tent (canvas or hide)': path('M15 4 L27 25 H3 Z', '#C9B48A') + path('M15 4 L19 25 H11 Z', '#9C845C') + path('M15 13 L17.5 25 H12.5 Z', '#4A3A2A') + line('M15 4 L15 1.5', DARKWOOD, 1.4) + line('M3 25 L1 27M27 25 L29 27', ROPE, 0.8),
    'Waterskin / Canteen': path('M9 10 Q4 15 6 21 Q8 27 15 27 Q22 27 24 21 Q26 15 21 10 Z', LEATHER) + rect(12.5, 5.5, 5, 5, DARKLEATHER, 1) + rect(12, 3.5, 6, 2.5, '#B07A4A', 1) + line('M9 10 Q4 4 3 9', ROPE, 1) + line('M9 16 Q15 18 21 16', DARKLEATHER, 0.7),
    'Mess kit (tin cup, bowl, fork/spoon)': path('M3 17 H19 Q18 25 11 25 Q4 25 3 17 Z', IRON) + ellipse(11, 17, 8, 2, '#B6BEC6') + rect(13, 6, 9, 10, STEEL, 1) + line('M22 8 Q26.5 8.5 26 11.5 Q25.5 14 22 14', O, 2) + line('M22 8 Q26.5 8.5 26 11.5 Q25.5 14 22 14', STEEL, 1) + rod(26, 20, 26, 28, STEEL, 0.9) + ellipse(26, 18.5, 1.8, 2.4, STEEL, 0.6),
    'Cooking pot / Kettle': path('M6 12 H24 V22 Q24 26 20 26 H10 Q6 26 6 22 Z', DARK) + rect(5, 10.5, 20, 3, '#5A5E64', 1.2) + path('M7 11 Q15 1 23 11', 'none', 1.2) + line('M7 11 Q15 1 23 11', O, 1.4) + rect(13.5, 8.5, 3, 2.2, '#5A5E64', 0.6) + line('M24 15 L28 13', DARK, 2),
    'Flint and steel / Firestarter': path('M4 9 H15 Q19 9 19 12.5 Q19 16 15 16 H4 V13.5 H14.5 Q16.4 13.5 16.4 12.5 Q16.4 11.5 14.5 11.5 H4 Z', DARK) + rect(3, 8.6, 3, 7.8, LEATHER, 0.8, 0.6) + path('M14 18 L22 16.5 L26 22 L20 27 L13 24 Z', FLINT) + line('M16 19.5 L21 18.5', '#9A958E', 0.7) + sparkle(20, 13, 0.9, '#FFD34D') + sparkle(24.5, 11, 0.6, '#FF8C3A') + dot(22.5, 15, 0.6, '#FFD34D'),
    'Whetstone (for sharpening)': path('M4 17 L20 9 L26 13 L10 21 Z', '#8C8A84') + path('M4 17 L10 21 L10 24 L4 20 Z', '#6E6C66') + path('M10 21 L26 13 L26 16 L10 24 Z', '#7C7A74') + line('M8 17 L20 11', '#B5B2AA', 0.6),
    'Small mirror (steel or polished bronze)': ellipse(15, 11, 8, 8.5, BRASS, 1) + ellipse(15, 11, 6, 6.5, '#E8EEF2', 0.6) + line('M11 8 Q13 6 16 6', '#FFFFFF', 1.2) + rod(15, 19.5, 15, 27, BRASS, 2.4),
    'Tinderbox': box(BRASS, flame(15, 6, 0.7) + rect(13, 16, 4, 3, '#9C7A24', 0.5, 0.5)),
    'Compass (rare/expensive in low-tech worlds)': circle(15, 15, 11, BRASS, 1) + circle(15, 15, 8.6, '#F4EEDB', 0.6) + poly('15,8 17,15 15,22 13,15', '#D94F4F', 0.5) + poly('15,15 17,15 15,22 13,15', '#E8E8E8', 0.5) + dot(15, 15, 1, O) + rect(13.5, 2, 3, 2.4, BRASS, 0.6),
    'Map case': `<g transform="rotate(-35 15 15)">${rect(4, 11, 22, 8, LEATHER, 3)}${rect(3, 10.5, 4, 9, DARKLEATHER, 1.5)}${rect(23, 10.5, 4, 9, DARKLEATHER, 1.5)}${line('M7 13 H23', '#B07A4A', 0.6)}</g>` + line('M7 23 Q15 30 24 8', ROPE, 0.8),
    'Scroll case': `<g transform="rotate(-35 15 15)">${rect(4, 11, 22, 8, '#B8834A', 3)}${rect(3, 10.5, 4, 9, BRASS, 1.5)}${rect(23, 10.5, 4, 9, BRASS, 1.5)}${line('M11 11 V19M17 11 V19', '#7A4A20', 0.7)}</g>`,
    'Chalk (marking walls or floors)': `<g transform="rotate(-35 15 15)">${rect(5, 12, 20, 6, '#F4F4EE', 1)}${rect(5, 12, 6, 6, '#C9DCF2', 1, 0.6)}</g>` + line('M5 26 Q10 23 15 26 Q20 29 25 25', '#F4F4EE', 1.6) + line('M5 26 Q10 23 15 26 Q20 29 25 25', O, 0.3),
    'Charcoal sticks / Ink and quill': path('M5 16 H15 V25 Q15 27 13 27 H7 Q5 27 5 25 Z', '#2A2A35') + rect(4.5, 14, 11, 2.6, '#454554', 0.6) + path('M12 15 Q16 6 27 2 Q22 9 14 16 Z', '#F4F1EA') + line('M12.5 15 L25 3.5', '#B5B0A4', 0.6) + rod(19, 22, 27, 14, '#1E1E1E', 1.4),
    'Sewing kit': ellipse(12, 18, 8, 6, '#C23A3A') + line('M5 18 Q12 14 19 18M7 21 Q12 18 17 21', '#E07070', 0.7) + rod(16, 7, 22, 20, STEEL, 0.6) + line('M16 7 Q24 4 25 12 Q26 19 21 22', '#3F6FB5', 0.8) + rect(18, 22, 8, 5, '#E8D27A', 1, 0.6),
    'Signal whistle': path('M4 13 H18 Q25 13 25 18 Q25 23 18 23 Q12 23 12 18 H4 Z', BRASS) + rect(7, 11, 4, 2, BRASS, 0.5, 0.6) + circle(18.5, 18, 2, '#9C7A24') + line('M22 8 q2 -2 4 0M24 5 q2 -2 4 0', '#7A7A7A', 0.8) + line('M4 13 Q1 7 6 5', ROPE, 0.8),
    'Empty sacks / Pouches': sack('#C9B48A', line('M10 18 Q15 20 20 18', '#9C845C', 0.7)) ,
    'Leather belt (tool loops)': path('M2 12 H28 V18 H2 Z', LEATHER) + rect(11, 10.5, 7, 9, 'none', 1, 1.4) + `<rect x="11" y="10.5" width="7" height="9" rx="1" fill="none" stroke="${BRASS}" stroke-width="1.2"/>` + rod(14.5, 15, 20, 15, BRASS, 0.8)
        + rect(21, 11, 3, 8, DARKLEATHER, 0.5, 0.6) + rect(4, 11, 3, 8, DARKLEATHER, 0.5, 0.6) + rod(5.5, 17, 5.5, 26, '#7A7A7A', 1) ,
    'Grappling hook': coil(ROPE, '') + rod(15, 2, 15, 10, IRON, 1.8) + path('M15 10 Q8 10 7 4', 'none', 2.2) + line('M15 10 Q8 10 7 4', IRON, 1.4) + line('M15 10 Q22 10 23 4', O, 2.2) + line('M15 10 Q22 10 23 4', IRON, 1.4),
    'Folding stool or camp seat': rod(7, 26, 22, 10, WOOD, 1.8) + rod(23, 26, 8, 10, WOOD, 1.8) + path('M6 9 H24 Q22 13 15 13 Q8 13 6 9 Z', '#A23A2A') + circle(15, 18, 1.2, BRASS, 0.5),
    'Hunting knife / Skinning knife': `<g transform="rotate(35 15 15)">${knife(STEEL, '#7A4A20', DARK)}</g>`,
    'Meat hooks': [[9, 0], [20, 3]].map(([x, dy]) => line(`M${x} ${4 + dy} Q${x - 4} ${4 + dy} ${x - 3} ${8 + dy} Q${x} ${12 + dy} ${x} ${15 + dy} Q${x} ${22 + dy} ${x + 4} ${21 + dy} Q${x + 6} ${18 + dy} ${x + 3} ${17 + dy}`, O, 2.4)
        + line(`M${x} ${4 + dy} Q${x - 4} ${4 + dy} ${x - 3} ${8 + dy} Q${x} ${12 + dy} ${x} ${15 + dy} Q${x} ${22 + dy} ${x + 4} ${21 + dy} Q${x + 6} ${18 + dy} ${x + 3} ${17 + dy}`, IRON, 1.4)).join(''),
    'Bait pouch': pouch('#6E7A4A', ROPE, line('M13 11 Q15 8 17 10 Q19 12 21 9', '#D97A8A', 1.4)),
    'Salt (for curing meat)': sack('#E8E4DA', line('M10 18 Q15 20 20 18', '#C9C2B4', 0.7) + rect(12, 19, 2, 2, '#FFFFFF', 0.3, 0.4) + rect(16, 21, 2, 2, '#FFFFFF', 0.3, 0.4) + rect(14, 23, 1.6, 1.6, '#FFFFFF', 0.3, 0.4)),
    'Water purifier (sand/filter cloth)': path('M6 5 H24 L17 16 V22 H13 V16 Z', '#E8E0C8') + line('M8 8 H22', '#C9B48A', 0.8) + rect(9, 9, 12, 2.2, '#D9C58A', 0, 0.4) + path('M15 23 Q17 26 15 28 Q13 26 15 23 Z', '#5FB3E0', 0.5),
    'Raincatcher': path('M3 12 H27 L22 21 H8 Z', '#B8834A') + ellipse(15, 12, 12, 2.2, '#6FB8E0') + rod(10, 21, 9, 27, WOOD, 1.4) + rod(20, 21, 21, 27, WOOD, 1.4)
        + path('M9 3 Q10.5 6 9 7 Q7.5 6 9 3 Z', '#5FB3E0', 0.5) + path('M17 1.5 Q18.5 4.5 17 5.5 Q15.5 4.5 17 1.5 Z', '#5FB3E0', 0.5) + path('M23 4 Q24.5 7 23 8 Q21.5 7 23 4 Z', '#5FB3E0', 0.5),
    'Cooking spit / Tripod': rod(15, 4, 5, 27, DARKWOOD, 1.6) + rod(15, 4, 25, 27, DARKWOOD, 1.6) + rod(15, 4, 15, 27, DARKWOOD, 1.6) + line('M15 6 V15', DARK, 0.8) + path('M11 15 H19 V19 Q19 22 15 22 Q11 22 11 19 Z', DARK) + flame(15, 25, 0.5),
    'Herbal pouch (foraging use)': pouch('#7E8E5A', ROPE, leaf(13, 9.5, 0.65, '#5FA04A', -25) + leaf(17, 9, 0.65, '#79B85A', 20)),
    'Mortar & pestle (grinding herbs)': path('M5 14 H25 Q24 26 15 26 Q6 26 5 14 Z', '#B7B2A8') + ellipse(15, 14, 10, 2.6, '#8E8A82') + rod(15, 15, 23, 3, '#D8D2C6', 3) + dot(12, 14, 0.8, '#5FA04A') + dot(17, 13.8, 0.7, '#79B85A'),
    'Scent masker (animal dung, mud, herbs)': pouch('#6B5A3A', ROPE, line('M11 8 q-1.5 -2 0 -4M15 7 q-1.5 -2 0 -4M19 8 q-1.5 -2 0 -4', '#7E9A4A', 0.8) + leaf(15, 19, 0.6, '#5FA04A', 0)),
    'Animal call (bird, deer, etc.)': path('M3 15 L18 10 Q26 10 26 15 Q26 20 18 20 L3 17 Z', '#B8834A') + ellipse(24.5, 15, 1.6, 4, '#5E3B22', 0.6) + rect(10, 11.5, 3, 7, DARKWOOD, 0.4, 0.5) + line('M4 15.5 q-2 -6 2 -9', ROPE, 0.8),
    'Snowshoes / Crampons': ellipse(10, 15, 5.5, 11, 'none', 2.4) + `<ellipse cx="10" cy="15" rx="5.5" ry="11" fill="none" stroke="${WOOD}" stroke-width="1.6"/>` + line('M5.5 9 L14.5 21M14.5 9 L5.5 21M4.6 15 H15.4', ROPE, 0.6)
        + ellipse(21, 15, 5.5, 11, 'none', 2.4) + `<ellipse cx="21" cy="15" rx="5.5" ry="11" fill="none" stroke="${WOOD}" stroke-width="1.6"/>` + line('M16.5 9 L25.5 21M25.5 9 L16.5 21M15.6 15 H26.4', ROPE, 0.6),
    'Ice axe or pick': rod(10, 27, 18, 6, '#4A6E8C', 2.2) + path('M9 6 Q15 3.5 25 7 L24 8.5 Q16 6.5 10 8.5 Z', STEEL) + poly('9,6 6,9 10,8.5', STEEL) + poly('9,26 11,25 10,29', STEEL)
};

const toolPictures: Record<string, string> = {
    'Mallet (wood or stone)': rod(9, 26, 17, 13, WOOD, 2.2) + `<g transform="rotate(-32 19 9)">${rect(13, 5, 12, 8, '#B8834A', 2)}${line('M15 5 V13M23 5 V13', '#7A4A20', 0.7)}</g>`,
    'Pliers': line('M9 27 Q11 18 14.5 14 L19 4', O, 3.2) + line('M9 27 Q11 18 14.5 14 L19 4', IRON, 2) + line('M21 27 Q19 18 15.5 14 L11 4', O, 3.2) + line('M21 27 Q19 18 15.5 14 L11 4', IRON, 2)
        + rod(9, 27, 11.5, 20, '#C23A3A', 2) + rod(21, 27, 18.5, 20, '#C23A3A', 2) + circle(15, 14, 1.4, DARK, 0.5),
    'Nails or iron spikes': [[8, 5], [14, 3], [20, 6]].map(([x, y]) => rect(x - 2, y, 4, 1.8, DARK, 0.4, 0.5) + poly(`${x - 0.9},${y + 1.8} ${x + 0.9},${y + 1.8} ${x},${y + 21}`, IRON, 0.6)).join(''),
    'Wrench (rare, for gnome/dwarf tech)': rod(9, 25, 19, 10, STEEL, 3) + path('M17 6 Q19 2 23.5 3 L21 6.5 L23 9 L26.5 7 Q27 11 23 13 Q20 13.5 18.5 11 Z', STEEL) + circle(9, 25, 2.2, STEEL) + dot(9, 25, 0.9, O),
    "Carpenter's tools": rect(3, 17, 24, 10, LEATHER, 1.5) + line('M3 21 H27', DARKLEATHER, 0.8) + `<g transform="rotate(-20 15 12)">${rect(6, 9, 13, 4, STEEL, 0.5)}${line('M6 13 l1 1.4 1-1.4 1 1.4 1-1.4 1 1.4 1-1.4 1 1.4 1-1.4 1 1.4 1-1.4 1 1.4 1-1.4', O, 0.5)}${rect(19, 8, 4, 6, WOOD, 1)}</g>`
        + rod(22, 19, 26, 5, '#B8834A', 1.6) + poly('25,4 27,3 26.6,6', STEEL) + rect(5, 10, 5, 5, '#B8834A', 1, 0.6),
    "Tinker's tools": box('#7A5A3A', '') + [[11, 8], [19, 8]].map(([x, y]) => circle(x, y, 3.6, BRASS) + dot(x, y, 1.2, O)).join('') + `<path d="M7.4 8 h-1.4M14.6 8 h1.4M11 4.4 v-1.4M11 11.6 v1.4M15.4 8 h1.4M22.6 8 h1.4M19 4.4 v-1.4" stroke="${O}" stroke-width="1.6"/>` + rod(12, 20, 22, 18, STEEL, 1) + rect(7, 18, 5, 4, '#C23A3A', 1, 0.6),
    'Smithing tools (miniature forge kit)': box(DARK, '', '#FFFFFF1A') + `<g transform="rotate(30 13 9)">${rod(11, 18, 11, 6, WOOD, 1.6)}${rect(7.5, 2.5, 7, 4, IRON, 0.8)}</g>`
        + line('M19 18 Q20 10 22 4M22 18 Q21 10 23.5 4', O, 2) + line('M19 18 Q20 10 22 4M22 18 Q21 10 23.5 4', IRON, 1.1) + flame(15, 20, 0.5),
    "Alchemist's tools (non-magical use)": path('M5 16 Q5 10 11 10 Q17 10 17 16 Q17 22 11 22 Q5 22 5 16 Z', GLASS) + path('M5.5 17 H16.5 Q16 21.5 11 21.5 Q6 21.5 5.5 17 Z', '#9C6BDF', 0.5)
        + line('M15 11 L25 6 L25 14', O, 2.2) + line('M15 11 L25 6 L25 14', GLASS, 1.2) + rect(21, 14, 8, 10, GLASS, 1) + rect(21.5, 19, 7, 4.5, '#9C6BDF', 0.5, 0.4) + rect(6, 23, 10, 4, DARKWOOD, 0.5) + flame(11, 25.5, 0.35),
    'Leatherworking tools': path('M3 21 Q3 16 9 16 H27 V27 H9 Q3 27 3 21 Z', '#B8865A') + path('M6 14 Q10 4 18 6 L17 9 Q11 8 9 15 Z', STEEL) + rect(15.5, 4.5, 6, 3, DARKWOOD, 1, 0.6)
        + rod(22, 16, 25, 5, STEEL, 0.8) + rect(23.5, 2, 3.5, 4, WOOD, 1, 0.6),
    "Glassblower's pipe": rod(3, 26, 20, 9, IRON, 1.6) + rect(3, 23, 5, 3, WOOD, 1, 0.6) + `<g transform="rotate(-45 4.5 24.5)">${rect(1, 22.5, 7, 4, WOOD, 1)}</g>` + circle(22.5, 7, 4.6, '#F2A23A') + circle(22.5, 7, 2.4, '#FFD98A', 0.4) + line('M20 4 Q21.5 3 23 3.4', '#FFFFFF', 0.8),
    'Anvil (miniature or travel)': path('M4 9 H22 Q27 9 27 12 L20 13 V17 Q20 19 23 21 H7 Q10 19 10 17 V13 L4 12 Z', DARK) + rect(6, 21, 18, 4, '#3A3D42', 0.5) + line('M6 10.5 H21', '#7C8288', 0.8),
    'Bellows': path('M5 6 Q14 4 20 12 Q14 20 5 18 Z', '#B8834A') + path('M6 8 Q12 9 16 12 Q12 15 6 16 Z', LEATHER, 0.6) + line('M7 10 Q11 11 13 12M7 14 Q11 13 13 12', DARKLEATHER, 0.6) + rod(19, 12, 27, 12, BRASS, 1.6) + rod(3, 5, 7, 7, DARKWOOD, 1.6) + rod(3, 19, 7, 17, DARKWOOD, 1.6),
    'Forge tongs': line('M5 27 Q12 17 17 11 L24 4', O, 3) + line('M5 27 Q12 17 17 11 L24 4', DARK, 1.8) + line('M10 27 Q14 18 18 12 L26 6', O, 3) + line('M10 27 Q14 18 18 12 L26 6', DARK, 1.8)
        + circle(17.5, 11.5, 1.3, IRON, 0.5) + rect(23, 2, 4, 3, '#E8622A', 0.6, 0.6),
    'Coal pouch': pouch(DARKLEATHER, ROPE, poly('11,12 13,9.5 15,11.5', '#2A2A2A', 0.4) + poly('15,11 17.5,9 19,11.5', '#1E1E1E', 0.4) + poly('12.5,11.5 15,10 17,12', '#333333', 0.4)),
    'Nails / Rivets': [[7, 4], [12, 6], [17, 3]].map(([x, y]) => ellipse(x, y, 2.2, 1, DARK, 0.5) + poly(`${x - 0.7},${y + 0.6} ${x + 0.7},${y + 0.6} ${x},${y + 14}`, IRON, 0.5)).join('')
        + [[20, 21], [25, 18]].map(([x, y]) => circle(x, y, 2.2, IRON) + rect(x - 1, y + 1.6, 2, 4, IRON, 0.3, 0.5)).join(''),
    'Files / Rasps': `<g transform="rotate(-40 15 15)">${rect(3, 13, 17, 4, '#7C8288', 0.5)}${line('M5 13 l1 4M8 13 l1 4M11 13 l1 4M14 13 l1 4M17 13 l1 4', '#4A4D52', 0.5)}${rect(20, 13.5, 3, 3, IRON, 0, 0.5)}${rect(23, 12.5, 6, 5, WOOD, 1.5)}</g>`,
    'Whetstone / Grindwheel': circle(13, 14, 9, '#A8A49A') + circle(13, 14, 2, DARKWOOD) + line('M8 9 L18 19M18 9 L8 19', '#8E8A82', 0.5) + rect(4, 23, 18, 4, DARKWOOD, 0.5) + rod(13, 14, 25, 9, IRON, 1.4) + rod(25, 9, 27, 13, WOOD, 1.6),
    'Bucket of sand or water': path('M6 9 H24 L22 26 H8 Z', '#B8834A') + ellipse(15, 9, 9, 2.4, '#6FB8E0') + line('M7 15 H23M7.6 21 H22.4', DARK, 1.2) + line('M6 9 Q15 -1 24 9', O, 1.3),
    'Iron ingots / Bars': [[4, 18], [15, 18], [9.5, 12]].map(([x, y]) => poly(`${x + 1.5},${y} ${x + 9.5},${y} ${x + 11},${y + 6} ${x},${y + 6}`, IRON) + line(`M${x + 2} ${y + 1.2} H${x + 8}`, '#D6DCE2', 0.6)).join(''),
    'Felling Axe': hafted(path('M17 4 Q24 2 27 10 Q22 12 18.5 10 Z', IRON) + rect(16, 6, 4, 4, DARK, 0.5)),
    'Steel Felling Axe': hafted(path('M17 4 Q25 1.5 27.5 11 Q22 13 18.5 10 Z', STEEL) + line('M24 4 Q26.5 7 26.5 10.5', '#FFFFFF', 0.8) + rect(16, 6, 4, 4, DARK, 0.5)),
    'Pickaxe / Mattock': hafted(path('M7 9 Q15 2 26 7 L25 9 Q16 6 8.5 11 Z', IRON) + rect(17.5, 5, 4, 3.6, DARK, 0.5), WOOD, [9, 27], [19, 7]),
    'Steel Pickaxe': hafted(path('M6 9 Q15 1.5 27 6.5 L26 8.6 Q16 5 7.5 11 Z', STEEL) + line('M10 6.5 Q15 3.5 22 4.5', '#FFFFFF', 0.7) + rect(17.5, 4.6, 4, 3.8, DARK, 0.5), WOOD, [9, 27], [19, 7]),
    'Dwarven Drill': rect(5, 6, 9, 9, BRASS, 1.5) + rect(7, 15, 5, 5, '#9C7A24', 1) + poly('7,20 12,20 9.5,28', STEEL) + line('M7.5 22 L11.5 21M8 24.5 L11 23.5', '#7C8288', 0.6) + rod(14, 9, 25, 9, DARKWOOD, 1.6) + rod(25, 9, 25, 15, DARKWOOD, 1.6) + circle(9.5, 10.5, 2, '#C23A3A'),
    'Steel Spade': rod(15, 3, 15, 17, WOOD, 2) + rect(11, 2, 8, 2.6, WOOD, 1.3) + path('M10 16 H20 V23 Q20 28 15 28 Q10 28 10 23 Z', STEEL) + line('M12 18 V24', '#FFFFFF', 0.7),
    'Sickle': rod(7, 27, 10, 18, WOOD, 2.4) + path('M10 18 Q6 8 14 4 Q24 1 26 11 Q22 6 16 7 Q11 9 12 17 Z', STEEL),
    'Scythe': rod(20, 28, 8, 3, WOOD, 1.8) + rod(12, 13, 16, 14, WOOD, 1.4) + path('M8 3 Q17 1.5 28 7 Q19 5.5 9.5 6 Z', STEEL),
    'Hoe': rod(9, 27, 19, 7, WOOD, 2) + path('M17 6 L25 4 L27 11 L22 11.5 Z', IRON),
    'Shovel (folding or full-sized)': rod(15, 3, 15, 17, WOOD, 2) + rect(11, 2, 8, 2.6, WOOD, 1.3) + path('M10 16 H20 V22 Q20 28 15 28 Q10 28 10 22 Z', IRON),
    'Crowbar': line('M7 27 L21 6 Q23 3 26 5', O, 3.4) + line('M7 27 L21 6 Q23 3 26 5', '#3E6E9E', 2.2) + line('M7 27 Q4 27 4 24', O, 3.4) + line('M7 27 Q4 27 4 24', '#3E6E9E', 2.2),
    'Pry bar': rod(5, 25, 24, 6, DARK, 2.4) + poly('24,6 27,2.5 26.5,7.5', DARK) + poly('5,25 2,26.5 4.5,28', DARK),
    'Sledgehammer': rod(9, 27, 17, 12, WOOD, 2.2) + `<g transform="rotate(-28 19 9)">${rect(11, 4, 16, 9, DARK, 1.5)}${rect(11, 4, 2.4, 9, '#5A5E64', 0.5, 0.5)}${rect(24.6, 4, 2.4, 9, '#5A5E64', 0.5, 0.5)}</g>`
};

const explorePictures: Record<string, string> = {
    'Climbing spikes / Pitons': [[9, 0], [15, 2], [21, 0]].map(([x, dy]) => circle(x, 7 + dy, 2.6, 'none', 2.2) + `<circle cx="${x}" cy="${7 + dy}" r="2.6" fill="none" stroke="${IRON}" stroke-width="1.2"/>` + poly(`${x - 1.4},${10 + dy} ${x + 1.4},${10 + dy} ${x},${26 + dy}`, IRON)).join(''),
    '10-foot pole (trap checking)': rod(3, 27, 27, 3, '#B8834A', 2.2) + [6, 10, 14, 18, 22].map(v => line(`M${v - 1.4} ${30 - v - 1.4} L${v + 1.4} ${30 - v + 1.4}`, DARKWOOD, 0.8)).join(''),
    'Chalk or wax pencil': `<g transform="rotate(-40 15 15)">${rect(4, 12.5, 18, 5, '#E8C341', 0.5)}${poly('22,12.5 27,15 22,17.5', '#F2DFA8')}${poly('25.4,14.2 27,15 25.4,15.8', '#C23A3A', 0.3)}${line('M6 15 H20', '#C9A227', 0.6)}</g>`,
    'Ball bearings (detect slants/traps)': [[9, 19], [15, 21], [21, 18], [12, 13.5], [18, 13]].map(([x, y]) => circle(x, y, 3, STEEL) + dot(x - 1, y - 1, 0.9, '#FFFFFF')).join(''),
    'Trowel': rod(7, 26, 13, 18, WOOD, 2.2) + rod(13, 18, 15, 15, IRON, 1) + path('M14 15 Q16 4 26 3 Q25 13 14 15 Z', IRON) + line('M16 13 Q19 8 24 5', '#D6DCE2', 0.6),
    'Pulley system': rod(15, 2, 15, 7, IRON, 1.2) + circle(15, 12, 6, WOOD) + circle(15, 12, 3.6, DARKWOOD, 0.5) + dot(15, 12, 1.2, IRON) + line('M9 12 V28M21 12 V24', ROPE, 1.4) + path('M18 24 H24 V28 H18 Z', STONE),
    'Portable ladder or rope ladder': rod(9, 2, 9, 28, '#B8834A', 2) + rod(21, 2, 21, 28, '#B8834A', 2) + [6, 11, 16, 21, 26].map(y => rod(9, y, 21, y, WOOD, 1.4)).join(''),
    'Measuring cord or chain': coil('#E8DDB8', [[8, 12], [22, 13], [15, 23], [15, 10]].map(([x, y]) => dot(x, y, 1.1, '#C23A3A')).join('')),
    'Plumb line': rod(15, 2, 15, 15, '#E8DDB8', 0.8) + rect(12, 1.5, 6, 2.6, WOOD, 1, 0.6) + path('M11 15 H19 L15 27 Z', BRASS) + line('M13 16.6 H17', '#9C7A24', 0.6),
    'Glass marbles (for checking slopes)': [[9, 19, '#E85A4F'], [16, 21.5, '#4F8FE8'], [22, 17, '#5FC46A'], [13, 12.5, '#E8C341'], [19.5, 10.5, '#9C6BDF']].map(([x, y, c]) =>
        circle(x as number, y as number, 3.4, c as string) + line(`M${(x as number) - 1.8} ${(y as number) + 0.6} Q${x} ${(y as number) - 1.8} ${(x as number) + 1.8} ${(y as number) + 0.6}`, '#FFFFFF99', 0.8) + dot((x as number) - 1.1, (y as number) - 1.2, 0.8, '#FFFFFF')).join('')
};

const intrusionPictures: Record<string, string> = {
    'Lockpicks': rect(3, 17, 24, 9, DARKLEATHER, 1.5) + [8, 12, 16, 20].map((x, i) => rod(x, 18, x + 2, 4, STEEL, 0.8) + line(`M${x + 2} 4 l${i % 2 ? 2 : -2} 1.5`, STEEL, 1)).join('') + line('M3 21 H27', LEATHER, 0.8),
    'Glass cutter': rod(6, 26, 18, 12, BRASS, 2.2) + rect(16.5, 8, 6, 6, STEEL, 1) + circle(23, 6.5, 2.6, '#BFE6F2') + dot(23, 6.5, 0.8, O) + line('M3 9 L11 3', '#BFE6F2', 1.4) + line('M3 9 L11 3', O, 0.4),
    'Wire saw': circle(5.5, 23, 3, 'none', 2.4) + `<circle cx="5.5" cy="23" r="3" fill="none" stroke="${WOOD}" stroke-width="1.4"/>` + circle(24.5, 7, 3, 'none', 2.4) + `<circle cx="24.5" cy="7" r="3" fill="none" stroke="${WOOD}" stroke-width="1.4"/>`
        + line('M8 21 Q11 12 15 15 Q19 18 22 9', '#7C8288', 1.6) + line('M8 21 Q11 12 15 15 Q19 18 22 9', '#C9D1D9', 0.6),
    'Small mirror on stick': rod(6, 27, 18, 11, WOOD, 1.8) + `<g transform="rotate(-38 21 8)">${ellipse(21, 8, 4.4, 3.4, BRASS)}${ellipse(21, 8, 3, 2.2, '#E8EEF2', 0.5)}</g>` + line('M19 6.5 Q20.5 5.4 22 5.6', '#FFFFFF', 0.7),
    'Ear horn (to listen through walls)': path('M4 6 Q14 8 24 3 L27 4 L26 19 L23 19 Q14 12 5 12 Z', BRASS) + ellipse(25, 11.5, 2.2, 8, '#9C7A24') + path('M4 6 Q2 9 5 12', BRASS, 0.6) + line('M8 8.5 Q15 9.5 21 7', '#E8D27A', 0.6),
    'Tripwire (to detect movement)': rod(4, 26, 4, 10, WOOD, 1.6) + rod(26, 26, 26, 10, WOOD, 1.6) + line('M4 12 Q15 14 26 12', '#C9D1D9', 0.8) + path('M13 15 Q13 12 15 12 Q17 12 17 15 L18 19 H12 Z', BRASS) + dot(15, 19.5, 0.9, O),
    'Smoke sticks (visibility manipulation)': [9, 14, 19].map(x => rod(x, 27, x + 2, 14, '#5E5A52', 1.6) + rect(x + 0.6, 12, 3, 3, '#C23A3A', 0.6, 0.5)).join('')
        + path('M10 11 Q6 8 10 5 Q12 1 17 3 Q22 0 24 5 Q28 8 23 11 Q18 13 15 10 Q12 13 10 11 Z', '#C9C9C9', 0.6),
    'False keys / Skeleton keys': circle(8, 9, 4, 'none', 2.2) + `<circle cx="8" cy="9" r="4" fill="none" stroke="${GOLD}" stroke-width="1.3"/>`
        + [[6, 0], [9, 4], [12, 8]].map(([dx, dy]) => rod(8 + dx * 0.5, 12 + dy * 0.3, 14 + dx, 26 - dy * 0.4, dx === 6 ? DARK : dx === 9 ? IRON : BRASS, 1.2) + rect(12 + dx, 22 - dy * 0.4, 3.4, 2, dx === 6 ? DARK : dx === 9 ? IRON : BRASS, 0.3, 0.5)).join(''),
    'Grease / Oil for squeaky hinges': path('M7 13 H19 V25 Q19 27 17 27 H9 Q7 27 7 25 Z', '#C9A227') + path('M12 13 L19 4 L21 5 L15 13 Z', '#C9A227') + rect(6, 11, 14, 3, '#9C7A24', 1) + path('M21 6 Q23 9 21.5 10.5 Q20 9 21 6 Z', '#6B5A2A', 0.5) + line('M9 17 H17', '#9C7A24', 0.7),
    'Dust pouch (detect footprints)': pouch('#B8A27A', ROPE, dot(12, 8, 0.7, '#D9CFB8') + dot(15, 6.5, 0.6, '#D9CFB8') + dot(18, 8, 0.7, '#D9CFB8') + dot(13.5, 4.5, 0.5, '#D9CFB8') + dot(17, 4, 0.5, '#D9CFB8')),
    'Fake coin pouch': pouch('#7A3A5A', GOLD, circle(13, 11.7, 1.7, '#9EA4AA', 0.5) + circle(16.6, 11.2, 1.7, GOLD, 0.5) + line('M21 21 L24 24M24 21 L21 24', '#C23A3A', 1)),
    "Nightrunner's Kit": rect(3, 9, 24, 17, '#2A2A30', 2) + rect(3, 9, 24, 5, '#3A3A44', 2) + line('M10 9 V26M20 9 V26', '#4A4A56', 0.8) + rect(13, 15, 4, 4, '#6B6B78', 0.5, 0.5) + path('M15 4 Q18 4 18 7 Q18 9 15 9 Q12 9 12 7 Q12 4 15 4 Z', '#0E0E12', 0.6) + dot(14, 7, 0.4, '#E8E8E8') + dot(16, 7, 0.4, '#E8E8E8')
};

const medicalPictures: Record<string, string> = {
    'Tourniquet': rect(3, 12, 24, 6, '#C9B48A', 1) + line('M3 15 H27', '#9C845C', 0.6) + rect(12.5, 10.5, 5, 9, BRASS, 1) + rod(15, 4, 15, 26, DARKWOOD, 1.6),
    'Splint': rect(6, 3, 5, 24, '#C9A26A', 1) + rect(19, 3, 5, 24, '#C9A26A', 1) + [7, 13, 19, 23].map(y => rect(4.5, y, 21, 2.6, '#F2EEE4', 0.6, 0.6)).join(''),
    'Tweezers / Forceps': line('M8 4 L14 26M22 4 L16 26', O, 2.6) + line('M8 4 L14 26M22 4 L16 26', STEEL, 1.5) + line('M8 4 Q15 1 22 4', O, 2.6) + line('M8 4 Q15 1 22 4', STEEL, 1.5) + circle(11, 13, 1.4, '#C23A3A', 0.4) + circle(19, 13, 1.4, '#C23A3A', 0.4),
    'Bone saw': path('M4 14 H20 V20 H4 Z', STEEL) + line('M4 20 l1 1.6 1-1.6 1 1.6 1-1.6 1 1.6 1-1.6 1 1.6 1-1.6 1 1.6 1-1.6 1 1.6 1-1.6 1 1.6 1-1.6 1 1.6 1-1.6', O, 0.5)
        + path('M20 9 H23 Q27 9 27 13 V21 Q27 25 23 25 H20 Z', DARKWOOD) + rect(22, 13, 2.4, 8, '#3A2414', 1, 0.4) + line('M5 16 H18', '#FFFFFF', 0.6),
    'Sling (for arms)': path('M5 5 L26 9 L12 27 Z', '#F2EEE4') + line('M5 5 L26 9 L12 27 Z', '#B9B2A4', 0.6) + path('M5 5 Q2 4 3 8 L6 7 Z', '#F2EEE4', 0.5) + line('M9 10 L22 12M10 15 L19 16.5', '#D8D2C4', 0.6),
    'Water boiling pot': path('M5 12 H25 V22 Q25 26 21 26 H9 Q5 26 5 22 Z', IRON) + rect(4, 10.5, 22, 3, '#B6BEC6', 1.2) + rect(2, 14, 3, 3, IRON, 1, 0.6) + rect(25, 14, 3, 3, IRON, 1, 0.6) + line('M10 8 q-1.5 -2 0 -4M15 7 q-1.5 -2 0 -4M20 8 q-1.5 -2 0 -4', '#BFBFBF', 0.9),
    'Surgical scalpel / Knife': rod(5, 26, 17, 12, STEEL, 1.6) + path('M17 12 Q19 7 24 4 Q23 9 18.5 13.5 Z', STEEL) + line('M6 25 L10 20', '#7C8288', 0.6) + line('M19 10.5 L22.5 6', '#FFFFFF', 0.5)
};

const tradePictures: Record<string, string> = {
    'Saddlebags': path('M3 10 H13 V24 Q13 26 11 26 H5 Q3 26 3 24 Z', LEATHER) + path('M17 10 H27 V24 Q27 26 25 26 H19 Q17 26 17 24 Z', LEATHER) + rect(11, 6, 8, 5, DARKLEATHER, 1)
        + path('M3 10 H13 V15 Q8 17 3 15 Z', DARKLEATHER) + path('M17 10 H27 V15 Q22 17 17 15 Z', DARKLEATHER) + rect(7, 14, 2, 3, BRASS, 0.3, 0.5) + rect(21, 14, 2, 3, BRASS, 0.3, 0.5),
    'Harness / Reins': ellipse(12, 12, 7, 8, 'none', 2.6) + `<ellipse cx="12" cy="12" rx="7" ry="8" fill="none" stroke="${LEATHER}" stroke-width="1.6"/>` + circle(12, 20, 2.2, 'none', 1.8) + `<circle cx="12" cy="20" r="2.2" fill="none" stroke="${IRON}" stroke-width="1"/>`
        + line('M14 21 Q22 24 27 17', O, 2.4) + line('M14 21 Q22 24 27 17', LEATHER, 1.4) + rect(16, 8, 3, 2, BRASS, 0.3, 0.5),
    'Pack saddle': path('M4 16 Q4 9 15 9 Q26 9 26 16 V19 H4 Z', '#B8834A') + rod(7, 9, 11, 4, DARKWOOD, 1.8) + rod(23, 9, 19, 4, DARKWOOD, 1.8) + rod(8, 4, 22, 4, DARKWOOD, 1.4) + rect(6, 19, 18, 4, '#A23A2A', 1) + line('M15 23 V28', LEATHER, 1.4) + rect(13.5, 26, 3, 2.4, IRON, 0.5, 0.5),
    'Feed bag': sack('#B89A5E', [[12, 18], [16, 19], [18, 22], [13, 22.5]].map(([x, y]) => ellipse(x, y, 1, 0.6, '#E8C56A', 0.3)).join('') + line('M7 13 Q2 6 9 3', ROPE, 1)),
    'Tether rope': coil(ROPE, rod(23, 5, 26, 14, DARKWOOD, 1.8) + poly('25,13.5 27,13 26.4,16', DARKWOOD)),
    'Spare horseshoes': [[11, 0], [19, 4]].map(([x, dy]) => path(`M${x - 6} ${24 + dy} V${14 + dy} Q${x - 6} ${6 + dy} ${x} ${6 + dy} Q${x + 6} ${6 + dy} ${x + 6} ${14 + dy} V${24 + dy}`, 'none', 4.4)
        + line(`M${x - 6} ${24 + dy} V${14 + dy} Q${x - 6} ${6 + dy} ${x} ${6 + dy} Q${x + 6} ${6 + dy} ${x + 6} ${14 + dy} V${24 + dy}`, IRON, 3) + dot(x - 6, 17 + dy, 0.5, O) + dot(x + 6, 17 + dy, 0.5, O)).join(''),
    'Cart grease': path('M5 11 H25 V24 Q25 27 22 27 H8 Q5 27 5 24 Z', '#7A5A3A') + ellipse(15, 11, 10, 2.6, '#2A2620') + line('M5 16 H25M5 22 H25', DARKWOOD, 1) + rod(18, 11, 24, 3, WOOD, 1.4),
    'Wagon tools': circle(10, 18, 8, 'none', 2.6) + `<circle cx="10" cy="18" r="8" fill="none" stroke="${WOOD}" stroke-width="1.6"/>` + line('M10 10 V26M2 18 H18M4.5 12.5 L15.5 23.5M15.5 12.5 L4.5 23.5', DARKWOOD, 1) + circle(10, 18, 2, IRON)
        + rod(17, 27, 25, 8, DARK, 1.8) + path('M22 6 Q24 2 27.5 4 L25.5 6.5 L27.5 8.5 Q25 11 22 9 Z', DARK),
    'Animal bell': path('M10 8 H20 L23 24 H7 Z', BRASS) + rect(6, 23, 18, 3, '#9C7A24', 1) + path('M12 8 Q15 2 18 8', 'none', 1.2) + line('M12 8 Q15 2 18 8', O, 1.4) + circle(15, 27, 1.6, DARK) + line('M10.5 12 L9 21', '#E8D27A', 0.8)
};

const socialPictures: Record<string, string> = {
    'Coin pouch': pouch('#8C3A3A', GOLD, circle(13.4, 11.5, 1.8, GOLD, 0.5) + circle(17, 11, 1.8, '#E8C341', 0.5)),
    'Signet ring (non-magical)': `<circle cx="15" cy="18" r="7" fill="none" stroke="${O}" stroke-width="4.4"/><circle cx="15" cy="18" r="7" fill="none" stroke="${SILVER}" stroke-width="3"/>` + ellipse(15, 9, 5, 3.6, SILVER) + ellipse(15, 9, 3, 2, '#9EA4AA', 0.5) + line('M13.6 9 L16.4 9M15 7.8 V10.2', '#6B7078', 0.6),
    'Wax seal + candle': rect(4, 9, 7, 16, '#F2EAD0', 1) + line('M7.5 9 V6.5', O, 0.6) + flame(7.5, 5, 0.45) + path('M4 13 Q5 15 4 17', '#E8DCB8', 0.4) + circle(19.5, 19, 6, '#B32B2B') + circle(19.5, 19, 3.6, '#9A2020', 0.5) + path('M19.5 16.5 l1 2 2 .3 -1.5 1.4 .4 2 -1.9 -1 -1.9 1 .4 -2 -1.5 -1.4 2 -.3 Z', '#C94040', 0.3),
    'Dice / Playing cards': `<g transform="rotate(-12 9 14)">${rect(3, 6, 11, 16, '#F7F4EC', 1)}${path('M8.5 11 Q10.5 13 8.5 16 Q6.5 13 8.5 11 Z', '#C23A3A', 0.3)}</g>` + `<g transform="rotate(8 14 13)">${rect(9, 5, 11, 16, '#F7F4EC', 1)}${path('M14.5 10 Q17 12 14.5 14.5 Q12 12 14.5 10 Z M14.5 14 V16', '#2A2A2A', 0.3)}</g>`
        + rect(17, 17, 10, 10, '#F2EEE4', 1.5) + dot(19.5, 19.5, 0.9, O) + dot(22, 22, 0.9, O) + dot(24.5, 24.5, 0.9, O),
    'Pipe & tobacco pouch': path('M3 19 Q5 13 10 14 L22 12 L22 14 L11 16.5 Q11 22 6 22 Q3 22 3 19 Z', DARKWOOD) + ellipse(6.5, 15, 3.2, 1.2, '#2A1E14', 0.5) + `<g transform="translate(9 3) scale(0.65)">${pouch('#B8834A', ROPE)}</g>`,
    'Soap / Sand': rect(4, 14, 14, 9, '#E8D9F2', 3) + line('M7 17 Q11 15.5 15 17', '#FFFFFF', 0.9) + circle(20, 10, 2.6, '#FFFFFF', 0.5) + circle(24, 14, 1.8, '#FFFFFF', 0.5) + circle(23, 7, 1.4, '#FFFFFF', 0.5)
        + path('M16 24 Q20 19 26 24 Z', '#E2C98A', 0.6),
    'Comb / Brush': rect(3, 5, 13, 4, '#B8834A', 1) + [4.2, 6.4, 8.6, 10.8, 13].map(x => rect(x, 9, 1.4, 6, '#B8834A', 0.3, 0.4)).join('') + rod(21, 27, 21, 18, DARKWOOD, 2.6) + ellipse(21, 12, 5, 7, '#5E3B22') + ellipse(21, 12, 3.6, 5.4, '#E8DCC0', 0.5) + [[19.5, 9], [22.5, 9], [19.5, 12], [22.5, 12], [19.5, 15], [22.5, 15], [21, 10.5], [21, 13.5]].map(([x, y]) => dot(x, y, 0.55, '#3A2A1A')).join(''),
};

/** Crude tools: stone, wood, clay and cord (`items/utils/Wear.ts`). */
const crudePictures: Record<string, string> = {
    'Crude clay forge': path('M4 26 Q4 12 15 10 Q26 12 26 26 Z', CLAY) + path('M10 26 Q10 18 15 18 Q20 18 20 26 Z', '#3A2414') + flame(15, 22, 0.75)
        + rect(13, 5, 4, 6, CLAY, 1) + line('M7 18 Q9 14 12 13M22 16 Q21 14 19 13', '#8E4A26', 0.7) + line('M14 4 q-1 -1.5 0 -3M16.5 4 q-1 -1.5 0 -3', '#9E9E9E', 0.6),
    'Crude stone anvil': path('M4 14 Q4 9 10 9 H22 Q27 10 26 15 L24 22 Q23 26 15 26 Q7 26 5 22 Z', STONE) + line('M7 12 H23', '#BEBAB2', 1) + line('M9 18 Q12 20 16 19M19 21 l3 -1', '#7E7A73', 0.7),
    'Crude stone hammer': rod(9, 27, 16, 11, WOOD, 2.2) + path('M11 4 Q17 2 23 6 Q24 11 19 12.5 Q13 13 10.5 9 Q9.5 6 11 4 Z', STONE) + lashing(16, 10.5, 25),
    'Crude wooden tongs': line('M6 27 Q8 16 14 13 Q18 10 20 3', O, 3.2) + line('M6 27 Q8 16 14 13 Q18 10 20 3', '#8FA05A', 2) + line('M12 27 Q12 18 16 14 Q20 11 25 4', O, 3.2) + line('M12 27 Q12 18 16 14 Q20 11 25 4', '#7E8E4A', 2) + lashing(15, 13.5, 45),
    'Crude rubbing stone': path('M5 16 Q4 10 12 9 Q22 8 25 13 Q27 19 18 21 Q7 23 5 16 Z', '#B5AE9E') + line('M8 13 Q14 11 22 12.5', '#D6D0C2', 1) + line('M10 18 l6 0.5', '#8E887A', 0.7),
    'Crude stone adze': rod(8, 27, 16, 7, WOOD, 2.2) + path('M14 5 Q20 4 25 9 Q23 11 20 10 Q17 8.5 15 9 Z', FLINT) + lashing(15.5, 8, 20),
    'Crude hide scraper': path('M6 20 Q4 12 12 9 Q21 7 24 13 Q25 16 22 17 Q14 14 9 21 Z', FLINT) + line('M8 18 Q12 12 20 11', '#9A958E', 0.8) + path('M19 20 Q23 18 27 22 Q24 27 19 25 Z', '#C9A27A', 0.6),
    'Crude thorn needle': line('M6 25 Q12 18 22 6', O, 1.8) + line('M6 25 Q12 18 22 6', '#D9C79E', 1) + poly('22,6 24.5,2.5 23.2,7.5', '#D9C79E') + line('M7 24 Q4 20 8 16 Q12 13 9 9', '#B5895A', 0.9) + circle(7, 25, 1.4, '#D9C79E', 0.5),
    'Crude stone chisel': rod(8, 27, 15, 12, WOOD, 2.6) + path('M14 13 L17 4 L22 6 L19 15 Z', FLINT) + lashing(15.5, 13, 20),
    'Crude flint saw': rect(4, 11, 22, 5, WOOD, 1.5) + [6, 9.5, 13, 16.5, 20, 23.5].map(x => poly(`${x - 1.4},16 ${x + 1.4},16 ${x},20.5`, FLINT, 0.6)).join('') + rect(2, 10, 5, 7, DARKWOOD, 1.5) + lashing(4.5, 13.5, 0),
    'Crude stone awl': rod(8, 27, 14, 16, WOOD, 2.6) + poly('11.5,13.5 16.5,17.5 24,2.5', FLINT) + line('M14.5 15 L22 5', '#9A958E', 0.6) + lashing(13.5, 16, 30),
    'Crude stone pot': path('M4 11 H26 Q26 25 15 26 Q4 25 4 11 Z', STONE) + ellipse(15, 11, 11, 3, '#7E7A73') + ellipse(15, 11, 8.5, 2, '#6FB8E0', 0.5) + line('M7 16 Q9 21 13 22', '#BEBAB2', 0.8) + line('M11 7 q-1.5 -2 0 -4M15 6.5 q-1.5 -2 0 -4M19 7 q-1.5 -2 0 -4', '#BFBFBF', 0.8),
    'Crude stone mortar': path('M5 14 H25 Q24 26 15 26 Q6 26 5 14 Z', STONE) + ellipse(15, 14, 10, 2.6, '#7E7A73') + path('M14 13 L20 3 Q22 2 23 4 L17 14 Z', '#B5AE9E') + dot(12, 14, 0.8, '#5FA04A'),
    'Crude reed blowpipe': rod(3, 27, 20, 10, '#C9B26A', 2) + line('M7 23 l1.4 1.4M12 18 l1.4 1.4M16 14 l1.4 1.4', '#8E7A3A', 0.7) + path('M19 6 Q24 3 27 7 Q28 12 23 13 Q18 13 19 6 Z', CLAY) + circle(23, 8.5, 2, '#F2A23A', 0.4),
    'Crude stone pickaxe': rod(9, 27, 18, 8, WOOD, 2.2) + path('M6 10 Q12 4 18 6 Q24 4 28 9 Q24 9 20 9.5 Q14 8 7 12 Z', FLINT) + lashing(18, 8, 30),
    'Crude stone hatchet': rod(8, 27, 17, 9, WOOD, 2.2) + path('M16 4 Q24 3 26 10 Q22 13 18 11 Z', FLINT) + lashing(17.5, 9, 25),
    'Crude wooden shovel': rod(15, 3, 15, 15, WOOD, 2) + path('M10 14 Q15 12 20 14 V22 Q20 28 15 28 Q10 28 10 22 Z', '#B8834A') + line('M12.5 16 V24M17.5 16 V24', '#8C5A2A', 0.6) + lashing(15, 14, 0)
};

const PICTURES: Record<string, string> = {
    ...potionPictures, ...scrollPictures, ...magicPictures, ...weaponPictures, ...wearPictures,
    ...foodPictures, ...gearPictures, ...toolPictures, ...explorePictures, ...intrusionPictures,
    ...medicalPictures, ...tradePictures, ...socialPictures, ...crudePictures, ...seedPictures
};

const TIER_WORDS = /^(Uncommon|Rare|Masterwork|Legendary|Mythical) /;
const cache = new Map<string, string>();

/** The names drawn here, for tests and for the item editor. */
export const PICTURED_NAMES: string[] = Object.keys(PICTURES);

/** A drawn picture for an item, by name, as a data URI; `undefined` when none is drawn here. */
export const pictureFor = (name: string): string | undefined => {
    const plain = PICTURES[name] !== undefined ? name : name.replace(TIER_WORDS, '');
    const body = PICTURES[plain];
    if (body === undefined) return undefined;
    const known = cache.get(plain);
    if (known) return known;
    const uri = `data:image/svg+xml;base64,${btoa(svg(body))}`;
    cache.set(plain, uri);
    return uri;
};

/** The SVG markup itself, for a preview or a test. */
export const pictureSvg = (name: string): string | undefined => {
    const body = PICTURES[name] ?? PICTURES[name.replace(TIER_WORDS, '')];
    return body === undefined ? undefined : svg(body);
};
