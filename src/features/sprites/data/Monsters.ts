/**
 * Every monster in the roster (`public/assets/races.json`) as a figure on the map.
 *
 * Each is one of these:
 *
 * - **Upright** — the dead, the goblin kinds, giants, demons, fish-men, constructs: a monster's
 *   head (`MonsterHeads.ts`) on a clothed body (`Bodies.ts`), in its own skin, holding what it
 *   actually carries (`Outfits.heldForItem`, the party's vocabulary). It moves exactly as a
 *   party member does.
 * - **A beast** — four legs (`Creatures.ts`).
 * - **Something stranger** — a spider, a wisp, a swarm, a serpent, a bird, a mound, a tree
 *   (`Oddities.ts`).
 * - **A body nothing else has** — a scorpion, a crab, an insect, a centipede, a worm, a slug, a
 *   jellyfish, a fish, a household spook (`Bestiary.ts`).
 *
 * Upright monsters can carry what no clothes do (`withExtras`): a scorpion's tail, a turtle's
 * shell, a spider's legs, a face on the chest, a mouth down the belly, or no legs at all. No two
 * monsters are drawn alike (`Monsters.test.tsx`).
 *
 * One cut each, nearly always male, as asked: the few drawn female are the ones the legend makes
 * so — a hag, a harpy, a banshee, a dryad, a succubus, a rusalka, a valkyrie, the gorgon, the
 * snow woman, the weeping woman. Sized by the roster's size: a goblin stands
 * lower than a man, a giant a good deal higher. The three smallest drawings — a hand, a wisp, a
 * stitchwing — are a size up from the roster's, or they would be lost in their cell.
 *
 * A monster has no skill animation to show, and never uses one; it has every other — standing,
 * walking every way, a blow, a spell — each in its own manner where it has one (`Animations.ts`):
 * a sting, a pinch, a gore, a pounce, a peck, a spit, a lash; a hop, a slither, a scuttle, a swim,
 * a flap, a lumber, a prowl; a cast by swelling, or by rearing.
 */

import { ClassLook, LayerId, RaceLook, SpriteSex, View } from '../types';
import { ClassDesign, Emblem, Garment, Headgear, Held, Offhand, bodyFor } from './Bodies';
import { MonsterHead, monsterHead } from './MonsterHeads';
import { Beast, beastLook } from './Creatures';
import { birdLook, Bird, crawlerLook, Crawler, Floater, floaterLook, moundLook, serpentLook, Serpent, Swarm, swarmLook, treeLook } from './Oddities';
import { BestiaryBody, bestiaryLook, Manner } from './Bestiary';
import { Gait, Motion } from './Animations';
import { tint } from '../utils/Tint';

type Size = 'tiny' | 'small' | 'medium' | 'large' | 'huge' | 'gargantuan';

const BUILDS: Record<Size, { height: number; width: number }> = {
    tiny: { height: 0.55, width: 0.58 },
    small: { height: 0.8, width: 0.82 },
    medium: { height: 1, width: 1 },
    large: { height: 1.2, width: 1.16 },
    huge: { height: 1.42, width: 1.34 },
    /* Drawn across a square of four cells (`PlacedFigure.span`), so as tall as huge is in one: twice it on the map. */
    gargantuan: { height: 1.42, width: 1.34 }
};

/** An upright monster's clothes and what it carries when it has nothing of its own. */
interface Dress {
    garment: Garment;
    main: string;
    trim?: string;
    legs?: string;
    boots?: string;
    cape?: string;
    held?: Held;
    offhand?: Offhand;
    headgear?: Headgear;
    hat?: string;
    emblem?: Emblem;
    wings?: string;
    tail?: string;
    magic?: string;
    glows?: boolean;
    hover?: boolean;
    /** How it gets about, where not on foot like anybody: a hopping corpse hops (`Animations.Gait`). */
    gait?: Gait;
    /** A scorpion's tail, over the shoulder — the girtablullu's — in this colour. */
    stinger?: string;
    /** A turtle's shell on the back — a kappa's. */
    shell?: string;
    /** A spider's legs out of the back — the jorōgumo's, when she shows them. */
    spiderLegs?: string;
    /** No head at all, and the face on the chest: the blemmyae. */
    headless?: boolean;
    /** Nothing below the waist, and what hangs from it: the manananggal, flying. */
    noLegs?: boolean;
    /** A mouth down the belly, the mapinguari's, in the colour of its throat. */
    maw?: string;
}

export type MonsterDesign =
    | { plan: 'upright'; size: Size; sex?: SpriteSex; head: MonsterHead; dress: Dress }
    | { plan: 'bestiary'; size: Size; body: BestiaryBody; manner?: Manner }
    | { plan: 'beast'; size: Size; beast: Beast }
    | { plan: 'crawler'; size: Size; crawler: Crawler }
    | { plan: 'floater'; size: Size; floater: Floater }
    | { plan: 'swarm'; size: Size; swarm: Swarm }
    | { plan: 'serpent'; size: Size; serpent: Serpent }
    | { plan: 'bird'; size: Size; bird: Bird }
    | { plan: 'mound'; size: Size; colour: string; eyes: string }
    | { plan: 'tree'; size: Size; bark: string; leaves: string; eyes: string };

const SKULL = '#e8e2cc';

const DESIGNS: Record<string, MonsterDesign> = {
    /* ---- The dead ---- */
    zombie: {
        plan: 'upright', size: 'medium',
        head: { skin: '#9bb08a', eyes: '#d8d0a0', hair: { style: 'short', colour: '#4a3a2a' }, brow: true },
        dress: { garment: 'tunic', main: '#6b5d4a', legs: '#4a4238', held: 'claws' }
    },
    skeleton_warrior: {
        plan: 'upright', size: 'medium',
        head: { skin: SKULL, eyes: '#7cc8ff', face: 'skull' },
        dress: { garment: 'furs', main: '#5a4a3a', trim: '#7a6a58', legs: SKULL, emblem: 'ribs', held: 'sword' }
    },
    skeleton_archer: {
        plan: 'upright', size: 'medium',
        head: { skin: SKULL, eyes: '#7cc8ff', face: 'skull' },
        dress: { garment: 'furs', main: '#4a5a3a', trim: '#6a7a58', legs: SKULL, emblem: 'ribs', held: 'bow' }
    },
    wight: {
        plan: 'upright', size: 'medium',
        head: { skin: '#b8c4c8', eyes: '#7cc8ff', glowing: true, hair: { style: 'long', colour: '#d8d8d8' }, brow: true },
        dress: { garment: 'armour', main: '#4a4f58', trim: '#2a2e36', cape: '#2a2a34', held: 'sword' }
    },
    ghoul: {
        plan: 'upright', size: 'medium',
        head: { skin: '#8a9a7a', eyes: '#ffd060', glowing: true, fangs: true, ears: 'pointed' },
        dress: { garment: 'furs', main: '#4a4238', trim: '#5a5248', legs: '#6a7a5a', held: 'claws' }
    },
    revenant: {
        plan: 'upright', size: 'medium',
        head: { skin: '#a8a090', eyes: '#ff6040', glowing: true, hair: { style: 'short', colour: '#2a2420' }, brow: true },
        dress: { garment: 'armour', main: '#7a6a58', trim: '#5a2a1a', held: 'axe' }
    },
    wraith: {
        plan: 'upright', size: 'medium',
        head: { skin: '#1a1a24', eyes: '#a0d8ff', glowing: true, ears: 'none' },
        dress: { garment: 'shroud', main: '#2a2a3a', trim: '#3a3a4e', headgear: 'hood', held: 'claws', hover: true }
    },
    lich: {
        plan: 'upright', size: 'medium',
        head: { skin: SKULL, eyes: '#7cff9a', face: 'skull' },
        dress: { garment: 'robe', main: '#3a2a5a', trim: '#d4a72c', headgear: 'circlet', held: 'staff', magic: '#7cff9a', glows: true }
    },
    skeleton_captain: {
        plan: 'upright', size: 'medium',
        head: { skin: SKULL, eyes: '#ffb040', face: 'skull' },
        dress: { garment: 'armour', main: '#6a6058', trim: '#8b1e1e', cape: '#5a1414', legs: SKULL, headgear: 'helmet', held: 'sword', offhand: 'shield' }
    },
    crawling_hand: { plan: 'crawler', size: 'small', crawler: { coat: '#c8b8a0', eyes: '#c8b8a0', hand: true } },
    frozen_dead: {
        plan: 'upright', size: 'medium',
        head: { skin: '#a8d0e8', eyes: '#e0f8ff', glowing: true, hair: { style: 'short', colour: '#e8f4ff' } },
        dress: { garment: 'tunic', main: '#5a7a9a', legs: '#4a6a8a', held: 'claws' }
    },
    mummy: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d8cfb4', eyes: '#ffd060', face: 'wraps', faceColour: '#d8cfb4', ears: 'none' },
        dress: { garment: 'tunic', main: '#d8cfb4', trim: '#b8af94', legs: '#c8bfa4', boots: '#b8af94', emblem: 'wraps', held: 'claws' }
    },
    oathbound_knight: {
        plan: 'upright', size: 'medium',
        head: { skin: '#2a2a30', eyes: '#ff4040', face: 'helm', faceColour: '#3a3a44' },
        dress: { garment: 'armour', main: '#2e2e36', trim: '#8b1e1e', cape: '#4a1010', held: 'sword', magic: '#ff4040' }
    },

    /* ---- Dragons and their kin ---- */
    dragon: {
        plan: 'beast', size: 'huge',
        beast: { coat: '#b04a32', light: '#f0c890', eyes: '#f4c430', head: 'lizard', tail: 'spiked', horns: '#4a3a30', wings: '#8a3424', spines: '#6a2a1a', magic: '#ff8030' }
    },
    wyvern: {
        plan: 'beast', size: 'large',
        beast: { coat: '#5a7a3a', light: '#b8c890', eyes: '#f4c430', head: 'lizard', tail: 'spiked', horns: '#3a3020', wings: '#4a6030' }
    },
    drake: {
        plan: 'beast', size: 'large',
        beast: { coat: '#a8602a', light: '#e8c090', eyes: '#f4c430', head: 'lizard', tail: 'lizard', spines: '#7a3a1a', squat: true, magic: '#ff8030' }
    },
    hydra: {
        plan: 'beast', size: 'huge',
        beast: { coat: '#3a7a6a', light: '#b8d8b0', eyes: '#f4c430', head: 'lizard', tail: 'lizard', heads: 3, spines: '#2a5a4a' }
    },
    dragonet: {
        plan: 'beast', size: 'medium',
        beast: { coat: '#3a8a76', light: '#bfe2c4', eyes: '#f4c430', head: 'lizard', tail: 'lizard', horns: '#e8dcc0', wings: '#2e6a5a', magic: '#9ad7ff' }
    },

    /* ---- Giants ---- */
    giant: {
        plan: 'upright', size: 'huge',
        head: { skin: '#d9a877', eyes: '#3a2a1a', hair: { style: 'long', colour: '#7a4a22' }, beard: '#7a4a22', brow: true },
        dress: { garment: 'furs', main: '#7a5a3a', trim: '#a88a66', legs: '#5c4632', held: 'mace' }
    },
    troll: {
        plan: 'upright', size: 'large',
        head: { skin: '#6a8a5a', eyes: '#e8d040', tusks: true, ears: 'long', hair: { style: 'wild', colour: '#2a3a2a' }, brow: true },
        dress: { garment: 'furs', main: '#4a3a2a', trim: '#6a5a3a', legs: '#6a8a5a', held: 'claws' }
    },
    ogre: {
        plan: 'upright', size: 'large',
        head: { skin: '#b89a6a', eyes: '#3a2a1a', tusks: true, brow: true },
        dress: { garment: 'furs', main: '#6b4a2a', trim: '#8a6a3a', legs: '#5a4026', held: 'mace' }
    },
    cyclops: {
        plan: 'upright', size: 'huge',
        head: { skin: '#c8a07a', eyes: '#5a3a1a', face: 'cyclops', brow: true },
        dress: { garment: 'furs', main: '#5a4a32', trim: '#8a7a5a', legs: '#4a3a2a', held: 'mace' }
    },
    troll_hag: {
        plan: 'upright', size: 'large', sex: 'female',
        head: { skin: '#7a9a6a', eyes: '#e8d040', tusks: true, ears: 'long', hair: { style: 'long', colour: '#3a4a2a' } },
        dress: { garment: 'robe', main: '#4a3a3a', trim: '#6a5a3a', held: 'claws' }
    },

    /* ---- Vampires ---- */
    vampire: {
        plan: 'upright', size: 'medium',
        head: { skin: '#e8e0e8', eyes: '#c0102a', glowing: true, fangs: true, ears: 'pointed', hair: { style: 'short', colour: '#1a1a1a' } },
        dress: { garment: 'tunic', main: '#2a1a2a', trim: '#8b1e1e', legs: '#1a1418', cape: '#5a0a1a', held: 'claws' }
    },
    vampire_thrall: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d8d0d0', eyes: '#c0102a', glowing: true, fangs: true, ears: 'pointed', hair: { style: 'wild', colour: '#3a3030' } },
        dress: { garment: 'tunic', main: '#4a3a3a', trim: '#2a2020', legs: '#3a3030', held: 'claws' }
    },
    dhampir: {
        plan: 'upright', size: 'medium',
        head: { skin: '#e8d8d0', eyes: '#a02030', ears: 'pointed', hair: { style: 'long', colour: '#2a1a1a' } },
        dress: { garment: 'tunic', main: '#3a2a2a', trim: '#8b1e1e', legs: '#2a2020', cape: '#3a0a10', held: 'dagger', offhand: 'dagger' }
    },

    /* ---- Aberrations ---- */
    midnight_preacher: {
        plan: 'upright', size: 'medium',
        head: { skin: '#dfe4f2', eyes: '#dfe4f2', face: 'blank', ears: 'none' },
        dress: { garment: 'robe', main: '#14182e', trim: '#c8d0e8', cape: '#0c1020', held: 'none', magic: '#c8d8ff' }
    },
    bellwraith: { plan: 'floater', size: 'large', floater: { kind: 'bell', colour: '#a8783a', eyes: '#7ce0d0', magic: '#9af0e0' } },
    benthic_bloom: { plan: 'serpent', size: 'huge', serpent: { kind: 'bloom', colour: '#8a4a7a', belly: '#e8c8a0', eyes: '#9af0d0' } },

    /* ---- Elementals ---- */
    fire_elemental: { plan: 'floater', size: 'large', floater: { kind: 'flame', colour: '#ff7a2a', eyes: '#7a1a0a', magic: '#ffd060' } },
    water_elemental: { plan: 'floater', size: 'large', floater: { kind: 'wave', colour: '#3a8ac8', eyes: '#e0f4ff', magic: '#9ad7ff' } },
    earth_elemental: {
        plan: 'upright', size: 'large',
        head: { skin: '#8a7a62', eyes: '#ffb040', glowing: true, face: 'stone', ears: 'none', brow: true },
        dress: { garment: 'furs', main: '#6a5a48', trim: '#8a7a62', legs: '#8a7a62', boots: '#6a5a48', held: 'fists' }
    },
    air_elemental: { plan: 'floater', size: 'large', floater: { kind: 'cloud', colour: '#c8d8e8', eyes: '#5a7a9a', magic: '#e0f4ff' } },
    muckling: {
        plan: 'upright', size: 'small',
        head: { skin: '#6a6a3a', eyes: '#e8e0a0', bigEyes: true, brow: true, ears: 'none' },
        dress: { garment: 'furs', main: '#4a4a28', trim: '#7a7a48', legs: '#5a5a32', boots: '#3a3a20', held: 'claws' }
    },

    /* ---- Beasts ---- */
    dire_wolf: { plan: 'beast', size: 'large', beast: { coat: '#6a6a72', light: '#a8a8b0', eyes: '#f4c430', head: 'wolf', tail: 'bushy' } },
    cave_bear: { plan: 'beast', size: 'large', beast: { coat: '#5a3a22', eyes: '#2a1a10', head: 'bear', tail: 'stub', squat: true } },
    giant_spider: { plan: 'crawler', size: 'large', crawler: { coat: '#3a3030', eyes: '#e03030', mark: '#b0302a' } },
    giant_rat: { plan: 'beast', size: 'small', beast: { coat: '#7a6a5a', light: '#a89888', eyes: '#e03030', head: 'rat', tail: 'thin' } },
    boar: { plan: 'beast', size: 'medium', beast: { coat: '#5a4030', eyes: '#2a1a10', head: 'boar', tail: 'stub', spines: '#3a2a1a', squat: true } },
    giant_toad: { plan: 'beast', size: 'large', beast: { coat: '#7a8a3a', light: '#c8c890', eyes: '#e8c040', head: 'toad', tail: 'none', squat: true } },
    frost_whelp: { plan: 'beast', size: 'medium', beast: { coat: '#e8eef4', light: '#ffffff', eyes: '#7ac8ff', head: 'wolf', tail: 'bushy', magic: '#bfe8ff' } },
    doldrum_lynx: {
        plan: 'beast', size: 'large',
        beast: { coat: '#d8b478', light: '#f4e4c0', eyes: '#c86a1a', head: 'cat', tail: 'stub', pattern: { kind: 'spots', colour: '#a87a42' } }
    },
    furrowmaw: { plan: 'beast', size: 'large', beast: { coat: '#4a3a34', light: '#c89a8a', eyes: '#1a1414', head: 'rat', tail: 'stub', spines: '#2a201c', squat: true, gait: 'lumber' } },
    roc: { plan: 'bird', size: 'huge', bird: { coat: '#8a6a3a', light: '#d8c098', eyes: '#e8c040' } },

    /* ---- Hybrids ---- */
    chimera: {
        plan: 'beast', size: 'large',
        beast: { coat: '#c89a4a', mane: '#8a5a2a', eyes: '#f4c430', head: 'lion', tail: 'lizard', horns: '#d8d0b8', magic: '#ff8030' }
    },
    manticore: {
        plan: 'beast', size: 'large',
        beast: { coat: '#b07a3a', mane: '#6a3a1a', eyes: '#e04030', head: 'lion', tail: 'spiked', wings: '#5a3a2a' }
    },
    griffin: {
        plan: 'beast', size: 'large',
        beast: { coat: '#c89a4a', light: '#f4f0e4', eyes: '#e8c040', head: 'eagle', tail: 'tuft', wings: '#8a6a3a' }
    },
    harpy: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#e8c8a8', eyes: '#e8c040', glowing: true, hair: { style: 'long', colour: '#5a3a2a' }, ears: 'pointed' },
        dress: { garment: 'tunic', main: '#7a5a3a', trim: '#a88a5a', legs: '#c8a040', wings: '#7a5a3a', held: 'claws', hover: true }
    },
    centaur: { plan: 'beast', size: 'large', beast: { coat: '#8b5a2b', light: '#c8a070', eyes: '#2a1b10', head: 'centaur', tail: 'bushy' } },
    minotaur: {
        plan: 'upright', size: 'large',
        head: { skin: '#6a4a32', eyes: '#e04030', glowing: true, snout: 'bull', horns: { colour: '#e8dcc0', kind: 'bull' } },
        dress: { garment: 'furs', main: '#4a3020', trim: '#7a5a3a', legs: '#6a4a32', held: 'axe' }
    },
    palehorn: { plan: 'beast', size: 'large', beast: { coat: '#d8d4c8', light: '#ffffff', eyes: '#3a5a7a', head: 'bear', tail: 'stub', antlers: '#8a7050', squat: true } },
    basilisk: {
        plan: 'beast', size: 'medium',
        beast: { coat: '#5a6a3a', light: '#a8b880', eyes: '#e8d040', head: 'lizard', tail: 'lizard', spines: '#3a4a2a', squat: true, magic: '#c8ff60' }
    },
    cobwright: {
        plan: 'upright', size: 'medium',
        head: { skin: '#b8b0c0', eyes: '#2a2a4a', bigEyes: true, ears: 'none', hair: { style: 'bun', colour: '#f0f0f8' } },
        dress: { garment: 'robe', main: '#d8d8e4', trim: '#8a8aa8', held: 'claws', magic: '#f0f0ff' }
    },

    /* ---- Demons ---- */
    imp: {
        plan: 'upright', size: 'tiny',
        head: { skin: '#c0402a', eyes: '#ffd040', glowing: true, ears: 'pointed', horns: { colour: '#3a1a10' } },
        dress: { garment: 'furs', main: '#6a1a10', trim: '#8a2a1a', legs: '#c0402a', wings: '#8a2a1a', tail: '#c0402a', held: 'claws', hover: true, magic: '#ff6020' }
    },
    demon_brute: {
        plan: 'upright', size: 'large',
        head: { skin: '#8a2a2a', eyes: '#ffb030', glowing: true, tusks: true, brow: true, horns: { colour: '#2a1a10' } },
        dress: { garment: 'furs', main: '#3a2020', trim: '#5a3020', legs: '#8a2a2a', tail: '#8a2a2a', held: 'axe', magic: '#ff6020' }
    },
    succubus: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#c8607a', eyes: '#f0c040', glowing: true, hair: { style: 'long', colour: '#2a1a2a' }, horns: { colour: '#2a1a2a' } },
        dress: { garment: 'robe', main: '#4a1a3a', trim: '#c8a040', wings: '#5a1a3a', tail: '#c8607a', held: 'claws', magic: '#ff80c0' }
    },
    hell_hound: {
        plan: 'beast', size: 'medium',
        beast: { coat: '#2a2020', light: '#4a3030', eyes: '#ff6020', glowingEyes: true, head: 'wolf', tail: 'thin', magic: '#ff6020' }
    },
    archdemon: {
        plan: 'upright', size: 'huge',
        head: { skin: '#6a1a2a', eyes: '#ffd040', glowing: true, tusks: true, brow: true, horns: { colour: '#1a1010' } },
        dress: { garment: 'armour', main: '#2a1a1a', trim: '#b07a20', wings: '#3a1010', tail: '#6a1a2a', held: 'axe', magic: '#ff6020' }
    },

    /* ---- Spirits ---- */
    will_o_wisp: { plan: 'floater', size: 'small', floater: { kind: 'wisp', colour: '#a0e8ff', eyes: '#1a1414' } },
    dryad: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#a8c890', eyes: '#3a6a2a', ears: 'pointed', hair: { style: 'long', colour: '#4a7a3a' } },
        dress: { garment: 'robe', main: '#5a8a3a', trim: '#c8a46a', headgear: 'leafCrown', held: 'leafstaff', magic: '#b8ffb0' }
    },
    banshee: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#d8e0e8', eyes: '#a0d8ff', glowing: true, hair: { style: 'long', colour: '#e8eef4' } },
        dress: { garment: 'shroud', main: '#c8d0d8', trim: '#a8b0b8', held: 'claws', hover: true, magic: '#a0d8ff' }
    },
    bog_sprite: {
        plan: 'upright', size: 'tiny',
        head: { skin: '#8ab87a', eyes: '#e8f040', glowing: true, ears: 'long', hair: { style: 'wild', colour: '#5a7a3a' } },
        dress: { garment: 'tunic', main: '#4a6a3a', trim: '#8ab87a', legs: '#8ab87a', wings: '#c8e8c8', held: 'none', hover: true, magic: '#e8f040' }
    },
    shadow: {
        plan: 'upright', size: 'medium',
        head: { skin: '#14141a', eyes: '#c8c8ff', glowing: true, ears: 'none' },
        dress: { garment: 'shroud', main: '#1a1a22', trim: '#2a2a36', held: 'claws', hover: true }
    },
    hag: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#8a9a6a', eyes: '#e8d040', ears: 'pointed', hair: { style: 'wild', colour: '#c8c8c0' } },
        dress: { garment: 'robe', main: '#3a3a2a', trim: '#5a5a3a', headgear: 'hood', held: 'staff', magic: '#7cff9a' }
    },
    elderwood_walker: { plan: 'tree', size: 'huge', bark: '#6a4a2a', leaves: '#4a7a2a', eyes: '#c8ff80' },

    /* ---- Constructs ---- */
    golem: {
        plan: 'upright', size: 'large',
        head: { skin: '#9a9488', eyes: '#7ac8ff', glowing: true, face: 'stone', ears: 'none', brow: true },
        dress: { garment: 'furs', main: '#7a746a', trim: '#9a9488', legs: '#9a9488', boots: '#7a746a', held: 'fists' }
    },
    hollow_armor: {
        plan: 'upright', size: 'medium',
        head: { skin: '#2a2a30', eyes: '#7ac8ff', face: 'helm', faceColour: '#9aa2ad' },
        dress: { garment: 'armour', main: '#9aa2ad', trim: '#5a6270', legs: '#7a828c', boots: '#5a6270', held: 'sword', offhand: 'shield' }
    },
    gargoyle: {
        plan: 'upright', size: 'medium',
        head: { skin: '#7a7a80', eyes: '#ff8040', glowing: true, face: 'stone', ears: 'pointed', horns: { colour: '#5a5a60' }, fangs: true },
        dress: { garment: 'furs', main: '#5a5a60', trim: '#7a7a80', legs: '#7a7a80', boots: '#5a5a60', wings: '#6a6a70', held: 'claws' }
    },
    grave_moss: { plan: 'mound', size: 'medium', colour: '#4a6a3a', eyes: '#c8ff80' },
    scarecrow: {
        plan: 'upright', size: 'medium',
        head: { skin: '#c8a870', eyes: '#1a1414', face: 'sack', ears: 'none' },
        dress: { garment: 'tunic', main: '#6a5a8a', trim: '#c8a040', legs: '#5a4a3a', headgear: 'straw', held: 'claws' }
    },
    stitched_man: {
        plan: 'upright', size: 'large',
        head: { skin: '#b8a890', eyes: '#ffd060', glowing: true, face: 'stitches', brow: true, hair: { style: 'short', colour: '#3a3a3a' } },
        dress: { garment: 'furs', main: '#4a3a2a', trim: '#6a5a4a', legs: '#a89880', emblem: 'stitches', held: 'fists' }
    },

    /* ---- The goblin kinds and other folk ---- */
    goblin: {
        plan: 'upright', size: 'small',
        head: { skin: '#7aa04a', eyes: '#e8d040', bigEyes: true, ears: 'long', fangs: true },
        dress: { garment: 'tunic', main: '#6b4a2a', trim: '#4a3a24', legs: '#4a3a2a', held: 'dagger' }
    },
    orc: {
        plan: 'upright', size: 'medium',
        head: { skin: '#7fa05a', eyes: '#3a1a10', tusks: true, ears: 'pointed', hair: { style: 'mohawk', colour: '#1e1a18' }, brow: true },
        dress: { garment: 'tunic', main: '#5a4a3a', trim: '#8a6a3e', legs: '#3a3228', held: 'axe' }
    },
    kobold: {
        plan: 'upright', size: 'small',
        head: { skin: '#8a6a52', eyes: '#e8c040', bigEyes: true, ears: 'long', beard: '#5a4a3e', brow: true },
        dress: { garment: 'tunic', main: '#3e4a5a', trim: '#7a6a4a', legs: '#4a3a2e', headgear: 'flatCap', hat: '#8a3a2a', held: 'hammer' }
    },
    cynocephalus: {
        plan: 'upright', size: 'medium',
        head: { skin: '#b8925a', eyes: '#e8c040', snout: 'dog', ears: 'pointed' },
        dress: { garment: 'tunic', main: '#7a3a2a', trim: '#d8b060', legs: '#b8925a', held: 'spear' }
    },
    reedscale: {
        plan: 'upright', size: 'medium',
        head: { skin: '#4a7a4a', eyes: '#e8d040', glowing: true, snout: 'lizard', ears: 'none' },
        dress: { garment: 'furs', main: '#5a4a32', trim: '#8a7a4a', legs: '#4a7a4a', tail: '#4a7a4a', held: 'spear', offhand: 'shield' }
    },
    goblin_sapper: {
        plan: 'upright', size: 'small',
        head: { skin: '#6a904a', eyes: '#e8d040', bigEyes: true, ears: 'long' },
        dress: { garment: 'tunic', main: '#4a3a2a', trim: '#c8a040', legs: '#3a2e24', headgear: 'flatCap', hat: '#5a4a3a', held: 'hammer' }
    },
    orc_archer: {
        plan: 'upright', size: 'medium',
        head: { skin: '#7a9a56', eyes: '#3a1a10', tusks: true, ears: 'pointed', hair: { style: 'ponytail', colour: '#1e1a18' } },
        dress: { garment: 'tunic', main: '#4a5a3a', trim: '#8a6a3e', legs: '#3a3228', held: 'bow' }
    },
    hobgoblin: {
        plan: 'upright', size: 'medium',
        head: { skin: '#8a8a52', eyes: '#e8c040', ears: 'long', hair: { style: 'wild', colour: '#3a2a1a' }, brow: true },
        dress: { garment: 'armour', main: '#8a8478', trim: '#6a5a3a', legs: '#5a4a3a', held: 'mace' }
    },
    bandit_captain: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d9a877', eyes: '#2a1b10', hair: { style: 'short', colour: '#3a2a1a' }, beard: '#3a2a1a' },
        dress: { garment: 'tunic', main: '#3d3a40', trim: '#8a6a3e', legs: '#2f2c2a', cape: '#7a2a2a', held: 'sword' }
    },
    kobold_shaman: {
        plan: 'upright', size: 'small',
        head: { skin: '#8a6a52', eyes: '#ffd060', glowing: true, ears: 'long', beard: '#c8c0b0', brow: true },
        dress: { garment: 'robe', main: '#5a3a6a', trim: '#d4a72c', held: 'staff', magic: '#ffb070', glows: true }
    },
    mudfolk: {
        plan: 'upright', size: 'medium',
        head: { skin: '#6a5a3a', eyes: '#e8c040', glowing: true, ears: 'none' },
        dress: { garment: 'furs', main: '#4a3e2a', trim: '#6a5a3a', legs: '#6a5a3a', boots: '#4a3e2a', held: 'claws' }
    },

    /* ---- The sea ---- */
    sea_serpent: { plan: 'serpent', size: 'huge', serpent: { kind: 'serpent', colour: '#2e6a7a', eyes: '#e8f040' } },
    kraken: { plan: 'serpent', size: 'huge', serpent: { kind: 'kraken', colour: '#8a3a4a', eyes: '#f4c430' } },
    merrow: {
        plan: 'upright', size: 'large',
        head: { skin: '#5a8a7a', eyes: '#e8f040', glowing: true, snout: 'fish', ears: 'fin', hair: { style: 'long', colour: '#2a4a3a' } },
        dress: { garment: 'furs', main: '#2a4a3a', trim: '#5a8a7a', legs: '#5a8a7a', held: 'spear' }
    },
    sailfin: {
        plan: 'upright', size: 'medium',
        head: { skin: '#4a6a9a', eyes: '#f0e8c0', snout: 'lizard', ears: 'fin', hair: { style: 'mohawk', colour: '#e87a3a' } },
        dress: { garment: 'furs', main: '#c8a868', trim: '#e87a3a', legs: '#4a6a9a', held: 'spear' }
    },

    /* ---- Swarms ---- */
    rat_swarm: { plan: 'swarm', size: 'medium', swarm: { critter: 'rat', colour: '#7a6a5a', eyes: '#e03030' } },
    bat_swarm: { plan: 'swarm', size: 'medium', swarm: { critter: 'bat', colour: '#3a3030', eyes: '#e03030' } },
    insect_swarm: { plan: 'swarm', size: 'medium', swarm: { critter: 'bug', colour: '#3a5a2a', eyes: '#3a5a2a' } },
    crow_flock: { plan: 'swarm', size: 'medium', swarm: { critter: 'crow', colour: '#1e1e24', eyes: '#f4c430' } },
    stitchwing: { plan: 'bird', size: 'small', bird: { coat: '#c8bca4', light: '#f0ead8', eyes: '#3a2a3a', proboscis: true, hover: true } },

    /* ---- The dead, from the old stories ---- */
    draugr: {
        plan: 'upright', size: 'large',
        head: { skin: '#4a5a5a', eyes: '#e8f0ff', glowing: true, hair: { style: 'long', colour: '#c8c0a8' }, beard: '#c8c0a8', brow: true },
        dress: { garment: 'armour', main: '#5a5048', trim: '#b08a3a', legs: '#3a3a34', held: 'axe' }
    },
    nachzehrer: {
        plan: 'upright', size: 'medium',
        head: { skin: '#a8a890', eyes: '#c03030', glowing: true, hair: { style: 'short', colour: '#3a3028' }, fangs: true },
        dress: { garment: 'robe', main: '#d8d0c0', trim: '#a89880', held: 'claws' }
    },
    dullahan: {
        plan: 'upright', size: 'medium',
        head: { skin: '#c8c0a0', eyes: '#7cff9a', glowing: true, face: 'skull' },
        dress: { garment: 'armour', main: '#1e1e24', trim: '#5a7a3a', cape: '#141418', held: 'mace', magic: '#7cff9a' }
    },
    ankou: {
        plan: 'upright', size: 'medium',
        head: { skin: SKULL, eyes: '#a0d8ff', glowing: true, face: 'skull' },
        dress: { garment: 'robe', main: '#1a1a20', trim: '#3a3a44', headgear: 'hood', held: 'spear', magic: '#a0d8ff' }
    },
    fext: {
        plan: 'upright', size: 'medium',
        head: { skin: '#c8b8a0', eyes: '#ffb040', glowing: true, hair: { style: 'short', colour: '#2a2420' }, brow: true },
        dress: { garment: 'armour', main: '#3a4a6a', trim: '#c8a040', legs: '#e8e0d0', held: 'sword' }
    },
    bloody_bones: {
        plan: 'upright', size: 'medium',
        head: { skin: '#b0403a', eyes: '#ffe060', glowing: true, fangs: true, brow: true, ears: 'none' },
        dress: { garment: 'furs', main: '#8a2a24', trim: '#e8e2cc', legs: '#b0403a', emblem: 'ribs', held: 'claws' }
    },

    /* ---- Vampires, from the old stories ---- */
    strigoi: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d8d0c8', eyes: '#5aa0e8', glowing: true, fangs: true, ears: 'pointed', hair: { style: 'wild', colour: '#a03a1a' } },
        dress: { garment: 'tunic', main: '#3a2a20', trim: '#6a4a3a', legs: '#2a2018', cape: '#2a1a14', held: 'claws' }
    },
    vrykolakas: {
        plan: 'upright', size: 'medium',
        head: { skin: '#8a6a6a', eyes: '#e03030', glowing: true, fangs: true, brow: true, hair: { style: 'short', colour: '#1a1a1a' }, beard: '#1a1a1a' },
        dress: { garment: 'tunic', main: '#2a2a3a', trim: '#5a5a6a', legs: '#1a1a24', held: 'claws' }
    },

    /* ---- Dragons and serpents, from the old stories ---- */
    jaculus: { plan: 'beast', size: 'tiny', beast: { coat: '#6a8a3a', light: '#c8d890', eyes: '#e8d040', head: 'lizard', tail: 'lizard', wings: '#4a6a2a' } },
    amphisbaena: { plan: 'serpent', size: 'medium', serpent: { kind: 'serpent', colour: '#8a5a2a', belly: '#d8b880', eyes: '#e8d040' } },
    tatzelwurm: { plan: 'beast', size: 'medium', beast: { coat: '#8a7a5a', light: '#c8b890', eyes: '#7cc84a', head: 'cat', tail: 'lizard', squat: true } },
    knucker: { plan: 'serpent', size: 'large', serpent: { kind: 'serpent', colour: '#3a5a3a', belly: '#9ab88a', eyes: '#e8d040' } },
    lindworm: { plan: 'beast', size: 'large', beast: { coat: '#7a4a6a', light: '#d8b8c8', eyes: '#f4c430', head: 'lizard', tail: 'lizard', spines: '#4a2a3a', squat: true } },
    peluda: { plan: 'beast', size: 'large', beast: { coat: '#4a6a2a', light: '#a8b870', eyes: '#e8a030', head: 'lizard', tail: 'spiked', spines: '#2a3a1a', squat: true, magic: '#ff8030' } },
    zmey: { plan: 'beast', size: 'huge', beast: { coat: '#3a6a3a', light: '#c8d8a0', eyes: '#ff8030', head: 'lizard', tail: 'spiked', heads: 3, wings: '#2a4a2a', horns: '#d8d0b8', magic: '#ff8030' } },
    tarasque: { plan: 'beast', size: 'huge', beast: { coat: '#6a5a3a', mane: '#8a6a2a', eyes: '#f4c430', head: 'lion', tail: 'spiked', spines: '#4a3a24', squat: true } },

    /* ---- Giants, from the old stories ---- */
    fomorian: {
        plan: 'upright', size: 'huge',
        head: { skin: '#7a8a8a', eyes: '#e8d040', glowing: true, tusks: true, brow: true, horns: { colour: '#3a3020' }, hair: { style: 'wild', colour: '#2a3a3a' } },
        dress: { garment: 'furs', main: '#3a4a4a', trim: '#5a6a6a', legs: '#4a5a5a', held: 'mace' }
    },
    laestrygonian: {
        plan: 'upright', size: 'huge',
        head: { skin: '#c89060', eyes: '#3a2a1a', brow: true, hair: { style: 'curly', colour: '#2a1a10' }, beard: '#2a1a10' },
        dress: { garment: 'tunic', main: '#8a6a40', trim: '#c8a060', legs: '#c89060', held: 'spear' }
    },
    hecatoncheir: {
        plan: 'upright', size: 'huge',
        head: { skin: '#a89080', eyes: '#e8f0ff', glowing: true, brow: true, hair: { style: 'wild', colour: '#5a4a3a' }, beard: '#5a4a3a' },
        dress: { garment: 'furs', main: '#5a4a3a', trim: '#8a7a5a', legs: '#a89080', held: 'fists' }
    },
    argus: {
        plan: 'upright', size: 'huge',
        head: { skin: '#c8a080', eyes: '#3a7ac8', bigEyes: true, hair: { style: 'short', colour: '#4a3020' }, beard: '#4a3020' },
        dress: { garment: 'tunic', main: '#5a6a8a', trim: '#c8a040', emblem: 'eye', held: 'mace' }
    },
    woodwose: {
        plan: 'upright', size: 'large',
        head: { skin: '#a07a50', eyes: '#3a2a1a', brow: true, hair: { style: 'wild', colour: '#5a3a1a' }, beard: '#5a3a1a' },
        dress: { garment: 'furs', main: '#6a4a2a', trim: '#8a6a3a', legs: '#6a4a2a', held: 'mace' }
    },
    gryla: {
        plan: 'upright', size: 'huge', sex: 'female',
        head: { skin: '#9a8a7a', eyes: '#e8d040', tusks: true, brow: true, ears: 'long', hair: { style: 'long', colour: '#c8c8c0' } },
        dress: { garment: 'robe', main: '#4a3a3a', trim: '#6a5a4a', held: 'claws' }
    },

    /* ---- Aberrations, from the old stories ---- */
    nuckelavee: { plan: 'beast', size: 'large', beast: { coat: '#b0403a', light: '#d87a6a', eyes: '#ff4020', glowingEyes: true, head: 'centaur', tail: 'thin' } },
    drekavac: {
        plan: 'upright', size: 'medium',
        head: { skin: '#5a5a4a', eyes: '#e8f040', glowing: true, bigEyes: true, ears: 'long' },
        dress: { garment: 'furs', main: '#3a3a30', trim: '#5a5a4a', legs: '#5a5a4a', held: 'claws' }
    },

    /* ---- The alchemists’ elementals, and others ---- */
    salamander: { plan: 'beast', size: 'small', beast: { coat: '#e0502a', light: '#ffc060', eyes: '#ffe080', glowingEyes: true, head: 'lizard', tail: 'lizard', spines: '#a02a10', squat: true, magic: '#ffb030' } },
    sylph: {
        plan: 'upright', size: 'small', sex: 'female',
        head: { skin: '#d8e8f4', eyes: '#7ac8ff', glowing: true, ears: 'pointed', hair: { style: 'long', colour: '#e8f4ff' } },
        dress: { garment: 'robe', main: '#c8dcf0', trim: '#9ab8d8', wings: '#e8f4ff', held: 'none', hover: true, magic: '#e0f4ff' }
    },
    undine: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#a8d0e0', eyes: '#e0f8ff', glowing: true, ears: 'fin', hair: { style: 'long', colour: '#3a8ac8' } },
        dress: { garment: 'robe', main: '#3a8ac8', trim: '#9ad7ff', held: 'none', magic: '#9ad7ff' }
    },
    jack_frost: {
        plan: 'upright', size: 'small',
        head: { skin: '#c8e4f4', eyes: '#7ac8ff', glowing: true, ears: 'pointed', hair: { style: 'wild', colour: '#ffffff' } },
        dress: { garment: 'tunic', main: '#7ab8e0', trim: '#e8f4ff', legs: '#5a98c0', boots: '#e8f4ff', held: 'none', magic: '#bfe8ff' }
    },
    phoenix: { plan: 'bird', size: 'large', bird: { coat: '#e0502a', light: '#ffd060', eyes: '#ffe080' } },

    /* ---- Beasts of the bestiaries and the tales ---- */
    yule_cat: { plan: 'beast', size: 'large', beast: { coat: '#1e1e24', light: '#3a3a44', eyes: '#f4c430', glowingEyes: true, head: 'cat', tail: 'thin' } },
    nemean_lion: { plan: 'beast', size: 'large', beast: { coat: '#d8a840', mane: '#a87020', eyes: '#f4c430', head: 'lion', tail: 'tuft' } },
    catoblepas: { plan: 'beast', size: 'large', beast: { coat: '#4a4a3a', light: '#7a7a5a', eyes: '#e03030', glowingEyes: true, head: 'boar', tail: 'tuft', horns: '#c8c0a8', squat: true } },
    bonnacon: { plan: 'beast', size: 'large', beast: { coat: '#7a5a3a', light: '#a88a6a', eyes: '#2a1a10', head: 'boar', tail: 'tuft', horns: '#d8c8a8' } },
    leucrotta: { plan: 'beast', size: 'medium', beast: { coat: '#8a7a5a', light: '#c8b890', eyes: '#e8c040', head: 'wolf', tail: 'tuft', mane: '#5a4a30' } },
    yale: { plan: 'beast', size: 'medium', beast: { coat: '#c8b890', light: '#e8e0c8', eyes: '#3a2a1a', head: 'boar', tail: 'stub', horns: '#d4a72c' } },
    stymphalian_bird: { plan: 'bird', size: 'medium', bird: { coat: '#a87a3a', light: '#d8b070', eyes: '#e03030' } },
    gulon: { plan: 'beast', size: 'medium', beast: { coat: '#3a2a20', light: '#7a5a3a', eyes: '#2a1a10', head: 'bear', tail: 'bushy', squat: true } },
    scolopendra: { plan: 'crawler', size: 'large', crawler: { coat: '#8a3a1a', eyes: '#e8d040', mark: '#e8a030' } },
    wolpertinger: { plan: 'beast', size: 'tiny', beast: { coat: '#a88a6a', light: '#e8d8c0', eyes: '#2a1a10', head: 'rat', tail: 'stub', horns: '#d8c8a8', wings: '#8a7a5a' } },

    /* ---- Hybrids, from the old stories ---- */
    werewolf: {
        plan: 'upright', size: 'medium',
        head: { skin: '#6a5a4a', eyes: '#f4c430', glowing: true, snout: 'dog', ears: 'pointed', fangs: true, hair: { style: 'wild', colour: '#5a4a3a' } },
        dress: { garment: 'furs', main: '#5a4a3a', trim: '#3a2e24', legs: '#6a5a4a', held: 'claws' }
    },
    lamia: {
        plan: 'upright', size: 'large', sex: 'female',
        head: { skin: '#c8a888', eyes: '#e8d040', glowing: true, hair: { style: 'long', colour: '#1a1a14' } },
        dress: { garment: 'robe', main: '#5a7a3a', trim: '#c8a040', tail: '#5a7a3a', held: 'claws', magic: '#c8ff60' }
    },
    gorgon: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#9ab87a', eyes: '#e8f040', glowing: true, fangs: true, hair: { style: 'wild', colour: '#4a7a3a' } },
        dress: { garment: 'robe', main: '#3a5a3a', trim: '#c8a040', wings: '#c8a040', held: 'claws', magic: '#e8f040' }
    },
    satyr: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d8a878', eyes: '#5a3a1a', ears: 'pointed', horns: { colour: '#c8b890' }, hair: { style: 'curly', colour: '#4a2a1a' }, beard: '#4a2a1a' },
        dress: { garment: 'furs', main: '#7a5a3a', trim: '#a07a4a', legs: '#6a4a2a', held: 'lute' }
    },
    questing_beast: { plan: 'beast', size: 'large', beast: { coat: '#c8a040', light: '#e8d090', eyes: '#e03030', head: 'lizard', tail: 'tuft' } },

    /* ---- Devils, from the old stories ---- */
    krampus: {
        plan: 'upright', size: 'large',
        head: { skin: '#3a2a20', eyes: '#ff6020', glowing: true, fangs: true, horns: { colour: '#2a1a10' }, hair: { style: 'wild', colour: '#2a1a10' } },
        dress: { garment: 'furs', main: '#2a1a14', trim: '#7a7a80', legs: '#2a1a14', tail: '#2a1a14', emblem: 'chain', held: 'mace', magic: '#ff6020' }
    },
    chort: {
        plan: 'upright', size: 'medium',
        head: { skin: '#5a3a2a', eyes: '#ffd040', glowing: true, snout: 'bull', ears: 'pointed', horns: { colour: '#1a1010' }, hair: { style: 'short', colour: '#1a1010' } },
        dress: { garment: 'tunic', main: '#3a2a2a', trim: '#8b1e1e', legs: '#3a2a20', tail: '#5a3a2a', held: 'claws', magic: '#ff6020' }
    },
    empusa: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#d8b8a0', eyes: '#ff8030', glowing: true, fangs: true, hair: { style: 'wild', colour: '#ff6020' } },
        dress: { garment: 'robe', main: '#3a1a2a', trim: '#c8a040', legs: '#b08a40', held: 'claws', magic: '#ff8030' }
    },
    cerberus: { plan: 'beast', size: 'huge', beast: { coat: '#2a2420', light: '#4a3a30', eyes: '#ff6020', glowingEyes: true, head: 'wolf', tail: 'lizard', heads: 3, magic: '#ff6020' } },

    /* ---- Spirits and the fair folk, from the old stories ---- */
    black_shuck: { plan: 'beast', size: 'large', beast: { coat: '#141418', light: '#2a2a30', eyes: '#ff4020', glowingEyes: true, head: 'wolf', tail: 'bushy' } },
    fetch: {
        plan: 'upright', size: 'medium',
        head: { skin: '#c8c8d0', eyes: '#c8c8d0', glowing: true, hair: { style: 'short', colour: '#5a5a60' } },
        dress: { garment: 'tunic', main: '#8a8a98', trim: '#5a5a68', legs: '#6a6a78', held: 'none', magic: '#c8c8ff' }
    },
    poltergeist: { plan: 'floater', size: 'small', floater: { kind: 'cloud', colour: '#b8b0c8', eyes: '#3a2a4a', magic: '#d8c8f0' } },
    kikimora: {
        plan: 'upright', size: 'small', sex: 'female',
        head: { skin: '#a8a090', eyes: '#3a2a1a', bigEyes: true, ears: 'pointed', hair: { style: 'wild', colour: '#3a3a30' } },
        dress: { garment: 'robe', main: '#5a5a4a', trim: '#8a7a5a', headgear: 'scarf', hat: '#8b1e1e', held: 'none' }
    },
    domovoi: {
        plan: 'upright', size: 'small',
        head: { skin: '#c8a080', eyes: '#3a2a1a', brow: true, hair: { style: 'wild', colour: '#c8c0b0' }, beard: '#c8c0b0' },
        dress: { garment: 'tunic', main: '#8b3a2a', trim: '#c8a040', legs: '#4a3a2a', held: 'fists' }
    },
    leshy: {
        plan: 'upright', size: 'large',
        head: { skin: '#8a9a6a', eyes: '#c8ff80', glowing: true, ears: 'pointed', hair: { style: 'wild', colour: '#4a6a2a' }, beard: '#4a6a2a' },
        dress: { garment: 'furs', main: '#4a5a2a', trim: '#6a4a2a', legs: '#4a5a2a', headgear: 'leafCrown', held: 'leafstaff', magic: '#b8ffb0' }
    },
    huldra: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#e8d0b8', eyes: '#3a6a2a', hair: { style: 'long', colour: '#d8b860' } },
        dress: { garment: 'robe', main: '#4a6a3a', trim: '#c8a46a', tail: '#a88a6a', held: 'none', magic: '#b8ffb0' }
    },
    boggart: {
        plan: 'upright', size: 'small',
        head: { skin: '#8a7a5a', eyes: '#e8d040', glowing: true, fangs: true, ears: 'long', hair: { style: 'wild', colour: '#4a3a2a' } },
        dress: { garment: 'tunic', main: '#5a4a3a', trim: '#3a2e24', legs: '#4a3a2a', held: 'claws' }
    },
    puca: { plan: 'beast', size: 'medium', beast: { coat: '#1a1a1e', light: '#3a3a40', eyes: '#f4c430', glowingEyes: true, head: 'horse', tail: 'bushy', horns: '#c8c0a8', mane: '#0e0e12' } },
    knocker: {
        plan: 'upright', size: 'small',
        head: { skin: '#a08a6a', eyes: '#e8c040', bigEyes: true, brow: true, ears: 'long', beard: '#5a4a3a' },
        dress: { garment: 'tunic', main: '#4a4a4a', trim: '#6a5a3a', legs: '#3a3a3a', headgear: 'flatCap', hat: '#5a4a3a', held: 'hammer' }
    },
    mare: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#b8b0c8', eyes: '#e8e0ff', glowing: true, hair: { style: 'long', colour: '#2a2a3a' } },
        dress: { garment: 'shroud', main: '#3a3a4e', trim: '#5a5a6e', held: 'claws', hover: true, magic: '#c8c0ff' }
    },
    erlking: {
        plan: 'upright', size: 'medium',
        head: { skin: '#e0e8e0', eyes: '#a0e8c0', glowing: true, ears: 'pointed', hair: { style: 'long', colour: '#c8d8c8' } },
        dress: { garment: 'robe', main: '#2a3a3a', trim: '#a0c8b0', cape: '#1a2a2a', headgear: 'circlet', held: 'staff', magic: '#a0e8c0', glows: true }
    },
    changeling: {
        plan: 'upright', size: 'small',
        head: { skin: '#c8b8a0', eyes: '#7cff9a', glowing: true, bigEyes: true, ears: 'pointed', hair: { style: 'wild', colour: '#8a6a3a' } },
        dress: { garment: 'tunic', main: '#8a7a6a', trim: '#6a5a4a', legs: '#c8b8a0', held: 'claws' }
    },
    valkyrie: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#e8d0b8', eyes: '#5a8ac8', hair: { style: 'braids', colour: '#d8b860' } },
        dress: { garment: 'armour', main: '#a8b0b8', trim: '#d4a72c', cape: '#5a1414', wings: '#f0f0f0', headgear: 'helmet', held: 'spear', offhand: 'shield' }
    },
    poludnitsa: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#f0e0c8', eyes: '#ffd060', glowing: true, hair: { style: 'long', colour: '#f4e8b0' } },
        dress: { garment: 'robe', main: '#f4f0e4', trim: '#d4a72c', held: 'spear', magic: '#ffd060' }
    },
    cat_sith: { plan: 'beast', size: 'medium', beast: { coat: '#141418', light: '#f0f0f0', eyes: '#7cff9a', glowingEyes: true, head: 'cat', tail: 'thin' } },
    pesta: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#a8a890', eyes: '#c8ff80', glowing: true, hair: { style: 'long', colour: '#8a8a7a' } },
        dress: { garment: 'robe', main: '#3a3a2a', trim: '#5a5a3a', headgear: 'scarf', hat: '#2a2a1a', held: 'staff', magic: '#c8ff80' }
    },
    mandrake: {
        plan: 'upright', size: 'tiny',
        head: { skin: '#b89a6a', eyes: '#1a1414', ears: 'none', hair: { style: 'wild', colour: '#4a7a2a' } },
        dress: { garment: 'furs', main: '#8a6a3a', trim: '#4a7a2a', legs: '#b89a6a', boots: '#8a6a3a', held: 'none' }
    },
    spriggan: {
        plan: 'upright', size: 'large',
        head: { skin: '#7a6a5a', eyes: '#e8a030', glowing: true, tusks: true, brow: true, ears: 'long', hair: { style: 'wild', colour: '#3a2a1a' } },
        dress: { garment: 'furs', main: '#4a3a2a', trim: '#6a5a4a', legs: '#7a6a5a', held: 'mace' }
    },
    wild_huntsman: {
        plan: 'upright', size: 'medium',
        head: { skin: '#c8c0b0', eyes: '#a0d8ff', glowing: true, horns: { colour: '#6a5030' }, hair: { style: 'long', colour: '#3a3a3a' }, beard: '#3a3a3a' },
        dress: { garment: 'tunic', main: '#2a3a2a', trim: '#6a5a3a', legs: '#2a2420', cape: '#1a2a1a', held: 'spear', hover: true, magic: '#a0d8ff' }
    },

    /* ---- Made things, from the old stories ---- */
    homunculus: {
        plan: 'upright', size: 'tiny',
        head: { skin: '#d8a8a0', eyes: '#7cff9a', glowing: true, bigEyes: true, ears: 'pointed' },
        dress: { garment: 'robe', main: '#5a3a6a', trim: '#c8a040', wings: '#8a6a8a', held: 'none', hover: true, magic: '#7cff9a' }
    },
    talos: {
        plan: 'upright', size: 'huge',
        head: { skin: '#b8803a', eyes: '#ffd060', glowing: true, face: 'helm', faceColour: '#b8803a' },
        dress: { garment: 'armour', main: '#b8803a', trim: '#8a5a20', legs: '#b8803a', boots: '#8a5a20', held: 'fists', magic: '#ff8030' }
    },
    khalkotauros: { plan: 'beast', size: 'large', beast: { coat: '#b8803a', light: '#d8a860', eyes: '#ff8030', glowingEyes: true, head: 'boar', tail: 'tuft', horns: '#8a5a20', magic: '#ff8030' } },
    spartoi: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d8c8a8', eyes: '#e8e0c8', glowing: true, face: 'helm', faceColour: '#b8a060' },
        dress: { garment: 'armour', main: '#b8a060', trim: '#8b1e1e', legs: '#8a7a5a', held: 'spear', offhand: 'shield' }
    },

    /* ---- Folk, from the old stories ---- */
    redcap: {
        plan: 'upright', size: 'small',
        head: { skin: '#a89880', eyes: '#ff3020', glowing: true, fangs: true, ears: 'long', hair: { style: 'long', colour: '#c8c8c0' }, beard: '#c8c8c0' },
        dress: { garment: 'tunic', main: '#5a4a3a', trim: '#3a2e24', legs: '#4a3a2a', headgear: 'cap', hat: '#a01010', held: 'axe' }
    },
    kallikantzaros: {
        plan: 'upright', size: 'small',
        head: { skin: '#4a3a3a', eyes: '#ff8030', glowing: true, fangs: true, ears: 'pointed', hair: { style: 'wild', colour: '#1a1a1a' } },
        dress: { garment: 'furs', main: '#2a2420', trim: '#4a3a30', legs: '#4a3a3a', tail: '#4a3a3a', held: 'dagger' }
    },
    berserker: {
        plan: 'upright', size: 'medium',
        head: { skin: '#e0b890', eyes: '#5a8ac8', hair: { style: 'braids', colour: '#c87a3a' }, beard: '#c87a3a' },
        dress: { garment: 'furs', main: '#5a3a22', trim: '#3a2414', legs: '#4a3a2a', held: 'axe' }
    },
    amazon: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#c8906a', eyes: '#3a2a1a', hair: { style: 'ponytail', colour: '#2a1a10' } },
        dress: { garment: 'armour', main: '#8b3a2a', trim: '#d4a72c', legs: '#6a4a2a', held: 'axe', offhand: 'shield' }
    },
    tempestarius: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d9a877', eyes: '#7ac8ff', glowing: true, hair: { style: 'long', colour: '#8a8a90' }, beard: '#8a8a90' },
        dress: { garment: 'robe', main: '#3a4a6a', trim: '#9ad7ff', headgear: 'hood', held: 'staff', magic: '#9ad7ff', glows: true }
    },

    /*
     * ---- The factions' soldiers (`Race.faction`) ----
     *
     * Met only as a faction's forces raiding a base. Each faction in its own colour
     * (`factions/types/Faction.FACTIONS`): the Crown's gold, the Covenant's violet, the
     * Consortium's green, the Freeholders' rust.
     */
    crown_levy: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d9a877', eyes: '#3a2a1a', hair: { style: 'short', colour: '#5a3a1e' } },
        dress: { garment: 'tunic', main: '#b8860b', trim: '#4a3a1a', legs: '#4a3a2a', held: 'spear', headgear: 'kettleHat', emblem: 'quilt' }
    },
    crown_man_at_arms: {
        plan: 'upright', size: 'medium',
        head: { skin: '#e0b890', eyes: '#2a3a5a', hair: { style: 'short', colour: '#3a2a1a' }, beard: '#3a2a1a' },
        dress: { garment: 'armour', main: '#b8860b', trim: '#6a6a72', legs: '#3a3a42', held: 'sword', offhand: 'shield', headgear: 'helmet', emblem: 'rings' }
    },
    crown_knight: {
        plan: 'upright', size: 'medium',
        head: { skin: '#e0b890', eyes: '#2a3a5a', hair: { style: 'short', colour: '#8a6a3e' } },
        dress: { garment: 'armour', main: '#c8a040', trim: '#9a9aa4', legs: '#5a5a64', cape: '#2a3a7a', held: 'sword', offhand: 'shield', headgear: 'greatHelm', emblem: 'sun' }
    },
    covenant_warden: {
        plan: 'upright', size: 'medium',
        head: { skin: '#c8906a', eyes: '#2a1a10', hair: { style: 'short', colour: '#1a1a1a' }, beard: '#1a1a1a' },
        dress: { garment: 'tunic', main: '#6a5acd', trim: '#3a2a5a', legs: '#2a2a3a', held: 'mace', headgear: 'cap', emblem: 'holy' }
    },
    covenant_zealot: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d9a877', eyes: '#5a2a1a', hair: { style: 'wild', colour: '#2a1a10' }, beard: '#2a1a10' },
        dress: { garment: 'shroud', main: '#5a4aad', trim: '#c8b060', legs: '#2a2440', held: 'mace', emblem: 'holy' }
    },
    covenant_rite_keeper: {
        plan: 'upright', size: 'medium',
        head: { skin: '#c8906a', eyes: '#c8b060', hair: { style: 'long', colour: '#c8c8c8' }, beard: '#c8c8c8' },
        dress: { garment: 'robe', main: '#4a3a8a', trim: '#d4a72c', headgear: 'hood', held: 'staff', magic: '#ffe08a', glows: true, emblem: 'stars' }
    },
    consortium_guard: {
        plan: 'upright', size: 'medium',
        head: { skin: '#a8724a', eyes: '#2a1a10', hair: { style: 'short', colour: '#1a1410' } },
        dress: { garment: 'tunic', main: '#2e8b57', trim: '#c8a040', legs: '#2a3a2a', held: 'sword', headgear: 'flatCap', emblem: 'studs' }
    },
    consortium_bowman: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d9a877', eyes: '#3a5a2a', hair: { style: 'ponytail', colour: '#4a2a1a' } },
        dress: { garment: 'tunic', main: '#2a7a4a', trim: '#1a3a2a', legs: '#3a3a2a', held: 'bow', headgear: 'hood', emblem: 'lacing' }
    },
    consortium_sellsword: {
        plan: 'upright', size: 'medium',
        head: { skin: '#c8906a', eyes: '#2a1a10', hair: { style: 'short', colour: '#2a1a10' }, beard: '#2a1a10' },
        dress: { garment: 'armour', main: '#1e6a42', trim: '#c8a040', legs: '#2a2a2a', cape: '#c8a040', held: 'sword', headgear: 'kettleHat', emblem: 'scales' }
    },
    freeholder_militia: {
        plan: 'upright', size: 'medium',
        head: { skin: '#e0b890', eyes: '#3a2a1a', hair: { style: 'curly', colour: '#8a5a2a' } },
        dress: { garment: 'tunic', main: '#c1440e', trim: '#6a4a2a', legs: '#5a4a3a', held: 'spear', headgear: 'straw' }
    },
    freeholder_archer: {
        plan: 'upright', size: 'medium',
        head: { skin: '#d9a877', eyes: '#3a5a2a', hair: { style: 'long', colour: '#6a4a1a' } },
        dress: { garment: 'tunic', main: '#a83a0e', trim: '#3a5a2a', legs: '#4a3a2a', held: 'bow', headgear: 'hood' }
    },
    freeholder_champion: {
        plan: 'upright', size: 'medium',
        head: { skin: '#e0b890', eyes: '#5a8ac8', hair: { style: 'braids', colour: '#c87a3a' }, beard: '#c87a3a' },
        dress: { garment: 'furs', main: '#c1440e', trim: '#5a3a22', legs: '#4a3a2a', held: 'axe', emblem: 'bands' }
    },

    /* ---- The water, from the old stories ---- */
    rusalka: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#c8e0d8', eyes: '#7ae8c8', glowing: true, hair: { style: 'long', colour: '#4a8a6a' } },
        dress: { garment: 'robe', main: '#e8f0ec', trim: '#9ac8b8', held: 'none', magic: '#9ad7ff' }
    },
    vodyanoy: {
        plan: 'upright', size: 'medium',
        head: { skin: '#5a7a4a', eyes: '#e8d040', glowing: true, bigEyes: true, snout: 'fish', ears: 'none', hair: { style: 'long', colour: '#3a5a2a' }, beard: '#3a5a2a' },
        dress: { garment: 'furs', main: '#3a4a2a', trim: '#5a7a4a', legs: '#5a7a4a', held: 'claws' }
    },
    nix: {
        plan: 'upright', size: 'medium',
        head: { skin: '#7a9aa8', eyes: '#e0f8ff', glowing: true, ears: 'fin', hair: { style: 'long', colour: '#2a4a5a' } },
        dress: { garment: 'tunic', main: '#2a4a5a', trim: '#7a9aa8', legs: '#3a5a6a', held: 'lute', magic: '#9ad7ff' }
    },
    kelpie: { plan: 'beast', size: 'large', beast: { coat: '#2a3a3a', light: '#4a5a5a', eyes: '#9ad7ff', glowingEyes: true, head: 'horse', tail: 'bushy', mane: '#3a6a5a' } },
    selkie: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#d8c8b8', eyes: '#3a3a3a', bigEyes: true, hair: { style: 'long', colour: '#3a3028' } },
        dress: { garment: 'robe', main: '#6a6a72', trim: '#a8a8b0', cape: '#5a5a62', held: 'none' }
    },
    blue_man: {
        plan: 'upright', size: 'medium',
        head: { skin: '#3a6ab8', eyes: '#e8f0ff', glowing: true, hair: { style: 'long', colour: '#1a2a5a' }, beard: '#1a2a5a' },
        dress: { garment: 'furs', main: '#2a4a7a', trim: '#5a8ac8', legs: '#3a6ab8', held: 'claws', magic: '#9ad7ff' }
    },
    grindylow: {
        plan: 'upright', size: 'small',
        head: { skin: '#5a7a5a', eyes: '#e8f040', glowing: true, bigEyes: true, fangs: true, ears: 'fin' },
        dress: { garment: 'furs', main: '#3a4a3a', trim: '#5a7a5a', legs: '#5a7a5a', held: 'claws' }
    },
    scylla: { plan: 'serpent', size: 'huge', serpent: { kind: 'kraken', colour: '#5a4a6a', eyes: '#e8f040' } },
    afanc: { plan: 'beast', size: 'large', beast: { coat: '#5a4a3a', light: '#8a7a5a', eyes: '#e8c040', head: 'lizard', tail: 'lizard', spines: '#3a2a1a', squat: true } },
    hippocamp: { plan: 'beast', size: 'large', beast: { coat: '#3a8a8a', light: '#a8d8d0', eyes: '#1a2a2a', head: 'horse', tail: 'lizard', mane: '#2a5a6a' } },

    /* ---- Hosts and swarms, from the old stories ---- */
    sluagh: { plan: 'swarm', size: 'medium', swarm: { critter: 'crow', colour: '#2a2a3a', eyes: '#a0d8ff' } },
    pixie_host: { plan: 'swarm', size: 'medium', swarm: { critter: 'bug', colour: '#c8f080', eyes: '#c8f080' } },
    rat_king: { plan: 'swarm', size: 'medium', swarm: { critter: 'rat', colour: '#5a4a3a', eyes: '#e8d040' } },
    gabriel_hounds: { plan: 'swarm', size: 'medium', swarm: { critter: 'crow', colour: '#5a5a60', eyes: '#ff8030' } },

    /* ---- Gargantuan: four cells big, met only in a lair ---- */
    colossus: {
        plan: 'upright', size: 'gargantuan',
        head: { skin: '#a89078', eyes: '#3a2a1a', brow: true, hair: { style: 'wild', colour: '#5a4a3a' }, beard: '#5a4a3a' },
        dress: { garment: 'furs', main: '#4a4a52', trim: '#8a8a90', legs: '#6a5a48', held: 'fists' }
    },
    tiamat: { plan: 'serpent', size: 'gargantuan', serpent: { kind: 'serpent', colour: '#1e5a7a', belly: '#b8e0d8', eyes: '#f4c430', hood: '#123c56', whiskers: '#9ad7ff', magic: '#9ad7ff' } },
    barrow_dragon: { plan: 'beast', size: 'gargantuan', beast: { coat: '#d8d0b8', light: '#a8a090', eyes: '#7cff9a', glowingEyes: true, head: 'lizard', tail: 'spiked', wings: '#5a5048', horns: '#3a3a34', spines: '#8a8070', magic: '#7cff9a' } },
    elder_earth_elemental: {
        plan: 'upright', size: 'gargantuan',
        head: { skin: '#7a6a52', eyes: '#ffb040', glowing: true, face: 'stone', ears: 'none', brow: true },
        dress: { garment: 'furs', main: '#5a4a38', trim: '#7a6a52', legs: '#7a6a52', boots: '#5a4a38', held: 'fists' }
    },
    leviathan: { plan: 'serpent', size: 'gargantuan', serpent: { kind: 'serpent', colour: '#1e4a6a', belly: '#8ab8c8', eyes: '#f4c430' } },
    elder_kraken: { plan: 'serpent', size: 'gargantuan', serpent: { kind: 'kraken', colour: '#5a1a3a', eyes: '#e8f040' } },
    behemoth: { plan: 'beast', size: 'gargantuan', beast: { coat: '#5a4a3a', light: '#8a7a5a', eyes: '#e8c040', head: 'boar', tail: 'spiked', horns: '#e8dcc0', squat: true } },
    storm_titan: {
        plan: 'upright', size: 'gargantuan',
        head: { skin: '#9ab0c8', eyes: '#e8f8ff', glowing: true, brow: true, hair: { style: 'long', colour: '#e8eef4' }, beard: '#e8eef4' },
        dress: { garment: 'armour', main: '#3a4a6a', trim: '#d4a72c', cape: '#2a3a5a', held: 'fists', magic: '#9ad7ff', glows: true }
    },
    muspel_giant: {
        plan: 'upright', size: 'gargantuan',
        head: { skin: '#a8402a', eyes: '#ffd060', glowing: true, brow: true, hair: { style: 'wild', colour: '#ff7a2a' }, beard: '#ff7a2a' },
        dress: { garment: 'armour', main: '#3a2420', trim: '#ff8030', legs: '#2a1a14', held: 'sword', magic: '#ff8030' }
    },
    rime_giant: {
        plan: 'upright', size: 'gargantuan',
        head: { skin: '#b8d8e8', eyes: '#7ac8ff', glowing: true, brow: true, hair: { style: 'long', colour: '#e8f4ff' }, beard: '#e8f4ff' },
        dress: { garment: 'furs', main: '#e8eef4', trim: '#7ab8e0', legs: '#5a7a9a', held: 'axe', magic: '#bfe8ff' }
    },
    grandfather_oak: { plan: 'tree', size: 'gargantuan', bark: '#4a3420', leaves: '#3a6a2a', eyes: '#e8f080' },
    bone_colossus: {
        plan: 'upright', size: 'gargantuan',
        head: { skin: SKULL, eyes: '#7cc8ff', glowing: true, face: 'skull' },
        dress: { garment: 'furs', main: '#d8d0b8', trim: '#a8a090', legs: SKULL, emblem: 'ribs', held: 'mace', magic: '#7cc8ff' }
    },
    demon_prince: {
        plan: 'upright', size: 'gargantuan',
        head: { skin: '#5a1020', eyes: '#ffd040', glowing: true, tusks: true, brow: true, horns: { colour: '#1a0a0a' } },
        dress: { garment: 'armour', main: '#2a1014', trim: '#d4a72c', wings: '#3a0a10', tail: '#5a1020', held: 'sword', magic: '#ff6020' }
    },
    ziz: { plan: 'bird', size: 'gargantuan', bird: { coat: '#6a5a7a', light: '#d8c8e8', eyes: '#f4c430' } },
    great_worm: { plan: 'serpent', size: 'gargantuan', serpent: { kind: 'serpent', colour: '#b07a68', belly: '#e0c0a8', eyes: '#e03030' } },
    evensong: { plan: 'floater', size: 'gargantuan', floater: { kind: 'bell', colour: '#5a6a6e', eyes: '#ffb84a', magic: '#ffd890' } },
    siege_golem: {
        plan: 'upright', size: 'gargantuan',
        head: { skin: '#5a5a60', eyes: '#ff6020', glowing: true, face: 'helm', faceColour: '#6a6a72' },
        dress: { garment: 'armour', main: '#4a4a52', trim: '#8a5a20', legs: '#5a5a60', boots: '#3a3a40', held: 'hammer', magic: '#a8ff60' }
    },
    living_inferno: { plan: 'floater', size: 'gargantuan', floater: { kind: 'flame', colour: '#ff5a1a', eyes: '#7a1a0a', magic: '#ffd060' } },

    /*
     * ==== The second hundred: the world's folklore, and animals grown monstrous ====
     *
     * Each its own creature, drawn its own way: new bodies (`Bestiary.ts`), new heads and tails and
     * markings on the beasts (`Creatures.ts`), and new ways to move — a scorpion stings and
     * scuttles, a hare hops, a fish swims, a crab pinches, a sabre-tooth pounces, a mammoth lumbers.
     */

    /* ---- Things with many legs ---- */
    giant_scorpion: { plan: 'bestiary', size: 'large', body: { kind: 'scorpion', coat: '#3a2a20', eyes: '#e8d040', sting: '#1a1010' } },
    heikegani: { plan: 'bestiary', size: 'medium', body: { kind: 'crab', coat: '#a8482a', eyes: '#1a1414', face: true } },
    karkinos: { plan: 'bestiary', size: 'large', body: { kind: 'crab', coat: '#c86a30', eyes: '#e8f040', spikes: true, bigClaws: true } },
    myrmex: { plan: 'bestiary', size: 'medium', body: { kind: 'insect', form: 'ant', coat: '#a0602a', eyes: '#d4a72c' } },
    giant_stag_beetle: { plan: 'bestiary', size: 'medium', body: { kind: 'insect', form: 'beetle', coat: '#4a2a1a', light: '#8a5a3a', eyes: '#1a1414' } },
    giant_mantis: { plan: 'bestiary', size: 'large', body: { kind: 'insect', form: 'mantis', coat: '#6a9a3a', light: '#b8d880', eyes: '#e8d040' } },
    giant_hornet: { plan: 'bestiary', size: 'small', body: { kind: 'insect', form: 'hornet', coat: '#d8a020', light: '#e8b040', eyes: '#3a1a10', stripes: '#2a1a10' } },
    omukade: { plan: 'bestiary', size: 'huge', body: { kind: 'centipede', coat: '#3a2a24', head: '#a83020', legs: '#d8a030', eyes: '#ffd040' } },
    tsuchigumo: { plan: 'crawler', size: 'large', crawler: { coat: '#6a4a20', eyes: '#ff4020', stripes: '#1a1410', face: '#b83a2a' } },

    /* ---- Things with none ---- */
    olgoi_khorkhoi: { plan: 'bestiary', size: 'large', body: { kind: 'worm', colour: '#b8403a', soil: '#c8a870', melee: 'spit', magic: '#c8ff60' } },
    lambton_worm: { plan: 'bestiary', size: 'huge', body: { kind: 'worm', colour: '#a8a49a', soil: '#5a4a3a', eyes: '#e03030', gills: true } },
    giant_leech: { plan: 'bestiary', size: 'small', body: { kind: 'slug', colour: '#5e5638', eyes: '#1a1414', sucker: true } },
    lou_carcolh: { plan: 'bestiary', size: 'large', body: { kind: 'slug', colour: '#8a8a6a', eyes: '#e8d040', shell: '#7a5a3a', tentacles: '#5a5a40' } },
    naga: { plan: 'serpent', size: 'large', serpent: { kind: 'serpent', colour: '#2a6a4a', belly: '#d8c880', eyes: '#e8d040', hood: '#3a7a5a', gait: 'slither' } },
    grootslang: { plan: 'serpent', size: 'huge', serpent: { kind: 'serpent', colour: '#5a5a5a', belly: '#9a9a8a', eyes: '#e03030', tusks: '#f0e8d0', gait: 'slither' } },
    bakunawa: { plan: 'serpent', size: 'huge', serpent: { kind: 'serpent', colour: '#2a4a7a', belly: '#a8c8e0', eyes: '#f4c430', wings: '#3a5a8a', whiskers: '#e8d040', gait: 'swim', magic: '#9ad7ff' } },
    boitata: { plan: 'serpent', size: 'large', serpent: { kind: 'serpent', colour: '#e05a1a', belly: '#ffd060', eyes: '#fff4a0', bigEyes: true, glows: true, magic: '#ffb030', cast: 'pulse', gait: 'slither' } },

    /* ---- The sea and the rivers ---- */
    giant_jellyfish: { plan: 'bestiary', size: 'medium', body: { kind: 'jelly', colour: '#c88ad8', magic: '#f0c8ff' } },
    megalodon: { plan: 'bestiary', size: 'huge', body: { kind: 'fish', form: 'shark', colour: '#5a6a7a', belly: '#d8dcd8', eyes: '#1a1414' } },
    namazu: { plan: 'bestiary', size: 'large', body: { kind: 'fish', form: 'catfish', colour: '#5a5a3a', belly: '#a8a080', eyes: '#e8d040', fins: '#3a3a24' } },
    giant_anglerfish: { plan: 'bestiary', size: 'medium', body: { kind: 'fish', form: 'angler', colour: '#3a3a4a', eyes: '#e8f0ff', lure: '#b8ff9a', magic: '#b8ff9a' } },
    bake_kujira: { plan: 'bestiary', size: 'huge', body: { kind: 'fish', form: 'whale', colour: '#e0e4e8', eyes: '#9ad7ff', magic: '#b8e0ff' } },
    encantado: { plan: 'bestiary', size: 'medium', body: { kind: 'fish', form: 'dolphin', colour: '#e8a0b0', belly: '#f8d8e0', eyes: '#1a1414', magic: '#ff9ad8' } },
    cuero: { plan: 'bestiary', size: 'medium', body: { kind: 'fish', form: 'ray', colour: '#8a6a4a', eyes: '#e8c040' } },
    makara: { plan: 'bestiary', size: 'large', body: { kind: 'fish', form: 'makara', colour: '#3a8a7a', belly: '#d8c890', eyes: '#f4c430', fins: '#d4a72c', lure: '#5aa090' } },
    piranha_shoal: { plan: 'swarm', size: 'medium', swarm: { critter: 'fish', colour: '#7a8a9a', eyes: '#e03030', gait: 'swim' } },
    kappa: {
        plan: 'upright', size: 'small',
        head: { skin: '#6a9a4a', eyes: '#e8d040', snout: 'beak', faceColour: '#c8b040', dish: '#d8d0b0', ears: 'none', hair: { style: 'bob', colour: '#2a4a2a' } },
        dress: { garment: 'furs', main: '#5a8a3a', trim: '#3a5a2a', legs: '#6a9a4a', shell: '#5a6a2a', held: 'claws' }
    },
    adaro: {
        plan: 'upright', size: 'medium',
        head: { skin: '#3a6a7a', eyes: '#e8f040', glowing: true, snout: 'fish', ears: 'fin', horns: { colour: '#5a8a9a', kind: 'single' } },
        dress: { garment: 'furs', main: '#2a4a5a', trim: '#5a8a9a', legs: '#3a6a7a', tail: '#3a6a7a', held: 'spear' }
    },
    ahuizotl: { plan: 'beast', size: 'medium', beast: { coat: '#2a3a4a', light: '#4a5a6a', eyes: '#e8d040', head: 'wolf', tail: 'hand', squat: true, melee: 'lash', gait: 'prowl' } },
    bunyip: { plan: 'beast', size: 'large', beast: { coat: '#3a3428', light: '#6a5a48', eyes: '#1a1414', head: 'seal', tusks: '#e8dcc0', tail: 'flipper', squat: true, pattern: { kind: 'shag', colour: '#2a2418' }, gait: 'lumber' } },
    zaratan: { plan: 'beast', size: 'huge', beast: { coat: '#5a6a4a', light: '#8a9a6a', eyes: '#e8d040', head: 'tortoise', tail: 'stub', shell: '#4a5a3a', growth: '#3a7a2a', squat: true, gait: 'lumber', cast: 'rear' } },
    umibozu: { plan: 'bestiary', size: 'huge', body: { kind: 'spook', form: 'monk', colour: '#1a1e2a', eyes: '#e8f0ff', hair: '#2a5a7a', magic: '#9ad7ff' } },

    /* ---- Beasts grown monstrous ---- */
    giant_crocodile: { plan: 'beast', size: 'large', beast: { coat: '#4a5a32', light: '#a8a878', eyes: '#e8d040', head: 'croc', tail: 'lizard', spines: '#3a4a28', squat: true, pattern: { kind: 'scales', colour: '#3a4a26' }, gait: 'prowl' } },
    sabre_tooth: { plan: 'beast', size: 'large', beast: { coat: '#c89a5a', light: '#f0dcb8', eyes: '#e8c040', head: 'cat', tail: 'stub', sabres: true, melee: 'pounce', gait: 'prowl' } },
    mammoth: { plan: 'beast', size: 'huge', beast: { coat: '#6a4a2a', light: '#8a6a4a', eyes: '#1a1414', head: 'elephant', tail: 'tuft', tusks: '#f0e8d0', pattern: { kind: 'shag', colour: '#5a3a1e' }, melee: 'gore', gait: 'lumber' } },
    jackalope: { plan: 'beast', size: 'tiny', beast: { coat: '#a88a6a', light: '#e8d8c0', eyes: '#2a1a10', head: 'hare', antlers: '#c8b48a', tail: 'stub', melee: 'pounce', gait: 'hop' } },
    al_miraj: { plan: 'beast', size: 'tiny', beast: { coat: '#e8c840', light: '#f8e8a0', eyes: '#3a1a10', head: 'hare', horn: '#1a1414', tail: 'stub', melee: 'gore', gait: 'hop' } },
    giant_porcupine: { plan: 'beast', size: 'medium', beast: { coat: '#4a3a2a', light: '#7a6a50', eyes: '#1a1414', head: 'rat', tail: 'stub', quills: '#2a2018', squat: true, gait: 'prowl' } },
    mokele_mbembe: { plan: 'beast', size: 'huge', beast: { coat: '#5a6a5a', light: '#9aa898', eyes: '#e8d040', head: 'lizard', tail: 'lizard', longNeck: true, squat: true, melee: 'slam', gait: 'lumber' } },
    serpopard: { plan: 'beast', size: 'large', beast: { coat: '#c8a050', light: '#e8d8a8', eyes: '#3a7a3a', head: 'cat', tail: 'thin', longNeck: true, pattern: { kind: 'spots', colour: '#4a3018' }, gait: 'prowl' } },
    nian: { plan: 'beast', size: 'large', beast: { coat: '#c8402a', light: '#f0c890', eyes: '#f4c430', head: 'lion', mane: '#e8b020', horn: '#e8dcc0', tail: 'tuft', melee: 'pounce' } },
    chupacabra: { plan: 'beast', size: 'small', beast: { coat: '#7a7a6a', light: '#9a9a88', eyes: '#ff2020', glowingEyes: true, head: 'wolf', tail: 'thin', spines: '#3a3a30', slope: true, melee: 'pounce', gait: 'prowl' } },
    beast_of_gevaudan: { plan: 'beast', size: 'large', beast: { coat: '#9a5a2a', light: '#d8b080', eyes: '#e8c040', head: 'wolf', mane: '#6a3a1a', tail: 'bushy', pattern: { kind: 'dorsal', colour: '#3a2010' }, melee: 'pounce' } },
    bulgasari: { plan: 'beast', size: 'large', beast: { coat: '#6a6e78', light: '#9aa0aa', eyes: '#ff6020', glowingEyes: true, head: 'bear', tail: 'tuft', spines: '#3a3e48', horn: '#c8c8d0', squat: true, gait: 'lumber' } },
    giant_vampire_bat: { plan: 'bird', size: 'medium', bird: { coat: '#3a2a2a', light: '#5a4040', eyes: '#e03030', head: 'bat', batWings: true, gait: 'flap' } },
    terror_bird: { plan: 'bird', size: 'large', bird: { coat: '#6a5a4a', light: '#c8b898', eyes: '#e8c040', hookBeak: true, flightless: true, melee: 'peck', gait: 'prowl' } },
    viper_nest: { plan: 'swarm', size: 'medium', swarm: { critter: 'snake', colour: '#6a7a3a', eyes: '#e8d040', gait: 'slither' } },

    /* ---- Hybrids of the old stories ---- */
    karkadann: { plan: 'beast', size: 'large', beast: { coat: '#8a7a6a', light: '#b8a898', eyes: '#e03030', head: 'rhino', tail: 'tuft', horn: '#2a2a2a', melee: 'gore', gait: 'lumber' } },
    peryton: { plan: 'beast', size: 'medium', beast: { coat: '#4a6a8a', light: '#a8c0d8', eyes: '#e8d040', head: 'stag', horns: '#e8dcc0', tail: 'feathers', wings: '#3a5a7a', melee: 'gore', gait: 'flap' } },
    nue: { plan: 'beast', size: 'large', beast: { coat: '#8a6a3a', light: '#c8a878', eyes: '#e8d040', head: 'ape', tail: 'serpent', pattern: { kind: 'stripes', colour: '#2a1a10' }, magic: '#9a7ac8' } },
    qilin: { plan: 'beast', size: 'large', beast: { coat: '#d4a72c', light: '#f4e8b0', eyes: '#7ac8ff', head: 'lizard', horn: '#e8dcc0', mane: '#e85a2a', tail: 'tuft', pattern: { kind: 'scales', colour: '#a07a1a' }, magic: '#ffd060', melee: 'gore', cast: 'pulse' } },
    lamassu: {
        plan: 'beast', size: 'large',
        beast: {
            coat: '#c8b898', light: '#e8dcc0', eyes: '#2a1a10', head: 'man', wings: '#b8a888', tail: 'tuft', melee: 'gore', gait: 'lumber',
            human: { skin: '#c8b898', hair: '#4a3a2a', beard: '#4a3a2a', headdress: 'horned', headdressColour: '#a89878' }
        }
    },
    sphinx: {
        plan: 'beast', size: 'large',
        beast: {
            coat: '#d8b070', light: '#f0d8a8', eyes: '#2a1a10', head: 'man', wings: '#c8a060', tail: 'tuft', melee: 'pounce',
            human: { skin: '#c8905a', hair: '#1a1a1a', headdress: 'nemes', headdressColour: '#d4a72c' }
        }
    },
    gandaberunda: { plan: 'bird', size: 'large', bird: { coat: '#d4a72c', light: '#f0d890', eyes: '#c03030', heads: 2, crest: '#e05a1a', melee: 'peck' } },
    cockatrice: { plan: 'bird', size: 'small', bird: { coat: '#c8a050', light: '#e8d098', eyes: '#e03030', head: 'rooster', crest: '#c8302a', serpentTail: true, melee: 'peck' } },
    anzu: { plan: 'bird', size: 'large', bird: { coat: '#8a6a3a', light: '#d8c098', eyes: '#f4c430', head: 'lion', gait: 'flap', magic: '#9ad7ff' } },
    siren: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#e8c8b0', eyes: '#3a8ac8', hair: { style: 'long', colour: '#c87a3a' } },
        dress: { garment: 'robe', main: '#5a7aa8', trim: '#e8d8a0', wings: '#8a6a4a', held: 'lute', magic: '#c8e0ff', hover: true }
    },
    psoglav: {
        plan: 'upright', size: 'medium',
        head: { skin: '#4a3a30', eyes: '#e03030', snout: 'dog', face: 'cyclops', fangs: true, ears: 'pointed' },
        dress: { garment: 'furs', main: '#3a2a20', trim: '#7a7a80', legs: '#4a3a30', boots: '#2a2018', held: 'claws', gait: 'prowl' }
    },
    girtablullu: {
        plan: 'upright', size: 'medium',
        head: { skin: '#a87a50', eyes: '#3a2a1a', hair: { style: 'long', colour: '#1a1410' }, beard: '#1a1410' },
        dress: { garment: 'armour', main: '#5a3a24', trim: '#d4a72c', legs: '#3a2414', stinger: '#6a4428', headgear: 'helmet', held: 'spear' }
    },

    /* ---- Dragons and serpents of the wider world ---- */
    kongamato: { plan: 'bird', size: 'medium', bird: { coat: '#8a4a3a', light: '#c88a6a', eyes: '#e8d040', head: 'pterosaur', crest: '#c83a2a', batWings: true, melee: 'peck', gait: 'flap' } },
    mushussu: { plan: 'beast', size: 'large', beast: { coat: '#3a5a7a', light: '#8aa8c8', eyes: '#f4c430', head: 'lizard', horn: '#d4a72c', tail: 'sting', pattern: { kind: 'scales', colour: '#2a4060' }, melee: 'sting' } },
    ninki_nanka: { plan: 'beast', size: 'large', beast: { coat: '#3a6a3a', light: '#8ab070', eyes: '#e03030', glowingEyes: true, head: 'horse', mane: '#a83020', tail: 'lizard', spines: '#2a4a2a', pattern: { kind: 'scales', colour: '#2a5028' }, squat: true } },

    /* ---- Spirits of the wider world ---- */
    kitsune: { plan: 'beast', size: 'medium', beast: { coat: '#e8a040', light: '#fff4e0', eyes: '#ffd040', glowingEyes: true, head: 'fox', tail: 'bushy', tails: 9, magic: '#7ac8ff', cast: 'pulse', melee: 'pounce' } },
    nekomata: { plan: 'beast', size: 'medium', beast: { coat: '#e8e0d0', light: '#ffffff', eyes: '#7cff9a', glowingEyes: true, head: 'cat', tail: 'thin', tails: 2, pattern: { kind: 'spots', colour: '#c87a2a' }, magic: '#7cff9a', melee: 'pounce' } },
    bake_danuki: { plan: 'beast', size: 'small', beast: { coat: '#8a6a4a', light: '#d8c8a8', eyes: '#2a1a10', head: 'fox', tail: 'bushy', pattern: { kind: 'mask', colour: '#2a2018' }, squat: true, cast: 'rear' } },
    baku: { plan: 'beast', size: 'medium', beast: { coat: '#a8a0b8', light: '#d8d0e8', eyes: '#7ac8ff', glowingEyes: true, head: 'elephant', shortTrunk: true, tail: 'tuft', pattern: { kind: 'spots', colour: '#7a6a9a' }, magic: '#c8b8ff', cast: 'pulse', gait: 'lumber' } },
    wampus_cat: { plan: 'beast', size: 'medium', beast: { coat: '#3a3a30', light: '#5a5a48', eyes: '#ffe040', glowingEyes: true, head: 'cat', tail: 'thin', pattern: { kind: 'stripes', colour: '#1a1a14' }, melee: 'pounce', gait: 'prowl' } },
    strix: { plan: 'bird', size: 'small', bird: { coat: '#5a4a5a', light: '#a898a8', eyes: '#ff4020', glowingEyes: true, head: 'owl', gait: 'flap' } },
    impundulu: { plan: 'bird', size: 'medium', bird: { coat: '#e8eef4', light: '#ffffff', eyes: '#3a7ac8', crest: '#7ac8ff', magic: '#9ad7ff', melee: 'peck', gait: 'flap', cast: 'pulse' } },
    kasa_obake: { plan: 'bestiary', size: 'small', body: { kind: 'spook', form: 'umbrella', colour: '#c84a3a', trim: '#e8d0a0', eyes: '#3a2a1a' } },
    chochin_obake: { plan: 'bestiary', size: 'small', body: { kind: 'spook', form: 'lantern', colour: '#f0e0b8', trim: '#a88a5a', eyes: '#3a2a1a', magic: '#ffb040' } },
    ittan_momen: { plan: 'bestiary', size: 'small', body: { kind: 'spook', form: 'cloth', colour: '#f0ece0', trim: '#c8c0b0', eyes: '#1a1414' } },
    kamaitachi: { plan: 'swarm', size: 'medium', swarm: { critter: 'weasel', colour: '#c8a070', eyes: '#1a1414', whirl: '#d8e8f0' } },
    tengu: {
        plan: 'upright', size: 'medium',
        head: { skin: '#2a2a30', eyes: '#e8d040', glowing: true, snout: 'beak', faceColour: '#1a1a1e', ears: 'none', hair: { style: 'long', colour: '#1a1a1a' } },
        dress: { garment: 'robe', main: '#3a3a5a', trim: '#e8e0d0', wings: '#1a1a22', headgear: 'cap', hat: '#1a1a1a', held: 'sword' }
    },
    yuki_onna: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#e8f0f8', eyes: '#7ac8ff', glowing: true, hair: { style: 'long', colour: '#1a1a2a' } },
        dress: { garment: 'robe', main: '#f0f4f8', trim: '#a8c8e0', held: 'none', hover: true, magic: '#bfe8ff' }
    },
    noppera_bo: {
        plan: 'upright', size: 'medium',
        head: { skin: '#e8d8c8', eyes: '#e8d8c8', face: 'blank', hair: { style: 'short', colour: '#1a1a1a' } },
        dress: { garment: 'robe', main: '#4a5a6a', trim: '#2a3a4a', held: 'none' }
    },
    hyakume: {
        plan: 'upright', size: 'medium',
        head: { skin: '#c8a888', eyes: '#e03030', face: 'manyEyes', ears: 'none' },
        dress: { garment: 'robe', main: '#6a3a2a', trim: '#c8a040', held: 'claws', magic: '#ffd060' }
    },
    jorogumo: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#e8d8d0', eyes: '#e03030', glowing: true, hair: { style: 'bun', colour: '#141418' } },
        dress: { garment: 'robe', main: '#5a1a2a', trim: '#d4a72c', spiderLegs: '#2a1a1a', held: 'none', magic: '#e8e0ff' }
    },
    camazotz: {
        plan: 'upright', size: 'medium',
        head: { skin: '#3a2a3a', eyes: '#ff4020', glowing: true, snout: 'bat', fangs: true, ears: 'long' },
        dress: { garment: 'furs', main: '#2a1a2a', trim: '#5a3a4a', legs: '#3a2a3a', wings: '#3a2a3a', held: 'claws', gait: 'prowl' }
    },
    tikbalang: {
        plan: 'upright', size: 'large',
        head: { skin: '#4a3020', eyes: '#e8c040', glowing: true, snout: 'horse', ears: 'pointed', hair: { style: 'mohawk', colour: '#1a1010' } },
        dress: { garment: 'furs', main: '#3a2a1a', trim: '#5a4a2a', legs: '#4a3020', held: 'fists', gait: 'lumber' }
    },
    curupira: {
        plan: 'upright', size: 'small',
        head: { skin: '#a87a50', eyes: '#7cff9a', glowing: true, ears: 'pointed', hair: { style: 'wild', colour: '#ff5a1a' } },
        dress: { garment: 'furs', main: '#4a6a2a', trim: '#8a5a2a', legs: '#a87a50', held: 'leafstaff', magic: '#ff8030' }
    },
    la_llorona: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#d8dce8', eyes: '#1a1a2a', hair: { style: 'long', colour: '#141418' } },
        dress: { garment: 'shroud', main: '#e8e8f0', trim: '#b8b8c8', headgear: 'hood', held: 'claws', hover: true, magic: '#a0c8ff' }
    },
    tokoloshe: {
        plan: 'upright', size: 'tiny',
        head: { skin: '#5a4a3a', eyes: '#ffd040', glowing: true, bigEyes: true, ears: 'long', brow: true, fangs: true },
        dress: { garment: 'furs', main: '#3a2a1a', trim: '#5a4a2a', legs: '#5a4a3a', held: 'claws' }
    },
    likho: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#8a8a7a', eyes: '#e8e040', face: 'cyclops', brow: true, hair: { style: 'wild', colour: '#5a5a50' } },
        dress: { garment: 'robe', main: '#2a2a24', trim: '#4a4a3a', held: 'staff', magic: '#c8ff80' }
    },
    mothman: {
        plan: 'upright', size: 'medium',
        head: { skin: '#4a4a50', eyes: '#ff2020', glowing: true, bigEyes: true, ears: 'none' },
        dress: { garment: 'shroud', main: '#3a3a40', trim: '#5a5a62', wings: '#4a4a52', held: 'claws', hover: true, magic: '#ff4040' }
    },
    ccoa: { plan: 'beast', size: 'medium', beast: { coat: '#8a8a98', light: '#c8c8d8', eyes: '#9ad7ff', glowingEyes: true, head: 'cat', tail: 'thin', pattern: { kind: 'stripes', colour: '#4a4a5a' }, magic: '#bfe8ff', cast: 'pulse' } },

    /* ---- The dead and the hungry ---- */
    jiangshi: {
        plan: 'upright', size: 'medium',
        head: { skin: '#b8c8b0', eyes: '#e8e0c8', face: 'talisman', faceColour: '#e8d060', hair: { style: 'short', colour: '#1a1a1a' } },
        dress: { garment: 'robe', main: '#3a2a5a', trim: '#c8a040', headgear: 'tallHat', hat: '#1a1a1a', held: 'claws', gait: 'hop' }
    },
    nukekubi: { plan: 'bestiary', size: 'medium', body: { kind: 'spook', form: 'head', colour: '#e8d8c8', eyes: '#e03030', hair: '#141418' } },
    manananggal: {
        plan: 'upright', size: 'medium', sex: 'female',
        head: { skin: '#c8a890', eyes: '#e03030', glowing: true, fangs: true, hair: { style: 'long', colour: '#1a1414' } },
        dress: { garment: 'tunic', main: '#5a2a2a', trim: '#2a1414', wings: '#3a2a2a', noLegs: true, held: 'claws', hover: true }
    },
    aswang: {
        plan: 'upright', size: 'medium',
        head: { skin: '#a89880', eyes: '#ffd040', glowing: true, face: 'tongue', ears: 'pointed', hair: { style: 'wild', colour: '#2a2020' } },
        dress: { garment: 'tunic', main: '#3a3a2a', trim: '#5a5a3a', legs: '#2a2a20', held: 'claws', gait: 'prowl' }
    },
    adze: { plan: 'swarm', size: 'medium', swarm: { critter: 'firefly', colour: '#3a3020', eyes: '#c8ff60', glows: true } },

    /* ---- Giants and demons of the wider world ---- */
    oni: {
        plan: 'upright', size: 'large',
        head: { skin: '#c8402a', eyes: '#ffd040', glowing: true, tusks: true, brow: true, horns: { colour: '#e8dcc0' }, hair: { style: 'wild', colour: '#1a1a1a' } },
        dress: { garment: 'furs', main: '#d8a020', trim: '#2a1a10', legs: '#c8402a', held: 'mace', gait: 'lumber' }
    },
    yeti: {
        plan: 'upright', size: 'large',
        head: { skin: '#a8b8c8', eyes: '#3a5a8a', snout: 'ape', brow: true, fangs: true, hair: { style: 'wild', colour: '#f0f4f8' } },
        dress: { garment: 'furs', main: '#e8eef4', trim: '#c8d4e0', legs: '#e8eef4', boots: '#a8b8c8', held: 'fists', gait: 'lumber' }
    },
    mapinguari: {
        plan: 'upright', size: 'large',
        head: { skin: '#5a3a24', eyes: '#e8a030', face: 'cyclops', snout: 'ape', brow: true, hair: { style: 'wild', colour: '#3a2414' } },
        dress: { garment: 'furs', main: '#4a2a18', trim: '#6a4a2a', legs: '#4a2a18', maw: '#2a1010', held: 'claws', gait: 'lumber' }
    },
    ifrit: {
        plan: 'upright', size: 'large',
        head: { skin: '#c8402a', eyes: '#ffe060', glowing: true, brow: true, ears: 'pointed', horns: { colour: '#2a1a10' }, beard: '#ff8030', hair: { style: 'mohawk', colour: '#ff8030' } },
        dress: { garment: 'shroud', main: '#5a2a1a', trim: '#ff8030', held: 'fists', hover: true, magic: '#ff8030', glows: true }
    },
    rakshasa: {
        plan: 'upright', size: 'medium',
        head: { skin: '#5a3a5a', eyes: '#ff5030', glowing: true, brow: true, fangs: true, ears: 'pointed', horns: { colour: '#d8c8a0' }, hair: { style: 'wild', colour: '#a03020' } },
        dress: { garment: 'robe', main: '#6a1a3a', trim: '#d4a72c', headgear: 'circlet', held: 'claws', magic: '#ff80c0' }
    },
    kishi: {
        plan: 'upright', size: 'medium',
        head: { skin: '#a8724a', eyes: '#e8c040', face: 'twoFaced', hair: { style: 'short', colour: '#1a1410' } },
        dress: { garment: 'tunic', main: '#c8a040', trim: '#6a3a1a', legs: '#3a2a1a', held: 'claws' }
    },
    ammit: { plan: 'beast', size: 'large', beast: { coat: '#c8a050', light: '#e8d098', eyes: '#ff6020', glowingEyes: true, head: 'croc', mane: '#5a3a1a', tail: 'thin', pattern: { kind: 'spots', colour: '#5a3a1a' }, squat: true, gait: 'lumber' } },
    jersey_devil: { plan: 'beast', size: 'medium', beast: { coat: '#3a2a2a', light: '#5a4040', eyes: '#ff4020', glowingEyes: true, head: 'horse', horns: '#1a1010', wings: '#4a2a2a', tail: 'thin', gait: 'flap' } },

    /* ---- Folk ---- */
    blemmyae: {
        plan: 'upright', size: 'medium',
        head: { skin: '#b8805a', eyes: '#3a2a1a' },
        dress: { garment: 'tunic', main: '#8a6a3a', trim: '#c8a060', legs: '#6a4a2a', headless: true, held: 'spear' }
    }
};

/** Every monster drawn, by id — for tests and for the demo. */
export const MONSTER_IDS = Object.keys(DESIGNS);

/** What a monster is made of, for whoever draws it another way: the live world does, in three dimensions. */
export const monsterDesign = (raceId: string): MonsterDesign | undefined => DESIGNS[raceId];

/** A head with nothing on it: a creature whose body draws its own (`Creatures.ts`). */
const bare = (id: string, name: string, build: { height: number; width: number }): RaceLook => {
    const none: Record<View, Partial<Record<LayerId, string>>> = { front: {}, back: {}, side: {} };
    return { id, name, heads: { female: none, male: none }, build };
};

/** An upright monster's body, in the skin of its head: green hands on a troll. */
const uprightBody = (id: string, name: string, dress: Dress, held: Held, sex: SpriteSex, skin: string): ClassLook => {
    const main = dress.main;
    const motion: Motion = { hover: dress.hover, gait: dress.gait };
    const design: ClassDesign = {
        id: `monster-${id}`,
        name,
        garment: dress.garment,
        held,
        offhand: dress.offhand,
        headgear: dress.headgear,
        emblem: dress.emblem,
        melee: held === 'bow' ? 'shoot' : held === 'claws' || held === 'fists' || held === 'none' ? 'punch' : 'swing',
        glowsAtRest: dress.glows ?? false,
        motion,
        colours: {
            main,
            shade: tint(main, -0.2),
            light: tint(main, 0.18),
            trim: dress.trim ?? tint(main, -0.35),
            belt: '#3b2a1e',
            boots: dress.boots ?? '#2a1e14',
            legs: dress.legs ?? tint(main, -0.3),
            magic: dress.magic ?? '#ffb070',
            cape: dress.cape,
            hat: dress.hat,
            wings: dress.wings,
            tail: dress.tail,
            skin
        }
    };
    return withExtras(bodyFor(design, sex), dress, skin);
};

/**
 * What no clothed body has, laid over one: a scorpion's tail, a turtle's shell, a spider's legs,
 * a face on the chest, a mouth down the belly — or the legs taken away.
 */
const withExtras = (body: ClassLook, dress: Dress, skin: string): ClassLook => {
    const add = (parts: Partial<Record<LayerId, string>>, layer: LayerId, svg: string) => { parts[layer] = `${parts[layer] ?? ''}${svg}`; };
    const views = { front: { ...body.parts.front }, back: { ...body.parts.back }, side: { ...body.parts.side } };
    if (dress.stinger) {
        const c = dress.stinger;
        const segs = (pts: Array<[number, number]>) => pts.map(([x, y], i) =>
            `<ellipse cx="${x}" cy="${y}" rx="${1.35 - i * 0.06}" ry="${1.1 - i * 0.04}" fill="${i % 2 ? tint(c, -0.18) : c}"/>`).join('');
        add(views.front, 'cape', `${segs([[19.4, 30], [22, 28.4], [24, 25.6], [24.8, 22.4], [24.4, 19.2], [22.8, 16.6]])}
            <path d="M22.2 15.6 Q20 14.4 19.4 17.4 Q20.6 16 21.8 16.8 Z" fill="${tint(c, -0.45)}"/>`);
        add(views.side, 'cape', `${segs([[19.6, 28], [22.6, 26.6], [24.6, 24], [25.4, 20.6], [24.6, 17.4], [22.6, 15]])}
            <path d="M22 14.2 Q19.6 13.4 19 16.4 Q20.4 15 21.6 15.8 Z" fill="${tint(c, -0.45)}"/>`);
        add(views.back, 'cape', `${segs([[16, 27], [16.6, 24], [17.6, 21], [18.4, 18], [18.4, 15]])}
            <path d="M18.8 13.8 Q20.6 12.6 20 15.6 Q19.6 14.4 18.6 14.8 Z" fill="${tint(c, -0.45)}"/>`);
    }
    if (dress.shell) {
        const c = dress.shell;
        const edge = tint(c, -0.3);
        add(views.front, 'cape', `<path d="M8.6 19.6 Q7.2 25 9.4 30.4 L11 29.4 Q9.8 25 10.8 20.4 Z M23.4 19.6 Q24.8 25 22.6 30.4 L21 29.4 Q22.2 25 21.2 20.4 Z" fill="${c}"/>`);
        add(views.back, 'cape', `<path d="M9.6 19.4 Q16 17.4 22.4 19.4 Q24 25 21.6 30.8 Q16 32.8 10.4 30.8 Q8 25 9.6 19.4 Z" fill="${c}"/>
            <path d="M12.4 21.6 L16 20.4 L19.6 21.6 L20 25.6 L16 27 L12 25.6 Z M16 27 L16 31.6 M12 25.6 L10.2 27.4 M20 25.6 L21.8 27.4" stroke="${edge}" stroke-width="0.5" fill="none"/>`);
        add(views.side, 'cape', `<path d="M17.4 19.4 Q23.4 20.6 23 26 Q22.4 30.4 17.6 31 Z" fill="${c}"/>
            <path d="M18.4 22 L21.4 23 M18.4 26 L22 26 M18.4 29 L21.2 28.6" stroke="${edge}" stroke-width="0.5"/>`);
    }
    if (dress.spiderLegs) {
        const c = dress.spiderLegs;
        const legs = (from: [number, number], joints: Array<[number, number, number, number]>) => joints.map(([kx, ky, tx, ty]) =>
            `<path d="M${from[0]} ${from[1]} L${kx} ${ky} L${tx} ${ty}" stroke="${c}" stroke-width="0.9" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
        const left: Array<[number, number, number, number]> = [[6.4, 12.4, 2.4, 20.6], [4.6, 17, 1.4, 26], [5.4, 22, 2.4, 31.4], [7.6, 25.6, 5.4, 35.6]];
        const right = left.map(([kx, ky, tx, ty]) => [32 - kx, ky, 32 - tx, ty] as [number, number, number, number]);
        const both = `${legs([12.6, 21.4], left)}${legs([19.4, 21.4], right)}`;
        add(views.front, 'cape', both);
        add(views.back, 'cape', both);
        add(views.side, 'cape', legs([18, 21.4], [[24, 13, 28.6, 20], [26, 17.6, 30.6, 26], [25.4, 22.6, 29.4, 31.6], [23.4, 26, 26.4, 36]]));
    }
    if (dress.headless) {
        /* Eyes on the shoulders, a nose on the breastbone, a mouth across the belly. */
        add(views.front, 'torso', `<ellipse cx="13.8" cy="21.4" rx="1.3" ry="1" fill="#ffffff"/><circle cx="13.8" cy="21.5" r="0.6" fill="#3a2a1a"/>
            <ellipse cx="18.2" cy="21.4" rx="1.3" ry="1" fill="#ffffff"/><circle cx="18.2" cy="21.5" r="0.6" fill="#3a2a1a"/>
            <path d="M12.6 20 Q13.8 19.4 15 20 M17 20 Q18.2 19.4 19.4 20" stroke="#2a1a10" stroke-width="0.5" fill="none"/>
            <path d="M16 21.6 L15.4 23.6 L16.6 23.6" stroke="${tint(skin, -0.3)}" stroke-width="0.45" fill="none"/>
            <path d="M13.6 25 Q16 26.6 18.4 25 Q16 25.6 13.6 25 Z" fill="#5a1a1a"/>`);
        add(views.side, 'torso', `<ellipse cx="14" cy="21.4" rx="0.8" ry="0.9" fill="#ffffff"/><circle cx="13.7" cy="21.5" r="0.45" fill="#3a2a1a"/>
            <path d="M13.2 25 Q14 25.6 15 25.2" stroke="#5a1a1a" stroke-width="0.6" fill="none"/>`);
        (['front', 'back', 'side'] as const).forEach(view => { delete views[view].headgear; });
    }
    if (dress.maw) {
        add(views.front, 'torso', `<path d="M14.8 21.6 Q16 20.6 17.2 21.6 L17.4 27.4 Q16 28.4 14.6 27.4 Z" fill="${dress.maw}"/>
            <path d="M14.8 22.4 L15.6 22.8 M14.8 23.8 L15.6 24.2 M14.8 25.2 L15.6 25.6 M14.8 26.6 L15.6 27 M17.2 22.4 L16.4 22.8 M17.2 23.8 L16.4 24.2 M17.2 25.2 L16.4 25.6 M17.2 26.6 L16.4 27"
                  stroke="#f4ecd8" stroke-width="0.4"/>`);
    }
    if (dress.noLegs) {
        (['front', 'back', 'side'] as const).forEach(view => {
            delete views[view].legFront;
            delete views[view].legBack;
            views[view].robe = `<path d="M14 25 Q13 29 14.6 31 Q13.6 33.4 15 35.4 M17 25 Q18.4 28.6 16.8 31.6 Q18 33.6 16.6 35.8 M15.6 25 Q15.2 28 16 30"
                stroke="#8a1a24" stroke-width="1.1" fill="none" stroke-linecap="round"/>
                <circle cx="15" cy="35.8" r="0.5" fill="#8a1a24"/><circle cx="16.6" cy="36.2" r="0.45" fill="#8a1a24"/>`;
        });
    }
    return { ...body, parts: views };
};

export interface MonsterFigure {
    race: RaceLook;
    look: ClassLook;
    sex: SpriteSex;
}

const built = new Map<string, MonsterFigure>();

/**
 * A monster's figure, by its race's id — holding `held` if it carries something, else what it
 * has of its own. Null for an id the roster does not draw.
 */
export const monsterFigure = (raceId: string, name: string, held?: Held): MonsterFigure | null => {
    const design = DESIGNS[raceId];
    if (!design) return null;
    const key = `${raceId}:${held ?? ''}`;
    const known = built.get(key);
    if (known) return known;

    const build = BUILDS[design.size];
    let figure: MonsterFigure;
    switch (design.plan) {
        case 'upright': {
            const sex = design.sex ?? 'male';
            const body = uprightBody(raceId, name, design.dress, held ?? design.dress.held ?? 'claws', sex, design.head.skin);
            const race = design.dress.headless ? bare(raceId, name, build) : monsterHead(raceId, name, design.head, build);
            figure = { race, look: body, sex };
            break;
        }
        case 'bestiary': figure = { race: bare(raceId, name, build), look: bestiaryLook(raceId, name, design.body, design.manner), sex: 'male' }; break;
        case 'beast': figure = { race: bare(raceId, name, build), look: beastLook(raceId, name, design.beast), sex: 'male' }; break;
        case 'crawler': figure = { race: bare(raceId, name, build), look: crawlerLook(raceId, name, design.crawler), sex: 'male' }; break;
        case 'floater': figure = { race: bare(raceId, name, build), look: floaterLook(raceId, name, design.floater), sex: 'male' }; break;
        case 'swarm': figure = { race: bare(raceId, name, build), look: swarmLook(raceId, name, design.swarm), sex: 'male' }; break;
        case 'serpent': figure = { race: bare(raceId, name, build), look: serpentLook(raceId, name, design.serpent), sex: 'male' }; break;
        case 'bird': figure = { race: bare(raceId, name, build), look: birdLook(raceId, name, design.bird), sex: 'male' }; break;
        case 'mound': figure = { race: bare(raceId, name, build), look: moundLook(raceId, name, design.colour, design.eyes), sex: 'male' }; break;
        case 'tree': figure = { race: bare(raceId, name, build), look: treeLook(raceId, name, design.bark, design.leaves, design.eyes), sex: 'male' }; break;
    }
    built.set(key, figure);
    return figure;
};
