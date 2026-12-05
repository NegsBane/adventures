/**
 * Rubble, three ways. See `Tile.ts` for the rules.
 *
 * - **common**: grit and a scatter of small stones.
 * - **uncommon**: the same, with two broken blocks lying in it.
 * - **rare**: a broken block and an old bone, half buried.
 *
 * Walkable ground, so it has to stay quiet enough for a token to read on it. The blocks are
 * lit from the top left like everything else in the game, with a shadow to the lower right.
 */

import { TileVariants, tileSvg } from './Tile';

const BASE = '#7A7068';

const GRIT = `
    <g fill="#675e56">
        <ellipse cx="6" cy="7" rx="1.6" ry="1.1"/>
        <ellipse cx="22" cy="5.5" rx="1.2" ry="0.9"/>
        <ellipse cx="13" cy="24" rx="1.5" ry="1"/>
        <ellipse cx="25" cy="20" rx="1.1" ry="0.8"/>
        <ellipse cx="4.5" cy="18" rx="1" ry="0.7"/>
    </g>
    <g fill="#958a80">
        <ellipse cx="16" cy="11" rx="1.3" ry="0.9"/>
        <ellipse cx="9" cy="14.5" rx="0.9" ry="0.7"/>
        <ellipse cx="20" cy="26" rx="1.2" ry="0.8"/>
    </g>
`;

/** A broken block: lit face, shadow, and the break across one corner. */
const block = (x: number, y: number, flip = false): string => {
    const k = flip ? -1 : 1;
    return `
        <polygon points="${x + 1},${y + 1} ${x + 8 * k + 1},${y + 2} ${x + 7 * k + 1},${y + 7} ${x + 1},${y + 6.5}" fill="#4f4740"/>
        <polygon points="${x},${y} ${x + 8 * k},${y + 1} ${x + 7 * k},${y + 6} ${x + 2.5 * k},${y + 6.5} ${x - 0.5 * k},${y + 4}" fill="#968c82" stroke="#5f564e" stroke-width="0.6"/>
        <line x1="${x + 0.5 * k}" y1="${y + 0.6}" x2="${x + 7.5 * k}" y2="${y + 1.5}" stroke="#b0a69b" stroke-width="0.6"/>
    `;
};

const BONE = `
    <g fill="#e6dfcb" stroke="#9c9480" stroke-width="0.5">
        <rect x="14" y="19.2" width="9" height="2" rx="0.8" transform="rotate(-18 18.5 20.2)"/>
        <circle cx="13.6" cy="21.6" r="1.2"/>
        <circle cx="14.3" cy="23.1" r="1.2"/>
        <circle cx="22.6" cy="17.7" r="1.2"/>
        <circle cx="23.3" cy="19.2" r="1.2"/>
    </g>
`;

export const RUBBLE: TileVariants = {
    common: tileSvg(BASE, GRIT),
    uncommon: tileSvg(BASE, `${GRIT}${block(4, 4)}${block(25, 16, true)}`),
    rare: tileSvg(BASE, `${GRIT}${block(5, 5)}${BONE}`)
};
