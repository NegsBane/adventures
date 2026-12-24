/**
 * Rock, three ways. See `Tile.ts` for the rules.
 *
 * - **common**: bare bedrock, a few darker patches and a hairline fracture.
 * - **uncommon**: the same, broken into lit facets with deeper cracks.
 * - **rare**: a vein of quartz running through it, catching the light.
 *
 * The walls of a cave rather than of anything built, so no courses and no joints: nothing
 * here runs to the edge, which is what lets it tile without a pattern to line up.
 */

import { TileVariants, tileSvg } from './Tile';

const BASE = '#5C5248';

const PATCHES = `
    <g fill="#52493f">
        <polygon points="4,5 11,3.5 13,8 7,10.5 3.5,9"/>
        <polygon points="17,17 25,15.5 26.5,22 20,25 16,22"/>
        <polygon points="5,20 9,19 10.5,24 6,26"/>
    </g>
    <path d="M19 4 L21 7.5 L20 10 L22.5 13" stroke="#473f36" stroke-width="0.7" fill="none"/>
`;

const FACETS = `
    <g fill="#6a5f54">
        <polygon points="11.5,11 17.5,9.5 19,14 13,15.5"/>
        <polygon points="22.5,4 27,5 26,9.5 22,8.5"/>
        <polygon points="3.5,13 8,12.5 8.5,16.5 4,17"/>
    </g>
    <g stroke="#3d362f" stroke-width="0.9" fill="none">
        <path d="M8 26.5 L11.5 22 L15 22.8 L18 19"/>
        <path d="M13 4 L14.5 7.5 L13.5 10"/>
    </g>
`;

const VEIN = `
    <path d="M4 22 Q9 18.5 13 19.5 T21 13 T26.5 8" stroke="#d8d2c4" stroke-width="1.4" fill="none"/>
    <path d="M4 22 Q9 18.5 13 19.5 T21 13 T26.5 8" stroke="#f4f1ea" stroke-width="0.5" fill="none"/>
    <g fill="#ffffff">
        <polygon points="13,17.6 13.6,19.4 13,21.2 12.4,19.4"/>
        <polygon points="21.4,11.4 21.9,13 21.4,14.6 20.9,13"/>
    </g>
`;

export const ROCK: TileVariants = {
    common: tileSvg(BASE, PATCHES),
    uncommon: tileSvg(BASE, `${PATCHES}${FACETS}`),
    rare: tileSvg(BASE, `${PATCHES}${VEIN}`)
};
