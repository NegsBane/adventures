/**
 * What the choices of the creator mean in play, in a line each.
 *
 * The lists of races, classes, professions and backgrounds say what somebody *is*. A new player
 * needs to know what that will be like to play before they have played anything, so each class
 * says here how it fights, and each attribute what it is for. Every line is true of the rules
 * and the starting gear as they are (`Classes.ts`, `StartingEquipment.ts`,
 * `game-map/utils/AttributeEffects.ts`): a line that promises what the game does not do is worse
 * than no line. `__tests__/Creation.test.ts` holds the lines about gear and spells to the data.
 */

import { CharacterAttributes } from '../types/Character';

export interface ClassGuide {
    /** Where they stand in a fight, in a word or two: shown as a tag. */
    role: 'Up close' | 'From a distance' | 'Spells' | 'Healing' | 'Stealth' | 'A bit of everything';
    /** How it plays. */
    play: string;
    /** Little to keep track of: a good first character. */
    simple?: boolean;
    /** The profession and the background that go with it, chosen until the player picks their own. */
    profession: string;
    background: string;
}

export const CLASS_GUIDES: Record<string, ClassGuide> = {
    fighter: {
        role: 'Up close', simple: true, profession: 'soldier', background: 'soldier',
        play: 'Stands in front with sword and shield, in mail. Hard to bring down and simple to play.'
    },
    rogue: {
        role: 'Stealth', profession: 'thief', background: 'criminal',
        play: 'Light on their feet, with a blade in each hand. Trained to go unseen and to open what is shut.'
    },
    wizard: {
        role: 'Spells', profession: 'scholar', background: 'sage',
        play: 'Throws flame and lightning from a distance. The least health of anybody: keep them out of reach.'
    },
    cleric: {
        role: 'Healing', profession: 'healer', background: 'acolyte',
        play: 'Mends wounds and blesses friends, and stands in mail with a mace and a shield.'
    },
    ranger: {
        role: 'From a distance', simple: true, profession: 'hunter', background: 'woodlander',
        play: 'A longbow from far off, and at home in wild country.'
    },
    barbarian: {
        role: 'Up close', simple: true, profession: 'hunter', background: 'woodlander',
        play: 'The most health of anybody, and a battle axe. Little armour: wins by hitting hardest.'
    },
    bard: {
        role: 'A bit of everything', profession: 'entertainer', background: 'entertainer',
        play: 'A blessing for friends, a light in the dark and a quick tongue. Better beside others than alone.'
    },
    paladin: {
        role: 'Up close', profession: 'guard', background: 'local_hero',
        play: 'Sword, shield and mail like a fighter, with a searing word for things that should not be here.'
    },
    warlock: {
        role: 'Spells', profession: 'apprentice', background: 'hermit',
        play: 'Bargained-for magic: bolts of shadow, a freezing touch and a curse that takes the strength out of a foe.'
    },
    sorcerer: {
        role: 'Spells', profession: 'apprentice', background: 'urchin',
        play: 'Raw magic: flame, frost and a blast that throws things back. Frail up close.'
    },
    monk: {
        role: 'Up close', profession: 'healer', background: 'hermit',
        play: 'A staff, no armour and nothing to slow them down.'
    },
    druid: {
        role: 'Spells', profession: 'farmer', background: 'hermit',
        play: 'Frost, webs and a mending touch from the grove, with a staff and a shield.'
    }
};

/** What each attribute is for, short enough to sit beside its number. */
export const ATTRIBUTE_GUIDES: Record<keyof CharacterAttributes, { name: string; use: string }> = {
    strength: { name: 'Strength', use: 'Blows up close, and how much can be carried.' },
    dexterity: { name: 'Dexterity', use: 'Acting first, dodging, and shooting straight.' },
    constitution: { name: 'Constitution', use: 'Health, and shaking off poison.' },
    intuition: { name: 'Intuition', use: 'Focus for casting, prayers, and noticing traps.' },
    knowledge: { name: 'Knowledge', use: 'Focus for casting, and spells that are hard to resist.' },
    charisma: { name: 'Charisma', use: 'Talking people round, and handling animals.' }
};

export const ATTRIBUTE_ORDER: Array<keyof CharacterAttributes> = [
    'strength', 'dexterity', 'constitution', 'intuition', 'knowledge', 'charisma'
];
