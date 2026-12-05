/**
 * What a figure is wearing: drawn from what is in its slots, not from its class.
 *
 * ## The class still holds the rest
 *
 * A figure's body was its class's — a fighter in grey steel, a wizard in a blue robe and a
 * pointed hat — whatever they had on. Now everything worn follows the slots that show: the chest
 * dresses the body (a warlock in Samurai Armour is red lacquer), the back gives a cape, the head
 * a helm or a hood, the feet boots, the legs plates, the hands gloves. The class keeps what is in
 * the hands and how it fights (`Classes.ts`), since neither comes off with the armour.
 *
 * With nothing worn: a plain white shirt and brown breeches, plain shoes, and a bare head.
 *
 * ## Matched on names, drawn with what already exists
 *
 * A vocabulary, like every other one in the game (`items/utils/Tools.ts`): the first rule whose
 * words match the armour's name dresses the figure, so an item authored later is dressed by what
 * it is called — *Gilded Breastplate* is plate. The drawings are the four garments the classes
 * were already drawn in (robe, tunic, armour, furs), and many of the colourings are the classes'
 * own: robes in the wizard's blue and the cleric's white, leather in the ranger's browns, plate
 * in the fighter's and the paladin's steel. What is new is the pattern over the chest
 * (`Bodies.emblem`): rings for mail, scales, riveted bands, studs, quilting, lamellar lacing.
 */

import { Item } from '../../items/types/Item';
import { ClassDesign, Emblem, Footwear, Garment, Handwear, Headgear, Held, LegPlates, Offhand } from './Bodies';
import { CLASS_DESIGNS } from './Classes';

type Colours = Pick<ClassDesign['colours'], 'main' | 'shade' | 'light' | 'trim' | 'belt' | 'boots' | 'legs'>;

export interface Outfit {
    id: string;
    garment: Garment;
    colours: Colours;
    emblem?: Emblem;
}

/** A class's colours for its clothes, so a robe can be the wizard's robe. */
const worn = (classId: string): Colours => {
    const c = (CLASS_DESIGNS.find(one => one.id === classId) ?? CLASS_DESIGNS[0]).colours;
    return { main: c.main, shade: c.shade, light: c.light, trim: c.trim, belt: c.belt, boots: c.boots, legs: c.legs };
};

const BROWN_BREECHES = '#6b4a2e';
const BOOTS = '#3e2a1c';
const BELT = '#5b3a24';

/** Nothing in the chest slot: a white shirt and brown breeches. */
export const PLAIN: Outfit = {
    id: 'plain',
    garment: 'tunic',
    colours: { main: '#ece6da', shade: '#cfc7b6', light: '#faf7f0', trim: '#bdb4a0', belt: BELT, boots: BOOTS, legs: BROWN_BREECHES }
};

const STEEL: Colours = { main: '#9aa2ad', shade: '#727b86', light: '#c9d0d8', trim: '#5a4a3a', belt: BELT, boots: '#4a4a52', legs: '#4a4a52' };
const MAIL: Colours = { main: '#8a929c', shade: '#626a74', light: '#b8c0c8', trim: '#6a4a2a', belt: BELT, boots: BOOTS, legs: '#4a4a52' };
const LEATHER: Colours = { main: '#7a5232', shade: '#5c3c22', light: '#9a6c44', trim: '#3e2a18', belt: '#3e2a18', boots: BOOTS, legs: BROWN_BREECHES };

/** Most specific first: *Dragon Scale Mail* is dragon scale before it is mail. */
const RULES: Array<{ words: RegExp; outfit: Outfit }> = [
    { words: /power armou?r/i, outfit: { id: 'power', garment: 'armour', emblem: 'bands',
        colours: { main: '#3a4048', shade: '#2a2f36', light: '#5a6470', trim: '#e0a030', belt: '#2a2f36', boots: '#2a2f36', legs: '#2a2f36' } } },
    { words: /crystal/i, outfit: { id: 'crystal', garment: 'armour', emblem: 'stars',
        colours: { main: '#9fd8ee', shade: '#6fb0cc', light: '#e0f6ff', trim: '#ffffff', belt: '#6fb0cc', boots: '#5a8aa0', legs: '#5a8aa0' } } },
    { words: /dragon scale/i, outfit: { id: 'dragon_scale', garment: 'armour', emblem: 'scales',
        colours: { main: '#3f7a4a', shade: '#2c5a36', light: '#6aa070', trim: '#c9a43a', belt: '#2c3a24', boots: '#2c3a24', legs: '#2c3a24' } } },
    { words: /mithril/i, outfit: { id: 'mithril', garment: 'armour', emblem: 'rings',
        colours: { main: '#dfe6ee', shade: '#b4bec9', light: '#ffffff', trim: '#9ad7ff', belt: BELT, boots: BOOTS, legs: '#4a5a6a' } } },
    { words: /elven chain/i, outfit: { id: 'elven_chain', garment: 'armour', emblem: 'rings',
        colours: { main: '#c7d4c4', shade: '#9aaa98', light: '#eef5ec', trim: '#5a9a5a', belt: '#4f7a3a', boots: '#4a3322', legs: '#3d602c' } } },
    { words: /samurai/i, outfit: { id: 'samurai', garment: 'armour', emblem: 'lacing',
        colours: { main: '#8e2424', shade: '#6a1818', light: '#b84040', trim: '#e3c35a', belt: '#1a1a1a', boots: '#1a1a1a', legs: '#2a2420' } } },
    { words: /lorica|roman/i, outfit: { id: 'lorica', garment: 'armour', emblem: 'bands',
        colours: { main: '#aab2bc', shade: '#7f8893', light: '#d4dae0', trim: '#9c2b2b', belt: BELT, boots: BOOTS, legs: '#9c2b2b' } } },
    { words: /hoplite|greek|bronze/i, outfit: { id: 'bronze', garment: 'armour',
        colours: { main: '#b07a3a', shade: '#8a5c26', light: '#d4a060', trim: '#9c2b2b', belt: BELT, boots: BOOTS, legs: '#9c2b2b' } } },
    { words: /cataphract|byzantine/i, outfit: { id: 'cataphract', garment: 'armour', emblem: 'scales',
        colours: { main: '#b89a4a', shade: '#8f7634', light: '#e0c878', trim: '#6a1a5a', belt: '#6a1a5a', boots: BOOTS, legs: '#4a2a4a' } } },
    { words: /parade|ceremonial armou?r|gilded/i, outfit: { id: 'parade', garment: 'armour', emblem: 'sun',
        colours: { ...worn('paladin'), trim: '#e3b341', belt: '#e3b341' } } },
    { words: /dwarven/i, outfit: { id: 'dwarven', garment: 'armour', emblem: 'bands',
        colours: { main: '#6e6a66', shade: '#4e4a46', light: '#9a948c', trim: '#c08a3a', belt: '#c08a3a', boots: '#3a3632', legs: '#4e4a46' } } },
    /* Full harness: the paladin's bright steel. Half a harness: the fighter's. */
    { words: /full plate|field plate|plate mail|jousting|gothic/i, outfit: { id: 'plate', garment: 'armour', colours: worn('paladin') } },
    { words: /half plate|breastplate|cuirass/i, outfit: { id: 'breastplate', garment: 'armour', colours: worn('fighter') } },
    { words: /splint|banded/i, outfit: { id: 'banded', garment: 'armour', emblem: 'bands', colours: STEEL } },
    { words: /brigandine|coat of plates|jack of plates/i, outfit: { id: 'brigandine', garment: 'armour', emblem: 'studs',
        colours: { main: '#5a2a3a', shade: '#3e1c28', light: '#7a3a50', trim: '#d4a72c', belt: BELT, boots: BOOTS, legs: '#3a2a2a' } } },
    { words: /lamellar|mongol/i, outfit: { id: 'lamellar', garment: 'armour', emblem: 'lacing',
        colours: { ...LEATHER, trim: '#2f5aa8' } } },
    { words: /scale/i, outfit: { id: 'scale', garment: 'armour', emblem: 'scales', colours: STEEL } },
    { words: /chain|mail|byrnie|hauberk/i, outfit: { id: 'mail', garment: 'armour', emblem: 'rings', colours: MAIL } },
    /* Hides and furs: the barbarian's. A gladiator's harness is the same bare chest in leather and bronze. */
    { words: /gladiator/i, outfit: { id: 'gladiator', garment: 'furs', colours: { ...LEATHER, trim: '#c9a43a' } } },
    { words: /celtic/i, outfit: { id: 'celtic', garment: 'furs', colours: { ...worn('barbarian'), trim: '#3a5a9a' } } },
    { words: /hide|fur|pelt/i, outfit: { id: 'hide', garment: 'furs', colours: worn('barbarian') } },
    { words: /bark/i, outfit: { id: 'bark', garment: 'tunic', emblem: 'leaf', colours: worn('druid') } },
    { words: /studded/i, outfit: { id: 'studded', garment: 'tunic', emblem: 'studs',
        colours: { ...LEATHER, main: '#5c3c22', shade: '#3e2814', light: '#7a5232', trim: '#c9a43a' } } },
    { words: /leather/i, outfit: { id: 'leather', garment: 'tunic', colours: LEATHER } },
    { words: /padded|gambeson|quilted|arming/i, outfit: { id: 'padded', garment: 'tunic', emblem: 'quilt',
        colours: { main: '#c8b48a', shade: '#a8946a', light: '#e0d0a8', trim: '#8a7a5a', belt: BELT, boots: BOOTS, legs: BROWN_BREECHES } } },
    /* Robes: the cleric's white and gold for ceremony, the wizard's blue otherwise. */
    { words: /ceremonial|vestment/i, outfit: { id: 'vestments', garment: 'robe', emblem: 'holy', colours: worn('cleric') } },
    { words: /robe/i, outfit: { id: 'robe', garment: 'robe', emblem: 'stars', colours: worn('wizard') } },
    { words: /uniform/i, outfit: { id: 'uniform', garment: 'tunic', emblem: 'chain',
        colours: { main: '#24345a', shade: '#18243e', light: '#34487a', trim: '#e3c35a', belt: '#1a1a1a', boots: '#1a1a1a', legs: '#1a2236' } } },
    { words: /kevlar|tactical/i, outfit: { id: 'tactical', garment: 'tunic', emblem: 'bands',
        colours: { main: '#2e3236', shade: '#1e2124', light: '#45494e', trim: '#5a6a4a', belt: '#1e2124', boots: '#1e2124', legs: '#3a4030' } } }
];

/** Every outfit the rules can give, and the plain one — for the test that each draws. */
export const OUTFITS: Outfit[] = [PLAIN, ...RULES.map(rule => rule.outfit)];

/**
 * What a piece of chest armour dresses its wearer in.
 *
 * Nothing worn is the plain shirt. Armour no rule names is dressed by how much it protects:
 * heavy as plate, middling as mail, light as leather — so it is never drawn as nothing.
 */
export const outfitFor = (item: Item | null | undefined): Outfit => {
    if (!item) return PLAIN;
    const ruled = RULES.find(rule => rule.words.test(item.name));
    if (ruled) return ruled.outfit;
    const protects = item.armorValue ?? 0;
    if (protects >= 5) return RULES.find(rule => rule.outfit.id === 'breastplate')!.outfit;
    if (protects >= 3) return RULES.find(rule => rule.outfit.id === 'mail')!.outfit;
    return RULES.find(rule => rule.outfit.id === 'leather')!.outfit;
};

/**
 * A cloak in the back slot, as a cape. The classes drew their own capes — a ranger's green, a
 * paladin's blue — and those went with the class's clothes; now it is a cloak that is worn.
 */
export const capeFor = (item: Item | null | undefined): string | undefined => {
    if (!item || !/cloak|cape|mantle/i.test(item.name)) return undefined;
    if (/shadow/i.test(item.name)) return '#1e1a24';
    if (/quick/i.test(item.name)) return '#2f6a8a';
    if (/traveler/i.test(item.name)) return '#6b4a2e';
    return '#4a3a5a';
};

/* ==== The rest of what is worn ====================================================================
 *
 * The same arrangement for the head, the feet, the legs and the hands: the first rule whose words
 * match the item's name says how it is drawn. Mostly with drawings that were already there — the
 * hood, the cap, the circlet and the scarf the classes and the townsfolk wore, and the watchman's
 * helmet — and two new helms (`greatHelm`, `kettleHat`). Nothing on the head is a bare head;
 * nothing on the feet is a pair of plain brown shoes; nothing on the legs or hands is the trouser
 * and the skin.
 */

const STEEL_PLATE = '#a9b1ba';
const STEEL_PLATE_SHADE = '#7f8893';

export interface HeadWear {
    id: string;
    headgear: Headgear;
    hat?: string;
    hatShade?: string;
    hatTrim?: string;
    helm?: string;
    helmShade?: string;
}

const steelHelm = (id: string, headgear: Headgear): HeadWear =>
    ({ id, headgear, helm: STEEL_PLATE, helmShade: STEEL_PLATE_SHADE });

const HEAD_RULES: Array<{ words: RegExp; wear: HeadWear }> = [
    /*
     * The class hats, which had no item to be worn by until these were added: the wizard's
     * pointed hat in the wizard's blue, the monk's headband in the monk's red, the druid's leaves.
     */
    { words: /wizard.s hat|pointed hat/i, wear: { id: 'wizard_hat', headgear: 'wizardHat', hat: '#2f5aa8', hatShade: '#244684', hatTrim: '#e3c35a' } },
    { words: /headband/i, wear: { id: 'headband', headgear: 'headband', hatTrim: '#7a2a14' } },
    { words: /leaf crown|laurel|wreath/i, wear: { id: 'leaf_crown', headgear: 'leafCrown' } },
    { words: /circlet|crown|diadem/i, wear: { id: 'circlet', headgear: 'circlet', hatTrim: '#e3b341' } },
    { words: /bandana|scarf|mask/i, wear: { id: 'scarf', headgear: 'scarf', hat: '#7a2a2a' } },
    /* A mail coif is the rogue's hood, in mail. */
    { words: /coif/i, wear: { id: 'coif', headgear: 'hood', hat: '#8a929c', hatShade: '#626a74' } },
    { words: /hood/i, wear: { id: 'hood', headgear: 'hood', hat: '#3d3a40', hatShade: '#2a282d' } },
    { words: /kettle|morion|chapel/i, wear: steelHelm('kettle', 'kettleHat') },
    { words: /great helm|barrel helm|close helm|armet|visored|hounskull|pig-faced|bucket/i, wear: steelHelm('great_helm', 'greatHelm') },
    { words: /helm|bascinet|sallet|barbute|burgonet|skullcap/i, wear: steelHelm('helmet', 'helmet') },
    /* A cap last, so *skullcap* is a helmet first. The bard's cap, in leather. */
    { words: /\bcap\b|hat\b/i, wear: { id: 'cap', headgear: 'cap', hat: '#6b4a2e', hatTrim: '#3e2a18' } }
];

export interface FeetWear {
    id: string;
    footwear: Footwear;
    boots: string;
}

/** Nothing on the feet: plain brown shoes. */
export const PLAIN_FEET: FeetWear = { id: 'shoes', footwear: 'boots', boots: '#5a4030' };

const FEET_RULES: Array<{ words: RegExp; wear: FeetWear }> = [
    { words: /sabaton|solleret/i, wear: { id: 'sabatons', footwear: 'sabatons', boots: STEEL_PLATE } },
    { words: /slipper/i, wear: { id: 'slippers', footwear: 'slippers', boots: '#c9b8d8' } },
    { words: /muffled/i, wear: { id: 'muffled', footwear: 'boots', boots: '#2e2622' } },
    { words: /fur/i, wear: { id: 'fur_boots', footwear: 'boots', boots: '#a88a66' } },
    { words: /boot/i, wear: { id: 'boots', footwear: 'boots', boots: '#3e2a1c' } }
];

export interface LegsWear {
    id: string;
    legPlates: LegPlates;
    colour: string;
}

const LEGS_RULES: Array<{ words: RegExp; wear: LegsWear }> = [
    { words: /cuisse|tasset/i, wear: { id: 'cuisses', legPlates: 'cuisses', colour: STEEL_PLATE } },
    { words: /poleyn|knee/i, wear: { id: 'poleyns', legPlates: 'poleyns', colour: STEEL_PLATE } },
    { words: /greave|schynbald|shin/i, wear: { id: 'greaves', legPlates: 'greaves', colour: STEEL_PLATE } }
];

export interface HandsWear {
    id: string;
    handwear: Handwear;
    colour: string;
}

const HANDS_RULES: Array<{ words: RegExp; wear: HandsWear }> = [
    { words: /gauntlet/i, wear: { id: 'gauntlets', handwear: 'gauntlets', colour: STEEL_PLATE } },
    { words: /fur-lined|fur gloves/i, wear: { id: 'fur_gloves', handwear: 'gloves', colour: '#a88a66' } },
    { words: /glove/i, wear: { id: 'gloves', handwear: 'gloves', colour: '#5c3c22' } },
    /* Leather at the wrist; the steel pieces for the arms and elbows read as steel bands. */
    { words: /^bracers?$|leather bracer/i, wear: { id: 'bracers', handwear: 'bracers', colour: '#7a5232' } },
    { words: /vambrace|rerebrace|couter|bracer/i, wear: { id: 'vambraces', handwear: 'bracers', colour: STEEL_PLATE } }
];

/* ==== What is in the hands ========================================================================
 *
 * The weapon in the main hand and whatever is in the other, drawn with the drawings the classes
 * held them in: the fighter's sword, the rogue's dagger, the cleric's mace, the barbarian's axe,
 * the ranger's bow, the wizard's staff, the druid's leafy staff, the sorcerer's orb, the warlock's
 * flame, the bard's lute — and the townsfolk's spear and hammer. A weapon with no drawing of its
 * own is drawn as the nearest of them: a crossbow as a bow, a halberd as a spear, a flail as a
 * mace. An empty hand is an empty hand.
 */

/** Most specific first: *Flame-tongue Sword* is a sword before it is a flame. */
const HELD_RULES: Array<{ words: RegExp; held: Held }> = [
    { words: /lute|lyre|harp|mandolin/i, held: 'lute' },
    { words: /druid.s staff|earth staff|staff of life|leaf/i, held: 'leafstaff' },
    { words: /staff|quarterstaff|stave/i, held: 'staff' },
    { words: /orb|wand|rod\b|crystal ball/i, held: 'orb' },
    { words: /\bbow\b|longbow|shortbow|crossbow|bow$/i, held: 'bow' },
    { words: /sword|blade|sabre|saber|scimitar|falchion|katana|tachi|rapier|estoc|gladius|cutlass|claymore|reaper/i, held: 'sword' },
    { words: /eldritch|hellfire|flame|fire\b|exploding potion|greek fire/i, held: 'flame' },
    { words: /halberd|glaive|bardiche|naginata|pike|spear|javelin|trident|lance|pitchfork|soul-piercer/i, held: 'spear' },
    { words: /axe|hatchet/i, held: 'axe' },
    { words: /hammer|maul|bonecrusher/i, held: 'hammer' },
    { words: /claws/i, held: 'claws' },
    { words: /knuckles|gauntlets/i, held: 'fists' },
    { words: /dagger|dirk|stiletto|kris|knife|knives|sai\b|kama|katar|shuriken|chakram|sling|bolas|dart|boomerang|blowgun|net\b|bottle/i, held: 'dagger' },
    { words: /mace|morningstar|flail|club|scepter|chair leg|tonfa|nunchaku|whip|chain|crowbar|shovel|frying pan|catapult|ballista/i, held: 'mace' }
];

/** What a weapon looks like in the hand. Nothing held is `undefined`; a weapon no rule names, a mace. */
export const heldForItem = (item: Item | null | undefined): Held | undefined =>
    item ? HELD_RULES.find(rule => rule.words.test(item.name))?.held ?? 'mace' : undefined;

/** What is in the other hand: a shield, a book, or a second blade. Anything else is not drawn. */
export const offhandForItem = (item: Item | null | undefined): Offhand | undefined => {
    if (!item) return undefined;
    if (item.category === 'Armor') return 'shield';
    if (/spellbook|tome|grimoire|book/i.test(item.name)) return 'tome';
    return item.category === 'Weapon' ? 'dagger' : undefined;
};

/** The first rule that names it, or what to do with something none does. */
const ruled = <T>(rules: Array<{ words: RegExp; wear: T }>, item: Item | null | undefined, otherwise: T | undefined): T | undefined =>
    item ? rules.find(rule => rule.words.test(item.name))?.wear ?? otherwise : undefined;

/** Everything a figure has on and in its hands, from the slots that show. */
export interface Wear {
    outfit: Outfit;
    cape?: string;
    head?: HeadWear;
    feet: FeetWear;
    legs?: LegsWear;
    hands?: HandsWear;
    /** What is in the main hand. Nothing when empty — see `Classes.dressedDesign`. */
    held?: Held;
    offhand?: Offhand;
}

/** The items in the slots that show, by slot. Any of them may be empty. */
export interface Worn {
    chest?: Item;
    back?: Item;
    head?: Item;
    feet?: Item;
    legs?: Item;
    hands?: Item;
    mainHand?: Item;
    offHand?: Item;
}

/** What a figure wearing these is drawn in. An item no rule names is drawn as the plainest of its kind. */
export const dressFrom = (worn: Worn): Wear => ({
    outfit: outfitFor(worn.chest),
    cape: capeFor(worn.back),
    head: ruled(HEAD_RULES, worn.head, HEAD_RULES.find(rule => rule.wear.id === 'helmet')!.wear),
    feet: ruled(FEET_RULES, worn.feet, FEET_RULES.find(rule => rule.wear.id === 'boots')!.wear) ?? PLAIN_FEET,
    legs: ruled(LEGS_RULES, worn.legs, LEGS_RULES.find(rule => rule.wear.id === 'greaves')!.wear),
    hands: ruled(HANDS_RULES, worn.hands, HANDS_RULES.find(rule => rule.wear.id === 'gloves')!.wear),
    held: heldForItem(worn.mainHand),
    offhand: offhandForItem(worn.offHand)
});

/** Every head, feet, legs and hands look the rules can give — for the test that each draws. */
export const SLOT_LOOKS = {
    head: HEAD_RULES.map(rule => rule.wear),
    feet: [PLAIN_FEET, ...FEET_RULES.map(rule => rule.wear)],
    legs: LEGS_RULES.map(rule => rule.wear),
    hands: HANDS_RULES.map(rule => rule.wear)
};
