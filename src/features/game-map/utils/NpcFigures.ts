/**
 * The people of a town as figures on the map, in place of their portraits in a circle.
 *
 * A party member's figure is their race's head on their class's body (`sprites/`). A townsperson
 * has neither, so their figure is built from what their portrait is built from
 * (`NpcPortraits.ts`):
 *
 * - their **name** gives the face: the same skin, hair and beard as the portrait, on a human head;
 * - their **trade** gives the clothes: the watchman's helmet and spear, the smith's leather apron
 *   and hammer, the official's tall hat and chain, the innkeeper's linen apron, the shepherd's
 *   straw hat, in the portrait's coat colour.
 *
 * So the figure on the street is the face in the conversation. They stand facing the player,
 * breathing, and nothing else: they do not walk, fight or cast, so they need no more than that.
 * Each breathes on a beat of their own, or a crowded market would rise and fall as one.
 */

import { hashSeed } from '../../../shared/utils/Rng';
import { leaningOf } from '../data/Names';
import { bodyFor, ClassDesign, Emblem, Garment, Headgear, Held, Offhand } from '../../sprites/data/Bodies';
import { Hair, humanIn } from '../../sprites/data/Races';
import { Figure } from '../../sprites/utils/Figures';
import { tint } from '../../sprites/utils/Tint';
import { ClassLook, SpriteSex } from '../../sprites/types';
import { npcLooks, NpcLooks } from './NpcPortraits';

/** What a kind of person wears and carries. Where it says `dress`, a woman wears a long one. */
interface Dress {
    garment: Garment | 'dress';
    held: Held;
    offhand?: Offhand;
    headgear?: Headgear;
    emblem?: Emblem;
    apron?: string;
    trim: string;
    legs: string;
}

const DRESS: Record<string, Dress> = {
    guard: { garment: 'armour', held: 'spear', headgear: 'helmet', trim: '#8b1e1e', legs: '#3a3a42' },
    clergy: { garment: 'robe', held: 'none', headgear: 'hood', emblem: 'holy', trim: '#d4a72c', legs: '#bdb39c' },
    scholar: { garment: 'robe', held: 'none', offhand: 'tome', headgear: 'flatCap', trim: '#c9a43a', legs: '#2b2440' },
    mystic: { garment: 'robe', held: 'leafstaff', headgear: 'hood', trim: '#c8a46a', legs: '#45602a' },
    official: { garment: 'robe', held: 'none', headgear: 'tallHat', emblem: 'chain', trim: '#d4a72c', legs: '#2b2b3a' },
    elder: { garment: 'robe', held: 'none', trim: '#c8b89a', legs: '#5a4a3a' },
    hospitality: { garment: 'dress', held: 'none', apron: '#f5f5f0', trim: '#e8d8b0', legs: '#4a3a2a' },
    merchant: { garment: 'dress', held: 'none', headgear: 'flatCap', trim: '#e0c070', legs: '#3a3a4a' },
    craft: { garment: 'dress', held: 'hammer', apron: '#5c3a1e', trim: '#3b2a1e', legs: '#4a3a2a' },
    labour: { garment: 'dress', held: 'none', headgear: 'flatCap', trim: '#4a423a', legs: '#4a423a' },
    country: { garment: 'dress', held: 'none', headgear: 'straw', trim: '#8a6a3e', legs: '#5a4a36' },
    witness: { garment: 'robe', held: 'none', headgear: 'scarf', trim: '#b5485b', legs: '#4a3a4a' },
    townsfolk: { garment: 'dress', held: 'none', trim: '#d8c8a0', legs: '#4a4a52' }
};

/**
 * Who they are drawn as: what their title says (*"a woman with a basket"*), or a beard, or else
 * worked out from their name — so the same person is the same every time.
 */
const sexOf = (name: string, title: string | undefined, looks: NpcLooks): SpriteSex => {
    const leaning = title ? leaningOf(title) : undefined;
    if (leaning) return leaning === 'feminine' ? 'female' : 'male';
    if (looks.beard) return 'male';
    return hashSeed(`figure-sex:${name}`) % 2 === 0 ? 'female' : 'male';
};

/** The portrait's four hair styles, as a figure's. */
const HAIR: Record<SpriteSex, Record<NpcLooks['style'], Hair>> = {
    female: { short: 'bob', long: 'long', bun: 'bun', bald: 'ponytail' },
    male: { short: 'short', long: 'long', bun: 'ponytail', bald: 'none' }
};

const bodies = new Map<string, ClassLook>();

const bodyOf = (looks: NpcLooks, sex: SpriteSex): ClassLook => {
    const key = `${looks.group}:${sex}:${looks.body}`;
    const known = bodies.get(key);
    if (known) return known;

    const dress = DRESS[looks.group] ?? DRESS.townsfolk;
    const garment: Garment = dress.garment === 'dress' ? (sex === 'female' ? 'robe' : 'tunic') : dress.garment;
    const design: ClassDesign = {
        id: `npc-${looks.group}`,
        name: looks.group,
        garment,
        held: dress.held,
        offhand: dress.offhand,
        headgear: dress.headgear,
        emblem: dress.emblem,
        apron: dress.apron,
        melee: 'swing',
        glowsAtRest: false,
        colours: {
            main: looks.body,
            shade: tint(looks.body, -0.2),
            light: tint(looks.body, 0.18),
            trim: dress.trim,
            belt: '#5b3a24',
            boots: '#3b2a1e',
            legs: dress.legs,
            magic: '#b8ffb0',
            hat: looks.garb.headColour
        }
    };
    const look = bodyFor(design, sex);
    bodies.set(key, look);
    return look;
};

/** What a townsperson is drawn from, for whoever draws them another way (`live-world/utils/Looks.ts`). */
export const npcMakings = (person: { name: string; title?: string; role?: string }) => {
    const looks = npcLooks(person.name, person.role);
    const sex = sexOf(person.name, person.title, looks);
    return { looks, sex, dress: DRESS[looks.group] ?? DRESS.townsfolk, hair: HAIR[sex][looks.style] };
};

/** A townsperson's figure, and how far through a breath they are — see `Sprite.phase`. */
export const npcFigure = (person: { name: string; title?: string; role?: string }): { figure: Figure; phase: number } => {
    const looks = npcLooks(person.name, person.role);
    const sex = sexOf(person.name, person.title, looks);
    const race = humanIn({
        skin: looks.skin,
        hair: looks.hair,
        style: HAIR[sex][looks.style],
        /* Not always the full one: on every bearded man in a town it made them all dwarves. */
        beard: sex === 'male' && looks.beard
            ? (hashSeed(`beard:${person.name}`) % 2 === 0 ? 'full' : 'small')
            : undefined
    });
    return {
        figure: { race, look: bodyOf(looks, sex), sex },
        phase: hashSeed(`breath:${person.name}`) % 2600
    };
};
