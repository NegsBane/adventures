/**
 * Pictures for the cells that take you somewhere, the doors that stand in the way, and the
 * things on a floor worth walking to: chests, caches, traps and levers — and a town's lamps.
 *
 * Every way off a map was a glyph: `▼` for stairs down, `⬇` for a hatch, `⇊` for a lift,
 * `←` for the way out. At twenty-odd pixels those are arrows, and three different arrows
 * pointing down say nothing about whether this is a stair, a trapdoor or a cage on a chain.
 * Doors were `▢`, which is a box, and a locked one was a padlock emoji drawn by whatever
 * operating system the player has.
 *
 * Each of these now has a drawing on the avatars' 30×30 grid, with no background: the cell's
 * own colour and the coloured ring the map already puts round a way off the floor (green
 * out, amber deeper, blue across town, violet a portal) stay underneath.
 *
 * Chests, caches, traps and levers came after. They were `☗` twice (a chest and a cache
 * drew the same), `☠` and `⇅`, and a lever that had been pulled looked like one that had
 * not except for being fainter. Walls, floors and furniture keep their glyphs.
 *
 * The last four markers came with step 12 of the tile plan: something lying on the floor
 * (`♦`), a heap worth searching (`?`), writing (`✎`) and a spawn point (`✦`). A person is not
 * drawn here: in play they are their portrait, and in the editor a stand-in dressed for their
 * trade (`NpcPortraits.ts`).
 */

import { RoomCell } from '../../room-editor/types/Room';

const svg = (body: string): string =>
    `<svg viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

/* ---- Doors ---------------------------------------------------------------- */

const DOOR_LEAF = `
    <path d="M4.5 29 L4.5 6.5 Q15 -1.5 25.5 6.5 L25.5 29 Z" fill="#4f463c"/>
    <path d="M7 29 L7 8 Q15 2 23 8 L23 29 Z" fill="#8b5a2b"/>
    <line x1="11" y1="4.6" x2="11" y2="29" stroke="#5c3a1e" stroke-width="0.8"/>
    <line x1="15" y1="3.5" x2="15" y2="29" stroke="#5c3a1e" stroke-width="0.8"/>
    <line x1="19" y1="4.6" x2="19" y2="29" stroke="#5c3a1e" stroke-width="0.8"/>
    <rect x="7" y="10" width="16" height="1.6" fill="#3b3b3b"/>
    <rect x="7" y="22" width="16" height="1.6" fill="#3b3b3b"/>
`;

const DOOR = svg(`${DOOR_LEAF}
    <circle cx="20" cy="16.5" r="1.4" fill="none" stroke="#c9a43a" stroke-width="0.9"/>
`);

/** Found: a crack in the stonework the shape of a door, standing a little open. */
const SECRET_DOOR = svg(`
    <rect x="2" y="2" width="26" height="27" fill="#8a8378"/>
    <g stroke="#5f5a52" stroke-width="0.7">
        <line x1="2" y1="8.5" x2="28" y2="8.5"/>
        <line x1="2" y1="15" x2="28" y2="15"/>
        <line x1="2" y1="21.5" x2="28" y2="21.5"/>
        <line x1="10" y1="2" x2="10" y2="8.5"/>
        <line x1="20" y1="2" x2="20" y2="8.5"/>
        <line x1="5" y1="15" x2="5" y2="21.5"/>
        <line x1="25" y1="15" x2="25" y2="21.5"/>
    </g>
    <rect x="20" y="9" width="2.4" height="20" fill="#141414"/>
    <path d="M8 29 L8 9 L20 9 L20 29" stroke="#2b2926" stroke-width="1.2" fill="none"/>
`);

const LOCKED_DOOR = svg(`${DOOR_LEAF}
    <path d="M13.1 15.5 V13.3 A1.9 1.9 0 0 1 16.9 13.3 V15.5" stroke="#7a5c12" stroke-width="1.3" fill="none"/>
    <rect x="11.8" y="15.3" width="6.4" height="5.6" rx="1" fill="#d4af37" stroke="#7a5c12" stroke-width="0.7"/>
    <circle cx="15" cy="17.6" r="0.8" fill="#3b2a08"/>
    <rect x="14.6" y="17.8" width="0.8" height="1.8" fill="#3b2a08"/>
`);

/** Picked or forced: the leaf swung back, the way through dark, the padlock hanging open. */
const UNLOCKED_DOOR = svg(`
    <path d="M4.5 29 L4.5 6.5 Q15 -1.5 25.5 6.5 L25.5 29 Z" fill="#4f463c"/>
    <path d="M7 29 L7 8 Q15 2 23 8 L23 29 Z" fill="#141414"/>
    <polygon points="7,29 7,8 11.5,9.5 11.5,29" fill="#8b5a2b" stroke="#5c3a1e" stroke-width="0.6"/>
    <path d="M19.4 20 V17.6 A1.6 1.6 0 0 1 22.6 17.6 V18.4" stroke="#7a5c12" stroke-width="1.1" fill="none"/>
    <rect x="17.6" y="20" width="5.2" height="4.4" rx="0.8" fill="#d4af37" stroke="#7a5c12" stroke-width="0.6"/>
`);

const ARCH = `
    <path d="M3 29 L3 7 Q15 -2 27 7 L27 29 Z" fill="#7a756c"/>
    <path d="M7 29 L7 9 Q15 3 23 9 L23 29 Z" fill="#141414"/>
`;

const PORTCULLIS_DOWN = svg(`${ARCH}
    <g stroke="#a8aeb8" stroke-width="1.3">
        <line x1="9.5" y1="6.5" x2="9.5" y2="29"/>
        <line x1="13" y1="4.6" x2="13" y2="29"/>
        <line x1="17" y1="4.6" x2="17" y2="29"/>
        <line x1="20.5" y1="6.5" x2="20.5" y2="29"/>
        <line x1="7" y1="13" x2="23" y2="13"/>
        <line x1="7" y1="19.5" x2="23" y2="19.5"/>
        <line x1="7" y1="26" x2="23" y2="26"/>
    </g>
`);

/** Raised: the bars drawn up into the arch, their points showing. */
const PORTCULLIS_UP = svg(`${ARCH}
    <g stroke="#a8aeb8" stroke-width="1.3">
        <line x1="9.5" y1="6.5" x2="9.5" y2="10"/>
        <line x1="13" y1="4.6" x2="13" y2="10"/>
        <line x1="17" y1="4.6" x2="17" y2="10"/>
        <line x1="20.5" y1="6.5" x2="20.5" y2="10"/>
        <line x1="7.5" y1="8.5" x2="22.5" y2="8.5"/>
    </g>
    <g fill="#a8aeb8">
        <polygon points="8.7,10 10.3,10 9.5,12"/>
        <polygon points="12.2,10 13.8,10 13,12"/>
        <polygon points="16.2,10 17.8,10 17,12"/>
        <polygon points="19.7,10 21.3,10 20.5,12"/>
    </g>
`);

/* ---- Ways off the floor --------------------------------------------------- */

const ARROW_DOWN = `<polygon points="15,29 10.5,24.5 19.5,24.5" fill="#fff" stroke="#141414" stroke-width="0.8"/>`;
const ARROW_UP = `<polygon points="15,1 10.5,5.5 19.5,5.5" fill="#fff" stroke="#141414" stroke-width="0.8"/>`;

/** Steps narrowing into the dark. */
const STAIRS_DOWN = svg(`
    <rect x="3" y="4" width="24" height="22" fill="#141414"/>
    <rect x="3" y="4" width="24" height="4" fill="#c4bfb4"/>
    <rect x="5.5" y="8" width="19" height="4" fill="#9a958c"/>
    <rect x="8" y="12" width="14" height="4" fill="#77736b"/>
    <rect x="10.5" y="16" width="9" height="4" fill="#55524c"/>
    <rect x="12.5" y="20" width="5" height="3.5" fill="#3b3935"/>
    ${ARROW_DOWN}
`);

/** Steps climbing towards the light. */
const STAIRS_UP = svg(`
    <rect x="3" y="6" width="24" height="23" fill="#f0e2b0"/>
    <rect x="12.5" y="6.5" width="5" height="3.5" fill="#d8d3c8"/>
    <rect x="10.5" y="10" width="9" height="4" fill="#b8b3a8"/>
    <rect x="8" y="14" width="14" height="4" fill="#99948a"/>
    <rect x="5.5" y="18" width="19" height="4" fill="#77736b"/>
    <rect x="3" y="22" width="24" height="7" fill="#55524c"/>
    ${ARROW_UP}
`);

/** A trapdoor thrown open on a ladder going down. */
const HATCH_DOWN = svg(`
    <polygon points="4,10 26,10 23,2.5 7,2.5" fill="#8b5a2b" stroke="#3b2412" stroke-width="0.8"/>
    <line x1="12" y1="2.8" x2="11" y2="10" stroke="#5c3a1e" stroke-width="0.7"/>
    <line x1="18" y1="2.8" x2="19" y2="10" stroke="#5c3a1e" stroke-width="0.7"/>
    <rect x="4" y="10" width="22" height="17" fill="#3b2412"/>
    <rect x="6" y="12" width="18" height="13" fill="#0a0a0a"/>
    <rect x="10.5" y="12" width="1.4" height="13" fill="#a0703c"/>
    <rect x="18.1" y="12" width="1.4" height="13" fill="#a0703c"/>
    <rect x="10.5" y="15" width="9" height="1.2" fill="#a0703c"/>
    <rect x="10.5" y="19" width="9" height="1.2" fill="#a0703c"/>
    <rect x="10.5" y="23" width="9" height="1.2" fill="#a0703c"/>
`);

/** A ladder up to a square of light. */
const HATCH_UP = svg(`
    <rect x="7" y="1.5" width="16" height="8" fill="#f0e2b0" stroke="#3b2412" stroke-width="1.4"/>
    <rect x="10" y="4" width="1.5" height="25" fill="#8b5a2b"/>
    <rect x="18.5" y="4" width="1.5" height="25" fill="#8b5a2b"/>
    <rect x="10" y="8" width="10" height="1.3" fill="#8b5a2b"/>
    <rect x="10" y="13" width="10" height="1.3" fill="#8b5a2b"/>
    <rect x="10" y="18" width="10" height="1.3" fill="#8b5a2b"/>
    <rect x="10" y="23" width="10" height="1.3" fill="#8b5a2b"/>
`);

/** A cage on two chains; which way it goes is the arrow inside it. */
const cage = (arrow: string): string => svg(`
    <line x1="10" y1="0" x2="10" y2="7" stroke="#3b3b44" stroke-width="1.4" stroke-dasharray="1.6 0.8"/>
    <line x1="20" y1="0" x2="20" y2="7" stroke="#3b3b44" stroke-width="1.4" stroke-dasharray="1.6 0.8"/>
    <rect x="6" y="7" width="18" height="2" fill="#3b3b44"/>
    <rect x="6.8" y="9" width="16.4" height="16" fill="#2b2b33" opacity="0.55"/>
    <g stroke="#8a8a96" stroke-width="1.1">
        <line x1="7.5" y1="9" x2="7.5" y2="25"/>
        <line x1="22.5" y1="9" x2="22.5" y2="25"/>
    </g>
    <rect x="5" y="25" width="20" height="2.6" fill="#3b3b44"/>
    ${arrow}
`);

const ELEVATOR_UP = cage(`<polygon points="15,11 10.5,17 13,17 13,23 17,23 17,17 19.5,17" fill="#e8a33d" stroke="#141414" stroke-width="0.6"/>`);
const ELEVATOR_DOWN = cage(`<polygon points="15,23 10.5,17 13,17 13,11 17,11 17,17 19.5,17" fill="#e8a33d" stroke="#141414" stroke-width="0.6"/>`);

/** A passage through the rock, going across rather than up or down. */
const TUNNEL = svg(`
    <path d="M2 28 Q2 4 15 4 Q28 4 28 28 Z" fill="#5c5248"/>
    <path d="M6 28 Q6 9 15 9 Q24 9 24 28 Z" fill="#141414"/>
    <line x1="10" y1="19" x2="20" y2="19" stroke="#fff" stroke-width="1.6"/>
    <polygon points="7.5,19 11,16 11,22" fill="#fff"/>
    <polygon points="22.5,19 19,16 19,22" fill="#fff"/>
`);

const PIT = svg(`
    <ellipse cx="15" cy="16" rx="12.5" ry="10.5" fill="#5c5248"/>
    <ellipse cx="15" cy="16.6" rx="9" ry="7" fill="#0a0a0a"/>
    <circle cx="5" cy="12" r="1.6" fill="#7a7068"/>
    <circle cx="24.5" cy="20" r="1.8" fill="#7a7068"/>
    <circle cx="11" cy="6.6" r="1.3" fill="#7a7068"/>
    <circle cx="20" cy="25.6" r="1.4" fill="#7a7068"/>
`);

/** An archway onto daylight: the way out to the open country. */
const DAYLIGHT = svg(`
    <path d="M3 29 L3 7 Q15 -2 27 7 L27 29 Z" fill="#7a756c"/>
    <path d="M7 29 L7 9 Q15 3 23 9 L23 29 Z" fill="#9fd3f0"/>
    <circle cx="19" cy="11.5" r="2.2" fill="#ffd34d"/>
    <path d="M7 22 Q12 18.5 16 21 Q19.5 19 23 21 L23 29 L7 29 Z" fill="#5f9e45"/>
    <path d="M13 29 L15 22 L16.5 22 L18 29 Z" fill="#c9b27a"/>
`);

/** A signpost: the street carries on into the next quarter. */
export const STREET_PICTURE = svg(`
    <rect x="14" y="5" width="2" height="23" fill="#6b4423"/>
    <polygon points="16,6 25,6 28,9.5 25,13 16,13" fill="#d9b56a" stroke="#5c3a1e" stroke-width="0.8"/>
    <polygon points="14,15 5,15 2,18.5 5,22 14,22" fill="#c49c5c" stroke="#5c3a1e" stroke-width="0.8"/>
    <rect x="11" y="27" width="8" height="2" fill="#5c3a1e"/>
`);

/** Two points of one floor joined: a ring of violet light. */
export const PORTAL_PICTURE = svg(`
    <circle cx="15" cy="15" r="12.5" fill="#2a1145"/>
    <circle cx="15" cy="15" r="10" fill="none" stroke="#a96fd8" stroke-width="2"/>
    <circle cx="15" cy="15" r="6" fill="none" stroke="#d7a8ff" stroke-width="1.6"/>
    <path d="M15 5 A10 10 0 0 1 25 15" stroke="#f0dcff" stroke-width="1.2" fill="none"/>
    <path d="M15 25 A10 10 0 0 1 5 15" stroke="#f0dcff" stroke-width="1.2" fill="none"/>
    <circle cx="15" cy="15" r="2.4" fill="#f0dcff"/>
`);

/* ---- Things on the floor -------------------------------------------------- */

const CHEST = svg(`
    <path d="M4 13 Q4 5.5 15 5.5 Q26 5.5 26 13 Z" fill="#8b5a2b" stroke="#3b2412" stroke-width="0.8"/>
    <rect x="4" y="13" width="22" height="12.5" fill="#7a4a22" stroke="#3b2412" stroke-width="0.8"/>
    <rect x="8" y="6.2" width="2" height="19.3" fill="#d4af37"/>
    <rect x="20" y="6.2" width="2" height="19.3" fill="#d4af37"/>
    <rect x="4" y="12.2" width="22" height="1.6" fill="#d4af37"/>
    <rect x="13.2" y="11.4" width="3.6" height="4.6" rx="0.6" fill="#e8c547" stroke="#7a5c12" stroke-width="0.6"/>
    <circle cx="15" cy="13.4" r="0.6" fill="#3b2a08"/>
`);

/** Found: a flagstone lifted off a hole with a sack and some coin in it. */
const CACHE = svg(`
    <rect x="3" y="9" width="24" height="18" fill="#6b6154"/>
    <rect x="6" y="12" width="18" height="12" fill="#1a1612"/>
    <path d="M10 23 Q9 16 13 15 L12.4 13.4 L17.6 13.4 L17 15 Q21 16 20 23 Z" fill="#c8a165" stroke="#6b4423" stroke-width="0.7"/>
    <rect x="12.4" y="14.4" width="5.2" height="1" fill="#6b4423"/>
    <circle cx="21.8" cy="21.4" r="1.4" fill="#d4af37"/>
    <circle cx="8.4" cy="21.8" r="1.2" fill="#d4af37"/>
    <polygon points="3,9 15,9 13,3.5 1.5,4.5" fill="#9a9086" stroke="#5c5248" stroke-width="0.7"/>
`);

/** Found and not yet sprung: spikes waiting in a plate. */
const TRAP = svg(`
    <rect x="3" y="20" width="24" height="6.5" rx="1" fill="#4a4640" stroke="#2b2926" stroke-width="0.8"/>
    <g fill="#c9ced6" stroke="#5c606a" stroke-width="0.6">
        <polygon points="4.5,20 6.8,9 9.1,20"/>
        <polygon points="9.6,20 12.3,5 15,20"/>
        <polygon points="15,20 17.7,5 20.4,20"/>
        <polygon points="20.9,20 23.2,9 25.5,20"/>
    </g>
    <g fill="#9c2b2b">
        <polygon points="6.3,11.5 6.8,9 7.3,11.5"/>
        <polygon points="11.7,8 12.3,5 12.9,8"/>
        <polygon points="17.1,8 17.7,5 18.3,8"/>
        <polygon points="22.7,11.5 23.2,9 23.7,11.5"/>
    </g>
`);

/** A lever on its plate; which way the handle leans says whether it has been pulled. */
const lever = (tipX: number, tipY: number): string => svg(`
    <rect x="6" y="21" width="18" height="6" rx="1" fill="#5a5a66" stroke="#2b2b33" stroke-width="0.8"/>
    <line x1="15" y1="22" x2="${tipX}" y2="${tipY}" stroke="#8a6a3a" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="${tipX}" cy="${tipY}" r="2.8" fill="#c0392b" stroke="#6b1a12" stroke-width="0.7"/>
    <circle cx="15" cy="22" r="2" fill="#2b2b33"/>
`);

const LEVER_UP = lever(8.5, 6);
const LEVER_PULLED = lever(24.5, 10.5);

/** Something lying on the floor: a tied bundle, with a glint of whatever is in it. */
const BUNDLE = svg(`
    <ellipse cx="16" cy="22.4" rx="7.6" ry="2.2" fill="#000" opacity="0.2"/>
    <path d="M8 20 Q8 12 15 11.6 Q22 12 22 20 Q15 23.4 8 20 Z" fill="#b08a5a" stroke="#6b5030" stroke-width="0.7"/>
    <path d="M12 12.4 Q15 15 18 12.4" fill="none" stroke="#6b5030" stroke-width="0.9"/>
    <path d="M13.2 10 Q15 7.6 16.8 10" fill="#b08a5a" stroke="#6b5030" stroke-width="0.6"/>
    <polygon points="21,6 21.8,8.6 24.4,9.4 21.8,10.2 21,12.8 20.2,10.2 17.6,9.4 20.2,8.6" fill="#ffe680"/>
    <circle cx="21" cy="9.4" r="0.8" fill="#fffbe6"/>
`);

/** A heap worth going through: a split sack, a broken board, rags and a pot. */
const HEAP = svg(`
    <ellipse cx="15.6" cy="23" rx="11" ry="2.6" fill="#000" opacity="0.2"/>
    <rect x="5" y="17" width="12" height="2.4" rx="0.4" fill="#8b6a45" stroke="#4a3220" stroke-width="0.5" transform="rotate(-18 11 18.2)"/>
    <path d="M13 22 Q12 13.6 17.6 12.6 Q24 13.6 23 22 Z" fill="#c8b48a" stroke="#7a6a4a" stroke-width="0.6"/>
    <path d="M17 12.8 L18.4 15.4 L16.6 17" fill="none" stroke="#7a6a4a" stroke-width="0.6"/>
    <path d="M6 22 Q8 18.6 12 20.6 Q10.6 23 6 22 Z" fill="#7a5a6a"/>
    <ellipse cx="22.4" cy="21" rx="2.6" ry="1.6" fill="#9a5a34" stroke="#5a3418" stroke-width="0.5"/>
    <ellipse cx="22.4" cy="20.4" rx="1.6" ry="0.8" fill="#3a2414"/>
`);

/** Writing: a page left lying, curling at one corner. */
const PAGE = svg(`
    <polygon points="8.6,8 21.6,6.6 23.4,22.6 10,24" fill="#000" opacity="0.2" transform="translate(1 1)"/>
    <polygon points="8.6,8 21.6,6.6 23.4,22.6 10,24" fill="#f2ead2" stroke="#b9ad8c" stroke-width="0.5"/>
    <path d="M20 22.8 Q22.4 21 23.4 22.6" fill="#ddd2b4" stroke="#b9ad8c" stroke-width="0.4"/>
    <g stroke="#5a4a36" stroke-width="0.55" stroke-linecap="round">
        <line x1="11" y1="10.6" x2="19.6" y2="9.8"/>
        <line x1="11.3" y1="13" x2="20" y2="12.2"/>
        <line x1="11.6" y1="15.4" x2="20.2" y2="14.6"/>
        <line x1="11.9" y1="17.8" x2="17.6" y2="17.2"/>
    </g>
    <circle cx="20.6" cy="19.4" r="1.4" fill="#9c2b2b"/>
`);

/** Where something will come from: a scorched ring on the floor, clawed. */
const SPAWN_MARK = svg(`
    <circle cx="15" cy="15" r="9.6" fill="#2b2222" opacity="0.28"/>
    <circle cx="15" cy="15" r="9.6" fill="none" stroke="#7a1f1f" stroke-width="0.9" stroke-dasharray="2.4 1.4"/>
    <g stroke="#3a1a1a" stroke-width="0.9" stroke-linecap="round">
        <path d="M11 10 L14.6 18"/>
        <path d="M13.6 9.4 L17.2 17.4"/>
        <path d="M16.2 8.8 L19.8 16.8"/>
    </g>
`);

/* ---- Doors and gates a party builds at a base (`bases/data/TileRecipes.ts`) ---------- */

/** The wooden leaf with an iron strap across it and studs down the edges. */
const REINFORCED_DOOR = svg(`${DOOR_LEAF}
    <rect x="7" y="15.6" width="16" height="2" fill="#3b3b3b"/>
    <g fill="#9aa0a8"><circle cx="8.4" cy="7.4" r="0.6"/><circle cx="21.6" cy="7.4" r="0.6"/>
    <circle cx="8.4" cy="27" r="0.6"/><circle cx="21.6" cy="27" r="0.6"/></g>
    <circle cx="20" cy="20.5" r="1.4" fill="none" stroke="#c9a43a" stroke-width="0.9"/>
`);

/** A door of plate: grey, riveted, with a ring for a handle. */
const IRON_DOOR = svg(`
    <path d="M4.5 29 L4.5 6.5 Q15 -1.5 25.5 6.5 L25.5 29 Z" fill="#3e4248"/>
    <path d="M7 29 L7 8 Q15 2 23 8 L23 29 Z" fill="#6a6e76"/>
    <g fill="#9aa0a8">${[9, 14, 19, 24].map(y => `<circle cx="9" cy="${y}" r="0.6"/><circle cx="21" cy="${y}" r="0.6"/>`).join('')}</g>
    <rect x="7" y="16" width="16" height="1.2" fill="#4a4e56"/>
    <circle cx="19" cy="20" r="1.6" fill="none" stroke="#2b2e33" stroke-width="1"/>
`);

/** Iron bars between two posts, a crossbar top and bottom. */
const GATE = svg(`
    <rect x="2" y="4" width="3" height="25" fill="#3e4248"/><rect x="25" y="4" width="3" height="25" fill="#3e4248"/>
    <g fill="#5a5e66">${[8, 12, 16, 20].map(x => `<rect x="${x}" y="5" width="1.6" height="23"/>`).join('')}</g>
    <rect x="5" y="8" width="20" height="1.6" fill="#4a4e56"/><rect x="5" y="22" width="20" height="1.6" fill="#4a4e56"/>
    <g fill="#7a7e86">${[8.8, 12.8, 16.8, 20.8].map(x => `<polygon points="${x - 1.4},5 ${x},2.4 ${x + 1.4},5"/>`).join('')}</g>
`);

/** Two fence posts and a wooden gate between them, slats and a brace. */
const FENCE_GATE = svg(`
    <rect x="2" y="9" width="3" height="19" fill="#6b4423"/><rect x="25" y="9" width="3" height="19" fill="#6b4423"/>
    <g fill="#a8814f" stroke="#6b4423" stroke-width="0.5">
        <rect x="5.5" y="12" width="19" height="2.4"/><rect x="5.5" y="22" width="19" height="2.4"/>
        ${[7, 11.5, 16, 20.5].map(x => `<rect x="${x}" y="11" width="2" height="15"/>`).join('')}
    </g>
    <line x1="6" y1="24" x2="24" y2="13" stroke="#6b4423" stroke-width="1.2"/>
`);

const BY_TYPE: Partial<Record<RoomCell['type'], string>> = {
    door: DOOR,
    reinforced_door: REINFORCED_DOOR,
    iron_door: IRON_DOOR,
    gate: GATE,
    fence_gate: FENCE_GATE,
    secret_door: SECRET_DOOR,
    stairs_up: STAIRS_UP,
    stairs_down: STAIRS_DOWN,
    hatch_up: HATCH_UP,
    hatch_down: HATCH_DOWN,
    elevator_up: ELEVATOR_UP,
    elevator_down: ELEVATOR_DOWN,
    tunnel: TUNNEL,
    pit_down: PIT,
    entrance: DAYLIGHT,
    exit: DAYLIGHT
};

/**
 * The picture for a cell, or `null` to keep its glyph.
 *
 * @param state.hidden a secret door nobody has noticed, which is drawn as the wall it
 *   pretends to be and so gets no picture.
 * @param state.markerShown whether the cell's marker is on show. A marker takes precedence
 *   over terrain, as it does for the glyph, so a locked door's padlock wins over the door.
 * @param state.barrier whether a portcullis or a locked door is still in the way.
 * @param state.spent whether the marker has been dealt with. Only a lever is still drawn
 *   then (a pulled lever is a lever somebody pulled); the rest are rubbed out before here.
 */
export const cellPicture = (
    cell: RoomCell,
    state: {
        hidden: boolean;
        markerShown: boolean;
        barrier: 'shut' | 'open' | null;
        spent: boolean;
    }
): string | null => {
    if (state.hidden) return null;

    if (state.markerShown && cell.placementType) {
        if (cell.placementType === 'locked_door') {
            return state.barrier === 'open' ? UNLOCKED_DOOR : LOCKED_DOOR;
        }
        if (cell.placementType === 'portcullis') {
            return state.barrier === 'open' ? PORTCULLIS_UP : PORTCULLIS_DOWN;
        }
        switch (cell.placementType) {
            case 'treasure_chest': return CHEST;
            case 'hidden_cache': return CACHE;
            case 'trap': return TRAP;
            case 'lever': return state.spent ? LEVER_PULLED : LEVER_UP;
            case 'fixed_item': return BUNDLE;
            case 'random_item_spot': return HEAP;
            case 'lore_fragment': return PAGE;
            case 'spawn_point': return SPAWN_MARK;
            // A person: a portrait in play, and their glyph in the editor.
            default: return null;
        }
    }

    return BY_TYPE[cell.type] ?? null;
};

/* ---- Town lamps ----------------------------------------------------------- */

/*
 * The three lamps a town lights at night (`data/town/Lamps.ts`), each drawn small and to one
 * side of its cell: they stand on a street or a doorstep the party walks over, and a picture
 * filling the tile would read as something in the way.
 *
 * Two faces each. By day the glass is grey and nothing burns; by night it is lit, with a halo
 * of its own so the lamp reads as the source of the pool the map draws round it.
 */
const GLASS_DARK = '#9aa4a8';
const GLASS_LIT = '#ffd66b';
const HALO = '<circle cx="{x}" cy="{y}" r="5.5" fill="#ffd66b" opacity="0.35"/>';

const halo = (x: number, y: number, lit: boolean): string =>
    lit ? HALO.replace('{x}', String(x)).replace('{y}', String(y)) : '';

/** An iron post with a lantern on top, at the cell's right-hand edge. */
const lampPost = (lit: boolean): string => svg(`
    ${halo(23, 7.5, lit)}
    <ellipse cx="23" cy="28.2" rx="3.2" ry="1" fill="#000" opacity="0.25"/>
    <rect x="22.2" y="11" width="1.6" height="17" fill="#2f3337"/>
    <rect x="20.6" y="26.6" width="4.8" height="1.6" rx="0.5" fill="#2f3337"/>
    <path d="M19.8 11 H26.2 L25 5.4 H21 Z" fill="${lit ? GLASS_LIT : GLASS_DARK}" stroke="#2f3337" stroke-width="0.9"/>
    <path d="M20.2 5.6 L23 3 L25.8 5.6 Z" fill="#2f3337"/>
    <line x1="23" y1="5.4" x2="23" y2="11" stroke="#2f3337" stroke-width="0.6"/>
`);

/** A lantern hung from a bracket, by a door: small, in the cell's top corner. */
const doorLantern = (lit: boolean): string => svg(`
    ${halo(7, 9, lit)}
    <path d="M2.5 3.2 H8 V5" stroke="#2f3337" stroke-width="1.1" fill="none"/>
    <rect x="5" y="5" width="4" height="1" fill="#2f3337"/>
    <rect x="5.3" y="6" width="3.4" height="5.4" rx="0.6" fill="${lit ? GLASS_LIT : GLASS_DARK}" stroke="#2f3337" stroke-width="0.8"/>
    <rect x="5" y="11.4" width="4" height="1" fill="#2f3337"/>
`);

/** An oil lamp on a small stand, indoors, in the cell's lower corner. */
const roomLamp = (lit: boolean): string => svg(`
    ${halo(22, 18, lit)}
    <ellipse cx="22" cy="27.6" rx="3.6" ry="0.9" fill="#000" opacity="0.2"/>
    <path d="M19.4 27.4 H24.6 L23.4 25.6 H20.6 Z" fill="#7a5a2b"/>
    <rect x="21.4" y="22.6" width="1.2" height="3" fill="#7a5a2b"/>
    <path d="M18.6 22.8 Q22 25 25.4 22.8 L24.6 21.6 H19.4 Z" fill="#c9a43a" stroke="#7a5c12" stroke-width="0.5"/>
    ${lit
        ? '<path d="M22 21.6 Q20.6 19.4 22 16.8 Q23.4 19.4 22 21.6 Z" fill="#ff9d2e"/>'
        : '<line x1="22" y1="21.6" x2="22" y2="20.2" stroke="#3b3b3b" stroke-width="0.6"/>'}
`);

const LAMPS: Record<'post' | 'lantern' | 'lamp', [string, string]> = {
    post: [lampPost(false), lampPost(true)],
    lantern: [doorLantern(false), doorLantern(true)],
    lamp: [roomLamp(false), roomLamp(true)]
};

/** A town lamp, unlit by day and lit by night. */
export const lampPicture = (kind: 'post' | 'lantern' | 'lamp', lit: boolean): string =>
    LAMPS[kind][lit ? 1 : 0];
