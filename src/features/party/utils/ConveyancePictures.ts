/**
 * A picture for each way of travelling: the horses, the mules and the two hulls.
 *
 * They were `⛵` and `🐎`, which is two emoji for four things. A party that bought mules saw a
 * racehorse, and the fishing boat and the cog drew the same yacht. And an emoji is drawn
 * by the operating system, so it looked different on every machine and did not match the
 * hand-drawn portraits around it.
 *
 * Drawn on the same 30×30 grid as the avatars (`character-builder/data/Avatars.ts`), with
 * no background of their own: they sit on a map tile, a party card and a shop row, and each
 * of those already has one.
 */

import { ConveyanceKind } from '../types/Conveyance';

const svg = (body: string): string =>
    `<svg viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

const HORSE = svg(`
    <path d="M6 14 Q1 17 3 25" stroke="#2e1c0e" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <rect x="7" y="19" width="2.4" height="8" fill="#5c3a1e"/>
    <rect x="10.5" y="19" width="2.4" height="8" fill="#6e4524"/>
    <rect x="18" y="19" width="2.4" height="8" fill="#5c3a1e"/>
    <rect x="21.2" y="19" width="2.4" height="8" fill="#6e4524"/>
    <ellipse cx="14.5" cy="16.5" rx="9" ry="5" fill="#8b5a2b"/>
    <polygon points="19,15 22,6.5 27.5,8 27,11.5 23.5,12 22.5,18" fill="#8b5a2b"/>
    <polygon points="22,6.5 22.4,3.5 24.2,6.8" fill="#8b5a2b"/>
    <polygon points="19,15 21.3,6.8 22.6,6.6 20.6,15.5" fill="#2e1c0e"/>
    <circle cx="24.3" cy="8.6" r="0.8" fill="#111"/>
    <rect x="11" y="11" width="7" height="3" rx="1" fill="#9c2b2b"/>
    <rect x="13.6" y="14" width="1.4" height="4" fill="#3b2412"/>
`);

const MULE = svg(`
    <path d="M6 15 Q3 18 4 23" stroke="#3a332b" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <rect x="7" y="19" width="2.2" height="8" fill="#5f574d"/>
    <rect x="10.4" y="19" width="2.2" height="8" fill="#6f665b"/>
    <rect x="18" y="19" width="2.2" height="8" fill="#5f574d"/>
    <rect x="21" y="19" width="2.2" height="8" fill="#6f665b"/>
    <ellipse cx="14.5" cy="17" rx="8.5" ry="4.6" fill="#8a7f71"/>
    <polygon points="19.5,15.5 22,8.5 27.5,10 27,13.5 23.5,14 22.5,18.5" fill="#8a7f71"/>
    <polygon points="21.6,8.8 20.6,2.5 23,8.4" fill="#8a7f71"/>
    <polygon points="23,8.6 23.6,2.5 24.6,9" fill="#7a7064"/>
    <circle cx="24.2" cy="10.6" r="0.8" fill="#111"/>
    <rect x="8.5" y="9.5" width="5" height="6" rx="1" fill="#b08a4e" stroke="#6b5230" stroke-width="0.8"/>
    <rect x="14" y="9" width="5" height="6.5" rx="1" fill="#c49c5c" stroke="#6b5230" stroke-width="0.8"/>
    <rect x="8" y="12" width="11.5" height="1" fill="#6b5230"/>
`);

const FISHING_BOAT = svg(`
    <path d="M2 24 Q6 22 10 24 T18 24 T26 24 T30 24" stroke="#3d7fb8" stroke-width="1.6" fill="none"/>
    <path d="M4 17 L26 17 L22.5 23 L7.5 23 Z" fill="#6b4423" stroke="#3b2412" stroke-width="0.8"/>
    <rect x="5" y="17" width="20" height="1.4" fill="#8b5a2b"/>
    <line x1="9" y1="13" x2="20" y2="22" stroke="#c8a165" stroke-width="1.3"/>
    <rect x="13" y="9" width="1.3" height="8" fill="#5c3a1e"/>
    <path d="M14.3 9.5 L20 15.5 L14.3 15.5 Z" fill="#d9cfb4" stroke="#8a7d5f" stroke-width="0.6"/>
`);

const COASTAL_COG = svg(`
    <path d="M1 26 Q5 24 9 26 T17 26 T25 26 T30 26" stroke="#3d7fb8" stroke-width="1.6" fill="none"/>
    <path d="M3 18 L27 18 L24 25 L6 25 Z" fill="#5c3a1e" stroke="#2e1c0e" stroke-width="0.8"/>
    <rect x="3" y="15.5" width="5" height="2.5" fill="#6b4423" stroke="#2e1c0e" stroke-width="0.6"/>
    <rect x="22" y="15.5" width="5" height="2.5" fill="#6b4423" stroke="#2e1c0e" stroke-width="0.6"/>
    <rect x="4" y="21" width="22" height="1" fill="#3b2412"/>
    <rect x="14.3" y="2.5" width="1.4" height="15.5" fill="#3b2412"/>
    <rect x="8" y="4.5" width="14" height="10" fill="#efe6cc" stroke="#8a7d5f" stroke-width="0.6"/>
    <rect x="8" y="8" width="14" height="2.6" fill="#9c2b2b"/>
    <polygon points="15.7,2.5 20,3.6 15.7,4.7" fill="#9c2b2b"/>
`);

/* Long and low: a ram at the bow, a square sail, and a row of oars into the water. */
const UNIREME = svg(`
    <path d="M1 26 Q5 24 9 26 T17 26 T25 26 T30 26" stroke="#3d7fb8" stroke-width="1.6" fill="none"/>
    <path d="M6 20 L9 26 M10 20 L13 26 M14 20 L17 26 M18 20 L21 26 M22 20 L25 26" stroke="#c8a165" stroke-width="0.9"/>
    <path d="M3 17 L26 17 Q28.5 14 28 11 Q29.5 15 27 21 L6 21 Z" fill="#6b4423" stroke="#3b2412" stroke-width="0.8"/>
    <polygon points="0.5,19.5 4,18 4,20.6" fill="#b08d3c" stroke="#6b5230" stroke-width="0.5"/>
    <circle cx="6" cy="18.6" r="0.8" fill="#efe6cc"/>
    <rect x="14.3" y="3" width="1.3" height="14" fill="#3b2412"/>
    <rect x="9" y="4" width="12" height="9" fill="#efe6cc" stroke="#8a7d5f" stroke-width="0.6"/>
    <rect x="9" y="7.3" width="12" height="2.4" fill="#2f5d8a"/>
`);

/* Taller and black-hulled: two rows of oars, a red-striped sail and a raised stern. */
const BIREME = svg(`
    <path d="M1 27 Q5 25 9 27 T17 27 T25 27 T30 27" stroke="#3d7fb8" stroke-width="1.6" fill="none"/>
    <path d="M6 21 L8.5 27 M10 21 L12.5 27 M14 21 L16.5 27 M18 21 L20.5 27 M22 21 L24.5 27" stroke="#c8a165" stroke-width="0.9"/>
    <path d="M8 19.5 L10 24 M12 19.5 L14 24 M16 19.5 L18 24 M20 19.5 L22 24" stroke="#a8844c" stroke-width="0.8"/>
    <path d="M3 16 L25 16 Q28 13 27.5 9 Q29.5 14 27 22 L6 22 Z" fill="#2e2620" stroke="#120e0b" stroke-width="0.8"/>
    <rect x="4" y="18.4" width="22" height="0.9" fill="#b08d3c"/>
    <polygon points="0.4,20 4,18.4 4,21.4" fill="#b08d3c" stroke="#6b5230" stroke-width="0.5"/>
    <circle cx="6" cy="17.6" r="0.8" fill="#efe6cc"/>
    <rect x="14.3" y="1.5" width="1.3" height="14.5" fill="#3b2412"/>
    <rect x="8.5" y="2.5" width="13" height="9.5" fill="#efe6cc" stroke="#8a7d5f" stroke-width="0.6"/>
    <rect x="8.5" y="5.4" width="13" height="1.4" fill="#9c2b2b"/>
    <rect x="8.5" y="8.2" width="13" height="1.4" fill="#9c2b2b"/>
`);

/* Two wheels, two shafts, and a load roped down under a cloth. */
const HAND_CART = svg(`
    <line x1="3" y1="21" x2="10" y2="17" stroke="#5c3a1e" stroke-width="1.4"/>
    <rect x="9" y="13" width="17" height="6" fill="#8b5a2b" stroke="#3b2412" stroke-width="0.8"/>
    <path d="M10 13 Q17 6 25 13 Z" fill="#c8b07a" stroke="#7a6a44" stroke-width="0.7"/>
    <circle cx="17.5" cy="22" r="5" fill="none" stroke="#3b2412" stroke-width="1.6"/>
    <line x1="17.5" y1="17" x2="17.5" y2="27" stroke="#3b2412" stroke-width="0.8"/>
    <line x1="12.5" y1="22" x2="22.5" y2="22" stroke="#3b2412" stroke-width="0.8"/>
`);

/* Four wheels under a hooped hide cover. */
const COVERED_WAGON = svg(`
    <path d="M5 17 L5 11 Q15 2 25 11 L25 17 Z" fill="#efe6cc" stroke="#8a7d5f" stroke-width="0.8"/>
    <path d="M10 16 L10 8 M15 16 L15 6 M20 16 L20 8" stroke="#cbbf9c" stroke-width="0.7"/>
    <rect x="3" y="16.5" width="24" height="4" fill="#8b5a2b" stroke="#3b2412" stroke-width="0.8"/>
    <circle cx="8" cy="24" r="3.5" fill="none" stroke="#3b2412" stroke-width="1.4"/>
    <circle cx="22" cy="24" r="3.5" fill="none" stroke="#3b2412" stroke-width="1.4"/>
    <line x1="27" y1="19" x2="30" y2="21" stroke="#5c3a1e" stroke-width="1.2"/>
`);

/* Planks, two benches and a pair of crossed oars. */
const ROWBOAT = svg(`
    <path d="M2 25 Q6 23 10 25 T18 25 T26 25 T30 25" stroke="#3d7fb8" stroke-width="1.6" fill="none"/>
    <path d="M4 14.5 Q7 17 10 17.2 L24.5 17.2 L27 16 L25 23.5 L9 23.5 Q5 20.5 4 14.5 Z" fill="#7a5232" stroke="#3b2412" stroke-width="0.8"/>
    <path d="M4 14.5 Q7 17 10 17.2 L24.5 17.2 L27 16" stroke="#2f6a8a" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M8 20.2 L25.6 20.2" stroke="#4e3018" stroke-width="0.6"/>
    <path d="M10 9 L20.6 24.6 M20 9 L9.8 24.6" stroke="#c8a165" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M19.4 22.8 L21.4 25.8 M11 22.8 L9 25.8" stroke="#c8a165" stroke-width="2.4" stroke-linecap="round"/>
`);

/* Bark sewn over ribs, turned up at both ends, and a paddle. */
const CANOE = svg(`
    <path d="M2 25 Q6 23 10 25 T18 25 T26 25 T30 25" stroke="#3d7fb8" stroke-width="1.6" fill="none"/>
    <path d="M1.6 13 Q4 17 8.5 17.6 L21.5 17.6 Q26 17 28.4 13 Q28.8 20.6 24.4 23.6 L5.6 23.6 Q1.2 20.6 1.6 13 Z" fill="#dcd3bd" stroke="#5c3a1e" stroke-width="0.8"/>
    <path d="M9.6 17.8 L8.8 23.4 M15 17.8 L15 23.4 M20.4 17.8 L21.2 23.4" stroke="#4e3018" stroke-width="0.8"/>
    <path d="M1.6 13 Q4 17 8.5 17.6 L21.5 17.6 Q26 17 28.4 13" stroke="#8b5a2b" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <path d="M20 6 L12.4 19.4" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M12.6 19 L10.6 22.6" stroke="#8b5a2b" stroke-width="2.6" stroke-linecap="round"/>
`);

const BY_ID: Record<string, string> = {
    hand_cart: HAND_CART,
    covered_wagon: COVERED_WAGON,
    riding_horse: HORSE,
    pack_mules: MULE,
    fishing_boat: FISHING_BOAT,
    coastal_cog: COASTAL_COG,
    unireme: UNIREME,
    bireme: BIREME,
    rowboat: ROWBOAT,
    canoe: CANOE
};

/**
 * The picture for a conveyance, by id.
 *
 * An id this file has not heard of, which is any conveyance added to the catalogue later,
 * gets the picture for its kind rather than nothing.
 */
export const conveyancePicture = (id: string, kind: ConveyanceKind): string =>
    BY_ID[id] ?? (kind === 'boat' ? FISHING_BOAT : kind === 'cart' ? HAND_CART : HORSE);
