/**
 * The game's people and monsters, in the words the engine makes bodies from.
 *
 * Nothing about anybody's looks is decided here. A race's skin and ears, a robe's blue and a
 * goblin's teeth are where they have always been (`sprites/data`), and this only says them again
 * in the engine's vocabulary (`Folk.h`, `Creature.h` in Nothonics), which was made to match.
 */

import { Item } from '../../items/types/Item';
import { Character } from '../../character-builder/types/Character';
import { traitsOf } from '../../character-builder/data/Customization';
import { chanceLooks } from '../../character-builder/utils/Appearances';
import { BodyConfig, bodyOf } from '../../character-builder/utils/Looks';
import { handsOf } from '../../character-builder/utils/Hands';
import { ClassDesign, Held } from '../../sprites/data/Bodies';
import { dressFrom } from '../../sprites/data/Outfits';
import { MonsterDesign, monsterDesign } from '../../sprites/data/Monsters';
import { RACE_DESIGNS } from '../../sprites/data/Races';
import { figureSexOf, wornItem } from '../../sprites/utils/Figures';
import { npcMakings } from '../../game-map/utils/NpcFigures';
import { hashSeed } from '../../../shared/utils/Rng';
import { wearsOf } from './ArmorModels';
import { isPair, modelNamed, modelOf } from './ArmsModels';
import { Arms, Json, Look } from '../types';
import { AnimalKind } from '../../bases/data/Animals';

type Words = { [key: string]: Json };

/** How tall each size of monster stands beside a grown human. On a flat map none could be larger than its cell. */
const SIZES: Record<MonsterDesign['size'], number> = {
    tiny: 0.5, small: 0.75, medium: 1, large: 1.45, huge: 2.1, gargantuan: 3.4
};

/** Whose face somebody has, where the engine cannot tell from ears and teeth. */
const KIN: Record<string, string> = {
    elf: 'elf', dwarf: 'dwarf', halfling: 'halfling', gnome: 'halfling', orc: 'orc', cinderscale: 'dragonfolk',
    goblin: 'goblin', goblin_sapper: 'goblin', hobgoblin: 'goblin', redcap: 'goblin', boggart: 'goblin', kobold: 'goblin', kobold_shaman: 'goblin', knocker: 'goblin', spriggan: 'goblin',
    erlking: 'elf', giant: 'giantkin', ogre: 'giantkin', troll: 'giantkin', troll_hag: 'giantkin', gryla: 'giantkin', fomorian: 'giantkin', laestrygonian: 'giantkin',
    hecatoncheir: 'giantkin', storm_titan: 'giantkin', muspel_giant: 'giantkin'
};

/** Monsters with a body of their own in the engine's models, which their words alone would not tell. */
const MODELS: Record<string, string> = {
    roc: 'Eagle', ziz: 'Eagle', stymphalian_bird: 'Eagle', stitchwing: 'Vulture', phoenix: 'Phoenix', terror_bird: 'TerrorBird',
    scolopendra: 'Centipede', jaculus: 'SerpentWinged', black_shuck: 'HellHound', frost_whelp: 'Wolf', dire_wolf: 'DireWolf',
    salamander: 'Lizard', basilisk: 'Lizard', afanc: 'Croc', drake: 'Drake', lindworm: 'Drake', questing_beast: 'Drake', ninki_nanka: 'LongNeck',
    lamassu: 'Lamassu', sphinx: 'Sphinx', pixie_host: 'FireflySwarm', bake_kujira: 'GhostWhale'
};

/** Whose wings have feathers, and not skin. */
const FEATHERED = ['harpy', 'siren', 'tengu', 'valkyrie', 'gorgon'];

/** A look under a key of its own, without what is not there. */
const lookOf = (kind: 'folk' | 'creature', words: Words, size: number, custom?: BodyConfig): Look => {
    const said = Object.fromEntries(Object.entries(words).filter(([, value]) => value !== undefined && value !== false));
    const key = custom ? JSON.stringify([said, custom]) : JSON.stringify(said);
    return { look: `${kind}-${hashSeed(key).toString(36)}`, [kind]: said, ...(custom ? { custom: custom as unknown as Look['custom'] } : {}), size };
};

/** What the engine's suit of armor is made of, by the outfit of the flat drawings (`sprites/data/Outfits.ts`). */
const SUITS: Record<string, 'plate' | 'mail' | 'leather' | 'brigandine'> = {
    power: 'plate', crystal: 'plate', dragon_scale: 'plate', skysteel: 'plate', parade: 'plate', dwarven: 'plate', plate: 'plate', breastplate: 'plate',
    banded: 'plate', lorica: 'plate', mail: 'mail', scale: 'mail', elf_woven: 'mail', cataphract: 'mail',
    brigandine: 'brigandine', lamellar: 'brigandine', samurai: 'brigandine', bronze: 'leather', leather: 'leather', studded: 'leather'
};

const garmentWord = (garment: ClassDesign['garment']): string => (garment === 'armour' ? 'armor' : garment);

/** The weapon in the hand. A blade for two hands is its own; a creature's claws are its own hands. */
const weaponWord = (held: Held | undefined, name = ''): string => {
    if (!held || held === 'none' || held === 'claws') return held === 'claws' ? 'claws' : 'fists';
    if (held === 'sword' && /great|claymore|zweih|two-hand|bastard|nodachi/i.test(name)) return 'greatsword';
    /* An axe for both hands is swung as a great hammer is. */
    if (held === 'axe' && /great|two-hand/i.test(name)) return 'hammer';
    return held;
};

/** What is in both hands, each thing with a model of its own. One of a pair is in each hand, where the other is free. */
const armsWith = (weapon: string, other: string | undefined, main: Item | undefined, off: Item | undefined, colors: { shield?: string }): Arms => {
    const pair = !other && isPair(main);
    const [model, otherModel] = [modelOf(main), pair ? modelOf(main) : other === 'tome' ? undefined : modelOf(off)];
    return { weapon, other: pair ? 'dagger' : other ?? 'none', ...(model ? { model } : {}), ...(otherModel ? { otherModel } : {}), ...colors };
};

/** What the engine's people are modeled as, in centimeters: size 1. */
const MODELED = 180;

/** How large somebody is. The body itself knows (`custom`); this is for ceilings and for the camera, before it is there. */
const tallness = (character: Character, usual: number): number => {
    const { species, sex, seed, set } = bodyOf(character);
    const traits = traitsOf(species, sex, character.appearance ?? { v: 1, seed, set });
    const cm = traits?.number('body.height');
    return cm ? Math.round(cm / MODELED * 1000) / 1000 : usual;
};

/** Somebody of the party, or anybody else of a playable race: their race's body in what they wear. */
const personLook = (character: Character): { look: Look; arms: Arms } => {
    const race = RACE_DESIGNS.find(one => one.id === character.race?.id) ?? RACE_DESIGNS[0];
    const sex = figureSexOf(character);
    const slot = (name: keyof NonNullable<Character['equipment']>) => wornItem(character.equipment?.[name]);
    const hands = handsOf(character);
    const main = wornItem(hands.main);
    const worn = { chest: slot('chest'), back: slot('back'), head: slot('head'), feet: slot('feet'), legs: slot('legs'), hands: slot('hands') };
    const wear = dressFrom({ ...worn, mainHand: main, offHand: wornItem(hands.off) });
    const { colours, garment } = wear.outfit;
    const hair = race.hair[sex];
    const scales = race.dragon?.[sex];
    const words: Words = {
        kin: KIN[race.id],
        female: sex === 'female',
        width: race.build.width,
        skin: scales ? scales.scales : race.skin,
        scales: scales?.belly,
        eyes: race.eyes,
        bigEyes: race.bigEyes,
        ears: race.ears,
        hair: hair.style,
        hairColor: hair.colour,
        beard: sex === 'male' ? race.beard?.size : undefined,
        beardColor: race.beard?.colour,
        tusks: race.tusks,
        horns: race.horns || race.dragon ? 'swept' : undefined,
        hornColor: race.horns ?? race.dragon?.horns,
        snout: race.dragon ? 'lizard' : undefined,
        tail: scales?.scales,
        /* Leather has a suit of its own there, where the flat drawings have a tunic. */
        garment: SUITS[wear.outfit.id] ? 'armor' : garmentWord(garment),
        suit: SUITS[wear.outfit.id],
        main: colours.main,
        trim: colours.trim,
        belt: colours.belt,
        legs: colours.legs,
        boots: wear.feet.boots,
        footwear: wear.feet.footwear,
        headgear: wear.head?.headgear,
        hat: wear.head?.helm ?? wear.head?.hat,
        hatTrim: wear.head?.hatTrim,
        legPlates: wear.legs?.legPlates,
        plates: wear.legs?.colour,
        handwear: wear.hands?.handwear,
        hands: wear.hands?.colour,
        cape: wear.cape,
        wears: wearsOf(worn)
    };
    return {
        look: lookOf('folk', words, tallness(character, race.build.height), bodyOf(character)),
        arms: armsWith(weaponWord(wear.held, main?.name), wear.offhand, main, wornItem(hands.off), { shield: colours.trim })
    };
};

/** A monster that stands on two feet. */
const uprightLook = (design: Extract<MonsterDesign, { plan: 'upright' }>, held: Held | undefined, name: string, id: string): { look: Look; arms: Arms } => {
    const { head, dress } = design;
    /* Faces the engine has no shape for, as the nearest it has. */
    const faces: Record<string, string> = { talisman: 'wraps', twoFaced: 'human', tongue: 'human' };
    const face = head.face ? faces[head.face] ?? head.face : undefined;
    const words: Words = {
        kin: KIN[id],
        female: design.sex === 'female',
        skin: head.skin,
        eyes: head.eyes,
        glowing: head.glowing,
        bigEyes: head.bigEyes,
        ears: head.ears ?? 'round',
        hair: head.hair?.style ?? 'none',
        hairColor: head.hair?.colour,
        beard: head.beard ? 'full' : undefined,
        beardColor: head.beard,
        tusks: head.tusks,
        fangs: head.fangs || head.face === 'tongue',
        brow: head.brow,
        horns: head.horns ? head.horns.kind ?? 'swept' : undefined,
        hornColor: head.horns?.colour,
        snout: head.snout,
        face,
        faceColor: head.faceColour,
        garment: garmentWord(dress.garment),
        main: dress.main,
        trim: dress.trim,
        legs: dress.legs,
        boots: dress.boots,
        footwear: dress.garment === 'furs' && !dress.boots ? 'bare' : undefined,
        headgear: dress.headgear,
        hat: dress.hat,
        wings: dress.wings,
        feathered: Boolean(dress.wings) && FEATHERED.includes(id),
        tail: dress.tail ?? dress.stinger,
        shell: dress.shell,
        cape: dress.cape,
        headless: dress.headless,
        noLegs: dress.noLegs
    };
    return {
        look: lookOf('folk', words, SIZES[design.size]),
        arms: { weapon: weaponWord(held ?? dress.held, name), other: dress.offhand ?? 'none', ...(name ? { model: modelNamed(name) } : {}), magic: dress.magic, shield: dress.trim }
    };
};

/** Any other body, as the engine's creatures. */
const creatureLook = (design: Exclude<MonsterDesign, { plan: 'upright' }>, id: string): Look => {
    const size = SIZES[design.size];
    const say = (words: Words, scale = 1) => lookOf('creature', { ...words, model: MODELS[id] }, size * scale);
    switch (design.plan) {
        case 'beast': {
            const b = design.beast;
            return say({
                plan: 'beast', coat: b.coat, light: b.light, eyes: b.eyes, head: b.head, tail: b.tail,
                horns: b.horns ?? b.horn, mane: b.mane, wings: b.wings, heads: b.heads, tails: b.tails,
                spines: b.spines ?? b.quills, glowingEyes: b.glowingEyes, squat: b.squat,
                pattern: b.pattern?.kind, accent: b.pattern?.colour, shell: b.shell, growth: b.growth,
                antlers: b.antlers, sabres: b.sabres, tusks: b.tusks, longNeck: b.longNeck, glows: b.glows, flies: b.hover
            });
        }
        case 'crawler': {
            const c = design.crawler;
            return say({ plan: 'crawler', coat: c.coat, eyes: c.eyes, accent: c.mark ?? c.stripes, pattern: c.stripes ? 'stripes' : undefined });
        }
        case 'floater': {
            const f = design.floater;
            return say({ plan: 'floater', form: f.kind, coat: f.colour, eyes: f.eyes, light: f.magic, glows: true });
        }
        case 'swarm': {
            const s = design.swarm;
            return say({ plan: 'swarm', form: s.critter, coat: s.colour, eyes: s.eyes, glows: s.glows });
        }
        case 'serpent': {
            const s = design.serpent;
            return say({ plan: s.kind, coat: s.colour, light: s.belly, eyes: s.eyes, hood: s.hood, wings: s.wings, tusks: s.tusks, glows: s.glows });
        }
        case 'bird': {
            const b = design.bird;
            return say({ plan: 'bird', coat: b.coat, light: b.light, eyes: b.eyes, heads: b.heads, form: b.batWings ? 'bat' : undefined });
        }
        case 'mound': return say({ plan: 'mound', coat: design.colour, eyes: design.eyes });
        case 'tree': return say({ plan: 'tree', coat: design.bark, light: design.leaves, eyes: design.eyes });
        case 'bestiary': {
            const b = design.body as unknown as { kind: string; [key: string]: unknown };
            const word = (key: string) => (typeof b[key] === 'string' ? b[key] as string : undefined);
            return say({
                plan: b.kind, form: word('form'), coat: word('coat') ?? word('colour'),
                light: word('light') ?? word('belly') ?? word('trim') ?? word('magic'),
                eyes: word('eyes'), accent: word('stripes') ?? word('head') ?? word('hair') ?? word('sting'),
                shell: word('shell'), wings: word('fins'), glows: b.kind === 'jelly' || b.form === 'lantern'
            });
        }
    }
};

/** What somebody looks like, and what is in their hands. */
export const lookOfCharacter = (character: Character): { look: Look; arms?: Arms } => {
    const id = character.race?.id ?? '';
    const playable = RACE_DESIGNS.some(one => one.id === id);
    if (!playable || character.controlType === 'monster') {
        const design = monsterDesign(id);
        if (design?.plan === 'upright') {
            const held = wornItem(handsOf(character).main);
            const { look, arms } = uprightLook(design, held ? dressFrom({ mainHand: held }).held : undefined, held?.name ?? '', id);
            return { look, arms };
        }
        /* Whoever goes with the party walks, rides and swings a sword: they need a body that can. */
        if (design && character.controlType === 'monster') return { look: creatureLook(design, id) };
    }
    return personLook(character);
};

/** The drawn hairstyles as those of the catalog, where they have another name there. */
const STYLES: Record<string, string> = { curly: 'curls' };

/**
 * The body of a townsperson: somebody by chance, by their name, with the skin, the hair and the
 * beard that their portrait has. Worked out once for each name: a town asks for the same people
 * again and again.
 */
const townBodies = new Map<string, BodyConfig>();
const townBody = (person: { name: string; title?: string; role?: string }): BodyConfig => {
    const { looks, sex, hair } = npcMakings(person);
    const key = `${person.name}|${sex}|${looks.skin}|${looks.hair}|${hair}`;
    const known = townBodies.get(key);
    if (known) return known;
    const seed = hashSeed(`body:${person.name}`) % 0x7fffffff;
    const chance = chanceLooks({ raceId: 'human', sex }, seed);
    const bearded = sex === 'male' && looks.beard;
    const body: BodyConfig = {
        v: 1, species: 'human', sex, seed,
        set: {
            ...chance.set,
            'skin.tone': looks.skin,
            'hair.color': looks.hair,
            'hair.style': STYLES[hair] ?? hair,
            'hair.beard': !bearded ? 'none' : hashSeed(`beard:${person.name}`) % 2 === 0 ? 'full' : 'short',
            ...(bearded ? { 'hair.goatee': 'none' } : { 'hair.mustache': 'none', 'hair.goatee': 'none' })
        }
    };
    townBodies.set(key, body);
    return body;
};

/** A townsperson: the face of their portrait, in the clothes of their trade. */
export const lookOfTownsperson = (person: { name: string; title?: string; role?: string }): { look: Look; arms: Arms } => {
    const { looks, sex, dress, hair } = npcMakings(person);
    const seed = hashSeed(`build:${person.name}`);
    const words: Words = {
        female: sex === 'female',
        width: 0.94 + (seed % 5) * 0.04,
        belly: (seed % 7) / 10,
        skin: looks.skin,
        hair,
        hairColor: looks.hair,
        beard: sex === 'male' && looks.beard ? (hashSeed(`beard:${person.name}`) % 2 === 0 ? 'full' : 'small') : undefined,
        beardColor: looks.hair,
        garment: dress.garment === 'dress' && sex === 'female' ? 'dress' : dress.apron ? 'apron' : dress.garment === 'dress' ? 'tunic' : garmentWord(dress.garment),
        main: looks.body,
        trim: dress.apron ?? dress.trim,
        legs: dress.legs,
        headgear: dress.headgear,
        hat: looks.garb.headColour,
        fists: dress.held !== 'none'
    };
    return {
        look: lookOf('folk', words, 0.95 + (seed % 9) * 0.0125, townBody(person)),
        arms: { weapon: weaponWord(dress.held), other: dress.offhand ?? 'none' }
    };
};

/** The coats of horses, so that a party's mounts are not all one horse. */
const COATS: Array<[coat: string, mane: string]> = [['#7a4a2a', '#2a1a10'], ['#4a3222', '#1a1210'], ['#a88a66', '#e8dcc0'], ['#8a8a8e', '#4a4a50'], ['#2e2a28', '#141210']];

/** An animal to ride, by the id of the party's own (`gathering/data/Conveyances.ts`). */
/** The animals of a farm, each a little unlike the next. */
const FARM: Record<AnimalKind, { words: Words; coats: string[]; size: number }> = {
    hens: { words: { plan: 'bird', model: 'TerrorBird', light: '#e8dcc0', eyes: '#201008' }, coats: ['#8a4a26', '#efe6d4', '#5a3a28'], size: 0.24 },
    sheep: { words: { plan: 'beast', head: 'boar', tail: 'tuft', model: 'Goat', light: '#f4efe2', eyes: '#2a2018' }, coats: ['#ece5d6', '#ddd2bd', '#4a4038'], size: 0.8 },
    cattle: { words: { plan: 'beast', head: 'boar', tail: 'tuft', model: 'Bull', light: '#efe6d6', eyes: '#1a1210' }, coats: ['#7a4527', '#3a2a22', '#c9a27a'], size: 0.92 },
    pigs: { words: { plan: 'beast', head: 'boar', tail: 'tuft', model: 'Boar', light: '#eec4b2', eyes: '#2a1810' }, coats: ['#dda592', '#c98f7c', '#8a5a4a'], size: 0.66 }
};
export const lookOfFarmAnimal = (kind: AnimalKind, which = 0): Look => {
    const { words, coats, size } = FARM[kind];
    return lookOf('creature', { ...words, coat: coats[which % coats.length] }, size);
};

export const lookOfMount = (id: string, which = 0): Look => {
    const [coat, mane] = COATS[(hashSeed(id) + which) % COATS.length];
    return lookOf('creature', { plan: 'beast', head: 'horse', tail: 'bushy', coat, mane, eyes: '#1a1210', saddle: '#6a3a20', model: /mule|donkey/i.test(id) ? 'Mule' : /pony/i.test(id) ? 'Pony' : 'Horse' }, /mule|pony|donkey/i.test(id) ? 0.88 : 1);
};
