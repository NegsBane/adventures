/**
 * The marks at a territory's edge: webbing and warding (`dungeon/Territories.ts`). See `Tile.ts`.
 *
 * A border between two residents is marked so the party knows *something else lives beyond
 * here*: webbing where beasts or fungal things hold the ground, warding where it is a cult, the
 * dead or something aberrant. Both can be walked through. They are a warning, not a wall, so
 * both are drawn over the ground with the ground showing through.
 *
 * **On the cave floor.** Across every floor generated from 500 seeds, webbing stood beside cave
 * floor and bare rock nine times in ten, and warding beside cave floor and plain floor about
 * equally. So both are laid on the cave floor's base and grit (`DungeonMaterials.ts`).
 *
 * **Round, not along.** A border crosses a corridor whichever way the corridor runs, and the
 * cell does not know which way that is. A line of runes would be wrong half the time; a web
 * strung corner to corner and a ring of runes read the same from any direction.
 */

import { TileVariants, tileSvg } from './Tile';
import { GRIT, SILT } from './DungeonMaterials';

const onCaveFloor = (body: string): string => tileSvg(SILT, `${GRIT}${body}`);

/* ---- Webbing --------------------------------------------------------------- */

const STRAND = '#d8d4e0';

/** Radial strands from a hub, and the spiral rings between them, as a polygon per ring. */
const web = (rings: number[], spokes: number): string => {
    const cx = 15;
    const cy = 15;
    const angle = (i: number) => (i / spokes) * Math.PI * 2 + 0.3;
    const x = (r: number, i: number) => (cx + r * Math.cos(angle(i))).toFixed(2);
    const y = (r: number, i: number) => (cy + r * Math.sin(angle(i))).toFixed(2);

    const spokeLines = Array.from({ length: spokes }, (_, i) =>
        `<line x1="${cx}" y1="${cy}" x2="${x(14, i)}" y2="${y(14, i)}"/>`).join('');
    const ringLines = rings.map(r =>
        `<polygon points="${Array.from({ length: spokes }, (_, i) => `${x(r, i)},${y(r, i)}`).join(' ')}"/>`).join('');

    return `
        <g fill="none" stroke="${STRAND}" stroke-width="0.45" opacity="0.85">${spokeLines}${ringLines}</g>
    `;
};

const THIN_WEB = web([4, 8.5], 7);
const DENSE_WEB = `
    ${web([2.5, 5, 7.5, 10, 12.5], 9)}
    <g stroke="${STRAND}" stroke-width="0.4" opacity="0.6">
        <line x1="2" y1="2" x2="28" y2="28"/>
        <line x1="28" y1="2" x2="2" y2="28"/>
    </g>
`;

/** Something wrapped and hung in the web, best not looked at closely. */
const COCOON = `
    <ellipse cx="16" cy="16.6" rx="3.6" ry="5.4" fill="#4a4652" opacity="0.4"/>
    <ellipse cx="15" cy="15.6" rx="3.4" ry="5.2" fill="#ece8f0" stroke="#b4aec0" stroke-width="0.5"/>
    <g stroke="#b4aec0" stroke-width="0.5" fill="none">
        <path d="M11.8 12.6 Q15 14 18.2 12.4"/>
        <path d="M11.6 15.4 Q15 17 18.4 15.2"/>
        <path d="M11.8 18.4 Q15 19.8 18.2 18.2"/>
    </g>
`;

export const WEBBING: TileVariants = {
    common: onCaveFloor(THIN_WEB),
    uncommon: onCaveFloor(DENSE_WEB),
    rare: onCaveFloor(`${DENSE_WEB}${COCOON}`)
};

/* ---- Warding --------------------------------------------------------------- */

const WARD = '#b48ae0';

/** A small rune: one of three marks, drawn in the ward's violet. */
const rune = (x: number, y: number, kind: 0 | 1 | 2): string => {
    const marks = [
        `M${x} ${y - 1.6} L${x} ${y + 1.6} M${x - 1.2} ${y - 0.4} L${x + 1.2} ${y + 0.6}`,
        `M${x - 1.2} ${y + 1.4} L${x} ${y - 1.6} L${x + 1.2} ${y + 1.4}`,
        `M${x - 1.2} ${y - 1.4} L${x + 1.2} ${y - 1.4} L${x - 1.2} ${y + 1.4} L${x + 1.2} ${y + 1.4}`
    ];
    return `<path d="${marks[kind]}"/>`;
};

/** A ring chalked on the floor with runes set round it. */
const ring = (colour: string, width: number): string => `
    <g fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round">
        <circle cx="15" cy="15" r="9"/>
        ${rune(15, 3.6, 0)}${rune(25.4, 11.6, 1)}${rune(22, 24.6, 2)}${rune(8, 24.6, 0)}${rune(4.6, 11.6, 2)}
    </g>
`;

const CHALKED = `<g opacity="0.75">${ring(WARD, 0.6)}</g>`;

const GLOWING = `
    <circle cx="15" cy="15" r="12" fill="#c89aff" opacity="0.14"/>
    ${ring('#d8b8ff', 0.8)}
    <g opacity="0.5">${ring('#f0e2ff', 0.3)}</g>
`;

/** The whole sigil: the ring, a star inside it, and the runes alight. */
const SIGIL = `
    ${GLOWING}
    <polygon points="15,6.4 17.4,13.2 24.4,13.2 18.8,17.4 20.8,24 15,20 9.2,24 11.2,17.4 5.6,13.2 12.6,13.2"
        fill="none" stroke="#e6ccff" stroke-width="0.7"/>
    <circle cx="15" cy="15" r="1.6" fill="#f4eaff"/>
`;

export const WARDING: TileVariants = {
    common: onCaveFloor(CHALKED),
    uncommon: onCaveFloor(GLOWING),
    rare: onCaveFloor(SIGIL)
};
