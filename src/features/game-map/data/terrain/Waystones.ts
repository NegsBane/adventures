/**
 * Waypoints at a base (`bases/utils/Waypoints.ts`): a local waystone, which joins points of one
 * base across its layers, and a base waystone, which joins bases. Three pictures each, by the
 * rules in `Tile.ts`.
 */

import { TileVariants, tileSvg } from './Tile';

const GROUND = '#6F7A5E';

const variants = (ground: string, body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(ground, body),
    uncommon: tileSvg(ground, `${body}${uncommon}`),
    rare: tileSvg(ground, `${body}${uncommon}${rare}`)
});

/** A standing stone on a round of flags, a pale rune cut in it. */
export const LOCAL_WAYSTONE = variants(GROUND, `
    <ellipse cx="15" cy="25" rx="10" ry="3.5" fill="#8f8a82" stroke="#55514b" stroke-width="0.5"/>
    <path d="M10 25 L11 8 Q15 4 19 8 L20 25 Z" fill="#9e9a92" stroke="#55514b" stroke-width="0.7"/>
    <path d="M15 10 V20 M12.5 13 L15 15.5 L17.5 13" stroke="#9fe2ff" stroke-width="1.1" fill="none"/>
`, `<circle cx="15" cy="22" r="1" fill="#9fe2ff"/>`, `<path d="M12 9 l1 2" stroke="#c9c4ba" stroke-width="0.5"/>`);

/** A tall arch of dressed stone over a shimmer, gems set in its keystone. */
export const BASE_WAYSTONE = variants(GROUND, `
    <ellipse cx="15" cy="26" rx="12" ry="3" fill="#8f8a82" stroke="#55514b" stroke-width="0.5"/>
    <path d="M6 26 V10 Q15 0 24 10 V26 H20 V12 Q15 6 10 12 V26 Z" fill="#a8a49a" stroke="#55514b" stroke-width="0.7"/>
    <path d="M10 26 V12 Q15 6 20 12 V26 Z" fill="#7fc8ef" opacity="0.75"/>
    <path d="M12 22 Q15 14 18 22" stroke="#e8f8ff" stroke-width="0.8" fill="none"/>
    <path d="M14 4.5 L15 3 L16 4.5 L15 6 Z" fill="#9c6bdf" stroke="#4a2a7a" stroke-width="0.3"/>
`, `<circle cx="9" cy="14" r="0.8" fill="#d6dce2"/><circle cx="21" cy="14" r="0.8" fill="#d6dce2"/>`,
`<path d="M13 18 q2 -2 4 0" stroke="#ffffff" stroke-width="0.6" fill="none"/>`);
