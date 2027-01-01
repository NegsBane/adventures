/**
 * The twelve classes as bodies — what each carries, wears on its head and does with its hands. The
 * drawing is `Bodies.ts`; the movement is `Animations.ts`.
 *
 * Each is meant to be told apart at the size of one map cell, from its silhouette before its
 * details: the wizard's hat, the barbarian's axe, the ranger's bow.
 *
 * A character's figure is no longer dressed in these clothes or hats: it wears whatever is in its
 * slots (`Outfits.ts`, `dressedLook` below), and the class decides only what is in the hands and
 * how it fights. The garments, hats and colours here are still each class's own look —
 * `classLook` — and the outfits borrow them: the wizard's blue robe, the cleric's white, the
 * barbarian's furs, the fighter's and the paladin's steel, the rogue's hood, the bard's cap.
 */

import { ClassLook, SpriteSex } from '../types';
import { bodyFor, ClassDesign, Held } from './Bodies';
/* A type only: `Outfits` reads the class colours from here, so a value import would be a cycle. */
import type { Wear } from './Outfits';

export const CLASS_DESIGNS: ClassDesign[] = [
    {
        id: 'fighter', name: 'Fighter', garment: 'armour', held: 'sword', offhand: 'shield', melee: 'swing',
        glowsAtRest: false,
        colours: {
            main: '#8a96a3', shade: '#66717d', light: '#c4ccd4', trim: '#b0352f', belt: '#5b3a24',
            boots: '#3b2a1e', legs: '#4a4a52', magic: '#fff2b0'
        }
    },
    {
        id: 'rogue', name: 'Rogue', garment: 'tunic', held: 'dagger', offhand: 'dagger', headgear: 'hood',
        melee: 'swing', glowsAtRest: false,
        colours: {
            main: '#3d3a40', shade: '#2a282d', light: '#55515a', trim: '#8a6a3e', belt: '#2a1d14',
            boots: '#1f1712', legs: '#2f2c2a', magic: '#c8ffb8'
        }
    },
    {
        id: 'wizard', name: 'Wizard', garment: 'robe', held: 'staff', offhand: 'tome', headgear: 'wizardHat',
        emblem: 'stars', melee: 'swing', glowsAtRest: true,
        colours: {
            main: '#2f5aa8', shade: '#244684', light: '#4a74c4', trim: '#e3c35a', belt: '#8b5a2b',
            boots: '#3a2a1c', legs: '#2a3a5a', magic: '#9ad7ff'
        }
    },
    {
        id: 'cleric', name: 'Cleric', garment: 'robe', held: 'mace', emblem: 'holy', melee: 'swing',
        glowsAtRest: false,
        colours: {
            main: '#ece6d6', shade: '#cfc6b0', light: '#fbf8f0', trim: '#d4a72c', belt: '#d4a72c',
            boots: '#5a4330', legs: '#bdb39c', magic: '#fff3a0'
        }
    },
    {
        id: 'ranger', name: 'Ranger', garment: 'tunic', held: 'bow', quiver: true, melee: 'shoot',
        glowsAtRest: false,
        colours: {
            main: '#4f7a3a', shade: '#3d602c', light: '#6a9a50', trim: '#8a6a3e', belt: '#5b3a24',
            boots: '#4a3322', legs: '#5a4a36', magic: '#c8ffb8', cape: '#355c2a'
        }
    },
    {
        id: 'barbarian', name: 'Barbarian', garment: 'furs', held: 'axe', melee: 'swing', glowsAtRest: false,
        colours: {
            main: '#7a5a3a', shade: '#5e442a', light: '#a88a66', trim: '#d8c7a8', belt: '#4a3322',
            boots: '#4a3322', legs: '#5c4632', magic: '#ffb070'
        }
    },
    {
        id: 'bard', name: 'Bard', garment: 'tunic', held: 'lute', headgear: 'cap', melee: 'swing',
        glowsAtRest: false,
        colours: {
            main: '#b03050', shade: '#8a2440', light: '#d0506e', trim: '#f0c040', belt: '#5b3a24',
            boots: '#5a3a22', legs: '#2f3a6a', magic: '#ffd0f0'
        }
    },
    {
        id: 'paladin', name: 'Paladin', garment: 'armour', held: 'sword', offhand: 'shield', emblem: 'sun',
        melee: 'swing', glowsAtRest: false,
        colours: {
            main: '#c9ced6', shade: '#9aa2ad', light: '#eef1f5', trim: '#2f5aa8', belt: '#d4a72c',
            boots: '#5b6470', legs: '#6b7480', magic: '#fff3a0', cape: '#2f5aa8'
        }
    },
    {
        id: 'warlock', name: 'Warlock', garment: 'robe', held: 'flame', offhand: 'tome', emblem: 'eye',
        melee: 'swing', glowsAtRest: true,
        colours: {
            main: '#2e2838', shade: '#1f1a28', light: '#433a52', trim: '#7cff9a', belt: '#4a2a5a',
            boots: '#1a1418', legs: '#1f1a28', magic: '#7cff9a', cape: '#1a1622'
        }
    },
    {
        id: 'sorcerer', name: 'Sorcerer', garment: 'robe', held: 'orb', headgear: 'circlet', melee: 'swing',
        glowsAtRest: true,
        colours: {
            main: '#4b2a7b', shade: '#3a1f60', light: '#6a42a3', trim: '#e3b341', belt: '#e3b341',
            boots: '#2b1a12', legs: '#3a1f60', magic: '#7ef0ff'
        }
    },
    {
        id: 'monk', name: 'Monk', garment: 'tunic', held: 'fists', headgear: 'headband', melee: 'punch',
        glowsAtRest: false,
        colours: {
            main: '#e08a2c', shade: '#c06e1a', light: '#f2a64c', trim: '#7a2a14', belt: '#7a2a14',
            boots: '#c8b090', legs: '#d07a22', magic: '#ffe7a0'
        }
    },
    {
        id: 'druid', name: 'Druid', garment: 'robe', held: 'leafstaff', headgear: 'leafCrown', emblem: 'leaf',
        melee: 'swing', glowsAtRest: true,
        colours: {
            main: '#5a7a3a', shade: '#45602a', light: '#7a9a50', trim: '#c8a46a', belt: '#7a5a32',
            boots: '#5a4026', legs: '#45602a', magic: '#b8ffb0'
        }
    }
];

/**
 * A class's body in what somebody is actually wearing (`Outfits.ts`).
 *
 * Every slot that shows is theirs: the chest dresses the body, the back gives a cape, the head a
 * helm or a hood or nothing, the feet boots or shoes, the legs plates over the trousers, the hands
 * gloves or gauntlets, and the main and off hands what is held in them. How it fights follows
 * from that — a bow shoots, an empty hand punches, anything else swings — and so does the quiver,
 * which goes with a bow. What is left of the class is how its hands are when empty (a monk's are
 * wrapped) and its magic: the glow, which shows at rest only for a class that shows it and only
 * on something a spell is worked through — a staff, an orb, a flame.
 */
export const dressedDesign = (design: ClassDesign, wear: Wear): ClassDesign => {
    const held: Held = wear.held ?? (design.held === 'fists' ? 'fists' : 'none');
    return {
        ...design,
        held,
        offhand: wear.offhand,
        melee: held === 'bow' ? 'shoot' : held === 'fists' || held === 'none' || held === 'claws' ? 'punch' : 'swing',
        quiver: held === 'bow',
        glowsAtRest: design.glowsAtRest && FOCI.includes(held),
        garment: wear.outfit.garment,
        emblem: wear.outfit.emblem,
        headgear: wear.head?.headgear,
        footwear: wear.feet.footwear,
        legPlates: wear.legs?.legPlates,
        handwear: wear.hands?.handwear,
        colours: {
            ...design.colours,
            ...wear.outfit.colours,
            boots: wear.feet.boots,
            cape: wear.cape,
            hat: wear.head?.hat,
            hatShade: wear.head?.hatShade,
            hatTrim: wear.head?.hatTrim,
            helm: wear.head?.helm,
            helmShade: wear.head?.helmShade,
            hands: wear.hands?.colour,
            legPlates: wear.legs?.colour
        }
    };
};

/** What a spell is worked through, so a glow at rest belongs on it. */
const FOCI: Held[] = ['orb', 'flame', 'staff', 'leafstaff'];

const built = new Map<string, ClassLook>();
const MOST_BUILT = 600;

/** A class's body in what is worn, for one sex — drawn once for each set of clothes and kept. */
export const dressedLook = (classId: string, wear: Wear, sex: SpriteSex, skin?: string): ClassLook => {
    const worn = [wear.outfit.id, wear.cape ?? '', wear.head?.id ?? '', wear.feet.id,
        wear.legs?.id ?? '', wear.hands?.id ?? '', wear.held ?? '', wear.offhand ?? '', skin ?? ''].join('|');
    const key = `${classId}:${worn}:${sex}`;
    let look = built.get(key);
    if (!look) {
        const design = CLASS_DESIGNS.find(one => one.id === classId) ?? CLASS_DESIGNS[0];
        const dressed = dressedDesign(design, wear);
        look = bodyFor(skin ? { ...dressed, colours: { ...dressed.colours, skin } } : dressed, sex);
        /* A skin tone that is dragged along its slider makes one for each pixel. */
        if (built.size >= MOST_BUILT) built.delete(built.keys().next().value!);
        built.set(key, look);
    }
    return look;
};

/** A class's body for one sex, drawn once and kept. */
export const classLook = (id: string, sex: SpriteSex): ClassLook => {
    const key = `${id}:${sex}`;
    let look = built.get(key);
    if (!look) {
        const design = CLASS_DESIGNS.find(one => one.id === id) ?? CLASS_DESIGNS[0];
        look = bodyFor(design, sex);
        built.set(key, look);
    }
    return look;
};
