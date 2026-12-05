/**
 * What a party builds at a base to keep underground hazards from springing
 * (`bases/utils/Hazards.ts`): a support, a pump, a drainage channel and a ventilation shaft.
 * Three pictures each, by the rules in `Tile.ts`.
 */

import { TileVariants, tileSvg } from './Tile';

const FLOOR = '#6E6650';

const variants = (ground: string, body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(ground, body),
    uncommon: tileSvg(ground, `${body}${uncommon}`),
    rare: tileSvg(ground, `${body}${uncommon}${rare}`)
});

/** A stout prop holding up a beam across the roof. */
export const SUPPORT = variants(FLOOR, `
    <rect x="2" y="3" width="26" height="4" fill="#7a5430" stroke="#4a3220" stroke-width="0.6"/>
    <rect x="12" y="7" width="6" height="20" fill="#8a6440" stroke="#4a3220" stroke-width="0.6"/>
    <path d="M12 9 L8 7 L12 7 Z M18 9 L22 7 L18 7 Z" fill="#6b4423"/>
    <rect x="10" y="26" width="10" height="2" fill="#5e5a54"/>
`, `<g stroke="#4a3220" stroke-width="0.4"><line x1="14" y1="11" x2="14" y2="24"/><line x1="16" y1="13" x2="16" y2="22"/></g>`,
`<circle cx="15" cy="5" r="0.8" fill="#3e4248"/>`);

/** A hand pump on a cistern of stone. */
export const PUMP = variants(FLOOR, `
    <rect x="6" y="16" width="18" height="11" fill="#8f8a82" stroke="#55514b" stroke-width="0.6"/>
    <rect x="13" y="6" width="4" height="12" fill="#3e4248"/>
    <path d="M17 8 L25 4" stroke="#3e4248" stroke-width="1.6"/>
    <path d="M13 12 L9 12 L9 15" stroke="#3e4248" stroke-width="1.4" fill="none"/>
    <ellipse cx="15" cy="19" rx="7" ry="1.6" fill="#2a4a6a"/>
`, `<circle cx="9" cy="16" r="0.8" fill="#6ab0e0"/>`, `<rect x="7" y="22" width="16" height="1" fill="#6e6a64"/>`);

/** A stone-lined channel with water in it, run off into the dark. */
export const DRAIN = variants(FLOOR, `
    <rect x="9" y="0" width="12" height="30" fill="#8f8a82"/>
    <rect x="11" y="0" width="8" height="30" fill="#2a4a6a"/>
    <g stroke="#6ab0e0" stroke-width="0.5" fill="none"><path d="M13 6 q1 2 0 4"/><path d="M16 16 q1 2 0 4"/></g>
`, `<path d="M14 24 q1 2 0 4" stroke="#6ab0e0" stroke-width="0.5" fill="none"/>`, `<rect x="9" y="12" width="2" height="2" fill="#6e6a64"/>`);

/** A timbered shaft up through the rock, a draught of air in it. */
export const VENT_SHAFT = variants(FLOOR, `
    <rect x="7" y="7" width="16" height="16" fill="#1e1a16" stroke="#7a5430" stroke-width="1.6"/>
    <g stroke="#7a5430" stroke-width="1"><line x1="7" y1="15" x2="23" y2="15"/><line x1="15" y1="7" x2="15" y2="23"/></g>
    <g stroke="#cfd8dc" stroke-width="0.6" fill="none" opacity="0.7"><path d="M10 5 q2 -2 4 0"/><path d="M16 4 q2 -2 4 0"/></g>
`, `<path d="M12 2 q2 -2 4 0" stroke="#cfd8dc" stroke-width="0.5" fill="none" opacity="0.6"/>`,
`<circle cx="23" cy="23" r="0.8" fill="#3e4248"/>`);
