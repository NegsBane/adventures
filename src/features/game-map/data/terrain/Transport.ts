/**
 * Roads, rails and where a base keeps its vehicles (`bases/utils/Haulage.ts`, `Vehicles.ts`): a
 * dirt road with its ruts (a dirt floor is plain earth), a cart track, a minecart rail and a
 * minecart on one, a winch over a mine shaft, and a stable, a cart shed and a dock. Three
 * pictures each, by the rules in `Tile.ts`.
 *
 * Rails and tracks are drawn running across: a cell does not know which way its neighbours lie.
 */

import { TileVariants, tileSvg } from './Tile';

const variants = (ground: string, body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(ground, body),
    uncommon: tileSvg(ground, `${body}${uncommon}`),
    rare: tileSvg(ground, `${body}${uncommon}${rare}`)
});

const EARTH = '#8A7650';
const SPECK = `<g fill="#7a6644"><circle cx="6" cy="5" r="0.6"/><circle cx="23" cy="26" r="0.6"/></g>`;

/** Tamped earth worn into two ruts by wheels and feet. */
export const DIRT_ROAD = variants(EARTH, `
    ${SPECK}
    <path d="M0 10.5 Q15 9 30 10.5 M0 19.5 Q15 18 30 19.5" stroke="#6c5a38" stroke-width="1.6" fill="none" opacity="0.8"/>
`, `<ellipse cx="14" cy="15" rx="1.6" ry="1" fill="#a0978a" stroke="#6b6154" stroke-width="0.3"/>`,
`<path d="M20 14 q1 -2 2 0" stroke="#5f7a3a" stroke-width="0.7" fill="none"/>`);

/** Gravel between two lines of timber kerbs, for wheels. */
export const CART_TRACK = variants('#9A958C', `
    <g fill="#85807a"><circle cx="5" cy="15" r="0.7"/><circle cx="14" cy="13" r="0.6"/><circle cx="24" cy="16" r="0.7"/><circle cx="10" cy="17" r="0.5"/></g>
    <rect x="0" y="7" width="30" height="3" fill="#8a6038" stroke="#5e3f22" stroke-width="0.5"/>
    <rect x="0" y="20" width="30" height="3" fill="#8a6038" stroke="#5e3f22" stroke-width="0.5"/>
`, `<line x1="12" y1="7" x2="12" y2="10" stroke="#5e3f22" stroke-width="0.5"/>`,
`<circle cx="20" cy="14" r="1" fill="#6f6a62"/>`);

const SLEEPERS = `
    <g fill="#6e4a2a" stroke="#4a2f18" stroke-width="0.5">
        <rect x="2" y="6" width="4" height="18"/><rect x="13" y="6" width="4" height="18"/><rect x="24" y="6" width="4" height="18"/>
    </g>
    <g stroke="#5b5f66" stroke-width="1.6"><line x1="0" y1="10" x2="30" y2="10"/><line x1="0" y1="20" x2="30" y2="20"/></g>
    <g stroke="#a9aeb6" stroke-width="0.5"><line x1="0" y1="9.5" x2="30" y2="9.5"/><line x1="0" y1="19.5" x2="30" y2="19.5"/></g>
`;
const BALLAST = '#6b655c';

/** Iron rails on timber sleepers, on a bed of broken stone. */
export const RAIL = variants(BALLAST, SLEEPERS,
    `<circle cx="9" cy="15" r="0.7" fill="#857e74"/>`,
    `<circle cx="21" cy="26" r="0.8" fill="#857e74"/>`);

/** An iron-banded tub on four wheels, standing on the rails. */
export const MINECART = variants(BALLAST, `
    ${SLEEPERS}
    <path d="M6 9 H24 L22 20 H8 Z" fill="#7a5a3a" stroke="#3e2a16" stroke-width="0.7"/>
    <g stroke="#4f545b" stroke-width="1"><line x1="6.5" y1="12" x2="23.5" y2="12"/><line x1="7.5" y1="17" x2="22.5" y2="17"/></g>
    <g fill="#3a3d42"><circle cx="10" cy="21" r="2"/><circle cx="20" cy="21" r="2"/></g>
`, `<g fill="#6d6e70"><circle cx="12" cy="8.5" r="1.4"/><circle cx="16" cy="8" r="1.6"/><circle cx="19" cy="8.6" r="1.2"/></g>`,
`<circle cx="14.5" cy="7.6" r="0.8" fill="#c9a43a"/>`);

/** A timber frame over the shaft, a drum of rope and a crank. */
export const WINCH = variants('#5a5047', `
    <rect x="9" y="12" width="12" height="12" fill="#1f1a16" stroke="#3a2e22" stroke-width="0.6"/>
    <path d="M6 26 L10 5 M24 26 L20 5 M8 5 H22" stroke="#7a5430" stroke-width="2" fill="none"/>
    <rect x="11" y="4" width="8" height="4" rx="1.5" fill="#a07c4c" stroke="#5e3f22" stroke-width="0.5"/>
    <line x1="15" y1="8" x2="15" y2="20" stroke="#c8b07a" stroke-width="0.7"/>
    <path d="M19 6 h4 v3" stroke="#4f545b" stroke-width="1" fill="none"/>
`, `<rect x="13.5" y="19" width="3" height="2" fill="#6e4a2a"/>`,
`<g stroke="#c8b07a" stroke-width="0.4" fill="none"><path d="M12 5 v2 M14 5 v2 M16 5 v2 M18 5 v2"/></g>`);

/** A stall of planks under a roof of thatch, hay at its door. */
export const STABLE = variants(EARTH, `
    <path d="M3 13 L15 4 L27 13 Z" fill="#c9a85a" stroke="#8a6d2e" stroke-width="0.6"/>
    <rect x="5" y="13" width="20" height="13" fill="#9a6a3c" stroke="#5e3f22" stroke-width="0.6"/>
    <rect x="11" y="16" width="8" height="10" fill="#4a2f18"/>
    <path d="M11 16 L19 26 M19 16 L11 26" stroke="#7a5430" stroke-width="0.8"/>
`, `<ellipse cx="23" cy="27" rx="3" ry="1.2" fill="#d8bf6a"/>`,
`<path d="M8 19 q1 -2 2 0" stroke="#e8d9a8" stroke-width="0.6" fill="none"/>`);

/** An open-fronted shed of planks, a wheel leaning at its side. */
export const CART_SHED = variants(EARTH, `
    <path d="M3 10 H27 L25 6 H5 Z" fill="#7a5430" stroke="#4a2f18" stroke-width="0.6"/>
    <rect x="4" y="10" width="2.5" height="16" fill="#8a6038"/><rect x="23.5" y="10" width="2.5" height="16" fill="#8a6038"/>
    <rect x="6.5" y="10" width="17" height="16" fill="#3e2a16" opacity="0.65"/>
`, `<circle cx="26" cy="22" r="3" fill="none" stroke="#6e4a2a" stroke-width="1"/>`,
`<line x1="26" y1="19" x2="26" y2="25" stroke="#6e4a2a" stroke-width="0.6"/>`);

/** A planked landing stage on posts, a mooring ring and a coil of rope. */
export const DOCK = variants('#3f6f8f', `
    <g stroke="#9fc3d8" stroke-width="0.5" fill="none" opacity="0.7"><path d="M2 5 q3 -1.5 6 0 M20 27 q3 -1.5 6 0"/></g>
    <rect x="3" y="8" width="24" height="14" fill="#a8784a" stroke="#6b4626" stroke-width="0.7"/>
    <g stroke="#7a5430" stroke-width="0.6"><line x1="3" y1="12.5" x2="27" y2="12.5"/><line x1="3" y1="17" x2="27" y2="17"/></g>
    <g fill="#5e3f22"><circle cx="4.5" cy="23" r="1.4"/><circle cx="25.5" cy="23" r="1.4"/></g>
`, `<circle cx="22" cy="10.5" r="1.3" fill="none" stroke="#4f545b" stroke-width="0.6"/>`,
`<circle cx="8" cy="19.5" r="2" fill="none" stroke="#c8b07a" stroke-width="0.8"/>`);

/** Planks across a river on timber rails, the water showing at either side. */
export const BRIDGE = variants('#3f6f8f', `
    <g stroke="#9fc3d8" stroke-width="0.5" fill="none" opacity="0.7"><path d="M3 3 q3 -1.5 6 0 M21 27 q3 -1.5 6 0"/></g>
    <rect x="0" y="6" width="30" height="18" fill="#a8784a"/>
    <g stroke="#6b4626" stroke-width="0.6"><line x1="5" y1="6" x2="5" y2="24"/><line x1="10" y1="6" x2="10" y2="24"/><line x1="15" y1="6" x2="15" y2="24"/><line x1="20" y1="6" x2="20" y2="24"/><line x1="25" y1="6" x2="25" y2="24"/></g>
    <rect x="0" y="5" width="30" height="2" fill="#7a5430"/><rect x="0" y="23" width="30" height="2" fill="#7a5430"/>
`, `<circle cx="12" cy="15" r="0.6" fill="#5e3f22"/>`, `<path d="M22 12 l2 1" stroke="#c9a06a" stroke-width="0.6"/>`);

/** Boards on piles, running out over the sea: a port for ships. */
export const PIER = variants('#2f5f80', `
    <g stroke="#8fb5cc" stroke-width="0.5" fill="none" opacity="0.7"><path d="M1 4 q3 -1.5 6 0 M23 26 q3 -1.5 6 0"/></g>
    <rect x="7" y="0" width="16" height="30" fill="#9a6e44"/>
    <g stroke="#6b4626" stroke-width="0.6"><line x1="7" y1="5" x2="23" y2="5"/><line x1="7" y1="10" x2="23" y2="10"/><line x1="7" y1="15" x2="23" y2="15"/><line x1="7" y1="20" x2="23" y2="20"/><line x1="7" y1="25" x2="23" y2="25"/></g>
    <g fill="#4a2f18"><circle cx="6" cy="8" r="1.4"/><circle cx="24" cy="8" r="1.4"/><circle cx="6" cy="22" r="1.4"/><circle cx="24" cy="22" r="1.4"/></g>
`, `<circle cx="19" cy="12.5" r="1.2" fill="none" stroke="#4f545b" stroke-width="0.5"/>`,
`<circle cx="11" cy="22.5" r="1.8" fill="none" stroke="#c8b07a" stroke-width="0.7"/>`);
