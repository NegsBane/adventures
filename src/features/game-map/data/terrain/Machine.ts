/**
 * Heavy gear, three ways. See `Tile.ts` for the rules.
 *
 * - **common**: one great cog on an iron bed plate.
 * - **uncommon**: a large cog driving a small one.
 * - **rare**: the same pair, and a pressure gauge with its needle in the red.
 *
 * The base is the machine's own iron rather than the floor under it: heavy gear comes in
 * blocks of cells, and a shared plate is what makes a block of them read as one machine
 * rather than as a row of separate cogs on the floor.
 */

import { TileVariants, tileSvg } from './Tile';

const PLATE = '#5A5A66';

/** Rivets at the plate's corners, inset so they never sit on a seam. */
const RIVETS = `
    <g fill="#777784">
        <circle cx="2.6" cy="2.6" r="0.9"/>
        <circle cx="27.4" cy="2.6" r="0.9"/>
        <circle cx="2.6" cy="27.4" r="0.9"/>
        <circle cx="27.4" cy="27.4" r="0.9"/>
    </g>
`;

/**
 * A cog as one polygon: `teeth` square teeth between `inner` and `outer`. Each tooth is four
 * points, two at the tip and two at the root, so the teeth are flat-topped like cast gearing.
 */
const cog = (cx: number, cy: number, outer: number, inner: number, teeth: number, turn = 0): string => {
    const steps = teeth * 4;
    const points = Array.from({ length: steps }, (_, i) => {
        const angle = turn + (i / steps) * Math.PI * 2;
        const r = i % 4 < 2 ? outer : inner;
        return `${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`;
    }).join(' ');

    return `
        <polygon points="${points}" fill="#8e8e9a" stroke="#34343c" stroke-width="0.7"/>
        <circle cx="${cx}" cy="${cy}" r="${(inner * 0.55).toFixed(2)}" fill="#6c6c78" stroke="#34343c" stroke-width="0.6"/>
        <circle cx="${cx}" cy="${cy}" r="${(inner * 0.22).toFixed(2)}" fill="#c4c4ce"/>
    `;
};

const GAUGE = `
    <circle cx="23.5" cy="7" r="3.6" fill="#3b3b44"/>
    <circle cx="23.5" cy="7" r="2.8" fill="#efe9d8"/>
    <path d="M21.2 7 A2.3 2.3 0 0 1 25.8 7" stroke="#c0392b" stroke-width="0.7" fill="none"/>
    <line x1="23.5" y1="7" x2="25.3" y2="5.6" stroke="#9c2b2b" stroke-width="0.6"/>
    <circle cx="23.5" cy="7" r="0.5" fill="#3b3b44"/>
`;

export const MACHINE: TileVariants = {
    common: tileSvg(PLATE, `${RIVETS}${cog(15, 15, 10, 7.6, 10)}`),
    uncommon: tileSvg(PLATE, `${RIVETS}${cog(12.5, 12.5, 8.6, 6.6, 9)}${cog(22, 22, 5.2, 3.8, 7, 0.22)}`),
    rare: tileSvg(PLATE, `${RIVETS}${cog(12, 15.5, 8.6, 6.6, 9)}${cog(22, 23, 5.2, 3.8, 7, 0.22)}${GAUGE}`)
};
