/**
 * Stairs over a rise in the ground (`utils/Relief.ts`), of stone or of timber. Three pictures each,
 * by the rules in `Tile.ts`.
 *
 * Drawn as the stuff they are made of. Which way they climb depends on the ground around them, so the
 * steps themselves are laid over this by whoever knows the heights (`utils/ReliefPictures.ts`);
 * where there is nothing to climb these are a patch of paving and a deck of boards.
 */

import { TileVariants, tileSvg } from './Tile';

const STONE = '#B8AD9A';
const TIMBER = '#A8784A';

const SLABS = `<g stroke="#8f8573" stroke-width="0.9"><line x1="0" y1="15" x2="30" y2="15"/><line x1="15" y1="0" x2="15" y2="30"/></g>`;
const BOARDS = `<g stroke="#7a5430" stroke-width="0.9"><line x1="0" y1="7.5" x2="30" y2="7.5"/><line x1="0" y1="15" x2="30" y2="15"/><line x1="0" y1="22.5" x2="30" y2="22.5"/></g>`;

export const STEPS: TileVariants = {
    common: tileSvg(STONE, SLABS),
    uncommon: tileSvg(STONE, `<rect x="15" y="0" width="15" height="15" fill="#aca18d"/>${SLABS}`),
    rare: tileSvg(STONE, `${SLABS}<path d="M4 4 L7 7 L6 9.5" stroke="#7a6f5c" stroke-width="0.7" fill="none"/>`)
};

export const TIMBER_STEPS: TileVariants = {
    common: tileSvg(TIMBER, BOARDS),
    uncommon: tileSvg(TIMBER, `<rect x="0" y="7.5" width="30" height="7.5" fill="#9c6c40"/>${BOARDS}`),
    rare: tileSvg(TIMBER, `${BOARDS}<circle cx="9" cy="11" r="1.1" fill="#7a5430"/>`)
};
