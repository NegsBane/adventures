/**
 * The horses, the mules and the two hulls, drawn to carry a figure — `MountedFigure`.
 *
 * On a 48×40 board, a cell and a half wide at the figures' scale (32 to a cell), facing left with
 * their feet or their waterline near the bottom, like the figures' own board. Seen only in
 * profile: the party rides the way it last went left or right. A horse or a hull drawn head-on at
 * the size of one cell is a smudge, and every game this one is modelled on draws them side-on.
 *
 * Each is four layers, so a rider can be put among them:
 *
 * - `under` — what stays on the ground while the rest moves: legs, a shadow;
 * - `body` — what bobs with the gait or rocks with the swell, behind the rider: the barrel and
 *   head of a horse, the mast and sail of a boat;
 * - the **rider**, carried by `body`;
 * - `front` — still carried, but in front of the rider: the hull a sailor stands in;
 * - `over` — in front of everything and not carried: the water the hull sits in.
 *
 * The moving parts are groups with a `cv-` class and their own pivot; `Conveyance.css` moves them,
 * one way standing and another under way.
 */

/** A rider's seat: where their hips (in a saddle) or their feet (on a deck) go, and how they sit. */
export interface Seat {
    x: number;
    y: number;
    pose: 'saddle' | 'deck';
}

export interface ConveyanceLook {
    id: string;
    /** Beasts walk; boats rock. */
    family: 'beast' | 'boat';
    under: string;
    body: string;
    front: string;
    over: string;
    /** What `body` rocks about. */
    pivot: [number, number];
    seat: Seat;
}

export const CONVEYANCE_WIDTH = 48;
export const CONVEYANCE_HEIGHT = 40;

/** Where it stands on its board, as a figure's feet do on theirs (`Rig.FEET`). */
export const CONVEYANCE_GROUND = 38.6;

/** A group a stylesheet can turn, about its own pivot. */
const moving = (className: string, pivot: [number, number], body: string): string =>
    `<g class="${className}" style="transform-box: view-box; transform-origin: ${pivot[0]}px ${pivot[1]}px">${body}</g>`;

/* ---- Beasts --------------------------------------------------------------------------------- */

interface Beast {
    coat: string;
    dark: string;
    mane: string;
    hoof: string;
    /** A mule's long ears and upright mane, a tufted tail, and packs behind the saddle. */
    mule?: boolean;
    blanket: string;
}

/**
 * One leg from the hip or the shoulder down. `a` and `b` are the diagonal pairs, which step
 * together in a walk: near fore with far hind, far fore with near hind.
 */
const leg = (x: number, pair: 'a' | 'b', colour: string, hoof: string, sock?: string): string =>
    moving(`cv-leg-${pair}`, [x + 1.3, 24.6], `
        <rect x="${x}" y="24" width="2.6" height="12.6" rx="1.1" fill="${colour}"/>
        ${sock ? `<rect x="${x}" y="32.6" width="2.6" height="3.2" fill="${sock}"/>` : ''}
        <rect x="${x - 0.3}" y="35.6" width="3.2" height="2.4" rx="0.7" fill="${hoof}"/>`);

const beast = (id: string, b: Beast): ConveyanceLook => {
    const tail = b.mule
        ? `<path d="M40.4 19.4 Q43.6 23 43 30.4" stroke="${b.dark}" stroke-width="1.1" fill="none" stroke-linecap="round"/>
           <ellipse cx="43" cy="31.4" rx="1.4" ry="2.4" fill="${b.mane}"/>`
        : `<path d="M40 18.6 Q46.4 21.6 44.6 32.4" stroke="${b.mane}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
           <path d="M40.4 19.4 Q44.2 23.6 42.6 31" stroke="${b.mane}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    const ears = b.mule
        ? `<path d="M10.6 7.2 L9.4 0.6 L12.4 6.6 Z" fill="${b.coat}"/>
           <path d="M12.2 7 L13.2 0.4 L14 7.6 Z" fill="${b.dark}"/>`
        : `<path d="M11.2 6.6 L12 2.8 L13.4 7 Z" fill="${b.coat}"/>`;
    const mane = b.mule
        ? `<path d="M13.8 7.4 Q18 12.6 19 19 L17.8 19 Q16.6 13.4 12.8 8.4 Z" fill="${b.mane}"/>`
        : `<path d="M14 7.4 Q19 13 19.6 19.8 L17.6 19.4 Q16.4 13.6 12.2 8.6 Z" fill="${b.mane}"/>
           <path d="M12.4 7.2 Q11 5.6 12.8 5.2 Q13.6 6.2 13.4 7.4 Z" fill="${b.mane}"/>`;
    const packs = b.mule ? `
        <rect x="31" y="14" width="6.6" height="6.4" rx="1.2" fill="#b08a4e" stroke="#6b5230" stroke-width="0.6"/>
        <rect x="32.4" y="11.6" width="5.4" height="3.2" rx="1" fill="#c49c5c" stroke="#6b5230" stroke-width="0.6"/>
        <path d="M31.4 17 L37.4 17" stroke="#6b5230" stroke-width="0.7"/>` : '';

    return {
        id,
        family: 'beast',
        pivot: [26, 30],
        seat: { x: 25.6, y: 15.6, pose: 'saddle' },
        under: `
            <ellipse cx="25" cy="38.2" rx="17" ry="1.7" fill="#000000" opacity="0.28"/>
            ${leg(13.8, 'b', b.dark, b.hoof)}
            ${leg(35.4, 'a', b.dark, b.hoof)}
            ${leg(11, 'a', b.coat, b.hoof, b.mule ? undefined : '#efe6d6')}
            ${leg(32.6, 'b', b.coat, b.hoof)}`,
        body: `
            ${moving('cv-tail', [40.4, 19], tail)}
            <ellipse cx="26" cy="21.6" rx="${b.mule ? 13.8 : 14.6}" ry="${b.mule ? 6.2 : 6.6}" fill="${b.coat}"/>
            <path d="M13 23 Q26 31 40 23 Q39 27.6 26 28.2 Q14 27.6 13 23 Z" fill="${b.dark}" opacity="0.35"/>
            ${moving('cv-head', [15, 20.6], `
                <path d="M10.6 24.4 Q11 15 8.6 9.6 L14 7.4 Q18.6 14 19.2 20.6 Z" fill="${b.coat}"/>
                ${mane}
                <path d="M8 7.8 Q10.2 5.2 13.6 7 L14.2 9.6 L6.4 16 Q3.8 17.4 2.6 15.4 Q2.2 13.6 3.8 12.4 Z" fill="${b.coat}"/>
                <path d="M2.6 15.4 Q2.2 13.6 3.8 12.4 L5.4 14.2 Q4.4 16.8 2.6 15.4 Z" fill="${b.dark}"/>
                ${ears}
                <circle cx="8.8" cy="9.4" r="0.75" fill="#111111"/>
                <path d="M5 13.2 L11.8 8.4 M8.2 11 L9.6 13.4" stroke="#3b2412" stroke-width="0.6"/>`)}
            ${packs}
            <path d="M20 15.6 L31.6 15.6 L31 21.6 L20.6 21.6 Z" fill="${b.blanket}"/>
            <path d="M21 15.2 Q26 17.4 31 15.2 L31 17.2 Q26 18.8 21 17.2 Z" fill="#5c3a1e"/>
            <path d="M21 15.2 Q20.4 13.6 21.6 13.2 L22.4 15.6 Z" fill="#5c3a1e"/>
            <rect x="25.4" y="17.6" width="0.8" height="5" fill="#3b2412"/>`,
        /* The reins, from the bit to the hands, in front of the rider's arm. */
        front: `<path d="M5.4 13.6 Q13 17.6 19.8 18.4" stroke="#3b2412" stroke-width="0.55" fill="none"/>`,
        over: ''
    };
};

/* ---- Boats ---------------------------------------------------------------------------------- */

/**
 * The water a hull sits in: short strokes of wave either side of it, in an inner frame so they
 * can drift past without running off the board. They drift slowly, standing or under way; the
 * ground the camera glides over does the rest.
 */
const water = (y: number): string => `
    <svg x="0" y="${y - 3}" width="48" height="8" viewBox="0 ${y - 3} 48 8" overflow="hidden">
        <g class="cv-wave">
            ${[-8, 0, 8, 16, 24, 32, 40, 48].map(x => `
                <path d="M${x + 0.6} ${y} q1.7 -1.3 3.4 0" stroke="#e8f4ff" stroke-width="0.8" fill="none" stroke-linecap="round" opacity="0.75"/>
                <path d="M${x + 4.6} ${y + 2.6} q1.7 -1.3 3.4 0" stroke="#bfe0ff" stroke-width="0.7" fill="none" stroke-linecap="round" opacity="0.6"/>`).join('')}
        </g>
    </svg>`;

/** Foam behind the stern, under way only. */
const wake = (x: number, y: number): string => moving('cv-wake', [x, y], `
    <path d="M${x} ${y - 1} q2.6 -0.6 5.4 0.4" stroke="#ffffff" stroke-width="0.8" fill="none" stroke-linecap="round"/>
    <path d="M${x - 0.4} ${y + 1.2} q3 0.4 6.4 -0.2" stroke="#ffffff" stroke-width="0.7" fill="none" stroke-linecap="round"/>`);

const FISHING_BOAT: ConveyanceLook = {
    id: 'fishing_boat',
    family: 'boat',
    pivot: [24, 33],
    seat: { x: 18, y: 34, pose: 'deck' },
    under: '',
    body: `
        <rect x="27" y="4" width="1.3" height="27" fill="#5c3a1e"/>
        ${moving('cv-sail', [28.3, 16], `
            <path d="M28.3 4.6 Q38.4 12.4 41.6 26.4 L28.3 26.4 Z" fill="#d9cfb4" stroke="#8a7d5f" stroke-width="0.5"/>
            <path d="M28.3 13 Q33 14.6 37.4 15.6 M28.3 20 Q34.4 21 40 21.6" stroke="#b8ad90" stroke-width="0.45" fill="none"/>`)}
        <path d="M27 26.4 L42 26.4" stroke="#5c3a1e" stroke-width="0.9"/>`,
    front: `
        <path d="M3 23.4 Q5.4 24 8.4 26 L39.6 26 L44.4 22.8 Q42.6 31 37.6 33.4 L11 33.4 Q5.4 31 3 23.4 Z" fill="#6b4423"/>
        <path d="M5.4 28.6 L42.6 28 M8.6 31.2 L40 30.8" stroke="#4e3018" stroke-width="0.5"/>
        <path d="M3 23.4 Q5.4 24 8.4 26 L39.6 26 L44.4 22.8" stroke="#8b5a2b" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <circle cx="36.6" cy="24.8" r="1.4" fill="none" stroke="#c8a165" stroke-width="0.7"/>`,
    over: `${wake(43, 32.6)}${water(34.6)}`
};

const COASTAL_COG: ConveyanceLook = {
    id: 'coastal_cog',
    family: 'boat',
    pivot: [24, 34],
    seat: { x: 17, y: 30, pose: 'deck' },
    under: '',
    body: `
        <rect x="22.4" y="-6.4" width="1.6" height="26" fill="#3b2412"/>
        ${moving('cv-flag', [24, -5.4], `<path d="M24 -6.6 L30.4 -5.4 L24 -4.2 Z" fill="#9c2b2b"/>`)}
        <rect x="12" y="-4.8" width="22.4" height="1.2" rx="0.5" fill="#3b2412"/>
        ${moving('cv-sail', [23.2, -4], `
            <path d="M12.8 -3.6 L33.6 -3.6 Q35 4.6 33.2 13 L13.2 13 Q11.4 4.6 12.8 -3.6 Z" fill="#efe6cc" stroke="#8a7d5f" stroke-width="0.5"/>
            <path d="M12.2 2.4 L34.2 2.4 L34.2 5.6 L12.2 5.6 Z" fill="#9c2b2b"/>`)}
        <path d="M23.2 13 L23.2 18" stroke="#3b2412" stroke-width="1.6"/>`,
    front: `
        <path d="M2 18 L46 18 Q45 30 39 34.4 L9 34.4 Q3 30 2 18 Z" fill="#5c3a1e"/>
        <path d="M36 11.6 L46.8 11.6 L46.2 18.4 L36 18.4 Z" fill="#6b4423"/>
        <path d="M35.6 11.6 L47.2 11.6" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M1.4 14.4 L8.4 14.4 L8.4 18.4 L2 18.4 Z" fill="#6b4423"/>
        <path d="M1 14.4 L8.8 14.4" stroke="#8b5a2b" stroke-width="1.2" stroke-linecap="round"/>
        <path d="M2 18 L46 18" stroke="#8b5a2b" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M3.4 22.6 L45.2 22.6 M5 27 L43.6 27 M7.6 31 L41 31" stroke="#3b2412" stroke-width="0.6"/>
        <circle cx="14" cy="20.4" r="1.1" fill="#9c2b2b"/>
        <circle cx="20" cy="20.4" r="1.1" fill="#d4a72c"/>
        <circle cx="26" cy="20.4" r="1.1" fill="#9c2b2b"/>
        <circle cx="32" cy="20.4" r="1.1" fill="#d4a72c"/>`,
    over: `${wake(44.6, 33.4)}${water(35.6)}`
};

/**
 * A galley: long and low in the water, a bronze ram at the waterline, one square sail, and a bank
 * of oars down into the sea. Its stern curls up behind like a tail.
 */
const UNIREME: ConveyanceLook = {
    id: 'unireme',
    family: 'boat',
    pivot: [24, 33],
    seat: { x: 18, y: 28, pose: 'deck' },
    under: '',
    body: `
        <rect x="23.4" y="0.6" width="1.4" height="27" fill="#3b2412"/>
        <rect x="14.4" y="1.4" width="19.4" height="1.1" rx="0.5" fill="#3b2412"/>
        ${moving('cv-sail', [24.1, 2], `
            <path d="M15 2.5 L33.2 2.5 Q34.2 9 33 15.6 L15.2 15.6 Q14 9 15 2.5 Z" fill="#efe6cc" stroke="#8a7d5f" stroke-width="0.5"/>
            <path d="M14.6 6.8 L33.8 6.8 L33.8 10 L14.6 10 Z" fill="#2f5d8a"/>`)}`,
    front: `
        ${[9, 14, 19, 24, 29, 34].map(x =>
            `<path d="M${x} 29.6 L${x - 3.4} 36.4" stroke="#c8a165" stroke-width="0.9" stroke-linecap="round"/>`).join('')}
        <path d="M3.4 27.4 L40.4 27.4 Q44.6 25 45 19 Q47.2 24 45.2 28.6 Q43 32.6 38.6 33 L9 33 Q4.4 31.6 3.4 27.4 Z" fill="#6b4423"/>
        <path d="M3.4 27.4 L40.4 27.4 Q44.6 25 45 19" stroke="#8b5a2b" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <path d="M5.6 30.2 L42.6 30.2" stroke="#4e3018" stroke-width="0.5"/>
        <polygon points="0.4,31.4 4.6,29.4 5.4,32.6" fill="#b08d3c" stroke="#6b5230" stroke-width="0.5"/>
        <circle cx="7.2" cy="29" r="0.9" fill="#efe6cc"/>
        <circle cx="7.2" cy="29" r="0.4" fill="#111111"/>`,
    over: `${wake(43, 32.6)}${water(34.6)}`
};

/**
 * The bireme: the galley again, bigger and tarred black, with two banks of oars, a sail striped
 * red twice over, and a pennant at the masthead.
 */
const BIREME: ConveyanceLook = {
    id: 'bireme',
    family: 'boat',
    pivot: [24, 33],
    seat: { x: 18, y: 25.4, pose: 'deck' },
    under: '',
    body: `
        <rect x="23.4" y="-5.6" width="1.6" height="31" fill="#3b2412"/>
        ${moving('cv-flag', [25, -5], `<path d="M25 -6.2 L31.4 -5 L25 -3.8 Z" fill="#9c2b2b"/>`)}
        <rect x="13" y="-3.6" width="22.4" height="1.2" rx="0.5" fill="#3b2412"/>
        ${moving('cv-sail', [24.2, -3], `
            <path d="M13.6 -2.4 L34.8 -2.4 Q36 5 34.6 13.4 L13.8 13.4 Q12.4 5 13.6 -2.4 Z" fill="#efe6cc" stroke="#8a7d5f" stroke-width="0.5"/>
            <path d="M13 1.6 L35.4 1.6 L35.4 3.6 L13 3.6 Z M13 6.4 L35.4 6.4 L35.4 8.4 L13 8.4 Z" fill="#9c2b2b"/>`)}`,
    front: `
        ${[8, 13, 18, 23, 28, 33].map(x =>
            `<path d="M${x} 30.6 L${x - 3.4} 37" stroke="#c8a165" stroke-width="0.9" stroke-linecap="round"/>`).join('')}
        <path d="M2.6 25 L41 25 Q45.4 22 45.6 15 Q48 21 46 27 Q43.8 32.6 38.8 33.4 L8.6 33.4 Q3.6 31.6 2.6 25 Z" fill="#2e2620"/>
        <path d="M2.6 25 L41 25 Q45.4 22 45.6 15" stroke="#5c4a3a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        ${[10.5, 15.5, 20.5, 25.5, 30.5, 35.5].map(x =>
            `<path d="M${x} 27.6 L${x - 2.6} 32.4" stroke="#a8844c" stroke-width="0.8" stroke-linecap="round"/>`).join('')}
        <path d="M4.4 28.2 L43.4 28.2" stroke="#b08d3c" stroke-width="0.8"/>
        <polygon points="0.2,31.8 4.6,29.6 5.6,33" fill="#b08d3c" stroke="#6b5230" stroke-width="0.5"/>
        <circle cx="7" cy="27.2" r="1" fill="#efe6cc"/>
        <circle cx="7" cy="27.2" r="0.45" fill="#111111"/>`,
    over: `${wake(43.6, 33)}${water(35)}`
};

/** Planks and a pair of oars, for one or two. Whoever rows sits low in it, so its hull hides them to the hips. */
const ROWBOAT: ConveyanceLook = {
    id: 'rowboat',
    family: 'boat',
    pivot: [24, 34],
    seat: { x: 23.5, y: 26.9, pose: 'saddle' },
    under: '',
    body: `
        <path d="M9 29.6 L39 29.6" stroke="#4e3018" stroke-width="2.4" stroke-linecap="round"/>`,
    front: `
        <path d="M6.6 26.4 Q9.6 28.6 13 29 L37.4 29 L40.6 27.4 L39.4 36.4 L12.4 36.4 Q8 33 6.6 26.4 Z" fill="#7a5232"/>
        <path d="M7.4 29.2 Q10 31.2 13.4 31.4 L40.2 31.2 M9.6 33.4 L39.8 33.6" stroke="#4e3018" stroke-width="0.5" fill="none"/>
        <path d="M6.6 26.4 Q9.6 28.6 13 29 L37.4 29 L40.6 27.4" stroke="#2f6a8a" stroke-width="1.5" fill="none" stroke-linecap="round"/>
        <path d="M22.6 27.6 L31 36.8" stroke="#c8a165" stroke-width="1" stroke-linecap="round"/>
        <path d="M30 35.2 L32.4 38.2" stroke="#c8a165" stroke-width="2" stroke-linecap="round"/>
        <circle cx="24.6" cy="29.4" r="0.8" fill="none" stroke="#3b2412" stroke-width="0.6"/>`,
    over: `${wake(40.4, 35.4)}${water(36.8)}`
};

/** Bark over light ribs, both its ends turned up, and a paddle down at the side. */
const CANOE: ConveyanceLook = {
    id: 'canoe',
    family: 'boat',
    pivot: [24, 34],
    seat: { x: 27, y: 27.4, pose: 'saddle' },
    under: '',
    body: `
        <path d="M8 30.4 L40 30.4" stroke="#5c3a1e" stroke-width="2" stroke-linecap="round"/>`,
    front: `
        <path d="M2.8 25.4 Q6 29.4 12 30 L36 30 Q42 29.4 45.2 25.4 Q45.4 33 39.6 36.4 L8.4 36.4 Q2.6 33 2.8 25.4 Z" fill="#dcd3bd"/>
        <path d="M14.4 30 L13.2 36.4 M24 30 L24 36.4 M33.6 30 L34.8 36.4" stroke="#4e3018" stroke-width="0.7"/>
        <path d="M7.4 32.4 L10 32.4 M17 33.4 L20 33.4 M27 32.4 L30.4 32.4 M37 33.6 L39.4 33.6" stroke="#8a7d5f" stroke-width="0.5"/>
        <path d="M2.8 25.4 Q6 29.4 12 30 L36 30 Q42 29.4 45.2 25.4" stroke="#8b5a2b" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <path d="M24.4 22.4 L20.2 33.4" stroke="#8b5a2b" stroke-width="1" stroke-linecap="round"/>
        <path d="M20.4 33 L18.8 37.4" stroke="#8b5a2b" stroke-width="2.2" stroke-linecap="round"/>`,
    over: `${wake(43.4, 35.4)}${water(36.8)}`
};

const LOOKS: ConveyanceLook[] = [
    beast('riding_horse', { coat: '#8b5a2b', dark: '#5c3a1e', mane: '#2e1c0e', hoof: '#2a1c12', blanket: '#9c2b2b' }),
    beast('pack_mules', { coat: '#8a7f71', dark: '#5f574d', mane: '#3a332b', hoof: '#2e2924', blanket: '#5a6b3b', mule: true }),
    FISHING_BOAT,
    COASTAL_COG,
    UNIREME,
    BIREME,
    ROWBOAT,
    CANOE
];

/**
 * The look for a conveyance, by id — or, for one added to the catalogue later and not yet drawn,
 * the look for its kind, rather than nothing.
 */
export const conveyanceLook = (id: string, kind: 'boat' | 'mount'): ConveyanceLook =>
    LOOKS.find(one => one.id === id) ?? LOOKS.find(one => one.id === (kind === 'boat' ? 'fishing_boat' : 'riding_horse'))!;
