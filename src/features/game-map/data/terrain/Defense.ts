/**
 * What a party builds at a base to hold it against raiders (`bases/utils/Defenders.ts`): a
 * watchtower, a guard post, a spike pit, a snare, an alarm bell and a rally point. Three pictures
 * each, by the rules in `Tile.ts`.
 */

import { TileVariants, tileSvg } from './Tile';

const GROUND = '#6F8A4E';

const variants = (ground: string, body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(ground, body),
    uncommon: tileSvg(ground, `${body}${uncommon}`),
    rare: tileSvg(ground, `${body}${uncommon}${rare}`)
});

/** A timber tower on four legs, a railed platform at the top and a ladder up. */
export const WATCHTOWER = variants(GROUND, `
    <g stroke="#4a3220" stroke-width="0.6">
        <line x1="8" y1="28" x2="10" y2="11" stroke-width="1.6"/><line x1="22" y1="28" x2="20" y2="11" stroke-width="1.6"/>
        <line x1="9" y1="22" x2="21" y2="16" stroke-width="0.9"/><line x1="21" y1="22" x2="9" y2="16" stroke-width="0.9"/>
    </g>
    <rect x="6" y="8" width="18" height="4" fill="#8a6440" stroke="#4a3220" stroke-width="0.6"/>
    <path d="M6 8 V4 M10 8 V4 M15 8 V4 M20 8 V4 M24 8 V4 M6 4 H24" stroke="#6b4423" stroke-width="1" fill="none"/>
    <path d="M5 4 L15 0.5 L25 4 Z" fill="#7a3a2a" stroke="#4a2018" stroke-width="0.5"/>
    <g stroke="#c9a86a" stroke-width="0.6"><line x1="14" y1="13" x2="14" y2="27"/><line x1="16.5" y1="13" x2="16.5" y2="27"/>
        <line x1="14" y1="16" x2="16.5" y2="16"/><line x1="14" y1="20" x2="16.5" y2="20"/><line x1="14" y1="24" x2="16.5" y2="24"/></g>
`, `<path d="M18 4 V0.5 L22 1.5 L18 2.5" fill="#c23a3a" stroke="#4a2018" stroke-width="0.3"/>`,
`<circle cx="11" cy="6" r="0.9" fill="#f2c94c"/>`);

/** A stone tower on four piers, an arch between them, battlements round the top under a roof of shingles. */
export const STONE_WATCHTOWER = variants(GROUND, `
    <path d="M6 28 V12 H24 V28 H19 V20 A4 4 0 0 0 11 20 V28 Z" fill="#9aa0a6" stroke="#4d5258" stroke-width="0.7"/>
    <path d="M6 16 H24 M6 20 H10.5 M19.5 20 H24 M6 24 H11 M19 24 H24 M12 12 V16 M18 12 V16 M9 16 V20 M21 16 V20" stroke="#6d7379" stroke-width="0.5" fill="none"/>
    <path d="M5 12 V7.5 H8 V9.5 H11 V7.5 H14 V9.5 H16 V7.5 H19 V9.5 H22 V7.5 H25 V12 Z" fill="#b1b6bb" stroke="#4d5258" stroke-width="0.6"/>
    <path d="M8 7.5 V4 M22 7.5 V4" stroke="#6b4423" stroke-width="1.1"/>
    <path d="M4.5 4.5 L15 0.5 L25.5 4.5 Z" fill="#7a5a3a" stroke="#4a3220" stroke-width="0.5"/>
    <g stroke="#c9a86a" stroke-width="0.6"><line x1="20.5" y1="9" x2="20.5" y2="28"/><line x1="23" y1="9" x2="23" y2="28"/>
        <line x1="20.5" y1="13" x2="23" y2="13"/><line x1="20.5" y1="18" x2="23" y2="18"/><line x1="20.5" y1="23" x2="23" y2="23"/></g>
`, `<path d="M15 4 V0.5 L19 1.5 L15 2.5" fill="#c23a3a" stroke="#4a2018" stroke-width="0.3"/>`,
`<circle cx="15" cy="10.8" r="0.9" fill="#f2c94c"/>`);

/** A sentry box: a little roofed shelter of planks, open at the front, a spear leant by it. */
export const GUARD_POST = variants(GROUND, `
    <path d="M7 27 V10 L15 5 L23 10 V27 Z" fill="#8a6440" stroke="#4a3220" stroke-width="0.7"/>
    <path d="M5 11 L15 4 L25 11" stroke="#6b3a22" stroke-width="2" fill="none"/>
    <rect x="11" y="13" width="8" height="14" fill="#3a2a1a"/>
    <line x1="25" y1="27" x2="25" y2="9" stroke="#6b4423" stroke-width="1"/><path d="M24 9 L25 5.5 L26 9 Z" fill="#c9d1d9" stroke="#55514b" stroke-width="0.3"/>
`, `<rect x="9" y="16" width="1" height="7" fill="#6b4423"/>`, `<circle cx="15" cy="8.5" r="1" fill="#c9a227"/>`);

/** A pit of sharpened stakes, half hidden under a scatter of brush. */
export const SPIKE_PIT = variants(GROUND, `
    <ellipse cx="15" cy="16" rx="11" ry="8" fill="#3a2a1a" stroke="#2a1e14" stroke-width="0.6"/>
    <g fill="#c9a86a" stroke="#6b4423" stroke-width="0.4">
        <path d="M9 21 L10 12 L11 21 Z"/><path d="M13 22 L14.5 10 L16 22 Z"/><path d="M18 21 L19.5 12 L21 21 Z"/><path d="M15.5 21 L17 14 L18.5 21 Z"/>
    </g>
    <g stroke="#5e7a3e" stroke-width="1" fill="none"><path d="M5 12 l4 2"/><path d="M22 10 l3 3"/><path d="M6 21 l3 -1"/></g>
`, `<g fill="#8a8f96"><path d="M10 12 l-0.4 2 h0.8 Z"/><path d="M14.5 10 l-0.4 2 h0.8 Z"/></g>`, `<path d="M20 22 l4 1" stroke="#5e7a3e" stroke-width="1"/>`);

/** A noose of rope on a bent sapling, staked to the ground. */
export const SNARE = variants(GROUND, `
    <path d="M6 27 Q6 10 20 7" stroke="#6b4423" stroke-width="1.6" fill="none"/>
    <line x1="20" y1="7" x2="20" y2="16" stroke="#c9a86a" stroke-width="0.8"/>
    <ellipse cx="18" cy="21" rx="6" ry="3" fill="none" stroke="#c9a86a" stroke-width="1"/>
    <rect x="23.5" y="20" width="1.6" height="6" fill="#6b4423"/>
`, `<line x1="20" y1="16" x2="22" y2="19" stroke="#c9a86a" stroke-width="0.8"/>`, `<circle cx="12" cy="21" r="0.8" fill="#8a8f96"/>`);

/** A bronze bell hung from a little gallows, a rope to ring it. */
export const ALARM_BELL = variants(GROUND, `
    <path d="M8 28 V5 H22 V28" stroke="#6b4423" stroke-width="1.8" fill="none"/>
    <path d="M11 9 Q11 6 15 6 Q19 6 19 9 L20.5 19 H9.5 Z" fill="#c8a23c" stroke="#7a5a1a" stroke-width="0.6"/>
    <rect x="8.6" y="18.6" width="12.8" height="2" fill="#9c7a24" stroke="#7a5a1a" stroke-width="0.4"/>
    <circle cx="15" cy="22" r="1.2" fill="#4a3a1a"/>
    <path d="M20 12 Q24 18 21 26" stroke="#c9a86a" stroke-width="0.7" fill="none"/>
`, `<path d="M12 10 l-0.8 7" stroke="#f2dc8a" stroke-width="0.7"/>`, `<g stroke="#f2dc8a" stroke-width="0.5"><path d="M5 8 q-2 3 0 6"/><path d="M25 8 q2 3 0 6"/></g>`);

/** A banner on a pole, planted on a ring of stones. */
export const RALLY_POINT = variants(GROUND, `
    <ellipse cx="15" cy="25" rx="8" ry="3" fill="#8f8a82" stroke="#55514b" stroke-width="0.5"/>
    <line x1="13" y1="25" x2="13" y2="3" stroke="#6b4423" stroke-width="1.4"/>
    <path d="M13.5 4 H25 L22 8.5 L25 13 H13.5 Z" fill="#c23a3a" stroke="#6a1a1a" stroke-width="0.5"/>
`, `<circle cx="18.5" cy="8.5" r="1.6" fill="#f2c94c"/>`, `<path d="M14 15 H22" stroke="#f2c94c" stroke-width="0.6"/>`);
