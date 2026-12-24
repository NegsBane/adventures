/**
 * Fixed lights a party builds at a base (`bases/data/TileRecipes.ts`), and the glowing crystal
 * found deep underground: a wall torch, a lantern post, a brazier. Three pictures each, by the
 * rules in `Tile.ts`. How far each throws its light is `Light.LAMP_REACH`. None needs fuel.
 */

import { TileVariants, tileSvg } from './Tile';

const FLOOR = '#6E6650';
const FLAME = `<path d="M15 4 Q12 8 15 11 Q18 8 15 4 Z" fill="#f08a24"/><path d="M15 6 Q13.6 8.4 15 10 Q16.4 8.4 15 6 Z" fill="#ffd34d"/>`;
const GLOW = `<circle cx="15" cy="8" r="6" fill="#ffd34d" opacity="0.18"/>`;

const variants = (ground: string, body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(ground, body),
    uncommon: tileSvg(ground, `${body}${uncommon}`),
    rare: tileSvg(ground, `${body}${uncommon}${rare}`)
});

/** A torch in an iron bracket on a short stone footing. */
export const WALL_TORCH = variants(FLOOR, `
    ${GLOW}
    <rect x="10" y="20" width="10" height="7" fill="#8f8a82" stroke="#55514b" stroke-width="0.6"/>
    <rect x="14" y="10" width="2" height="11" fill="#6b4423"/>
    <path d="M12 14 L18 14 L17 16 L13 16 Z" fill="#3e4248"/>
    ${FLAME}
`, `<circle cx="12" cy="6" r="0.6" fill="#ffb04a"/>`, `<circle cx="18" cy="4" r="0.5" fill="#ffb04a"/>`);

/** A lantern hung from a tall post. */
export const LANTERN_POST = variants(FLOOR, `
    <circle cx="15" cy="10" r="8" fill="#ffd34d" opacity="0.15"/>
    <rect x="14" y="6" width="2" height="21" fill="#3e4248"/>
    <rect x="11" y="25" width="8" height="2" fill="#3e4248"/>
    <rect x="11.5" y="7" width="7" height="7" fill="#ffe28a" stroke="#3e4248" stroke-width="0.8"/>
    <path d="M11 7 L15 4 L19 7 Z" fill="#3e4248"/>
`, `<rect x="13.5" y="9" width="3" height="3" fill="#fff4c4"/>`, `<path d="M10 20 L14 20" stroke="#3e4248" stroke-width="0.8"/>`);

/** A wide iron bowl of fire on three legs. */
export const BRAZIER = variants(FLOOR, `
    <circle cx="15" cy="12" r="11" fill="#ffb04a" opacity="0.15"/>
    <g stroke="#2e3034" stroke-width="1.2"><line x1="9" y1="18" x2="7" y2="27"/><line x1="21" y1="18" x2="23" y2="27"/><line x1="15" y1="19" x2="15" y2="27"/></g>
    <path d="M6 14 L24 14 L21 20 L9 20 Z" fill="#3e4248" stroke="#1e2024" stroke-width="0.6"/>
    <path d="M8 14 Q11 5 15 10 Q18 3 22 14 Z" fill="#f08a24"/>
    <path d="M11 14 Q13 8 15 11 Q17 7 19 14 Z" fill="#ffd34d"/>
`, `<circle cx="10" cy="6" r="0.7" fill="#ffb04a"/>`, `<g fill="#9a958c" opacity="0.5"><circle cx="16" cy="3" r="1.5"/></g>`);

/** A cluster of pale crystal, lit from inside. */
export const GLOW_CRYSTAL = variants('#3a3a4a', `
    <circle cx="15" cy="16" r="12" fill="#8ff0e0" opacity="0.18"/>
    <path d="M9 26 L11 10 L14 26 Z" fill="#8ff0e0" stroke="#3aa090" stroke-width="0.5"/>
    <path d="M13 26 L16 4 L19 26 Z" fill="#b8fff4" stroke="#3aa090" stroke-width="0.5"/>
    <path d="M18 26 L21 13 L23 26 Z" fill="#8ff0e0" stroke="#3aa090" stroke-width="0.5"/>
`, `<path d="M15.5 8 L16 6 L16.5 8 Z" fill="#ffffff"/>`, `<path d="M5 26 L7 19 L8 26 Z" fill="#8ff0e0"/>`);
