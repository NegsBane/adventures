/**
 * What grows and stands outdoors: trees, hedges, flower beds and fences. See `Tile.ts`.
 *
 * - **Tree, flower bed and fence stand on grass**, drawn with the grass's own base and blade
 *   scatter (`Grass.ts`), so a tree in a meadow is in that meadow rather than on a square of
 *   its own. Trees are the cover in forest and grassland encounters as well as the planting in
 *   those towns, and all three stand beside grass far more than anything else.
 * - **The hedge is its own green, edge to edge**, because hedges come in runs and a run should
 *   read as one clipped hedge.
 * - **The fence is a connected tile**: a post in the middle, and two rails toward every side
 *   whose neighbour is fence or wall. It is the reason `ConnectedTile` exists.
 */

import { ConnectedTile, Sides, TileVariants, tileSvg } from './Tile';
import { BLADES, GRASS_BASE, flower } from './Grass';

const onGrass = (body: string): string => tileSvg(GRASS_BASE, `${BLADES}${body}`);

/* ---- Tree ------------------------------------------------------------------ */

/** A canopy from above: a shadow cast down and right, then leaf masses, lit from the top left. */
const canopy = (dark: string, mid: string, light: string): string => `
    <ellipse cx="17" cy="18" rx="11" ry="9.5" fill="#2f4f24" opacity="0.45"/>
    <g fill="${dark}">
        <circle cx="15" cy="15" r="9"/>
        <circle cx="9.5" cy="12.5" r="5"/>
        <circle cx="20.5" cy="11.5" r="5.2"/>
        <circle cx="20" cy="19.5" r="5.4"/>
        <circle cx="10" cy="19.5" r="5"/>
    </g>
    <g fill="${mid}">
        <circle cx="12.5" cy="12" r="4.2"/>
        <circle cx="18" cy="10" r="3.4"/>
        <circle cx="10" cy="17" r="3"/>
        <circle cx="16" cy="16" r="3.6"/>
    </g>
    <g fill="${light}">
        <circle cx="11.6" cy="10.8" r="1.8"/>
        <circle cx="17.2" cy="8.8" r="1.4"/>
        <circle cx="9.2" cy="15.8" r="1.2"/>
    </g>
`;

const OAK = canopy('#35602C', '#43763a', '#5c9149');
const BIRCH = canopy('#4f7a32', '#6a9640', '#9cbf5c');

const APPLES = `
    <g fill="#c0392b" stroke="#7a1f16" stroke-width="0.3">
        <circle cx="13" cy="17.5" r="1.1"/>
        <circle cx="19.5" cy="13" r="1.1"/>
        <circle cx="17" cy="21" r="1"/>
        <circle cx="9" cy="13" r="1"/>
        <circle cx="21.5" cy="18.5" r="1"/>
    </g>
    <g fill="#f2a08a">
        <circle cx="12.7" cy="17.1" r="0.35"/>
        <circle cx="19.2" cy="12.6" r="0.35"/>
    </g>
`;

export const TREE: TileVariants = {
    common: onGrass(OAK),
    uncommon: onGrass(BIRCH),
    rare: onGrass(`${OAK}${APPLES}`)
};

/* ---- Hedge ----------------------------------------------------------------- */

const HEDGE_GREEN = '#4F7A3A';

/** Clipped foliage: leaf clumps in two tones, inside the edges so a run joins without seams. */
const FOLIAGE = `
    <g fill="#3f6630">
        <circle cx="6" cy="7" r="3.4"/>
        <circle cx="15" cy="5.5" r="3"/>
        <circle cx="23.5" cy="8" r="3.4"/>
        <circle cx="9.5" cy="16" r="3.6"/>
        <circle cx="20" cy="17" r="3.4"/>
        <circle cx="5.5" cy="24" r="3"/>
        <circle cx="14.5" cy="24.5" r="3.4"/>
        <circle cx="24" cy="24.5" r="3"/>
    </g>
    <g fill="#64914a">
        <circle cx="5" cy="6" r="1.8"/>
        <circle cx="14" cy="4.6" r="1.6"/>
        <circle cx="22.6" cy="7" r="1.8"/>
        <circle cx="8.6" cy="15" r="2"/>
        <circle cx="19" cy="16" r="1.8"/>
        <circle cx="4.8" cy="23" r="1.6"/>
        <circle cx="13.6" cy="23.6" r="1.8"/>
        <circle cx="23.2" cy="23.6" r="1.6"/>
    </g>
`;

const BLOSSOM = `
    <g fill="#f4f1e8">
        <circle cx="7.5" cy="9" r="0.75"/>
        <circle cx="16.5" cy="7" r="0.7"/>
        <circle cx="11" cy="18" r="0.75"/>
        <circle cx="21.5" cy="19" r="0.7"/>
        <circle cx="16" cy="26" r="0.75"/>
        <circle cx="25" cy="10" r="0.7"/>
    </g>
    <g fill="#f2c94c">
        <circle cx="7.5" cy="9" r="0.3"/>
        <circle cx="11" cy="18" r="0.3"/>
        <circle cx="16" cy="26" r="0.3"/>
    </g>
`;

const NEST = `
    <circle cx="15" cy="15" r="4.6" fill="#7a5a32"/>
    <circle cx="15" cy="15" r="4.6" fill="none" stroke="#a07a46" stroke-width="0.8" stroke-dasharray="1.2 0.8"/>
    <circle cx="15" cy="15" r="2.9" fill="#4f3a20"/>
    <g fill="#9fd0e6" stroke="#5f8a9c" stroke-width="0.3">
        <ellipse cx="14" cy="14.4" rx="1.1" ry="0.8"/>
        <ellipse cx="16.1" cy="14.8" rx="1.1" ry="0.8"/>
        <ellipse cx="15" cy="16.2" rx="1.1" ry="0.8"/>
    </g>
`;

export const HEDGE: TileVariants = {
    common: tileSvg(HEDGE_GREEN, FOLIAGE),
    uncommon: tileSvg(HEDGE_GREEN, `${FOLIAGE}${BLOSSOM}`),
    rare: tileSvg(HEDGE_GREEN, `${FOLIAGE}${NEST}`)
};

/* ---- Flower bed ------------------------------------------------------------ */

/** A bed of turned earth with leaves, inset from the edges with the grass round it. */
const BED = `
    <rect x="3" y="3" width="24" height="24" rx="4" fill="#5c4630"/>
    <rect x="3" y="3" width="24" height="24" rx="4" fill="none" stroke="#4a3826" stroke-width="0.8"/>
    <g fill="#4f7a3a">
        <ellipse cx="8" cy="9" rx="2" ry="1.2"/>
        <ellipse cx="20" cy="8" rx="2" ry="1.2"/>
        <ellipse cx="13" cy="15" rx="2.2" ry="1.3"/>
        <ellipse cx="22" cy="18" rx="2" ry="1.2"/>
        <ellipse cx="8" cy="21" rx="2" ry="1.2"/>
        <ellipse cx="16" cy="23" rx="2" ry="1.2"/>
    </g>
`;

const bedOf = (colours: string[]): string => {
    const spots: Array<[number, number]> = [[8, 7.5], [15, 7], [21.5, 9], [10.5, 13.5], [18, 14],
        [6.5, 19], [13.5, 20], [21, 21.5], [10, 24]];
    return spots.map(([x, y], i) => flower(x, y, colours[i % colours.length])).join('');
};

const WARM = bedOf(['#C75B7A', '#f4f1e8', '#f2c94c']);
const COOL = bedOf(['#6a7fd0', '#a57ad6', '#f4f1e8']);

const BUTTERFLY = `
    <g transform="rotate(-20 17 16)">
        <ellipse cx="15.6" cy="15" rx="2" ry="1.5" fill="#f08a24" stroke="#2b2b2b" stroke-width="0.35"/>
        <ellipse cx="18.4" cy="15" rx="2" ry="1.5" fill="#f08a24" stroke="#2b2b2b" stroke-width="0.35"/>
        <ellipse cx="15.9" cy="17.4" rx="1.4" ry="1.1" fill="#e06a1a" stroke="#2b2b2b" stroke-width="0.35"/>
        <ellipse cx="18.1" cy="17.4" rx="1.4" ry="1.1" fill="#e06a1a" stroke="#2b2b2b" stroke-width="0.35"/>
        <rect x="16.7" y="13.8" width="0.6" height="4.6" rx="0.3" fill="#2b2b2b"/>
    </g>
`;

export const FLOWER_BED: TileVariants = {
    common: onGrass(`${BED}${WARM}`),
    uncommon: onGrass(`${BED}${COOL}`),
    rare: onGrass(`${BED}${WARM}${BUTTERFLY}`)
};

/* ---- Fence ----------------------------------------------------------------- */

const RAIL = '#9c8462';
const RAIL_EDGE = '#5f4c34';

/**
 * Two rails from the middle of the cell to one side. The rails sit at the same place on every
 * side (12.2 and 15.8 across), so a rail leaving one cell meets the rail entering the next.
 */
const rails = (side: keyof Sides, broken = false): string => {
    const along = side === 'east' || side === 'west';
    const from = side === 'east' || side === 'south' ? 15 : 0;
    const shadow = (a: number) => along
        ? `<rect x="${from}" y="${a + 1.2}" width="15" height="1.8" fill="#2f4f24" opacity="0.35"/>`
        : `<rect x="${a + 1.2}" y="${from}" width="1.8" height="15" fill="#2f4f24" opacity="0.35"/>`;
    const rail = (a: number, length = 15) => along
        ? `<rect x="${side === 'west' ? from + 15 - length : from}" y="${a}" width="${length}" height="2" fill="${RAIL}" stroke="${RAIL_EDGE}" stroke-width="0.4"/>`
        : `<rect x="${a}" y="${side === 'north' ? from + 15 - length : from}" width="2" height="${length}" fill="${RAIL}" stroke="${RAIL_EDGE}" stroke-width="0.4"/>`;

    return `${shadow(12.2)}${shadow(15.8)}${rail(12.2)}${broken ? rail(15.8, 5.5) : rail(15.8)}`;
};

/** A rail lying in the grass, fallen from the broken length. */
const FALLEN = `
    <rect x="18" y="22" width="9" height="2" fill="${RAIL}" stroke="${RAIL_EDGE}" stroke-width="0.4" transform="rotate(-24 22.5 22.75)"/>
`;

const POST = `
    <rect x="13.4" y="13.4" width="5.6" height="5.6" fill="#2f4f24" opacity="0.4"/>
    <rect x="12.2" y="12.2" width="5.6" height="5.6" fill="#8B7355" stroke="${RAIL_EDGE}" stroke-width="0.7"/>
    <rect x="12.9" y="12.9" width="4.2" height="1" fill="#a88e6a"/>
`;

const CRACKED_POST = `${POST}<path d="M14 13.2 L15.2 15 L14.4 16.8" stroke="${RAIL_EDGE}" stroke-width="0.5" fill="none"/>`;

/** A small bird on the post, from above. */
const BIRD_ON_POST = `
    <ellipse cx="15.2" cy="15" rx="2.2" ry="1.4" fill="#6b4a32" transform="rotate(-30 15.2 15)"/>
    <circle cx="16.8" cy="13.8" r="1" fill="#7a5a3a"/>
    <polygon points="17.6,13.4 18.6,13.1 17.8,13.9" fill="#d4a017"/>
    <polygon points="13.4,16.4 11.8,17.6 13.9,16.9" fill="#4a3220"/>
    <ellipse cx="15.6" cy="15.6" rx="1" ry="0.6" fill="#c97a4a" transform="rotate(-30 15.6 15.6)"/>
`;

const drawFence = (sides: Sides): TileVariants => {
    const joined = (Object.keys(sides) as Array<keyof Sides>).filter(side => sides[side]);
    const all = joined.map(side => rails(side)).join('');

    // The break goes on the first side that has rails; a post alone gets a crack instead.
    const first = joined[0];
    const broken = first
        ? `${joined.map(side => rails(side, side === first)).join('')}${POST}${FALLEN}`
        : `${CRACKED_POST}`;

    return {
        common: onGrass(`${all}${POST}`),
        uncommon: onGrass(broken),
        rare: onGrass(`${all}${POST}${BIRD_ON_POST}`)
    };
};

export const FENCE: ConnectedTile = {
    joinsTo: ['wall', 'masonry'],
    draw: drawFence
};
