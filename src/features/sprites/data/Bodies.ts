/**
 * A class's body, drawn from a short description of it — `Classes.ts` has the twelve.
 *
 * A description says what is worn (a robe, a tunic over trousers, armour, furs), its colours, what
 * is in each hand, anything on the head or the back, and how the class fights. This file turns
 * that into the parts of a figure for either sex, on the 32×40 board with the face on (16, 12.6):
 *
 * - **Female**: narrower shoulders, a fitted waist, and a robe that flares from it.
 * - **Male**: broader shoulders, a straight waist, and a robe that falls straight.
 *
 * The front arm (on the left of the picture) holds the main thing with its hand at (8.6, 26.8); the
 * back arm holds a shield, a book or a second blade at (23.2, 29.2). Flat fills and the odd stroke,
 * no ids, like the tiles (`game-map/data/terrain/Tile.ts`).
 */

import { BoneId, ClassLook, LayerId, SpriteSex, View } from '../types';
import { animationsFor, walksFor, Melee, Motion } from './Animations';
import { tint } from '../utils/Tint';
import { SIDE_PIVOTS } from '../utils/Rig';

/** `shroud` is a ghost's: tattered, hanging empty where the legs would be (`Monsters.ts`). */
export type Garment = 'robe' | 'tunic' | 'armour' | 'furs' | 'shroud';
/** `none`, `spear` and `hammer` are the townsfolk's — `game-map/utils/NpcFigures.ts`. */
export type Held = 'orb' | 'flame' | 'staff' | 'leafstaff' | 'sword' | 'mace' | 'axe' | 'dagger' | 'bow' | 'lute' | 'fists'
    | 'none' | 'spear' | 'hammer' | 'claws';
export type Offhand = 'shield' | 'tome' | 'dagger';
/**
 * The last five are the townsfolk's: a watchman's helmet, an official's tall hat, a countryman's
 * straw, a headscarf and a working cap — and a skeleton captain's helmet and a scarecrow's hat,
 * which walk every way.
 */
export type Headgear = 'circlet' | 'wizardHat' | 'hood' | 'cap' | 'headband' | 'leafCrown'
    | 'helmet' | 'tallHat' | 'straw' | 'scarf' | 'flatCap'
    /* A closed helm with a visor slit, and a brimmed war hat — see `Outfits.ts`. */
    | 'greatHelm' | 'kettleHat';

/** What is on the feet — see `Outfits.ts`. Boots when absent. */
export type Footwear = 'boots' | 'sabatons' | 'slippers';
/** Plate on the legs: over the shins, the thighs, or only the knees. */
export type LegPlates = 'greaves' | 'cuisses' | 'poleyns';
/** On the hands: gauntlets with a flared cuff, plain gloves, or bracers round the forearm. */
export type Handwear = 'gauntlets' | 'gloves' | 'bracers';
/**
 * `chain` is an official's chain of office; `ribs`, `wraps` and `stitches` are what a skeleton, a
 * mummy and a stitched man have instead of a shirt front.
 */
export type Emblem = 'holy' | 'sun' | 'eye' | 'leaf' | 'stars' | 'chain' | 'ribs' | 'wraps' | 'stitches'
    /* What armour is made of, drawn over the chest — see `Outfits.ts`. */
    | 'rings' | 'scales' | 'bands' | 'studs' | 'quilt' | 'lacing';

export interface ClassDesign {
    id: string;
    name: string;
    garment: Garment;
    colours: {
        main: string;
        shade: string;
        light: string;
        trim: string;
        belt: string;
        boots: string;
        /** Trousers, under anything short. */
        legs: string;
        /** What its magic looks like. */
        magic: string;
        cape?: string;
        /** Whatever is on the head, where it is cloth: a hat, a scarf, a cap. */
        hat?: string;
        /**
         * The hat's shade and trim, where they are not the body's. A figure dressed by its armour
         * (`Outfits.ts`) keeps its class's hat colours: a wizard in plate still has a blue hat.
         */
        hatShade?: string;
        hatTrim?: string;
        /** A metal helmet's colour and shade. A watchman's iron when absent. */
        helm?: string;
        helmShade?: string;
        /** Whatever covers the hands, and the plates on the legs — see `handwear`, `legPlates`. */
        hands?: string;
        legPlates?: string;
        /** Bare skin — hands, neck, a bare chest. A person's when absent; a troll's is green. */
        skin?: string;
        /** Wings folded at the back, and a tail: a gargoyle's, an imp's, a lizard-man's tail. */
        wings?: string;
        tail?: string;
    };
    held: Held;
    offhand?: Offhand;
    headgear?: Headgear;
    emblem?: Emblem;
    /** What is worn on the feet, the legs and the hands, when it is something — see `Outfits.ts`. */
    footwear?: Footwear;
    legPlates?: LegPlates;
    handwear?: Handwear;
    /** A quiver on the back. */
    quiver?: boolean;
    /** An apron over the front, in this colour: an innkeeper's linen, a smith's leather. */
    apron?: string;
    /** For a creature: hovering, and casting without hands — see `Animations.Motion`. */
    motion?: Motion;
    melee: Melee;
    /** Whether its magic shows while it stands. */
    glowsAtRest: boolean;
}

const SKIN = '#f1c7a5';

/** The bare skin of whoever wears this: a person's, unless the design says otherwise. */
const skinOf = (design: ClassDesign): string => design.colours.skin ?? SKIN;

/** The hand as it is seen: the glove or gauntlet over it, or the skin. Bracers leave it bare. */
const handOf = (design: ClassDesign): string =>
    design.handwear && design.handwear !== 'bracers' && design.colours.hands ? design.colours.hands : skinOf(design);

/**
 * What is worn on the wrist, drawn over the end of the sleeve: a gauntlet's flared cuff, or a
 * bracer's band. `from` and `to` are the two edges of the cuff, across the forearm.
 */
const cuff = (design: ClassDesign, from: [number, number], to: [number, number]): string => {
    const colour = design.colours.hands;
    if (!colour || !design.handwear || design.handwear === 'gloves') return '';
    const wide = design.handwear === 'gauntlets' ? 1.5 : 1.1;
    return `<path d="M${from[0]} ${from[1]} L${to[0]} ${to[1]}" stroke="${colour}" stroke-width="${wide}" stroke-linecap="round"/>
        <path d="M${from[0]} ${from[1] - 0.35} L${to[0]} ${to[1] - 0.35}" stroke="#ffffff" stroke-width="0.3" opacity="0.35"/>`;
};

/** A boot, at this x, as the feet are worn: sabatons are plated, slippers have no shaft. */
const footOf = (design: ClassDesign, x: number, long: boolean, toe: number): string => {
    const c = design.colours;
    const top = long ? 35.6 : 34.2;
    switch (design.footwear) {
        case 'slippers': return `
            <ellipse cx="${x + toe}" cy="37.4" rx="1.6" ry="0.75" fill="${c.boots}"/>`;
        case 'sabatons': return `
            <rect x="${x - 1.5}" y="${top}" width="3" height="${long ? 1.8 : 3.2}" rx="0.6" fill="${c.boots}"/>
            <ellipse cx="${x + toe}" cy="37.4" rx="1.9" ry="0.95" fill="${c.boots}"/>
            <path d="M${x - 1.4} ${top + 1} L${x + 1.4} ${top + 1} M${x - 1.4} ${top + 2} L${x + 1.4} ${top + 2}"
                  stroke="${STEEL_EDGE}" stroke-width="0.35"/>`;
        default: return `
            <rect x="${x - 1.4}" y="${top}" width="2.8" height="${long ? 1.8 : 3.2}" rx="0.7" fill="${c.boots}"/>
            <ellipse cx="${x + toe}" cy="37.4" rx="1.7" ry="0.9" fill="${c.boots}"/>`;
    }
};

/** Plate on a leg, over the trouser: the shin, the thigh, or a disc at the knee. Under a robe, none. */
const platesOf = (design: ClassDesign, x: number, long: boolean): string => {
    const colour = design.colours.legPlates;
    if (long || !colour || !design.legPlates) return '';
    const knee = `<circle cx="${x}" cy="30.6" r="1.25" fill="${colour}" stroke="${STEEL_EDGE}" stroke-width="0.3"/>`;
    switch (design.legPlates) {
        case 'greaves': return `
            <rect x="${x - 1.55}" y="30.8" width="3.1" height="3.8" rx="0.9" fill="${colour}"/>
            <path d="M${x - 0.6} 31.2 L${x - 0.6} 34.2" stroke="#ffffff" stroke-width="0.35" opacity="0.4"/>
            ${knee}`;
        case 'cuisses': return `
            <rect x="${x - 1.6}" y="27.4" width="3.2" height="3" rx="0.8" fill="${colour}"/>
            ${knee}`;
        case 'poleyns': return knee;
    }
};
const STEEL = '#cfd6dc';
const STEEL_EDGE = '#8f99a3';
const WOOD = '#7a5230';
const WOOD_DARK = '#5a3a20';

/** The cut of the cloth, by sex. */
interface Frame {
    shoulderL: number;
    shoulderR: number;
    waistL: number;
    waistR: number;
    legL: number;
    legR: number;
}

const FRAMES: Record<SpriteSex, Frame> = {
    female: { shoulderL: 11.2, shoulderR: 20.8, waistL: 11.4, waistR: 20.6, legL: 13.3, legR: 18.7 },
    male: { shoulderL: 10.3, shoulderR: 21.7, waistL: 10.8, waistR: 21.2, legL: 13, legR: 19 }
};

/** A four-pointed spark, centred on (x, y). */
export const spark = (x: number, y: number, size: number, fill = '#e6fdff') => `
    <path d="M${x} ${y - size} L${x + size * 0.28} ${y - size * 0.28} L${x + size} ${y}
             L${x + size * 0.28} ${y + size * 0.28} L${x} ${y + size} L${x - size * 0.28} ${y + size * 0.28}
             L${x - size} ${y} L${x - size * 0.28} ${y - size * 0.28} Z" fill="${fill}"/>
`;

/* ---- Legs ------------------------------------------------------------------------------- */

/** One leg: a boot, and under anything short the trouser above it. */
const leg = (x: number, design: ClassDesign): string => {
    if (design.garment === 'shroud') return '';
    const c = design.colours;
    const long = design.garment === 'robe';
    return `
        ${long ? '' : `<rect x="${x - 1.45}" y="27" width="2.9" height="9" rx="0.9" fill="${c.legs}"/>`}
        ${platesOf(design, x, long)}
        ${footOf(design, x, long, -0.2)}
    `;
};

/* ---- The skirt of whatever is worn -------------------------------------------------------- */

const lower = (design: ClassDesign, sex: SpriteSex, f: Frame): string => {
    const c = design.colours;
    switch (design.garment) {
        case 'robe':
            return sex === 'female' ? `
                <path d="M${f.waistL} 24 L${f.waistR} 24 L24.6 36.4 Q16 38.3 7.4 36.4 Z" fill="${c.main}"/>
                <path d="M18.2 24 L${f.waistR} 24 L24.6 36.4 Q22.6 36.9 20.6 37.1 Z" fill="${c.shade}"/>
                <path d="M16 25.4 L15.3 37.4" stroke="${c.light}" stroke-width="0.8"/>
                <path d="M7.4 36.4 Q16 38.3 24.6 36.4" stroke="${c.trim}" stroke-width="0.8" fill="none"/>
            ` : `
                <path d="M${f.waistL} 24 L${f.waistR} 24 L23 36.6 Q16 37.7 9 36.6 Z" fill="${c.main}"/>
                <path d="M18.6 24 L${f.waistR} 24 L23 36.6 Q21.2 37 19.6 37.2 Z" fill="${c.shade}"/>
                <path d="M16 25.4 L16 37.5" stroke="${c.light}" stroke-width="0.8"/>
                <path d="M9 36.6 Q16 37.7 23 36.6" stroke="${c.trim}" stroke-width="0.8" fill="none"/>
            `;
        case 'tunic':
            return sex === 'female' ? `
                <path d="M${f.waistL} 24 L${f.waistR} 24 L23.2 30.4 Q16 31.8 8.8 30.4 Z" fill="${c.main}"/>
                <path d="M18.4 24 L${f.waistR} 24 L23.2 30.4 Q21.6 30.9 19.8 31.1 Z" fill="${c.shade}"/>
                <path d="M8.8 30.4 Q16 31.8 23.2 30.4" stroke="${c.trim}" stroke-width="0.7" fill="none"/>
            ` : `
                <path d="M${f.waistL} 24 L${f.waistR} 24 L22.2 30.2 Q16 31 9.8 30.2 Z" fill="${c.main}"/>
                <path d="M18.8 24 L${f.waistR} 24 L22.2 30.2 Q20.6 30.6 19.2 30.7 Z" fill="${c.shade}"/>
                <path d="M9.8 30.2 Q16 31 22.2 30.2" stroke="${c.trim}" stroke-width="0.7" fill="none"/>
            `;
        case 'armour':
            /* Plates over the hips, and the tabard hanging between them. */
            return `
                <path d="M${f.waistL} 24 L${f.waistR} 24 L22.4 29.6 Q16 30.6 9.6 29.6 Z" fill="${c.main}"/>
                <path d="M10.2 27 Q16 28 21.8 27" stroke="${c.shade}" stroke-width="0.6" fill="none"/>
                <path d="M14 24 L18 24 L18.6 33.4 L16 34.4 L13.4 33.4 Z" fill="${c.trim}"/>
                <path d="M14.6 24 L15.4 24 L15 33.8 L14.2 33.6 Z" fill="#ffffff" opacity="0.15"/>
            `;
        case 'shroud':
            /* Rags to a ragged end, with nothing under them. */
            return `
                <path d="M${f.waistL} 24 L${f.waistR} 24 L23.6 33 L22 36.4 L20.2 33.6 L18.4 37 L16.4 33.8 L14.2 37
                         L12.4 33.6 L10.4 36.2 L8.6 32.6 Z" fill="${c.main}"/>
                <path d="M18.4 24 L${f.waistR} 24 L23.6 33 L22 36.4 L20.2 33.6 Z" fill="${c.shade}"/>`;
        case 'furs':
            /* A hide kilt with a ragged edge. */
            return `
                <path d="M${f.waistL} 24 L${f.waistR} 24 L22.4 29.4 L21 30.6 L19.6 29.6 L18 30.8 L16.4 29.6
                         L14.6 30.8 L13 29.6 L11.4 30.6 L9.8 29.4 Z" fill="${c.main}"/>
                <path d="M18.6 24 L${f.waistR} 24 L22.4 29.4 L21 30.6 L19.6 29.6 Z" fill="${c.shade}"/>
            `;
    }
};

/* ---- Body above the waist ------------------------------------------------------------------ */

const emblem = (kind: Emblem | undefined, c: ClassDesign['colours']): string => {
    switch (kind) {
        case 'holy': return `
            <circle cx="16" cy="22.2" r="1.1" fill="${c.trim}"/>
            <path d="M16 20.6 L16 23.8 M14.6 22.2 L17.4 22.2" stroke="#fff6cc" stroke-width="0.5"/>`;
        case 'sun': return `
            <circle cx="16" cy="22" r="1.15" fill="#f4d03f"/>
            <g stroke="#f4d03f" stroke-width="0.45">
                <line x1="16" y1="20.2" x2="16" y2="20.6"/><line x1="16" y1="23.4" x2="16" y2="23.8"/>
                <line x1="14.2" y1="22" x2="14.6" y2="22"/><line x1="17.4" y1="22" x2="17.8" y2="22"/>
            </g>`;
        case 'eye': return `
            <path d="M14.4 22.2 Q16 20.9 17.6 22.2 Q16 23.5 14.4 22.2 Z" fill="${c.magic}"/>
            <circle cx="16" cy="22.2" r="0.45" fill="#1a1020"/>`;
        case 'leaf': return `
            <path d="M15 22.8 Q15.4 20.8 17.2 20.6 Q17 22.6 15 22.8 Z" fill="#7fbf5a"/>`;
        case 'stars': return `${spark(14.4, 21.6, 0.6, c.trim)}${spark(17.6, 22.6, 0.5, c.trim)}`;
        case 'chain': return `
            <path d="M12.4 19.8 Q16 24.4 19.6 19.8" stroke="#e0b93a" stroke-width="0.6" fill="none"/>
            <circle cx="16" cy="22.3" r="1" fill="#e0b93a"/>`;
        case 'ribs': return `
            <path d="M12.8 20.8 Q16 21.8 19.2 20.8 M12.6 22.2 Q16 23.2 19.4 22.2 M13.2 23.4 Q16 24.2 18.8 23.4"
                  stroke="${c.shade}" stroke-width="0.6" fill="none"/>
            <path d="M16 19.8 L16 24" stroke="${c.shade}" stroke-width="0.6"/>`;
        case 'wraps': return `
            <path d="M11 21 L21 22.6 M11 23.2 L21 21.2 M11.6 19.8 L20.4 20.6" stroke="${c.shade}" stroke-width="0.5" opacity="0.8"/>`;
        case 'stitches': return `
            <path d="M11.6 21.8 L20.4 21.2" stroke="#3a2a2a" stroke-width="0.5"/>
            <path d="M13 21.1 L13.2 22.4 M15 20.9 L15.2 22.2 M17 20.8 L17.2 22.1 M19 20.7 L19.2 22" stroke="#3a2a2a" stroke-width="0.4"/>`;
        /* Mail: rows of rings. */
        case 'rings': return [20.8, 22, 23.2].map((y, row) =>
            [12.4, 13.8, 15.2, 16.6, 18, 19.4].map(x =>
                `<circle cx="${x + (row % 2) * 0.7}" cy="${y}" r="0.42" fill="none" stroke="${c.shade}" stroke-width="0.3"/>`
            ).join('')).join('');
        /* Scales: rows of little arcs, each lapping the one above. */
        case 'scales': return [20.6, 21.8, 23].map((y, row) =>
            [12.6, 14.2, 15.8, 17.4, 19].map(x => {
                const at = x + (row % 2) * 0.8;
                return `<path d="M${at - 0.8} ${y} Q${at} ${y + 1} ${at + 0.8} ${y}" stroke="${c.shade}" stroke-width="0.35" fill="none"/>`;
            }).join('')).join('');
        /* Plates riveted in bands round the body. */
        case 'bands': return `
            <path d="M11.4 21.2 Q16 21.9 20.6 21.2 M11.2 22.6 Q16 23.3 20.8 22.6" stroke="${c.shade}" stroke-width="0.45" fill="none"/>
            <circle cx="12" cy="21.4" r="0.25" fill="${c.trim}"/><circle cx="20" cy="21.4" r="0.25" fill="${c.trim}"/>`;
        /* Studs, or the rivets of plates sewn inside cloth. */
        case 'studs': return [20.8, 22.4].map((y, row) =>
            [12.8, 14.4, 16, 17.6, 19.2].map(x =>
                `<circle cx="${x + (row % 2) * 0.8}" cy="${y}" r="0.3" fill="${c.trim}"/>`
            ).join('')).join('');
        /* Quilting: a diamond of stitched lines. */
        case 'quilt': return `
            <path d="M11.6 20.4 L15 24 M14 20.2 L17.6 24 M16.6 20 L20.2 23.8 M20.4 20.4 L17 24 M18 20.2 L14.4 24 M15.4 20 L11.8 23.8"
                  stroke="${c.shade}" stroke-width="0.3" opacity="0.8"/>`;
        /* Lamellar: bands of small plates, laced together in the trim's colour. */
        case 'lacing': return `
            <path d="M11.4 21.3 Q16 22 20.6 21.3 M11.2 22.7 Q16 23.4 20.8 22.7" stroke="${c.trim}" stroke-width="0.55" fill="none"/>
            <path d="M13 20.4 L13 23.6 M15 20.6 L15 23.8 M17 20.6 L17 23.8 M19 20.4 L19 23.6" stroke="${c.shade}" stroke-width="0.3"/>`;
        default: return '';
    }
};

const upper = (design: ClassDesign, sex: SpriteSex, f: Frame): string => {
    const c = design.colours;
    const female = sex === 'female';
    const chest = female
        ? `M${f.shoulderL} 20 Q16 18.6 ${f.shoulderR} 20 L21.2 25.2 Q16 26.4 10.8 25.2 Z`
        : `M${f.shoulderL} 20 Q16 18.9 ${f.shoulderR} 20 L21.4 25.2 Q16 26.2 10.6 25.2 Z`;
    const shadeSide = female
        ? `M18.6 19.4 Q20.2 19.6 ${f.shoulderR} 20 L21.2 25.2 Q19.6 25.6 18.4 25.7 Z`
        : `M19 19.5 Q20.8 19.6 ${f.shoulderR} 20 L21.4 25.2 Q20 25.6 18.8 25.7 Z`;
    const belt = `<rect x="${f.waistL - 0.4}" y="23.6" width="${f.waistR - f.waistL + 0.8}" height="1.8" rx="0.5" fill="${c.belt}"/>`;

    switch (design.garment) {
        case 'armour': return `
            <path d="${chest}" fill="${c.main}"/>
            <path d="${shadeSide}" fill="${c.shade}"/>
            <path d="M13 20.4 Q16 19.6 19 20.4 L18.4 23.2 Q16 23.8 13.6 23.2 Z" fill="${c.light}" opacity="0.6"/>
            ${female ? `<path d="M12.6 22 Q14.2 23.4 16 22.6 Q17.8 23.4 19.4 22" stroke="${c.shade}" stroke-width="0.5" fill="none"/>` : ''}
            <path d="M14.6 19.3 L16 20.6 L17.4 19.3 Z" fill="${skinOf(design)}"/>
            ${belt}
            ${emblem(design.emblem, c)}
        `;
        case 'furs': return female ? `
            <path d="M${f.shoulderL} 20 Q16 18.6 ${f.shoulderR} 20 L21.2 25.2 Q16 26.4 10.8 25.2 Z" fill="${skinOf(design)}"/>
            <path d="M11.6 20.6 Q16 19.6 20.4 20.6 L20.4 23 Q16 24 11.6 23 Z" fill="${c.main}"/>
            <path d="M11.6 23 Q16 24 20.4 23" stroke="${c.trim}" stroke-width="0.8" fill="none"/>
            ${belt}
        ` : `
            <path d="${chest}" fill="${skinOf(design)}"/>
            <path d="M16 20.4 L16 23.4 M13.4 21.6 Q14.6 22.4 15.4 21.6 M16.6 21.6 Q17.4 22.4 18.6 21.6" stroke="#d8a882" stroke-width="0.45" fill="none"/>
            <path d="M${f.shoulderL - 0.4} 20.4 Q16 17.8 ${f.shoulderR + 0.4} 20.4 L20.4 21.4 Q16 19.8 11.6 21.4 Z" fill="${c.trim}"/>
            <path d="M11 24.6 L21 20.6" stroke="${c.belt}" stroke-width="0.9"/>
            ${belt}
            ${emblem(design.emblem, c)}
        `;
        default: return `
            <path d="${chest}" fill="${design.garment === 'robe' ? c.light : c.main}"/>
            <path d="${shadeSide}" fill="${design.garment === 'robe' ? c.main : c.shade}"/>
            <path d="M14.3 19.3 L16 22 L17.7 19.3 Z" fill="${skinOf(design)}"/>
            <path d="M${f.shoulderL + 0.2} 20.2 Q13 19.3 14.3 19.3 M17.7 19.3 Q19 19.3 ${f.shoulderR - 0.2} 20.2"
                  stroke="${c.trim}" stroke-width="0.6" fill="none"/>
            ${design.quiver ? `<path d="M11.2 24.4 L20.2 19.6" stroke="${WOOD_DARK}" stroke-width="0.8"/>` : ''}
            ${design.apron ? `<path d="M13.4 21 L18.6 21 L18.8 24 L13.2 24 Z" fill="${design.apron}"/>` : ''}
            ${belt}
            <circle cx="16" cy="24.5" r="0.9" fill="${design.glowsAtRest ? c.magic : c.trim}"/>
            ${emblem(design.emblem, c)}
        `;
    }
};

/* ---- Arms ----------------------------------------------------------------------------------- */

/** The sleeve and hand, front (left of the picture) or back. */
const arm = (design: ClassDesign, f: Frame, front: boolean): string => {
    const c = design.colours;
    const sx = front ? f.shoulderL + 0.5 : f.shoulderR - 0.5;
    const hand = front ? { x: 8.6, y: 26.9 } : { x: 23.2, y: 29.3 };
    const fill = front ? c.main : c.shade;

    let sleeve: string;
    switch (design.garment) {
        case 'shroud':
        case 'robe':
            /* A bell sleeve, trimmed at the cuff. */
            sleeve = front
                ? `<path d="M${sx} 20 Q8.2 22 7.4 26.4 L10.6 27.2 Q11 24.2 12.8 22.4 Z" fill="${fill}"/>
                   <path d="M7.4 26.4 L10.6 27.2" stroke="${c.trim}" stroke-width="0.6"/>`
                : `<path d="M${sx} 20 Q23.4 22.4 24.4 28 L21.4 28.6 Q21 24.6 19.6 22.2 Z" fill="${fill}"/>
                   <path d="M21.4 28.6 L24.4 28" stroke="${c.trim}" stroke-width="0.6"/>`;
            break;
        case 'armour':
            sleeve = front
                ? `<path d="M${sx} 20.4 L8 26.2 L10 27 L${sx + 2} 21.6 Z" fill="${STEEL_EDGE}"/>
                   <ellipse cx="${sx - 0.2}" cy="20.8" rx="2.4" ry="1.7" fill="${c.main}"/>
                   <ellipse cx="${sx - 0.4}" cy="20.4" rx="1.6" ry="0.8" fill="${c.light}" opacity="0.6"/>`
                : `<path d="M${sx} 20.4 L24 28.4 L22 29 L${sx - 2} 21.6 Z" fill="${STEEL_EDGE}"/>
                   <ellipse cx="${sx + 0.2}" cy="20.8" rx="2.4" ry="1.7" fill="${c.shade}"/>`;
            break;
        case 'furs':
            /* Bare arms, bracers at the wrist. */
            sleeve = front
                ? `<path d="M${sx} 20.2 L7.8 26.2 L10 27.1 L${sx + 2.1} 21.4 Z" fill="${skinOf(design)}"/>
                   <path d="M8.2 25 L10.4 25.9" stroke="${c.belt}" stroke-width="1.3"/>
                   <ellipse cx="${sx}" cy="20.6" rx="2" ry="1.3" fill="${c.trim}"/>`
                : `<path d="M${sx} 20.2 L24.2 28.4 L22 29.1 L${sx - 2.1} 21.4 Z" fill="${tint(skinOf(design), -0.07)}"/>
                   <path d="M21.9 27.6 L24 26.9" stroke="${c.belt}" stroke-width="1.3"/>
                   <ellipse cx="${sx}" cy="20.6" rx="2" ry="1.3" fill="${c.trim}"/>`;
            break;
        default:
            /* A fitted sleeve. */
            sleeve = front
                ? `<path d="M${sx + 0.6} 20 L7.8 26.1 L10.1 27 L${sx + 2.1} 21.6 Z" fill="${fill}"/>
                   <path d="M7.8 26.1 L10.1 27" stroke="${c.trim}" stroke-width="0.6"/>`
                : `<path d="M${sx - 0.6} 20 L24.2 28.3 L21.9 29 L${sx - 2.1} 21.6 Z" fill="${fill}"/>
                   <path d="M21.9 29 L24.2 28.3" stroke="${c.trim}" stroke-width="0.6"/>`;
    }

    /* A monk's wrapped fists stay wrapped whatever else is on the hands. */
    const wrapped = design.held === 'fists' && !design.handwear;
    const handShape = front && (design.held === 'orb' || design.held === 'flame')
        ? `<ellipse cx="${hand.x}" cy="${hand.y - 0.2}" rx="1.6" ry="0.95" fill="${handOf(design)}"/>`
        : `<circle cx="${hand.x}" cy="${hand.y}" r="1.3" fill="${handOf(design)}"/>`;
    const wrist = front
        ? cuff(design, [7.9, 25.2], [10.3, 26.1])
        : cuff(design, [21.8, 27.7], [24.2, 27.0]);
    return `${sleeve}${wrist}${handShape}${wrapped
        ? `<path d="M${hand.x - 1.2} ${hand.y - 0.3} L${hand.x + 1.2} ${hand.y - 0.3}" stroke="#f4ecd8" stroke-width="0.7"/>`
        : ''}`;
};

/* ---- What is in the hands ------------------------------------------------------------------- */

interface Grip {
    svg: string;
    /** Where it glows when it does. */
    glowAt: [number, number];
}

const held = (design: ClassDesign): Grip => {
    const m = design.colours.magic;
    switch (design.held) {
        case 'orb': return {
            glowAt: [8.6, 23.2],
            svg: `<circle cx="8.6" cy="23.2" r="1.7" fill="${m}"/>
                  <circle cx="8.6" cy="23.2" r="1.05" fill="#ffffff" opacity="0.7"/>
                  <circle cx="8.1" cy="22.7" r="0.4" fill="#ffffff"/>`
        };
        case 'flame': return {
            glowAt: [8.6, 23],
            svg: `<path d="M8.6 20.4 Q10.6 22.8 9.6 24.4 Q8.6 25.4 7.6 24.4 Q6.6 22.8 8.6 20.4 Z" fill="${m}"/>
                  <path d="M8.6 22 Q9.6 23.4 9 24.2 Q8.6 24.6 8.2 24.2 Q7.6 23.4 8.6 22 Z" fill="#eaffef"/>`
        };
        case 'staff': return {
            glowAt: [8, 14],
            svg: `<path d="M8.9 37 L8.1 15.4" stroke="${WOOD}" stroke-width="1" stroke-linecap="round"/>
                  <path d="M8.1 15.6 Q6.6 14.6 7.4 13.2 Q8.4 12.4 9.2 13.4" stroke="${WOOD_DARK}" stroke-width="0.8" fill="none"/>
                  <path d="M8 12.2 L8.9 13.9 L8 15.6 L7.1 13.9 Z" fill="${m}"/>`
        };
        case 'leafstaff': return {
            glowAt: [8, 14],
            svg: `<path d="M8.9 37 L8.1 15" stroke="${WOOD}" stroke-width="1.1" stroke-linecap="round"/>
                  <path d="M8.1 15.4 Q6.4 13.6 7.2 12 M8.1 15.4 Q9.8 13.8 9.6 12.4" stroke="${WOOD_DARK}" stroke-width="0.7" fill="none"/>
                  <path d="M6.4 14.2 Q5.2 13 6 11.8 Q7.2 12.6 6.4 14.2 Z" fill="#7fbf5a"/>
                  <path d="M10.2 13.6 Q11.4 12.6 11 11.2 Q9.6 12 10.2 13.6 Z" fill="#6aa848"/>
                  <circle cx="8" cy="13.4" r="0.7" fill="${m}"/>`
        };
        case 'sword': return {
            glowAt: [7, 20.5],
            svg: `<path d="M9.1 28.9 L8.4 26.2" stroke="${WOOD_DARK}" stroke-width="0.9" stroke-linecap="round"/>
                  <circle cx="9.2" cy="29.2" r="0.55" fill="#d4a72c"/>
                  <path d="M6.8 25.6 L10 26.4" stroke="#d4a72c" stroke-width="0.9" stroke-linecap="round"/>
                  <path d="M7.8 25.8 L5.4 15.6 L6.2 15 L8.9 25.6 Z" fill="${STEEL}"/>
                  <path d="M8.3 25.7 L5.8 15.3" stroke="${STEEL_EDGE}" stroke-width="0.35"/>`
        };
        case 'mace': return {
            glowAt: [7.6, 19.6],
            svg: `<path d="M9 28.8 L7.8 21" stroke="${WOOD_DARK}" stroke-width="0.9" stroke-linecap="round"/>
                  <circle cx="7.6" cy="19.8" r="1.8" fill="${STEEL_EDGE}"/>
                  <path d="M7.6 17.4 L7.6 22.2 M5.2 19.8 L10 19.8" stroke="${STEEL}" stroke-width="0.8"/>`
        };
        case 'axe': return {
            glowAt: [5, 18.5],
            svg: `<path d="M10 31.6 L7 15.6" stroke="${WOOD}" stroke-width="1.1" stroke-linecap="round"/>
                  <path d="M7.4 15.6 Q2.4 16.6 2.8 21.8 Q5.2 19.8 8.1 19.6 Z" fill="${STEEL}"/>
                  <path d="M2.8 21.8 Q2.4 16.6 7.4 15.6" stroke="${STEEL_EDGE}" stroke-width="0.4" fill="none"/>
                  <path d="M8.4 17 Q10.6 17.6 10.2 19.4 L8.6 19" fill="${STEEL_EDGE}"/>`
        };
        case 'dagger': return {
            glowAt: [7.2, 23.4],
            svg: `<path d="M9 28.2 L8.5 26.4" stroke="${WOOD_DARK}" stroke-width="0.9" stroke-linecap="round"/>
                  <path d="M7.4 26 L9.6 26.6" stroke="#9a8a6a" stroke-width="0.7"/>
                  <path d="M8.1 26.1 L6.6 21.4 L7.2 21.2 L8.8 26 Z" fill="${STEEL}"/>`
        };
        case 'bow': return {
            glowAt: [6, 27],
            svg: `<path d="M8.6 18.8 Q3.2 27 8.6 35.2" stroke="${WOOD}" stroke-width="1.1" fill="none" stroke-linecap="round"/>
                  <path d="M8.6 18.8 L8.6 35.2" stroke="#ece4d0" stroke-width="0.3"/>
                  <circle cx="8.6" cy="26.9" r="1.3" fill="${handOf(design)}"/>`
        };
        case 'lute': return {
            glowAt: [11, 28.6],
            svg: `<path d="M9.4 27 L5.6 20.4" stroke="${WOOD_DARK}" stroke-width="1" stroke-linecap="round"/>
                  <path d="M5.8 20.8 L4.6 19.4" stroke="${WOOD_DARK}" stroke-width="1.4" stroke-linecap="round"/>
                  <ellipse cx="11.2" cy="29" rx="2.6" ry="3.2" transform="rotate(-32 11.2 29)" fill="#b8792e"/>
                  <circle cx="10.8" cy="28.4" r="0.8" fill="#4a2a10"/>
                  <circle cx="8.6" cy="26.9" r="1.3" fill="${handOf(design)}"/>`
        };
        case 'fists': return { glowAt: [8.6, 26.9], svg: '' };
        case 'none': return { glowAt: [8.6, 26.9], svg: '' };
        case 'claws': return {
            glowAt: [8.6, 26.9],
            svg: `<path d="M7.6 27.8 Q7 29.4 7.4 30.4 M8.6 28.2 Q8.4 29.8 8.9 30.8 M9.6 27.8 Q9.8 29.4 10.4 30.2"
                      stroke="#f4ecd8" stroke-width="0.55" fill="none" stroke-linecap="round"/>`
        };
        case 'spear': return {
            glowAt: [8.1, 7],
            svg: `<path d="M9 37 L8.1 8.6" stroke="${WOOD}" stroke-width="0.9" stroke-linecap="round"/>
                  <path d="M8.1 4.6 L9.2 8.4 L8.1 9.6 L7 8.4 Z" fill="${STEEL}"/>
                  <path d="M8.1 4.6 L8.1 9.4" stroke="${STEEL_EDGE}" stroke-width="0.3"/>`
        };
        case 'hammer': return {
            glowAt: [7.8, 21.4],
            svg: `<path d="M9 29.4 L7.8 22.2" stroke="${WOOD}" stroke-width="0.9" stroke-linecap="round"/>
                  <rect x="5.6" y="20.4" width="4.6" height="2.3" rx="0.4" transform="rotate(-10 7.8 21.5)" fill="${STEEL_EDGE}"/>
                  <rect x="5.6" y="20.4" width="4.6" height="0.7" rx="0.3" transform="rotate(-10 7.8 21.5)" fill="${STEEL}"/>`
        };
    }
};

const offhand = (kind: Offhand | undefined, design: ClassDesign): string => {
    const c = design.colours;
    switch (kind) {
        case 'shield': return `
            <path d="M19 23.6 L24.6 23.6 L24.6 27.4 Q24.6 31 21.8 32.4 Q19 31 19 27.4 Z" fill="${c.trim}"/>
            <path d="M19 23.6 L24.6 23.6 L24.6 27.4 Q24.6 31 21.8 32.4 Q19 31 19 27.4 Z" stroke="${c.light}" stroke-width="0.6" fill="none"/>
            ${design.emblem === 'sun'
                ? `<circle cx="21.8" cy="27.4" r="1.3" fill="#f4d03f"/>`
                : `<path d="M21.8 24.6 L21.8 31 M19.8 27 L23.8 27" stroke="${c.light}" stroke-width="0.7"/>`}`;
        case 'tome': return `
            <rect x="21.2" y="27.2" width="4" height="4.6" rx="0.4" transform="rotate(12 23.2 29.5)" fill="${c.trim}"/>
            <rect x="21.7" y="27.6" width="3" height="3.8" rx="0.3" transform="rotate(12 23.2 29.5)" fill="#f4ecd8"/>
            <circle cx="23.2" cy="29.6" r="0.6" fill="${c.magic}"/>`;
        case 'dagger': return `
            <path d="M23.1 30 L24.8 34.6 L24.2 34.8 L22.6 30.2 Z" fill="${STEEL}"/>
            <path d="M22.2 30 L24 29.4" stroke="#9a8a6a" stroke-width="0.7"/>`;
        default: return '';
    }
};

/* ---- On the head ---------------------------------------------------------------------------- */

const headgear = (kind: Headgear | undefined, design: ClassDesign): string => {
    const c = design.colours;
    switch (kind) {
        case 'circlet': return `
            <path d="M9.9 10.6 Q16 8 22.1 10.6" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.7" fill="none"/>
            <circle cx="16" cy="9" r="0.95" fill="${c.magic}" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.35"/>`;
        case 'wizardHat': return `
            <path d="M10.4 8.2 L14.6 1.6 Q16.8 -0.6 20 1 Q17.6 1.2 17 2.6 L21.6 8.2 Z" fill="${c.hat ?? c.main}"/>
            <path d="M17.2 2.4 L21.6 8.2 L19.6 8.2 Z" fill="${c.hatShade ?? c.shade}"/>
            <ellipse cx="16" cy="8.4" rx="8.8" ry="1.7" fill="${c.hatShade ?? c.shade}"/>
            <path d="M10.8 7.4 Q16 6.4 21.2 7.4" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.9" fill="none"/>
            ${spark(15.4, 4.6, 0.7, c.hatTrim ?? c.trim)}`;
        case 'hood': return `
            <path d="M8.6 15 C8.2 6.6 12 3.4 16 3.4 C20 3.4 23.8 6.6 23.4 15 L23 19.8 L20.4 19.2
                     C21.6 16.4 21.8 12.4 20.6 9.8 C19.2 8 17.6 7.4 16 7.4 C14.4 7.4 12.8 8 11.4 9.8
                     C10.2 12.4 10.4 16.4 11.6 19.2 L9 19.8 Z" fill="${c.hat ?? c.main}"/>
            <path d="M20.6 9.8 C21.8 12.4 21.6 16.4 20.4 19.2 L23 19.8 L23.4 15 C23.6 11 22.6 7.6 20.6 5.8 Z" fill="${c.hatShade ?? c.shade}"/>`;
        case 'cap': return `
            <path d="M9.6 9.4 Q10.4 4.4 16 4.4 Q21.6 4.4 22.4 9.4 Q16 7.8 9.6 9.4 Z" fill="${c.hat ?? c.legs}"/>
            <path d="M9.6 9.4 Q16 7.8 22.4 9.4" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.6" fill="none"/>
            <path d="M20.6 6 Q25 2.4 26.6 0.6 Q24.4 4.4 21.4 7.2 Z" fill="${c.hatTrim ?? c.trim}"/>`;
        case 'headband': return `
            <path d="M9.4 10.2 Q16 8.4 22.6 10.2 L22.6 11.4 Q16 9.6 9.4 11.4 Z" fill="${c.hatTrim ?? c.trim}"/>
            <path d="M22.4 10.6 Q24.6 12 24.4 14.6 M22.4 11 Q25.2 11.6 25.6 13.4" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.7" fill="none"/>`;
        case 'leafCrown': return `
            <path d="M9.9 10.4 Q16 8.2 22.1 10.4" stroke="${WOOD}" stroke-width="0.7" fill="none"/>
            <path d="M11.4 9.6 Q10.2 7.6 11.6 6.6 Q12.6 8.2 11.4 9.6 Z" fill="#7fbf5a"/>
            <path d="M16 8.8 Q15 6.4 16 5.2 Q17 6.4 16 8.8 Z" fill="#6aa848"/>
            <path d="M20.6 9.6 Q21.8 7.6 20.4 6.6 Q19.4 8.2 20.6 9.6 Z" fill="#7fbf5a"/>`;
        case 'helmet': return `
            <path d="M9 11.6 Q9 4.4 16 4.4 Q23 4.4 23 11.6 Z" fill="${c.helm ?? '#9aa0a8'}"/>
            <path d="M18.6 5 Q23 6.4 23 11.6 L20.6 11.6 Q20.8 7.4 18.6 5 Z" fill="${c.helmShade ?? '#878d95'}"/>
            <rect x="8.6" y="10.6" width="14.8" height="1.6" rx="0.4" fill="${c.helmShade ?? '#7a8088'}"/>
            <rect x="15.3" y="10.6" width="1.4" height="4.2" fill="${c.helmShade ?? '#7a8088'}"/>`;
        case 'tallHat': return `
            <rect x="11.4" y="1.4" width="9.2" height="6.6" rx="0.6" fill="${c.hat ?? c.main}"/>
            <rect x="11.4" y="5.8" width="9.2" height="1.1" fill="#c9a43a"/>
            <rect x="8.8" y="7.6" width="14.4" height="1.8" rx="0.6" fill="${c.hat ?? c.main}"/>`;
        case 'straw': return `
            <ellipse cx="16" cy="7.8" rx="11" ry="2" fill="#d9b54a"/>
            <path d="M11 7.8 Q11.6 2.6 16 2.6 Q20.4 2.6 21 7.8 Z" fill="#e3c35e"/>
            <rect x="11" y="6.4" width="10" height="1" fill="#9c2b2b"/>`;
        case 'scarf': return `
            <path d="M9 14.6 Q8.4 4.4 16 4.4 Q23.6 4.4 23 14.6 Q21 8.2 16 8.2 Q11 8.2 9 14.6 Z" fill="${c.hat ?? c.main}"/>
            <path d="M9 14.6 Q8.4 4.4 16 4.4 Q11.4 6 10.6 11 Z" fill="#ffffff" opacity="0.15"/>`;
        case 'flatCap': return `
            <path d="M9.4 10 Q9.8 4.8 16 4.8 Q22.2 4.8 22.6 10 Q16 8.6 9.4 10 Z" fill="${c.hat ?? c.main}"/>
            <path d="M9.4 10 Q16 8.6 22.6 10 L22 11 Q16 9.7 10 11 Z" fill="${c.hat ?? c.main}"/>
            <path d="M9.4 10 Q16 8.6 22.6 10 L22 11 Q16 9.7 10 11 Z" fill="#000000" opacity="0.25"/>`;
        case 'greatHelm': return `
            <path d="M8.6 15.4 L8.6 7.6 Q8.6 3.4 16 3.4 Q23.4 3.4 23.4 7.6 L23.4 15.4 Q16 16.6 8.6 15.4 Z" fill="${c.helm ?? '#9aa0a8'}"/>
            <path d="M18.6 3.8 Q23.4 4.4 23.4 7.6 L23.4 15.4 L20.8 15.8 Z" fill="${c.helmShade ?? '#7a8088'}"/>
            <rect x="10.2" y="9.6" width="11.6" height="1" rx="0.4" fill="#1e2228"/>
            <path d="M16 3.6 L16 15.8" stroke="${c.helmShade ?? '#7a8088'}" stroke-width="0.5"/>
            <circle cx="12.4" cy="12.6" r="0.3" fill="#1e2228"/><circle cx="19.6" cy="12.6" r="0.3" fill="#1e2228"/>`;
        case 'kettleHat': return `
            <ellipse cx="16" cy="9.6" rx="9.8" ry="1.8" fill="${c.helmShade ?? '#7a8088'}"/>
            <path d="M10.2 9.6 Q10.4 3.6 16 3.6 Q21.6 3.6 21.8 9.6 Z" fill="${c.helm ?? '#9aa0a8'}"/>
            <path d="M18.4 4 Q21.6 5 21.8 9.6 L19.6 9.6 Q19.8 6 18.4 4 Z" fill="${c.helmShade ?? '#7a8088'}"/>`;
        default: return '';
    }
};

/** An apron's skirt, from the belt to above the hem. Its bib is `upper`'s. */
const apronSkirt = (design: ClassDesign): string => {
    if (!design.apron) return '';
    const end = design.garment === 'robe' ? 34.4 : 30.6;
    return `<path d="M12.2 24.6 L19.8 24.6 L20.6 ${end} Q16 ${end + 0.8} 11.4 ${end} Z" fill="${design.apron}"/>`;
};

/* ---- On the back ------------------------------------------------------------------------------ */

const cape = (design: ClassDesign, f: Frame): string => {
    const c = design.colours;
    const cloak = c.cape ? `
        <path d="M${f.shoulderL} 20 L${f.shoulderR} 20 L24.6 35.8 Q16 37.2 7.4 35.8 Z" fill="${c.cape}"/>
        <path d="M${f.shoulderL} 20 Q16 22 ${f.shoulderR} 20 L${f.shoulderR} 19.4 Q16 21 ${f.shoulderL} 19.4 Z" fill="${c.cape}"/>` : '';
    const quiver = design.quiver ? `
        <path d="M20.6 15.6 L23.6 16.4 L22.4 24.4 L19.6 23.6 Z" fill="${WOOD_DARK}"/>
        <path d="M21 15.8 L20.4 13.6 M22 16 L21.8 13.4 M23 16.2 L23.4 14" stroke="#e8e0cc" stroke-width="0.7"/>` : '';
    return `${cloak}${quiver}${wingsAndTail(design, 'front')}`;
};

/**
 * Wings folded at the back and a tail: spread behind the shoulders from the front, over the back
 * from behind, one raised behind the back in profile; the tail curls out at the side.
 */
const wingsAndTail = (design: ClassDesign, view: 'front' | 'back' | 'side'): string => {
    const { wings, tail } = design.colours;
    const wing = (d: string) => `<path d="${d}" fill="${wings}"/>
        <path d="${d}" fill="none" stroke="${tint(wings ?? '#000000', -0.3)}" stroke-width="0.4"/>`;
    const mirror = (d: string) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${32 - Number(x)} ${y}`);
    const front = 'M11.4 20.4 Q4.4 13.6 2.4 18.6 Q3.6 21.6 5.2 21.2 Q5.6 24.6 7.8 24 Q9 26 11.4 24.6 Z';
    const back = 'M14.4 20 Q8 12.6 4.2 17.6 Q5.6 21 8.2 21 Q8.8 24 11.6 23.6 Q13 25 14.6 23 Z';
    const parts: string[] = [];
    if (wings) {
        if (view === 'front') parts.push(wing(front), wing(mirror(front)));
        if (view === 'back') parts.push(wing(back), wing(mirror(back)));
        if (view === 'side') parts.push(wing('M18.6 20 Q23.6 9.6 29.2 13.4 Q27.2 15.8 26.6 17 Q28.2 19.2 25.8 20.6 Q25.6 23 22.4 23.4 Z'));
    }
    if (tail) {
        const path = view === 'front' ? 'M19 30.4 Q24.4 31.6 25.6 36' : view === 'back' ? 'M16 26.6 Q17 32 21.4 35.6' : 'M19.6 27 Q25 30 27.6 35.6';
        parts.push(`<path d="${path}" stroke="${tail}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`);
    }
    return parts.join('');
};

/* ---- Effects ------------------------------------------------------------------------------- */

const slash = (design: ClassDesign): string => design.melee === 'punch'
    ? `${spark(3.8, 18.2, 2.4, '#fff6cc')}${spark(3.8, 18.2, 1.2, '#ffffff')}`
    : `<path d="M5.6 12.6 Q-1.4 22 7.4 33.2 Q2.4 22.6 7.2 13.4 Z" fill="#ffffff" opacity="0.85"/>
       <path d="M5.6 12.6 Q-1.4 22 7.4 33.2" stroke="${design.colours.magic}" stroke-width="0.5" fill="none"/>`;

const ARROW = `
    <path d="M4.6 19.9 L11 19.9" stroke="${WOOD}" stroke-width="0.6"/>
    <path d="M3.4 19.9 L4.8 19.2 L4.8 20.6 Z" fill="${STEEL}"/>
    <path d="M10.4 19.9 L11.6 19.1 M10.4 19.9 L11.6 20.7" stroke="#e8e0cc" stroke-width="0.6"/>
`;

/** A cog and two sparks over the work — what a skill turns up. */
const MARK = `
    <circle cx="16" cy="24.5" r="1.5" fill="none" stroke="#f4d03f" stroke-width="0.9" stroke-dasharray="0.9 0.6"/>
    <circle cx="16" cy="24.5" r="0.5" fill="#f4d03f"/>
    ${spark(13.6, 23.2, 0.6, '#fff6cc')}${spark(18.4, 23.4, 0.5, '#fff6cc')}
`;


/* ==== From behind ===============================================================================
 *
 * Drawn as though from the front and mirrored (`Rig.viewOf`), so the shapes are the front's with
 * the front taken off them: no neckline, no buckle, no emblem, no tabard. A cloak covers the back.
 */

const lowerBack = (design: ClassDesign, sex: SpriteSex, f: Frame): string => {
    const c = design.colours;
    switch (design.garment) {
        case 'robe': return sex === 'female' ? `
            <path d="M${f.waistL} 24 L${f.waistR} 24 L24.6 36.4 Q16 38.3 7.4 36.4 Z" fill="${c.main}"/>
            <path d="M7.4 36.4 Q16 38.3 24.6 36.4" stroke="${c.trim}" stroke-width="0.8" fill="none"/>` : `
            <path d="M${f.waistL} 24 L${f.waistR} 24 L23 36.6 Q16 37.7 9 36.6 Z" fill="${c.main}"/>
            <path d="M9 36.6 Q16 37.7 23 36.6" stroke="${c.trim}" stroke-width="0.8" fill="none"/>`;
        case 'armour': return `
            <path d="M${f.waistL} 24 L${f.waistR} 24 L22.4 29.6 Q16 30.6 9.6 29.6 Z" fill="${c.main}"/>
            <path d="M10.2 27 Q16 28 21.8 27" stroke="${c.shade}" stroke-width="0.6" fill="none"/>`;
        default: return lower(design, sex, f);
    }
};

const upperBack = (design: ClassDesign, sex: SpriteSex, f: Frame): string => {
    const c = design.colours;
    const back = sex === 'female'
        ? `M${f.shoulderL} 20 Q16 18.8 ${f.shoulderR} 20 L21.2 25.2 Q16 26.4 10.8 25.2 Z`
        : `M${f.shoulderL} 20 Q16 19 ${f.shoulderR} 20 L21.4 25.2 Q16 26.2 10.6 25.2 Z`;
    const belt = `<rect x="${f.waistL - 0.4}" y="23.6" width="${f.waistR - f.waistL + 0.8}" height="1.8" rx="0.5" fill="${c.belt}"/>`;
    if (design.garment === 'furs') {
        return `<path d="${back}" fill="${skinOf(design)}"/>
            <path d="M${f.shoulderL - 0.4} 20.4 Q16 18 ${f.shoulderR + 0.4} 20.4 L20.4 21.8 Q16 20.6 11.6 21.8 Z" fill="${c.trim}"/>
            ${belt}`;
    }
    return `
        <path d="${back}" fill="${design.garment === 'robe' ? c.main : c.main}"/>
        <path d="M16 19.4 L16 23.6" stroke="${c.shade}" stroke-width="0.5"/>
        ${design.garment === 'armour' ? `<path d="M12.6 21 Q16 20 19.4 21" stroke="${c.light}" stroke-width="0.5" fill="none" opacity="0.7"/>` : ''}
        ${belt}
    `;
};

const capeBack = (design: ClassDesign, f: Frame): string => {
    const c = design.colours;
    const cloak = c.cape ? `
        <path d="M${f.shoulderL - 0.2} 19.6 L${f.shoulderR + 0.2} 19.6 L24.2 35.8 Q16 37.2 7.8 35.8 Z" fill="${c.cape}"/>
        <path d="M13 21 L11.4 35.4 M19 21 L20.6 35.4 M16 21 L16 36" stroke="#000000" stroke-width="0.4" opacity="0.18"/>` : '';
    const quiver = design.quiver ? `
        <path d="M18.6 14.6 L21.2 15.6 L15.6 25.4 L13.2 24.4 Z" fill="${WOOD_DARK}"/>
        <path d="M19.2 14.8 L19.8 12.8 M20.2 15.2 L21.2 13.4 M18.4 14.6 L18.6 12.6" stroke="#e8e0cc" stroke-width="0.7"/>` : '';
    return `${cloak}${quiver}${wingsAndTail(design, 'back')}`;
};

const headgearBack = (kind: Headgear | undefined, design: ClassDesign): string => {
    const c = design.colours;
    switch (kind) {
        case 'circlet': return `<path d="M9.6 11.2 Q16 13 22.4 11.2" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.7" fill="none"/>`;
        case 'wizardHat': return `
            <path d="M10.4 8.2 L14.6 1.6 Q16.8 -0.6 20 1 Q17.6 1.2 17 2.6 L21.6 8.2 Z" fill="${c.hat ?? c.main}"/>
            <ellipse cx="16" cy="8.4" rx="8.8" ry="1.7" fill="${c.hatShade ?? c.shade}"/>
            <path d="M10.8 7.4 Q16 6.4 21.2 7.4" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.9" fill="none"/>`;
        case 'hood': return `
            <path d="M8.6 15 C8.2 6.6 12 3.4 16 3.4 C20 3.4 23.8 6.6 23.4 15 L23 19.8 Q16 21 9 19.8 Z" fill="${c.hat ?? c.main}"/>
            <path d="M16 4 Q15.6 12 16 20.4" stroke="${c.hatShade ?? c.shade}" stroke-width="0.5" fill="none"/>`;
        case 'cap': return `
            <path d="M9.4 10 Q9.8 4.4 16 4.4 Q22.2 4.4 22.6 10 Q16 8.6 9.4 10 Z" fill="${c.hat ?? c.legs}"/>
            <path d="M20.6 6 Q25 2.4 26.6 0.6 Q24.4 4.4 21.4 7.2 Z" fill="${c.hatTrim ?? c.trim}"/>`;
        case 'headband': return `
            <path d="M9.4 10.6 Q16 12.4 22.6 10.6 L22.6 11.8 Q16 13.6 9.4 11.8 Z" fill="${c.hatTrim ?? c.trim}"/>
            <circle cx="16" cy="12.4" r="0.8" fill="${c.hatTrim ?? c.trim}"/>
            <path d="M16 12.6 Q15 15.6 14.4 18 M16 12.6 Q17.2 15.4 17.6 17.8" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.7" fill="none"/>`;
        case 'leafCrown': return `
            <path d="M9.6 10.8 Q16 12.8 22.4 10.8" stroke="${WOOD}" stroke-width="0.7" fill="none"/>
            <path d="M11.4 10.6 Q10.2 8.6 11.6 7.6 Q12.6 9.2 11.4 10.6 Z" fill="#7fbf5a"/>
            <path d="M20.6 10.6 Q21.8 8.6 20.4 7.6 Q19.4 9.2 20.6 10.6 Z" fill="#7fbf5a"/>`;
        case 'helmet': return `
            <path d="M9 11.6 Q9 4.4 16 4.4 Q23 4.4 23 11.6 Z" fill="${c.helm ?? '#9aa0a8'}"/>
            <rect x="8.6" y="10.6" width="14.8" height="1.6" rx="0.4" fill="${c.helmShade ?? '#7a8088'}"/>`;
        case 'tallHat': return `
            <rect x="11.4" y="1.4" width="9.2" height="6.6" rx="0.6" fill="${c.hat ?? c.main}"/>
            <rect x="11.4" y="5.8" width="9.2" height="1.1" fill="#c9a43a"/>
            <rect x="8.8" y="7.6" width="14.4" height="1.8" rx="0.6" fill="${c.hat ?? c.main}"/>`;
        case 'straw': return `
            <ellipse cx="16" cy="7.8" rx="11" ry="2" fill="#d9b54a"/>
            <path d="M11 7.8 Q11.6 2.6 16 2.6 Q20.4 2.6 21 7.8 Z" fill="#e3c35e"/>
            <rect x="11" y="6.4" width="10" height="1" fill="#9c2b2b"/>`;
        case 'scarf': return `
            <path d="M9 14.6 Q8.4 4.4 16 4.4 Q23.6 4.4 23 14.6 Q16 17.4 9 14.6 Z" fill="${c.hat ?? c.main}"/>
            <path d="M15 15.6 L14.4 19.4 L16 18.6 L17.6 19.4 L17 15.6 Z" fill="${c.hat ?? c.main}"/>`;
        case 'flatCap': return `
            <path d="M9.4 10.4 Q9.8 4.8 16 4.8 Q22.2 4.8 22.6 10.4 Q16 11.6 9.4 10.4 Z" fill="${c.hat ?? c.main}"/>`;
        case 'greatHelm': return `
            <path d="M8.6 15.4 L8.6 7.6 Q8.6 3.4 16 3.4 Q23.4 3.4 23.4 7.6 L23.4 15.4 Q16 16.6 8.6 15.4 Z" fill="${c.helm ?? '#9aa0a8'}"/>
            <path d="M16 3.6 L16 15.8" stroke="${c.helmShade ?? '#7a8088'}" stroke-width="0.5"/>`;
        case 'kettleHat': return `
            <ellipse cx="16" cy="9.6" rx="9.8" ry="1.8" fill="${c.helmShade ?? '#7a8088'}"/>
            <path d="M10.2 9.6 Q10.4 3.6 16 3.6 Q21.6 3.6 21.8 9.6 Z" fill="${c.helm ?? '#9aa0a8'}"/>`;
        default: return '';
    }
};

/* ==== In profile, facing left ===================================================================
 *
 * A narrower body with its front to the left. The near arm hangs at the side with its hand at
 * (15.6, 28) — where the front view's hand is, moved by `SIDE_SHIFT` — so whatever the class holds
 * is drawn there unchanged; the far arm and leg are behind the body.
 */

const SIDE_SHIFT = { x: 7, y: 1.1 };
const HAND: [number, number] = [8.6, 26.9];

/**
 * How far round a held thing is turned in profile, about the hand. Upright in the front view, a
 * sword or a staff would stand straight across the face; in profile a blade points ahead and a
 * staff leans forward, clear of it.
 */
const SIDE_TURN: Partial<Record<Held, number>> = {
    sword: -55, mace: -50, axe: -50, dagger: -50, staff: -30, leafstaff: -30, spear: -30, hammer: -50
};

const shifted = (svg: string, turn = 0): string =>
    `<g transform="translate(${SIDE_SHIFT.x} ${SIDE_SHIFT.y}) rotate(${turn} ${HAND[0]} ${HAND[1]})">${svg}</g>`;

/** Where a point of the front view's hand ends up in profile, turned with what is held. */
const toSide = (at: [number, number], turn: number): [number, number] => {
    const rad = (turn * Math.PI) / 180;
    const dx = at[0] - HAND[0];
    const dy = at[1] - HAND[1];
    return [
        HAND[0] + dx * Math.cos(rad) - dy * Math.sin(rad) + SIDE_SHIFT.x,
        HAND[1] + dx * Math.sin(rad) + dy * Math.cos(rad) + SIDE_SHIFT.y
    ];
};

const legSide = (x: number, design: ClassDesign): string => {
    if (design.garment === 'shroud') return '';
    const c = design.colours;
    const long = design.garment === 'robe';
    return `
        ${long ? '' : `<rect x="${x - 1.4}" y="27" width="2.8" height="9" rx="0.9" fill="${c.legs}"/>`}
        ${platesOf(design, x, long)}
        ${footOf(design, x, long, -0.9)}
    `;
};

const lowerSide = (design: ClassDesign, sex: SpriteSex): string => {
    const c = design.colours;
    const female = sex === 'female';
    switch (design.garment) {
        case 'robe': return female ? `
            <path d="M12.6 24 L19.8 24 L22.2 36.4 Q16 37.6 9.6 36.4 Z" fill="${c.main}"/>
            <path d="M17.6 24 L19.8 24 L22.2 36.4 Q20.4 36.9 18.8 37.1 Z" fill="${c.shade}"/>
            <path d="M9.6 36.4 Q16 37.6 22.2 36.4" stroke="${c.trim}" stroke-width="0.8" fill="none"/>` : `
            <path d="M12.4 24 L20 24 L21.2 36.6 Q16 37.4 10.8 36.6 Z" fill="${c.main}"/>
            <path d="M17.8 24 L20 24 L21.2 36.6 Q19.6 36.9 18.4 37 Z" fill="${c.shade}"/>
            <path d="M10.8 36.6 Q16 37.4 21.2 36.6" stroke="${c.trim}" stroke-width="0.8" fill="none"/>`;
        case 'tunic': return female ? `
            <path d="M12.6 24 L19.8 24 L21.4 30.4 Q16 31.4 10.8 30.4 Z" fill="${c.main}"/>
            <path d="M10.8 30.4 Q16 31.4 21.4 30.4" stroke="${c.trim}" stroke-width="0.7" fill="none"/>` : `
            <path d="M12.4 24 L20 24 L20.8 30.2 Q16 30.8 11.4 30.2 Z" fill="${c.main}"/>
            <path d="M11.4 30.2 Q16 30.8 20.8 30.2" stroke="${c.trim}" stroke-width="0.7" fill="none"/>`;
        case 'armour': return `
            <path d="M12.4 24 L20 24 L20.8 29.6 Q16 30.4 11.4 29.6 Z" fill="${c.main}"/>
            <path d="M11.8 27 Q16 27.8 20.4 27" stroke="${c.shade}" stroke-width="0.6" fill="none"/>
            <path d="M12.4 24 L14.8 24 L14.2 33.4 L12 33.2 Z" fill="${c.trim}"/>`;
        case 'furs': return `
            <path d="M12.4 24 L20 24 L20.8 29.4 L19.4 30.6 L18 29.6 L16.4 30.8 L14.8 29.6 L13.2 30.6 L11.6 29.4 Z" fill="${c.main}"/>`;
        case 'shroud': return `
            <path d="M12.4 24 L20 24 L22.4 33 L20.8 36.6 L19 33.6 L17 37 L15 33.8 L13 36.6 L11.4 33 Z" fill="${c.main}"/>
            <path d="M17.6 24 L20 24 L22.4 33 L20.8 36.6 L19 33.6 Z" fill="${c.shade}"/>`;
    }
};

const upperSide = (design: ClassDesign, sex: SpriteSex): string => {
    const c = design.colours;
    const female = sex === 'female';
    const chest = female
        ? 'M12.8 20.4 Q14.2 19.2 16.4 19.2 Q18.8 19.3 19.6 20.6 L19.8 25.2 Q16 26 12.4 25.2 Z'
        : 'M12.4 20.4 Q14 19 16.4 19 Q19.2 19.1 20.2 20.6 L20.2 25.2 Q16 26 12.2 25.2 Z';
    const belt = '<rect x="12" y="23.6" width="8.4" height="1.8" rx="0.5" fill="' + c.belt + '"/>';
    const bust = female ? `<path d="M12.9 20.8 Q11.7 22.2 12.6 23.6" stroke="${c.shade}" stroke-width="0.5" fill="none"/>` : '';
    if (design.garment === 'furs') {
        return `<path d="${chest}" fill="${skinOf(design)}"/>
            ${female ? `<path d="M12.4 20.6 Q16 19.8 19.8 20.8 L19.8 23 Q16 23.6 12.4 23 Z" fill="${c.main}"/>` : ''}
            <path d="M14.6 19.6 Q17 18.2 19.8 19.8 L19.6 21.4 Q17 20.4 14.8 21.2 Z" fill="${c.trim}"/>
            ${belt}`;
    }
    return `
        <path d="${chest}" fill="${design.garment === 'robe' ? c.light : c.main}"/>
        <path d="M17.8 19.3 Q19.4 19.6 ${female ? 19.6 : 20.2} 20.6 L${female ? 19.8 : 20.2} 25.2 Q18.8 25.6 17.8 25.7 Z" fill="${design.garment === 'robe' ? c.main : c.shade}"/>
        ${design.garment === 'armour' ? '' : `<path d="M13.2 19.6 L14.2 21.2 L15 19.4 Z" fill="${skinOf(design)}"/>`}
        ${bust}
        ${design.quiver ? `<path d="M13 24.2 L19.6 19.8" stroke="${WOOD_DARK}" stroke-width="0.8"/>` : ''}
        ${belt}
        ${design.emblem === 'holy' ? `<circle cx="13.2" cy="22.2" r="0.8" fill="${c.trim}"/>` : ''}
    `;
};

/** An arm at the side: the near one in front of the body, the far one behind and in shade. */
const armSide = (design: ClassDesign, near: boolean): string => {
    const c = design.colours;
    const dx = near ? 0 : 1.2;
    const fill = near ? c.main : c.shade;
    const hand = { x: 15.6 + dx, y: 28.1 };
    let sleeve: string;
    switch (design.garment) {
        case 'shroud':
        case 'robe':
            sleeve = `<path d="M${15.2 + dx} 20 Q${14 + dx} 23.6 ${13.8 + dx} 27.4 L${17.4 + dx} 27.8 Q${17.6 + dx} 24 ${17.8 + dx} 20.4 Z" fill="${fill}"/>
                <path d="M${13.8 + dx} 27.4 L${17.4 + dx} 27.8" stroke="${c.trim}" stroke-width="0.6"/>`;
            break;
        case 'armour':
            sleeve = `<path d="M${15.4 + dx} 20.4 L${14.6 + dx} 27.4 L${16.8 + dx} 27.6 L${17.8 + dx} 20.8 Z" fill="${STEEL_EDGE}"/>
                <ellipse cx="${16.8 + dx}" cy="20.8" rx="2.1" ry="1.7" fill="${near ? c.main : c.shade}"/>`;
            break;
        case 'furs':
            sleeve = `<path d="M${15.4 + dx} 20.4 L${14.6 + dx} 27.4 L${16.8 + dx} 27.6 L${17.8 + dx} 20.8 Z" fill="${near ? skinOf(design) : tint(skinOf(design), -0.07)}"/>
                <path d="M${14.8 + dx} 25.8 L${17 + dx} 26" stroke="${c.belt}" stroke-width="1.3"/>
                <ellipse cx="${16.8 + dx}" cy="20.6" rx="1.9" ry="1.3" fill="${c.trim}"/>`;
            break;
        default:
            sleeve = `<path d="M${15.4 + dx} 20 L${14.6 + dx} 27.4 L${16.8 + dx} 27.6 L${17.8 + dx} 20.6 Z" fill="${fill}"/>
                <path d="M${14.6 + dx} 27.4 L${16.8 + dx} 27.6" stroke="${c.trim}" stroke-width="0.6"/>`;
    }
    const palm = near && (design.held === 'orb' || design.held === 'flame');
    return `${sleeve}${cuff(design, [14.7 + dx, 26.5], [16.9 + dx, 26.8])}${palm
        ? `<ellipse cx="${hand.x}" cy="${hand.y - 0.2}" rx="1.6" ry="0.95" fill="${handOf(design)}"/>`
        : `<circle cx="${hand.x}" cy="${hand.y}" r="1.25" fill="${handOf(design)}"/>`}`;
};

const capeSide = (design: ClassDesign): string => {
    const c = design.colours;
    const cloak = c.cape ? `
        <path d="M15.6 19.4 L19.8 19.6 L23.6 35.8 Q18.6 37 14.2 36 Z" fill="${c.cape}"/>` : '';
    const quiver = design.quiver ? `
        <path d="M19.4 15.2 L22.2 16 L21 24.2 L18.4 23.4 Z" fill="${WOOD_DARK}"/>
        <path d="M19.8 15.4 L19.4 13.2 M20.8 15.6 L20.8 13 M21.8 15.9 L22.4 13.8" stroke="#e8e0cc" stroke-width="0.7"/>` : '';
    return `${cloak}${quiver}${wingsAndTail(design, 'side')}`;
};

const offhandSide = (kind: Offhand | undefined, design: ClassDesign): string => {
    const c = design.colours;
    switch (kind) {
        case 'shield': return `
            <ellipse cx="12.4" cy="27" rx="1.5" ry="4.3" fill="${c.trim}"/>
            <ellipse cx="12.4" cy="27" rx="1.5" ry="4.3" fill="none" stroke="${c.light}" stroke-width="0.5"/>`;
        case 'tome': return `<rect x="11.4" y="25.8" width="2" height="4.4" rx="0.3" fill="${c.trim}"/>`;
        default: return '';
    }
};

const headgearSide = (kind: Headgear | undefined, design: ClassDesign): string => {
    const c = design.colours;
    switch (kind) {
        case 'circlet': return `
            <path d="M9.6 10.8 Q14 9.2 19.4 10.4" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.7" fill="none"/>
            <circle cx="10.6" cy="10.3" r="0.8" fill="${c.magic}" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.3"/>`;
        case 'wizardHat': return `
            <path d="M10.4 8 L15.6 1.4 Q19.4 -0.6 23 1.8 Q20 1.4 19.2 2.8 L21.6 8 Z" fill="${c.hat ?? c.main}"/>
            <ellipse cx="15.6" cy="8.4" rx="8.6" ry="1.5" fill="${c.hatShade ?? c.shade}"/>
            <path d="M10.6 7.4 Q16 6.4 21.2 7.4" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.9" fill="none"/>`;
        case 'hood': return `
            <path d="M9.4 15.4 C8.6 7 12 3.4 16 3.4 C20.6 3.4 23.6 7.6 23 14 L22.6 19.8 L18 19.6
                     C18.8 16.4 18.6 12.6 17 10.6 Q14 8.4 11.2 10.4 C10.2 11.8 9.8 13.4 10.4 15.6 Z" fill="${c.hat ?? c.main}"/>
            <path d="M18 19.6 C18.8 16.4 18.6 12.6 17 10.6" stroke="${c.hatShade ?? c.shade}" stroke-width="0.6" fill="none"/>`;
        case 'cap': return `
            <path d="M9.6 9.6 Q10.6 4.6 16.2 4.4 Q21.8 4.6 22.4 9.6 Q16 8 9.6 9.6 Z" fill="${c.hat ?? c.legs}"/>
            <path d="M20.4 6 Q25 3 27 1.4 Q24.6 4.8 21.2 7.2 Z" fill="${c.hatTrim ?? c.trim}"/>`;
        case 'headband': return `
            <path d="M9.2 10.2 Q15 8.6 22.4 10.4 L22.4 11.6 Q15 9.8 9.2 11.4 Z" fill="${c.hatTrim ?? c.trim}"/>
            <path d="M22.2 10.8 Q24.6 11 26 13.4 M22.2 11.2 Q24 12.4 24.6 14.6" stroke="${c.hatTrim ?? c.trim}" stroke-width="0.7" fill="none"/>`;
        case 'leafCrown': return `
            <path d="M9.6 10.6 Q15 8.8 22 10.6" stroke="${WOOD}" stroke-width="0.7" fill="none"/>
            <path d="M11 9.8 Q9.8 7.8 11.2 6.8 Q12.2 8.4 11 9.8 Z" fill="#7fbf5a"/>
            <path d="M16 8.8 Q15 6.4 16 5.2 Q17 6.4 16 8.8 Z" fill="#6aa848"/>
            <path d="M20.6 9.8 Q21.8 7.8 20.4 6.8 Q19.4 8.4 20.6 9.8 Z" fill="#7fbf5a"/>`;
        case 'helmet': return `
            <path d="M9.4 11.8 Q9.4 4.4 16 4.4 Q22.6 4.6 22.4 12 Z" fill="${c.helm ?? '#9aa0a8'}"/>
            <rect x="9" y="10.8" width="13.8" height="1.6" rx="0.4" fill="${c.helmShade ?? '#7a8088'}"/>
            <rect x="9.4" y="10.8" width="1.3" height="4" fill="${c.helmShade ?? '#7a8088'}"/>`;
        case 'tallHat': return `
            <rect x="11.6" y="1.4" width="8.6" height="6.6" rx="0.6" fill="${c.hat ?? c.main}"/>
            <rect x="11.6" y="5.8" width="8.6" height="1.1" fill="#c9a43a"/>
            <rect x="8.4" y="7.6" width="15" height="1.8" rx="0.6" fill="${c.hat ?? c.main}"/>`;
        case 'straw': return `
            <ellipse cx="15.6" cy="7.8" rx="11" ry="1.8" fill="#d9b54a"/>
            <path d="M10.6 7.8 Q11.2 2.6 15.6 2.6 Q20 2.6 20.6 7.8 Z" fill="#e3c35e"/>
            <rect x="10.6" y="6.4" width="10" height="1" fill="#9c2b2b"/>`;
        case 'scarf': return `
            <path d="M10 13.4 Q9 4.4 16.2 4.4 Q23 5 22.6 14.6 L20.2 17.4 Q20.8 9.6 15.4 8.6 Q11.6 8.8 10 13.4 Z" fill="${c.hat ?? c.main}"/>`;
        case 'flatCap': return `
            <path d="M9.6 10.2 Q10 4.8 16.2 4.8 Q22.4 5 22.4 10.4 Q16 9 9.6 10.2 Z" fill="${c.hat ?? c.main}"/>
            <path d="M9.8 10.2 L6.4 10.8 L10 11.2 Z" fill="${c.hat ?? c.main}"/>
            <path d="M9.8 10.2 L6.4 10.8 L10 11.2 Z" fill="#000000" opacity="0.25"/>`;
        case 'greatHelm': return `
            <path d="M9 15.6 L9 7.8 Q9.4 3.4 16 3.4 Q22.8 3.6 22.8 8.2 L22.8 15.2 Q16 16.8 9 15.6 Z" fill="${c.helm ?? '#9aa0a8'}"/>
            <rect x="8.8" y="9.6" width="5.6" height="1" rx="0.4" fill="#1e2228"/>
            <path d="M18 3.8 Q22.8 4.6 22.8 8.2 L22.8 15.2 L20.4 15.6 Z" fill="${c.helmShade ?? '#7a8088'}"/>`;
        case 'kettleHat': return `
            <ellipse cx="15.6" cy="9.6" rx="9.8" ry="1.6" fill="${c.helmShade ?? '#7a8088'}"/>
            <path d="M10 9.6 Q10.2 3.6 15.8 3.6 Q21.6 3.8 21.6 9.6 Z" fill="${c.helm ?? '#9aa0a8'}"/>`;
        default: return '';
    }
};

/** A class's whole body for one sex, with its animations. */
export const bodyFor = (design: ClassDesign, sex: SpriteSex): ClassLook => {
    const f = FRAMES[sex];
    const c = design.colours;
    const grip = held(design);
    const [gx, gy] = grip.glowAt;

    const parts: Partial<Record<LayerId, string>> = {
        shadow: `<ellipse cx="16" cy="38.3" rx="8" ry="1.8" fill="#000000" opacity="0.28"/>`,
        cape: cape(design, f) || undefined,
        legBack: leg(f.legR, design),
        legFront: leg(f.legL, design),
        armBack: arm(design, f, false),
        robe: lower(design, sex, f) + apronSkirt(design),
        torso: upper(design, sex, f),
        headgear: headgear(design.headgear, design) || undefined,
        offhand: offhand(design.offhand, design) || undefined,
        armFront: arm(design, f, true),
        glow: `<circle cx="${gx}" cy="${gy}" r="3.3" fill="${c.magic}" opacity="0.4"/>`,
        held: grip.svg || undefined,
        sparkleA: spark(gx - 1.3, gy - 2.2, 0.75),
        sparkleB: spark(gx + 1.5, gy - 2.8, 0.6),
        slash: slash(design),
        arrow: design.melee === 'shoot' ? ARROW : undefined,
        burst: `<circle cx="16" cy="22" r="6" fill="none" stroke="${c.magic}" stroke-width="1.2"/>
                <circle cx="16" cy="22" r="4.2" fill="${c.magic}" opacity="0.18"/>`,
        mark: MARK
    };

    const pivots: Partial<Record<BoneId, [number, number]>> = {
        glow: [gx, gy],
        sparkleA: [gx - 1.3, gy - 2.2],
        sparkleB: [gx + 1.5, gy - 2.8],
        legFront: [f.legL, 27],
        legBack: [f.legR, 27]
    };

    /* From behind: the front's hands and what they hold, the rest turned round. */
    const back: Partial<Record<LayerId, string>> = {
        shadow: parts.shadow,
        offhand: parts.offhand,
        legBack: parts.legBack,
        legFront: parts.legFront,
        robe: lowerBack(design, sex, f),
        torso: upperBack(design, sex, f),
        armBack: parts.armBack,
        armFront: parts.armFront,
        cape: capeBack(design, f) || undefined,
        headgear: headgearBack(design.headgear, design) || undefined,
        glow: parts.glow,
        held: parts.held,
        sparkleA: parts.sparkleA,
        sparkleB: parts.sparkleB
    };

    /* In profile: the same things in the near hand, moved to where that hand is and turned ahead. */
    const turn = SIDE_TURN[design.held] ?? 0;
    const side: Partial<Record<LayerId, string>> = {
        shadow: `<ellipse cx="16" cy="38.3" rx="6.6" ry="1.7" fill="#000000" opacity="0.28"/>`,
        cape: capeSide(design) || undefined,
        armBack: armSide(design, false),
        legBack: legSide(16.8, design),
        legFront: legSide(15.2, design),
        robe: lowerSide(design, sex),
        torso: upperSide(design, sex),
        offhand: offhandSide(design.offhand, design) || undefined,
        headgear: headgearSide(design.headgear, design) || undefined,
        armFront: armSide(design, true),
        glow: shifted(parts.glow!, turn),
        held: grip.svg ? shifted(grip.svg, turn) : undefined,
        sparkleA: shifted(parts.sparkleA!, turn),
        sparkleB: shifted(parts.sparkleB!, turn)
    };
    const sideAt = (at: [number, number]): [number, number] => toSide(at, turn);

    const views: Record<View, Partial<Record<LayerId, string>>> = { front: parts, back, side };

    return {
        id: design.id,
        name: design.name,
        parts: views,
        pivots: {
            front: pivots,
            back: pivots,
            side: {
                ...SIDE_PIVOTS,
                glow: sideAt([gx, gy]),
                sparkleA: sideAt([gx - 1.3, gy - 2.2]),
                sparkleB: sideAt([gx + 1.5, gy - 2.8])
            }
        },
        glowsAtRest: design.glowsAtRest,
        animations: animationsFor(design.melee, design.glowsAtRest, design.motion),
        walks: walksFor(design.glowsAtRest, design.motion)
    };
};
