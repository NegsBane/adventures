/**
 * Crafting stations a party builds at a base (`bases/data/TileRecipes.ts`). Three pictures each,
 * by the rules in `Tile.ts`, on the earth they stand on. The sawmill and the forge are two tiles
 * wide, and each of their tiles draws the whole of it seen end on, so either half reads as what
 * it is.
 */

import { TileVariants, tileSvg } from './Tile';

const STAND = '#8A7650';
const SHAVINGS = `<g fill="#d6b06a"><path d="M4 27 q2 -2 4 0" stroke="#d6b06a" fill="none" stroke-width="0.8"/><path d="M22 28 q2 -2 4 0" stroke="#d6b06a" fill="none" stroke-width="0.8"/></g>`;
const SPARK = `<g fill="#ffb04a"><circle cx="22" cy="6" r="0.8"/><circle cx="25" cy="9" r="0.6"/><circle cx="19" cy="4" r="0.5"/></g>`;
const SMOKE = `<g fill="#9a958c" opacity="0.6"><circle cx="16" cy="4" r="2"/><circle cx="19" cy="2" r="1.6"/></g>`;

const variants = (body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(STAND, body),
    uncommon: tileSvg(STAND, `${body}${uncommon}`),
    rare: tileSvg(STAND, `${body}${uncommon}${rare}`)
});

/** A heavy bench on four legs, a saw and a mallet on the top. */
export const WORKBENCH = variants(`
    <rect x="3" y="11" width="24" height="5" fill="#9A6A3A" stroke="#5a3a1e" stroke-width="0.7"/>
    <g fill="#6b4423"><rect x="4.5" y="16" width="2.4" height="11"/><rect x="23" y="16" width="2.4" height="11"/></g>
    <rect x="4.5" y="21" width="21" height="1.6" fill="#6b4423"/>
    <path d="M7 11 L15 11 L14 8.6 L8 8.6 Z" fill="#c8ccd2" stroke="#6a6e76" stroke-width="0.4"/>
    <rect x="18" y="8" width="5" height="3" fill="#7a5430"/>
`, SHAVINGS, `<rect x="11" y="13" width="7" height="1" fill="#3b3b3b"/>`);

/** A log on a saw pit's frame, the blade standing up through it. */
export const SAWMILL = variants(`
    <rect x="2" y="16" width="26" height="4" fill="#7a5430" stroke="#4a3220" stroke-width="0.6"/>
    <g fill="#6b4423"><rect x="3" y="20" width="2.4" height="8"/><rect x="24.6" y="20" width="2.4" height="8"/></g>
    <ellipse cx="15" cy="13" rx="11" ry="3.4" fill="#c8955a" stroke="#7a5430" stroke-width="0.6"/>
    <rect x="14" y="3" width="2" height="16" fill="#c8ccd2" stroke="#6a6e76" stroke-width="0.4"/>
    <g fill="#6a6e76">${[5, 8, 11, 14].map(y => `<polygon points="16,${y} 17.4,${y + 1} 16,${y + 2}"/>`).join('')}</g>
`, SHAVINGS, `<ellipse cx="15" cy="13" rx="3" ry="1" fill="none" stroke="#7a5430" stroke-width="0.4"/>`);

/** A stone hearth with its fire, and an anvil in front of it. */
export const FORGE = variants(`
    <rect x="4" y="5" width="22" height="13" fill="#6e6a64" stroke="#3e3a34" stroke-width="0.7"/>
    <rect x="9" y="9" width="12" height="6" fill="#2b2420"/>
    <path d="M10 15 Q12 10 15 13 Q17 9 20 15 Z" fill="#f08a24"/>
    <path d="M12 15 Q14 12 15.5 14 Q17 12 18 15 Z" fill="#ffd34d"/>
    <path d="M8 21 L22 21 L20 23.4 L17 23.4 L17 27 L13 27 L13 23.4 L10 23.4 Z" fill="#3e4248" stroke="#1e2024" stroke-width="0.5"/>
`, SPARK, SMOKE);

/** A domed brick kiln, its mouth glowing. */
export const KILN = variants(`
    <path d="M4 27 L4 15 Q15 1 26 15 L26 27 Z" fill="#9A5A3A" stroke="#5a2e18" stroke-width="0.7"/>
    <g stroke="#7a4a2a" stroke-width="0.5"><line x1="4" y1="19" x2="26" y2="19"/><line x1="5" y1="23" x2="25" y2="23"/></g>
    <path d="M11 27 L11 20 Q15 16 19 20 L19 27 Z" fill="#2b1c10"/>
    <path d="M12 27 Q15 21 18 27 Z" fill="#f08a24"/>
`, `<rect x="20" y="24" width="4" height="3" fill="#c8a24a"/>`, SMOKE);

/** An upright loom, warp threads down it and a half-woven cloth. */
export const LOOM = variants(`
    <g fill="#8A6A44"><rect x="5" y="4" width="2.4" height="23"/><rect x="22.6" y="4" width="2.4" height="23"/></g>
    <rect x="5" y="5" width="20" height="2" fill="#6b4423"/><rect x="5" y="22" width="20" height="2" fill="#6b4423"/>
    <g stroke="#e8e0cc" stroke-width="0.4">${[9, 11, 13, 15, 17, 19, 21].map(x => `<line x1="${x}" y1="7" x2="${x}" y2="22"/>`).join('')}</g>
    <rect x="8" y="15" width="14" height="7" fill="#6e4b8a" opacity="0.9"/>
`, `<rect x="8" y="18" width="14" height="1" fill="#c8a24a"/>`, `<circle cx="26" cy="27" r="1.6" fill="#d8c49a" stroke="#8a7550" stroke-width="0.4"/>`);

/** A table of flasks and a burner. */
export const ALCHEMY_TABLE = variants(`
    <rect x="3" y="14" width="24" height="4" fill="#5A4A6A" stroke="#2e2440" stroke-width="0.7"/>
    <g fill="#3e3450"><rect x="4.5" y="18" width="2.4" height="9"/><rect x="23" y="18" width="2.4" height="9"/></g>
    <path d="M8 14 L8 10 L7 8 L11 8 L10 10 L10 14 Z" fill="#7fd0a0" stroke="#2e6a4a" stroke-width="0.4"/>
    <circle cx="16" cy="11" r="3" fill="#a96fd8" stroke="#5a3a8a" stroke-width="0.4"/>
    <rect x="15.3" y="5" width="1.4" height="4" fill="#c8ccd2"/>
    <path d="M21 14 L21 9 L24 9 L24 14 Z" fill="#e8c547" stroke="#7a5c12" stroke-width="0.4"/>
`, `<circle cx="16" cy="11" r="1" fill="#f0dcff"/>`, `<g fill="#a96fd8" opacity="0.6"><circle cx="18" cy="4" r="1.2"/><circle cx="20" cy="2" r="0.8"/></g>`);
