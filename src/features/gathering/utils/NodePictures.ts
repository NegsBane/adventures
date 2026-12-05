/**
 * A picture for each kind of node on the overland map.
 *
 * Asked for: every kind its own image, so a player can tell a copper seam from an iron one
 * at a glance and walk to the one they want. Drawn on the same 30×30 grid as the settlement
 * pictures (`game-map/utils/LocationPictures.ts`) but with no badge round them, so a node never
 * reads as a place to enter — it sits on the ground, with a shadow under it.
 *
 * Rock is told apart by the colour of what is in it: orange flecks for copper, rust for iron,
 * bright white for silver.
 */

const svg = (body: string): string =>
    `<svg viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

const ROCK = (flecks: string): string => svg(`
    <path d="M3 25 L6 14 L12 8 L19 9 L25 14 L27 25 Z" fill="#7d7770" stroke="#3a3632" stroke-width="1"/>
    <path d="M12 8 L14 15 L6 14 M14 15 L22 18 L25 14 M14 15 L13 25" fill="none" stroke="#5a554f" stroke-width="0.8"/>
    ${flecks}
`);

const fleck = (colour: string, spots: Array<[number, number, number]>): string =>
    spots.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${colour}" stroke="#2b2622" stroke-width="0.4"/>`).join('');

const PICTURES: Record<string, string> = {
    copper_deposit: ROCK(fleck('#e07b39', [[10, 18, 1.8], [18, 13, 1.5], [20, 21, 2], [15, 22, 1.2]])),
    iron_deposit: ROCK(fleck('#9e3b2a', [[10, 18, 1.8], [18, 13, 1.5], [20, 21, 2], [15, 22, 1.2]])),
    silver_vein: ROCK(`<path d="M7 20 Q12 16 15 18 Q19 20 24 15" fill="none" stroke="#f4f7fb" stroke-width="1.6"/>`
        + fleck('#ffffff', [[17, 12, 1], [11, 22, 0.9]])),
    stone_outcrop: svg(`
        <rect x="4" y="15" width="10" height="10" fill="#9a958c" stroke="#4a4640" stroke-width="1"/>
        <rect x="12" y="10" width="12" height="15" fill="#b3aea4" stroke="#4a4640" stroke-width="1"/>
        <rect x="20" y="18" width="7" height="7" fill="#8f8a81" stroke="#4a4640" stroke-width="1"/>`),
    clay_bank: svg(`
        <path d="M2 24 Q8 14 16 15 Q24 16 28 24 Z" fill="#b0653a" stroke="#5c2f16" stroke-width="1"/>
        <path d="M2 25 L28 25" stroke="#4a7fb0" stroke-width="2.5"/>
        <path d="M9 19 Q13 17 17 18.5" fill="none" stroke="#d48a5c" stroke-width="1"/>`),

    cattle: svg(`
        <ellipse cx="14" cy="17" rx="9" ry="5.5" fill="#f2efe8" stroke="#3a2a1e" stroke-width="1"/>
        <ellipse cx="11" cy="16" rx="3" ry="2" fill="#3a2a1e"/>
        <rect x="7" y="21" width="2" height="5" fill="#3a2a1e"/><rect x="18" y="21" width="2" height="5" fill="#3a2a1e"/>
        <circle cx="24" cy="13" r="3.6" fill="#f2efe8" stroke="#3a2a1e" stroke-width="1"/>
        <ellipse cx="25.5" cy="15" rx="2" ry="1.3" fill="#e9a0a0"/>
        <path d="M21.5 10 L20 8 M26.5 10 L28 8" stroke="#c9b48a" stroke-width="1.2"/>`),
    sheep: svg(`
        <circle cx="10" cy="15" r="4.5" fill="#f4f1ea" stroke="#9a9384" stroke-width="0.8"/>
        <circle cx="15" cy="13" r="5" fill="#f4f1ea" stroke="#9a9384" stroke-width="0.8"/>
        <circle cx="18" cy="17" r="4.5" fill="#f4f1ea" stroke="#9a9384" stroke-width="0.8"/>
        <circle cx="12" cy="18.5" r="4" fill="#f4f1ea" stroke="#9a9384" stroke-width="0.8"/>
        <ellipse cx="23.5" cy="14" rx="3" ry="3.6" fill="#2b2622"/>
        <rect x="10" y="21" width="1.6" height="5" fill="#2b2622"/><rect x="17" y="21" width="1.6" height="5" fill="#2b2622"/>`),
    hens: svg(`
        <ellipse cx="14" cy="18" rx="7.5" ry="6" fill="#c46a2c" stroke="#5c2f16" stroke-width="1"/>
        <circle cx="20" cy="11" r="3.6" fill="#c46a2c" stroke="#5c2f16" stroke-width="1"/>
        <path d="M19 7.5 Q20 5.5 21 7.5 Q22 5.5 22.5 8" fill="#d92b2b"/>
        <polygon points="23.5,11 26.5,12 23.5,13" fill="#f2c230"/>
        <path d="M7 15 Q3 11 5 18" fill="#7a3a12"/>
        <ellipse cx="8" cy="26" rx="2.6" ry="1.8" fill="#f4ecd8" stroke="#9a8f74" stroke-width="0.6"/>`),
    pigs: svg(`
        <ellipse cx="14" cy="17" rx="9.5" ry="6.5" fill="#f2b5b0" stroke="#8a4a46" stroke-width="1"/>
        <ellipse cx="24" cy="16.5" rx="2.6" ry="2.2" fill="#e99a95" stroke="#8a4a46" stroke-width="0.8"/>
        <circle cx="23.3" cy="16.5" r="0.5" fill="#8a4a46"/><circle cx="24.7" cy="16.5" r="0.5" fill="#8a4a46"/>
        <polygon points="18,11 20,7 21,12" fill="#f2b5b0" stroke="#8a4a46" stroke-width="0.8"/>
        <rect x="8" y="22" width="2" height="4" fill="#d98f8a"/><rect x="17" y="22" width="2" height="4" fill="#d98f8a"/>
        <path d="M4.5 15 Q2 13 4 11" fill="none" stroke="#8a4a46" stroke-width="1"/>`),
    beehive: svg(`
        <path d="M8 26 L8 18 Q8 6 15 6 Q22 6 22 18 L22 26 Z" fill="#e0a83a" stroke="#7a5214" stroke-width="1"/>
        <path d="M8.3 12 L21.7 12 M8 17 L22 17 M8 22 L22 22" stroke="#7a5214" stroke-width="0.9"/>
        <ellipse cx="15" cy="24" rx="2" ry="1.5" fill="#3b2412"/>
        <circle cx="25" cy="9" r="1.3" fill="#f2c230" stroke="#2b2622" stroke-width="0.5"/>
        <circle cx="5" cy="13" r="1.3" fill="#f2c230" stroke="#2b2622" stroke-width="0.5"/>`),
    grain_field: svg([6, 11, 16, 21, 26].map(x => `
        <line x1="${x}" y1="27" x2="${x}" y2="11" stroke="#a88a3a" stroke-width="1"/>
        <ellipse cx="${x}" cy="9" rx="1.7" ry="4" fill="#e3c35a" stroke="#a88a3a" stroke-width="0.6"/>`).join('')),
    garden: svg(`
        <rect x="3" y="20" width="24" height="6" fill="#6b4423"/>
        <path d="M7 20 Q5 14 7 11 Q9 14 7 20" fill="#4f8a3a"/>
        <path d="M15 20 Q11 15 13 12 M15 20 Q19 15 17 12 M15 20 L15 11" fill="none" stroke="#4f8a3a" stroke-width="1.6"/>
        <circle cx="23" cy="17" r="3.5" fill="#6aa84f" stroke="#3f6a2e" stroke-width="0.8"/>
        <polygon points="6,23 8,23 7,27" fill="#e3762b"/>`),

    fruit_tree: svg(`
        <rect x="13.5" y="17" width="3" height="10" fill="#6b4423"/>
        <circle cx="15" cy="12" r="9" fill="#3f8a3a" stroke="#2a5a26" stroke-width="1"/>
        <circle cx="11" cy="10" r="1.6" fill="#d9322b"/><circle cx="18" cy="9" r="1.6" fill="#d9322b"/>
        <circle cx="15" cy="15" r="1.6" fill="#d9322b"/><circle cx="20" cy="14" r="1.6" fill="#d9322b"/>`),
    nut_tree: svg(`
        <rect x="13.5" y="17" width="3" height="10" fill="#5c3a1e"/>
        <path d="M15 3 Q25 6 24 14 Q22 20 15 19 Q8 20 6 14 Q5 6 15 3 Z" fill="#5a7a2e" stroke="#36501a" stroke-width="1"/>
        <ellipse cx="11" cy="11" rx="1.4" ry="1.8" fill="#9a6a34"/><ellipse cx="18" cy="9" rx="1.4" ry="1.8" fill="#9a6a34"/>
        <ellipse cx="17" cy="15" rx="1.4" ry="1.8" fill="#9a6a34"/>`),
    timber_stand: svg(`
        <rect x="6" y="18" width="2.4" height="9" fill="#5c3a1e"/>
        <polygon points="7.2,4 13,18 1.4,18" fill="#2f6a34" stroke="#1d4a26" stroke-width="1"/>
        <rect x="19" y="16" width="2.6" height="11" fill="#5c3a1e"/>
        <polygon points="20.3,2 27,16 13.6,16" fill="#3a7d44" stroke="#1d4a26" stroke-width="1"/>
        <ellipse cx="14" cy="25.5" rx="2.6" ry="1.6" fill="#d9b382" stroke="#3b2412" stroke-width="0.8"/>
        <path d="M15.5 24 L18 20.5" stroke="#8a8f96" stroke-width="1.2"/>
        <path d="M17.2 19.6 L19.6 21 L18.6 22.4 Z" fill="#8a8f96"/>`),
    deadfall: svg(`
        <rect x="3" y="17" width="22" height="6" rx="3" fill="#7a5230" stroke="#3b2412" stroke-width="1" transform="rotate(-12 14 20)"/>
        <ellipse cx="25" cy="17.5" rx="2.6" ry="3.4" fill="#d9b382" stroke="#3b2412" stroke-width="1" transform="rotate(-12 25 17.5)"/>
        <path d="M8 19 L5 13 M15 17 L16 11" stroke="#3b2412" stroke-width="1.2"/>
        <path d="M10 24 Q11 21 12.5 24 Z" fill="#c9a15a"/>`),
    berry_thicket: svg(`
        <circle cx="10" cy="17" r="7" fill="#2f6e3a" stroke="#1d4a26" stroke-width="1"/>
        <circle cx="19" cy="15" r="7.5" fill="#3a7d44" stroke="#1d4a26" stroke-width="1"/>
        ${[[8, 15], [11, 19], [17, 12], [21, 17], [15, 18], [19, 20]]
            .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="1.4" fill="#4b3a9e"/>`).join('')}`),
    herb_patch: svg(`
        ${[7, 12, 17, 22].map((x, i) => `
            <line x1="${x}" y1="27" x2="${x + (i % 2 ? 1 : -1)}" y2="13" stroke="#3f7d34" stroke-width="1.2"/>
            <ellipse cx="${x - 2}" cy="${19 - i}" rx="2.6" ry="1.2" fill="#5fa04a" transform="rotate(30 ${x - 2} ${19 - i})"/>
            <ellipse cx="${x + 2}" cy="${17 - i}" rx="2.6" ry="1.2" fill="#5fa04a" transform="rotate(-30 ${x + 2} ${17 - i})"/>`).join('')}
        <circle cx="6" cy="12" r="1.8" fill="#f4e04d"/><circle cx="18" cy="11" r="1.8" fill="#ffffff"/>
        <circle cx="23" cy="13" r="1.8" fill="#b77ad9"/>`),
    mushroom_ring: svg(`
        ${[[6, 20], [15, 15], [24, 20], [15, 25]].map(([cx, cy]) => `
            <rect x="${cx - 1}" y="${cy - 1}" width="2" height="4" fill="#efe6d2"/>
            <path d="M${cx - 4} ${cy} Q${cx} ${cy - 6} ${cx + 4} ${cy} Z" fill="#b8402c" stroke="#5c1e14" stroke-width="0.6"/>
            <circle cx="${cx - 1}" cy="${cy - 2}" r="0.7" fill="#fff"/>`).join('')}`),
    fishing_spot: svg(`
        <ellipse cx="15" cy="21" rx="13" ry="6" fill="#3e7cb1" stroke="#24507a" stroke-width="1"/>
        <path d="M6 21 Q9 19 12 21 M17 23 Q20 21 23 23" fill="none" stroke="#9ccbee" stroke-width="0.9"/>
        <path d="M9 12 Q15 6 21 12 Q15 16 9 12 Z" fill="#b8c4cc" stroke="#4a5a66" stroke-width="0.8"/>
        <polygon points="21,12 25,9 25,15" fill="#b8c4cc" stroke="#4a5a66" stroke-width="0.8"/>
        <circle cx="11.5" cy="11.5" r="0.8" fill="#1a1a1a"/>`),
    game_trail: svg(`
        ${[[7, 24], [11, 19], [16, 15], [20, 10], [24, 6]].map(([cx, cy]) => `
            <ellipse cx="${cx - 1.2}" cy="${cy}" rx="1" ry="1.8" fill="#4a3220"/>
            <ellipse cx="${cx + 1.2}" cy="${cy}" rx="1" ry="1.8" fill="#4a3220"/>`).join('')}
        <path d="M3 12 L5 7 L4 3 M5 7 L8 4 M5 7 L2 6" fill="none" stroke="#8a6a44" stroke-width="1.2" stroke-linecap="round"/>`),
    wild_vines: svg(`
        <path d="M4 6 Q15 2 26 6" fill="none" stroke="#5c3a1e" stroke-width="1.6"/>
        <path d="M8 6 Q6 10 9 12 M20 6 Q23 9 21 12" fill="none" stroke="#4f8a3a" stroke-width="1.4"/>
        ${[[13, 11], [16, 11], [14.5, 14], [11.5, 14], [17.5, 14], [13, 17], [16, 17], [14.5, 20]]
            .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="1.8" fill="#6a2d8a" stroke="#3d1452" stroke-width="0.4"/>`).join('')}
        <path d="M14.5 8 L14.5 10" stroke="#5c3a1e" stroke-width="1"/>`),
    oasis: svg(`
        <ellipse cx="15" cy="24" rx="12" ry="4" fill="#3e9cc1" stroke="#24607a" stroke-width="1"/>
        <path d="M14 23 Q13 15 16 7" fill="none" stroke="#8a6a3a" stroke-width="2"/>
        <path d="M16 7 Q10 5 6 9 M16 7 Q12 2 9 3 M16 7 Q21 3 25 5 M16 7 Q22 7 25 11" fill="none" stroke="#3f8a3a" stroke-width="2" stroke-linecap="round"/>`),
    tar_seep: svg(`
        <path d="M3 22 Q6 14 15 14 Q24 14 27 22 Q22 26 15 26 Q8 26 3 22 Z" fill="#5a6b3b" stroke="#36421f" stroke-width="1"/>
        <ellipse cx="15" cy="20.5" rx="8.5" ry="4" fill="#1a1613" stroke="#0a0806" stroke-width="0.8"/>
        <ellipse cx="12" cy="19.4" rx="2.6" ry="0.9" fill="#4a423a"/>
        <circle cx="18" cy="21" r="1.2" fill="#2e2822" stroke="#4a423a" stroke-width="0.5"/>
        <path d="M5 15 L4 9 M7 15 L8 8 M24 15 L25 9 M26 16 L28 10" stroke="#6a8a3a" stroke-width="1.1" stroke-linecap="round"/>`),
    salt_pan: svg(`
        <path d="M3 22 L8 14 L22 14 L27 22 Z" fill="#f4f1ea" stroke="#9a9384" stroke-width="1"/>
        <path d="M8 18 L12 16 L15 19 L19 16 L22 18" fill="none" stroke="#cfc8b6" stroke-width="0.8"/>
        <path d="M13 13 L15 9 L17 13 Z" fill="#ffffff" stroke="#9a9384" stroke-width="0.8"/>`)
};

/** The picture for a kind of node, by id. A plain stone for an id with none. */
export const nodePicture = (kindId: string): string => PICTURES[kindId] ?? PICTURES.stone_outcrop;

/** Which kinds have a picture of their own — for the test that every kind does. */
export const PICTURED_KINDS = Object.keys(PICTURES);
