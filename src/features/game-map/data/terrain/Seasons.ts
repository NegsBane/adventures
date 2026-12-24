/**
 * The seasons' looks for a base's surface (`utils/TerrainPictures.setSeasonLook`): grass, trees
 * and hedges under snow, in autumn's colours, and in spring's. Each is drawn in the plain
 * picture's shape, so a tile changes its coat and not its place. Three pictures each, by the
 * rules in `Tile.ts`.
 */

import { TileVariants, tileSvg } from './Tile';

const variants = (ground: string, body: string, uncommon: string, rare: string): TileVariants => ({
    common: tileSvg(ground, body),
    uncommon: tileSvg(ground, `${body}${uncommon}`),
    rare: tileSvg(ground, `${body}${uncommon}${rare}`)
});

/* ---- Winter ----------------------------------------------------------------- */

const SNOW = '#E8ECF0';
const SNOW_SHADE = '#C9D2DC';
const BARE = '#6B4423';

/** A bare oak with snow along its boughs, on snow. */
export const SNOW_TREE = variants(SNOW, `
    <circle cx="15" cy="27" r="6" fill="${SNOW_SHADE}"/>
    <path d="M15 27 V13 M15 18 L9 11 M15 16 L21 9 M15 14 L11 7 M15 13 L19 6 M9 11 L6 8 M21 9 L24 6" stroke="${BARE}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
    <path d="M9 11 L6 8 M21 9 L24 6 M11 7 L9 5 M19 6 L21 3" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.9"/>
`, `<circle cx="7" cy="22" r="0.7" fill="#9AA3AD"/>`, `<circle cx="22" cy="12" r="1.2" fill="#B5304A"/>`);

/** A hedge under a cap of snow, inside the edges so a run joins. */
export const SNOW_HEDGE = variants('#5E7A58', `
    <g fill="#3f6630">
        <circle cx="6" cy="9" r="3.4"/><circle cx="15" cy="7.5" r="3"/><circle cx="23.5" cy="10" r="3.4"/>
        <circle cx="9.5" cy="18" r="3.6"/><circle cx="20" cy="19" r="3.4"/><circle cx="5.5" cy="25" r="3"/><circle cx="14.5" cy="25.5" r="3.4"/>
    </g>
    <g fill="${SNOW}">
        <ellipse cx="6" cy="6.5" rx="3.6" ry="1.6"/><ellipse cx="15" cy="5" rx="3.2" ry="1.5"/><ellipse cx="23.5" cy="7.5" rx="3.6" ry="1.6"/>
        <ellipse cx="9.5" cy="15.5" rx="3.8" ry="1.6"/><ellipse cx="20" cy="16.5" rx="3.6" ry="1.6"/>
    </g>
`, `<circle cx="26" cy="24" r="0.8" fill="${SNOW}"/>`, `<circle cx="12" cy="12" r="0.9" fill="#B5304A"/>`);

/* ---- Autumn ----------------------------------------------------------------- */

const AUTUMN_GROUND = '#8A7A3E';
const LEAVES = `<g fill="#C8702A"><ellipse cx="5" cy="22" rx="1.4" ry="0.8"/><ellipse cx="24" cy="8" rx="1.4" ry="0.8"/><ellipse cx="9" cy="6" rx="1.2" ry="0.7"/></g>`;

/** Grass gone to straw, with fallen leaves. */
export const AUTUMN_GRASS = variants(AUTUMN_GROUND, `
    <g stroke="#A89248" stroke-width="0.9" stroke-linecap="round" fill="none">
        <path d="M6 20 q1 -4 0 -7 M12 24 q1 -3 0 -6 M19 15 q1 -4 0 -7 M24 25 q1 -3 0 -6"/>
    </g>
`, LEAVES, `<ellipse cx="16" cy="16" rx="1.4" ry="0.8" fill="#A83A2A"/>`);

/** An oak in autumn's colours, on straw-coloured grass, leaves falling. */
export const AUTUMN_TREE = variants(AUTUMN_GROUND, `
    <ellipse cx="15" cy="27" rx="7" ry="2" fill="#6E6030"/>
    <rect x="13.6" y="17" width="2.8" height="10" fill="${BARE}"/>
    <circle cx="15" cy="12" r="8" fill="#C8702A"/>
    <circle cx="11" cy="10" r="4.5" fill="#E09A3A"/><circle cx="19" cy="14" r="4" fill="#A8482A"/>
`, LEAVES, `<circle cx="9" cy="25" r="1" fill="#A83A2A"/>`);

/** A hedge turned to reds and golds. */
export const AUTUMN_HEDGE = variants('#9A6A2A', `
    <g fill="#B8502A">
        <circle cx="6" cy="7" r="3.4"/><circle cx="15" cy="5.5" r="3"/><circle cx="23.5" cy="8" r="3.4"/>
        <circle cx="9.5" cy="16" r="3.6"/><circle cx="20" cy="17" r="3.4"/><circle cx="5.5" cy="24" r="3"/><circle cx="14.5" cy="24.5" r="3.4"/>
    </g>
    <g fill="#E09A3A"><circle cx="12" cy="11" r="1.6"/><circle cx="24" cy="20" r="1.6"/><circle cx="18" cy="26" r="1.4"/></g>
`, `<circle cx="26" cy="26" r="1" fill="#C8702A"/>`, `<circle cx="8" cy="12" r="1" fill="#A83A2A"/>`);

/* ---- Spring ----------------------------------------------------------------- */

const SPRING_GREEN = '#6FA852';
const BLOSSOMS = `<g><circle cx="7" cy="8" r="1.3" fill="#F2B8C8"/><circle cx="22" cy="21" r="1.3" fill="#FFFFFF"/><circle cx="12" cy="23" r="1.2" fill="#F2E26A"/></g>`;

/** Fresh grass with the first flowers. */
export const SPRING_GRASS = variants(SPRING_GREEN, `
    <g stroke="#4E8A3A" stroke-width="0.9" stroke-linecap="round" fill="none">
        <path d="M6 20 q1 -4 0 -7 M12 24 q1 -3 0 -6 M19 15 q1 -4 0 -7 M24 25 q1 -3 0 -6"/>
    </g>
`, BLOSSOMS, `<circle cx="17" cy="9" r="1.3" fill="#B7A2E0"/>`);

/** A flower bed in full blossom. */
export const SPRING_FLOWERS = variants(SPRING_GREEN, `
    <rect x="3" y="3" width="24" height="24" rx="4" fill="#5c4630"/>
    ${[[8, 9], [15, 7], [22, 10], [10, 17], [19, 18], [7, 24], [15, 24], [23, 23]].map(([x, y], i) =>
        `<circle cx="${x}" cy="${y}" r="2.2" fill="${['#F2B8C8', '#F2E26A', '#FFFFFF', '#E07A8A', '#B7A2E0', '#F2E26A', '#F2B8C8', '#FFFFFF'][i]}"/><circle cx="${x}" cy="${y}" r="0.7" fill="#E09A3A"/>`).join('')}
`, `<circle cx="27" cy="15" r="1.1" fill="#F2B8C8"/>`, `<path d="M4 15 q1 -3 2 0" stroke="#4E8A3A" stroke-width="0.7" fill="none"/>`);
