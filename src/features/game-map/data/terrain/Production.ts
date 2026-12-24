/**
 * Production and utility tiles a party builds at a base (`bases/data/Producers.ts`): the quarry,
 * the mine, the lumber yard, the clay pit, the three workshops, the well, the fishing pier and
 * the garden plot. Three pictures each, by the rules in `Tile.ts`, on the ground they stand on.
 */

import { TileVariants, tileSvg } from './Tile';

const EARTH = '#8A7650';
const GRASS = '#5E8C4A';
const SMOKE = `<g fill="#9a958c" opacity="0.6"><circle cx="16" cy="4" r="2"/><circle cx="19" cy="2" r="1.6"/></g>`;

const variants = (ground: string, body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(ground, body),
    uncommon: tileSvg(ground, `${body}${uncommon}`),
    rare: tileSvg(ground, `${body}${uncommon}${rare}`)
});

/** A cut stone face, blocks stacked before it. */
export const QUARRY = variants(EARTH, `
    <path d="M2 18 L6 6 L24 4 L28 16 Z" fill="#8f8a82" stroke="#55514b" stroke-width="0.7"/>
    <g stroke="#6a665f" stroke-width="0.5"><line x1="8" y1="8" x2="10" y2="16"/><line x1="16" y1="6" x2="17" y2="16"/></g>
    <g fill="#b4ada2" stroke="#6a665f" stroke-width="0.5"><rect x="5" y="20" width="7" height="5"/><rect x="13" y="21" width="6" height="5"/><rect x="9" y="16" width="6" height="4"/></g>
`, `<path d="M22 26 L27 26 L26 20 Z" fill="#7a7468"/>`, `<rect x="20" y="22" width="2" height="5" fill="#7a5430"/>`);

/** A timbered adit into the rock, a cart of ore at its mouth. */
export const MINE = variants(EARTH, `
    <path d="M3 27 L3 10 Q15 0 27 10 L27 27 Z" fill="#6e6a64" stroke="#3e3a34" stroke-width="0.7"/>
    <path d="M9 27 L9 13 L21 13 L21 27 Z" fill="#1e1a16"/>
    <g fill="#7a5430"><rect x="8" y="12" width="2" height="15"/><rect x="20" y="12" width="2" height="15"/><rect x="8" y="11" width="14" height="2"/></g>
    <path d="M11 22 L19 22 L18 26 L12 26 Z" fill="#5a4a3a"/><g fill="#b46a3a"><circle cx="13" cy="21.5" r="1.4"/><circle cx="16" cy="21" r="1.6"/></g>
`, `<g fill="#3e4248"><circle cx="12.5" cy="26.5" r="1"/><circle cx="17.5" cy="26.5" r="1"/></g>`, `<circle cx="15" cy="20" r="1" fill="#7fd0e0"/>`);

/** Stacked logs, a young tree beside them. */
export const LUMBER_YARD = variants(GRASS, `
    <g fill="#c8955a" stroke="#7a5430" stroke-width="0.6"><circle cx="8" cy="22" r="3"/><circle cx="14" cy="22" r="3"/><circle cx="11" cy="17" r="3"/></g>
    <g fill="#e2b77c"><circle cx="8" cy="22" r="1"/><circle cx="14" cy="22" r="1"/><circle cx="11" cy="17" r="1"/></g>
    <rect x="21" y="16" width="2" height="10" fill="#6b4423"/><circle cx="22" cy="12" r="5" fill="#3f7a3a"/>
`, `<circle cx="22" cy="12" r="2" fill="#5a9a4a"/>`, `<path d="M17 26 L19 20" stroke="#c8ccd2" stroke-width="1"/>`);

/** A dug pit of wet clay, a shovel stood in the spoil. */
export const CLAY_PIT = variants(EARTH, `
    <ellipse cx="14" cy="17" rx="11" ry="7" fill="#a0603a" stroke="#6a3a1e" stroke-width="0.7"/>
    <ellipse cx="14" cy="18" rx="7" ry="4" fill="#7a4428"/>
    <rect x="23" y="6" width="1.4" height="13" fill="#7a5430"/><path d="M21.5 18 L25.8 18 L25 23 L22.3 23 Z" fill="#c8ccd2"/>
`, `<ellipse cx="11" cy="17" rx="2" ry="1" fill="#c88a5a" opacity="0.8"/>`, `<g fill="#3a2a1a"><rect x="4" y="24" width="4" height="3"/><rect x="5" y="22" width="3" height="2"/></g>`);

/** A squat furnace of brick, an ingot cooling in front. */
export const SMELTER = variants(EARTH, `
    <path d="M7 27 L9 6 L21 6 L23 27 Z" fill="#8a4a32" stroke="#4a2414" stroke-width="0.7"/>
    <rect x="11" y="18" width="8" height="6" fill="#2b1c10"/><path d="M12 24 Q15 18 18 24 Z" fill="#f08a24"/>
    <path d="M4 26 L9 26 L8 24 L5 24 Z" fill="#b8bec6" stroke="#6a6e76" stroke-width="0.4"/>
`, `<rect x="24" y="23" width="4" height="3" fill="#c8a24a"/>`, SMOKE);

/** Hides stretched on a frame over a tanning vat. */
export const TANNERY = variants(EARTH, `
    <g fill="#6b4423"><rect x="4" y="4" width="2" height="18"/><rect x="24" y="4" width="2" height="18"/><rect x="4" y="4" width="22" height="2"/></g>
    <path d="M8 7 L22 7 L21 18 L9 18 Z" fill="#c89a6a" stroke="#7a5430" stroke-width="0.5"/>
    <ellipse cx="15" cy="24" rx="8" ry="3" fill="#5a3a1e" stroke="#3a2210" stroke-width="0.6"/><ellipse cx="15" cy="23.5" rx="6" ry="1.6" fill="#7a5a2a"/>
`, `<path d="M11 10 L19 10 L18.5 15 L11.5 15 Z" fill="#a8784a"/>`, `<circle cx="15" cy="23.5" r="0.8" fill="#9a7a3a"/>`);

/** A glassblower's furnace, a bubble of glass on the pipe. */
export const GLASSWORKS = variants(EARTH, `
    <path d="M5 27 L5 14 Q15 2 25 14 L25 27 Z" fill="#7a7a8a" stroke="#3e3e4a" stroke-width="0.7"/>
    <circle cx="15" cy="18" r="4" fill="#2b1c10"/><circle cx="15" cy="18" r="2.6" fill="#f08a24"/>
    <line x1="17" y1="24" x2="27" y2="20" stroke="#6a6e76" stroke-width="0.8"/><circle cx="27" cy="19.5" r="2" fill="#a8e0f0" opacity="0.85"/>
`, `<path d="M4 26 L8 26 L7 22 L5 22 Z" fill="#a8e0f0" opacity="0.8"/>`, SMOKE);

/** A round stone well with its winch and bucket. */
export const WELL = variants(GRASS, `
    <ellipse cx="15" cy="20" rx="10" ry="6" fill="#8f8a82" stroke="#55514b" stroke-width="0.7"/>
    <ellipse cx="15" cy="19" rx="7" ry="3.6" fill="#2a4a6a"/>
    <g fill="#6b4423"><rect x="5" y="5" width="2" height="15"/><rect x="23" y="5" width="2" height="15"/><rect x="5" y="5" width="20" height="2"/></g>
    <line x1="15" y1="7" x2="15" y2="13" stroke="#d6c08a" stroke-width="0.5"/><rect x="13" y="13" width="4" height="3" fill="#7a5430"/>
`, `<ellipse cx="15" cy="19" rx="3" ry="1" fill="#4a7aa0"/>`, `<path d="M3 25 L7 25" stroke="#3f7a3a" stroke-width="1.2"/>`);

/** A short plank jetty, a rod leaning on its rail. */
export const FISHING_PIER = variants('#3f6f9a', `
    <rect x="9" y="1" width="12" height="28" fill="#a8784a" stroke="#6b4423" stroke-width="0.6"/>
    <g stroke="#6b4423" stroke-width="0.5">${[5, 9, 13, 17, 21, 25].map(y => `<line x1="9" y1="${y}" x2="21" y2="${y}"/>`).join('')}</g>
    <line x1="19" y1="16" x2="27" y2="6" stroke="#5a3a1e" stroke-width="0.7"/><line x1="27" y1="6" x2="27" y2="14" stroke="#e8e0cc" stroke-width="0.3"/>
`, `<path d="M3 20 q2 -1 4 0" stroke="#a8d0f0" fill="none" stroke-width="0.6"/>`, `<path d="M24 16 q1 -2 3 0 q-1 2 -3 0" fill="#c8ccd2"/>`);

/** Rows of greens in dug earth, a low fence of sticks round them. */
export const GARDEN_PLOT = variants('#7a5a3a', `
    <g stroke="#5a3e22" stroke-width="1">${[8, 14, 20].map(y => `<line x1="3" y1="${y + 2}" x2="27" y2="${y + 2}"/>`).join('')}</g>
    <g fill="#5a9a4a">${[8, 14, 20].flatMap(y => [5, 11, 17, 23].map(x => `<circle cx="${x + 1}" cy="${y}" r="2"/>`)).join('')}</g>
    <rect x="1" y="1" width="28" height="28" fill="none" stroke="#8a6a40" stroke-width="0.8" stroke-dasharray="2 1"/>
`, `<g fill="#e05a3a">${[[6, 14], [18, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.8"/>`).join('')}</g>`, `<g fill="#e8c547"><circle cx="24" cy="8" r="0.8"/></g>`);
