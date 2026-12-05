/**
 * A camp on the road: the tent and the fire (`WildernessMaps.buildCamp`).
 *
 * Both stand on trampled earth rather than on the biome's own ground, because a camp is the
 * one patch of the wild somebody has cleared — and a bare brown square under the tent and the
 * fire is what says *people stopped here* at a glance, on grass, sand or snow alike.
 *
 * The fire's flicker is not drawn here: it is the same overlay a hearth's is (`TERRAIN_MOTION`,
 * `.moves-flicker`), laid over this picture and animated on its own.
 *
 * Lit from the top left, with a short shadow down and to the right, like the furnishings.
 */

import { TileVariants, tileSvg } from './Tile';

/** Trampled earth: the cleared ground a camp stands on. */
const EARTH = '#8A7650';

const SCUFFS = `
    <g fill="#7a6644" opacity="0.7">
        <ellipse cx="5" cy="6" rx="2.4" ry="1"/>
        <ellipse cx="24" cy="25" rx="2.8" ry="1.1"/>
        <ellipse cx="25" cy="5" rx="1.6" ry="0.7"/>
    </g>
`;

/* ---- Tent ------------------------------------------------------------------- */

/** An A-frame of canvas seen from the front, the flap tied back on a dark inside. */
const TENT_BODY = `
    <path d="M4.5 25.5 L15 5 L26.5 25.5 Z" fill="#000" opacity="0.2" transform="translate(1.4 1)"/>
    <path d="M4 25 L15 4.5 L26 25 Z" fill="#D8C49A" stroke="#8a7550" stroke-width="0.8" stroke-linejoin="round"/>
    <path d="M15 4.5 L26 25 L15 25 Z" fill="#BFA97C"/>
    <path d="M15 11 L11.4 25 L18.6 25 Z" fill="#3a2e22"/>
    <path d="M15 11 L11.4 25 L9.6 25 Q12.4 18 15 11 Z" fill="#cbb487"/>
    <line x1="15" y1="2.6" x2="15" y2="5.4" stroke="#6b5232" stroke-width="0.9"/>
    <g stroke="#6b5232" stroke-width="0.5">
        <line x1="4" y1="25" x2="2" y2="27.6"/>
        <line x1="26" y1="25" x2="28" y2="27.6"/>
    </g>
`;

const BEDROLL = `
    <rect x="20.6" y="25.4" width="7" height="2.8" rx="1.3" fill="#6e4b8a" stroke="#4a3060" stroke-width="0.4"/>
    <line x1="22.4" y1="25.4" x2="22.4" y2="28.2" stroke="#4a3060" stroke-width="0.4"/>
`;

const PENNANT = `
    <path d="M15 2.6 L19.2 3.8 L15 5" fill="#b03a2e"/>
`;

export const TENT: TileVariants = {
    common: tileSvg(EARTH, `${SCUFFS}${TENT_BODY}`),
    uncommon: tileSvg(EARTH, `${SCUFFS}${TENT_BODY}${BEDROLL}`),
    rare: tileSvg(EARTH, `${SCUFFS}${TENT_BODY}${BEDROLL}${PENNANT}`)
};

/* ---- Campfire --------------------------------------------------------------- */

/** A ring of stones round the ash. */
const STONES = `
    <ellipse cx="15.6" cy="17" rx="10" ry="7.4" fill="#000" opacity="0.18"/>
    <ellipse cx="15" cy="16.4" rx="8.4" ry="6" fill="#4a3b2c"/>
    <g fill="#8d8a84" stroke="#5e5b56" stroke-width="0.5">
        <ellipse cx="7" cy="16" rx="2" ry="1.6"/>
        <ellipse cx="9.4" cy="11.4" rx="1.9" ry="1.5"/>
        <ellipse cx="15" cy="10" rx="2" ry="1.5"/>
        <ellipse cx="20.6" cy="11.4" rx="1.9" ry="1.5"/>
        <ellipse cx="23" cy="16.2" rx="2" ry="1.6"/>
        <ellipse cx="20.4" cy="21.2" rx="2" ry="1.6"/>
        <ellipse cx="15" cy="22.6" rx="2.1" ry="1.6"/>
        <ellipse cx="9.6" cy="21.2" rx="2" ry="1.6"/>
    </g>
`;

/** Two logs crossed in the ash. */
const LOGS = `
    <g stroke-linecap="round">
        <line x1="10.6" y1="19.4" x2="19.6" y2="13.6" stroke="#5a3a1e" stroke-width="2.4"/>
        <line x1="10.4" y1="13.8" x2="19.8" y2="19.2" stroke="#6b4626" stroke-width="2.4"/>
    </g>
    <g fill="#ff7a2a" opacity="0.85">
        <circle cx="13" cy="17.6" r="0.6"/>
        <circle cx="17.4" cy="15.6" r="0.5"/>
        <circle cx="15.8" cy="18.6" r="0.5"/>
    </g>
`;

const FLAME = `
    <ellipse cx="15" cy="15.5" rx="7" ry="5" fill="#ff8a2a" opacity="0.25"/>
    <path d="M15 19.6 Q10.6 16.8 12.8 12.4 Q13.4 15 14.6 14.4 Q13.8 10.6 16 8.6 Q15.8 12 17.8 13.6 Q19 11.8 18.8 10.8 Q21.6 15.6 15 19.6 Z" fill="#f08a24"/>
    <path d="M15 19 Q12.8 17.4 14 15 Q14.6 16.4 15.4 16 Q15.2 14 16.4 12.8 Q16.8 15.2 17.6 16 Q17.8 18.4 15 19 Z" fill="#ffd34d"/>
`;

const SPIT = `
    <g stroke="#3a2e22" stroke-width="0.7" stroke-linecap="round">
        <line x1="6" y1="8" x2="6" y2="17"/>
        <line x1="24" y1="8" x2="24" y2="17"/>
        <line x1="5" y1="8.4" x2="25" y2="8.4"/>
    </g>
    <ellipse cx="15" cy="9.6" rx="2.6" ry="1.4" fill="#8a4a2a" stroke="#5a2e18" stroke-width="0.4"/>
`;

/* ---- A base's first camp: the storage chest and the bedroll ------------------ */

/** A banded wooden chest, the lid shut, seen from the front and a little above. */
const CHEST_BODY = `
    <rect x="6.4" y="11.4" width="19" height="13.4" rx="1.2" fill="#000" opacity="0.2"/>
    <rect x="5" y="10" width="19" height="13.4" rx="1.2" fill="#8A5A2E" stroke="#4e3218" stroke-width="0.8"/>
    <rect x="5" y="10" width="19" height="4.6" rx="1.2" fill="#9c6a38" stroke="#4e3218" stroke-width="0.8"/>
    <g fill="#5e5b56">
        <rect x="8" y="10" width="1.6" height="13.4"/>
        <rect x="19.4" y="10" width="1.6" height="13.4"/>
    </g>
    <rect x="13.2" y="13.4" width="2.6" height="3.2" rx="0.4" fill="#c8a24a" stroke="#6b5232" stroke-width="0.4"/>
`;

/** A bedroll laid out on the ground, the blanket folded back at the head. */
const BEDROLL_BODY = `
    <rect x="9.4" y="5.4" width="12" height="21" rx="2.4" fill="#000" opacity="0.18"/>
    <rect x="8.4" y="4.4" width="12" height="21" rx="2.4" fill="#6e4b8a" stroke="#4a3060" stroke-width="0.6"/>
    <rect x="9.4" y="5.4" width="10" height="5" rx="1.6" fill="#d8c49a"/>
    <line x1="8.4" y1="12.4" x2="20.4" y2="12.4" stroke="#4a3060" stroke-width="0.6"/>
`;

export const STORAGE_CHEST: TileVariants = {
    common: tileSvg(EARTH, `${SCUFFS}${CHEST_BODY}`),
    uncommon: tileSvg(EARTH, `${SCUFFS}${CHEST_BODY}`),
    rare: tileSvg(EARTH, `${SCUFFS}${CHEST_BODY}`)
};

export const BEDROLL_TILE: TileVariants = {
    common: tileSvg(EARTH, `${SCUFFS}${BEDROLL_BODY}`),
    uncommon: tileSvg(EARTH, `${SCUFFS}${BEDROLL_BODY}`),
    rare: tileSvg(EARTH, `${SCUFFS}${BEDROLL_BODY}`)
};

export const CAMPFIRE: TileVariants = {
    common: tileSvg(EARTH, `${STONES}${LOGS}${FLAME}`),
    uncommon: tileSvg(EARTH, `${STONES}${LOGS}${FLAME}`),
    rare: tileSvg(EARTH, `${STONES}${LOGS}${FLAME}${SPIT}`)
};
