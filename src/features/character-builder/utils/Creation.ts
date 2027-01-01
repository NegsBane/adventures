/**
 * Making a character: the draft the creator works on, and everything it says about it.
 *
 * The creator (`components/CharacterCreator`) is only what is on the screen. What a draft is,
 * what it becomes when one choice changes, what name to suggest, which ready-made characters
 * there are, what is kept when the page is left and what the finished character will have: all
 * of that is here, without React, so that it can be tested by itself.
 *
 * ## A draft is always whole
 *
 * Every draft names a race, a class, a profession and a background that exist. So a character
 * can be shown from the first moment, in their gear, and *Next* never has to wait for an answer:
 * somebody who only wants to play can walk straight through, and somebody who wants to tune
 * changes what they care about. Only the name may be empty, and one is suggested before the end.
 *
 * ## The profession and the background follow the class, until they are chosen
 *
 * A class has a profession and a background that go with it (`Guidance.CLASS_GUIDES`): a ranger
 * who was a hunter from the woods. While the player has not picked their own, changing the class
 * brings these along, so the suggestion always suits. Once picked, a choice stays.
 *
 * ## The looks follow the race and the figure
 *
 * A draft has an appearance from the start: the usual one. What was changed about it is carried over
 * when the race or the figure is changed (`Appearances.carriedOver`), as far as it means something there.
 */

import { Appearance } from '../types/Appearance';
import { Character, CharacterAttributes, Race } from '../types/Character';
import { SKILLS } from '../types/Skills';
import { RACES } from '../data/Races';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';
import { ATTRIBUTE_GUIDES, ATTRIBUTE_ORDER, CLASS_GUIDES } from '../data/Guidance';
import { namesFor } from '../data/Names';
import { READY_MADE, ReadyMade } from '../data/ReadyMade';
import { carriedOver, chanceLooks, looksFor, usualLooks } from './Appearances';
import { CharacterStorage } from './CharacterStorage';
import { traitsFrom } from './Abilities';
import { spellById } from '../../magic/data/Spellbook';
import { maxFocusOf } from '../../magic/utils/Casting';
import { wornItem } from '../../sprites/utils/Figures';

export type FigureCut = 'female' | 'male';

/** How long a name may be. */
export const NAME_LIMIT = 50;

export interface Draft {
    name: string;
    raceId: string;
    classId: string;
    professionId: string;
    backgroundId: string;
    /** The figure they are drawn as — `Character.sex`. */
    sex: FigureCut;
    /** How they look, as far as it is not the usual of their race. */
    appearance: Appearance;
    /** The player picked the profession themselves: it no longer follows the class. */
    ownProfession: boolean;
    /** The same, for the background. */
    ownBackground: boolean;
}

/** The steps of the full way through, in order. The first offers the quick ways, the last sums up. */
export const STEPS = [
    { id: 'start', label: 'Start' },
    { id: 'race', label: 'Race' },
    { id: 'looks', label: 'Appearance' },
    { id: 'class', label: 'Class' },
    { id: 'profession', label: 'Profession' },
    { id: 'background', label: 'Background' },
    { id: 'review', label: 'Review' }
] as const;

export type StepId = typeof STEPS[number]['id'];

export const REVIEW = STEPS.length - 1;

const has = (list: Array<{ id: string }>, id: unknown): id is string =>
    typeof id === 'string' && list.some(one => one.id === id);

/** The profession and the background that go with a class. */
export const suitedTo = (classId: string): { professionId: string; backgroundId: string } => {
    const guide = CLASS_GUIDES[classId];
    return {
        professionId: guide && has(PROFESSIONS, guide.profession) ? guide.profession : PROFESSIONS[0].id,
        backgroundId: guide && has(BACKGROUNDS, guide.background) ? guide.background : BACKGROUNDS[0].id
    };
};

/** Where everybody begins: the plainest character there is, whole and ready to be changed. */
export const firstDraft = (): Draft => ({
    name: '',
    raceId: RACES[0].id,
    classId: CLASSES[0].id,
    ...suitedTo(CLASSES[0].id),
    sex: 'female',
    appearance: usualLooks(),
    ownProfession: false,
    ownBackground: false
});

export type Choice = Partial<Pick<Draft, 'name' | 'raceId' | 'classId' | 'professionId' | 'backgroundId' | 'sex' | 'appearance'>>;

/** A draft with something chosen. What was not chosen by hand follows the class. */
export const choose = (draft: Draft, choice: Choice): Draft => {
    const next: Draft = { ...draft, ...choice };
    if (choice.professionId !== undefined) next.ownProfession = true;
    if (choice.backgroundId !== undefined) next.ownBackground = true;
    if (!choice.appearance) next.appearance = carriedOver(draft.appearance, draft, next);
    if (choice.classId !== undefined && choice.classId !== draft.classId) {
        const suited = suitedTo(choice.classId);
        if (!next.ownProfession) next.professionId = suited.professionId;
        if (!next.ownBackground) next.backgroundId = suited.backgroundId;
    }
    return next;
};

/** Something that was read back from storage, if it is a draft that can still be made today. */
export const soundDraft = (value: unknown): Draft | null => {
    if (!value || typeof value !== 'object') return null;
    const one = value as Partial<Draft>;
    if (!has(RACES, one.raceId) || !has(CLASSES, one.classId)
        || !has(PROFESSIONS, one.professionId) || !has(BACKGROUNDS, one.backgroundId)) return null;
    const sex = one.sex === 'male' ? 'male' : 'female';
    return {
        name: typeof one.name === 'string' ? one.name.slice(0, NAME_LIMIT) : '',
        raceId: one.raceId,
        classId: one.classId,
        professionId: one.professionId,
        backgroundId: one.backgroundId,
        sex,
        appearance: looksFor({ raceId: one.raceId, sex }, one.appearance) ?? usualLooks(),
        ownProfession: one.ownProfession === true,
        ownBackground: one.ownBackground === true
    };
};

// --- Names ---------------------------------------------------------------------------------------


/** What is wrong with a name, in words for the player; null if it will do. */
export const nameProblem = (name: string): string | null => {
    const said = name.trim();
    if (!said) return 'They need a name before they can set out. Type one, or press “Suggest a name”.';
    if (said.length > NAME_LIMIT) return `That name is too long: ${NAME_LIMIT} letters at most.`;
    return null;
};

/** A name that suits the draft. `luck` picks which; the same luck gives the same name. */
export const suggestName = (draft: Pick<Draft, 'raceId' | 'sex'>, luck: number): string => {
    const names = namesFor(draft.raceId, draft.sex);
    return names[Math.abs(Math.floor(luck)) % names.length];
};

/** The next suggestion after the name that is there now, so pressing again always gives another. */
export const anotherName = (draft: Pick<Draft, 'raceId' | 'sex' | 'name'>, luck: number): string => {
    const names = namesFor(draft.raceId, draft.sex);
    const first = Math.abs(Math.floor(luck)) % names.length;
    return names[first] === draft.name.trim() ? names[(first + 1) % names.length] : names[first];
};

/** The draft with a name, if it had none. */
export const named = (draft: Draft, luck: number): Draft =>
    (draft.name.trim() ? draft : { ...draft, name: suggestName(draft, luck) });

// --- The quick ways ------------------------------------------------------------------------------

/** A ready-made character as a draft. A name that was typed already is kept. */
export const fromReadyMade = (made: ReadyMade, name: string, luck: number): Draft => named({
    name,
    raceId: made.raceId,
    classId: made.classId,
    professionId: made.professionId,
    backgroundId: made.backgroundId,
    sex: made.sex,
    /* Read like any others: the engine's catalog may have moved a limit since they were written. */
    appearance: looksFor(made, made.looks) ?? usualLooks(made.looks.seed),
    ownProfession: false,
    ownBackground: false
}, luck);

/**
 * Somebody at random. `roll` gives numbers from 0 up to 1, as `Math.random` does.
 *
 * The profession and the background are the ones that suit the class two times in three, so that
 * most surprises make sense and some are odd: a barbarian who kept an inn.
 */
export const surprise = (roll: () => number, name = ''): Draft => {
    const pick = <T>(list: T[]): T => list[Math.min(list.length - 1, Math.floor(roll() * list.length))];
    const classId = pick(CLASSES).id;
    const suited = suitedTo(classId);
    const raceId = pick(RACES).id;
    const draft: Omit<Draft, 'appearance'> = {
        name,
        raceId,
        classId,
        professionId: roll() < 2 / 3 ? suited.professionId : pick(PROFESSIONS).id,
        backgroundId: roll() < 2 / 3 ? suited.backgroundId : pick(BACKGROUNDS).id,
        sex: roll() < 0.5 ? 'female' : 'male',
        ownProfession: false,
        ownBackground: false
    };
    const luck = roll() * 1000;
    return named({ ...draft, appearance: chanceLooks(draft, roll() * 0x7fffffff) }, luck);
};

/** The ready-made character a draft still is, if nothing about it was changed. */
export const readyMadeOf = (draft: Draft): ReadyMade | undefined => READY_MADE.find(made =>
    made.raceId === draft.raceId && made.classId === draft.classId && made.sex === draft.sex
    && made.professionId === draft.professionId && made.backgroundId === draft.backgroundId);

// --- The character -------------------------------------------------------------------------------

/** Shown where a draft has no name yet. Never saved: `nameProblem` stops that. */
export const NAMELESS = 'Nameless';

/**
 * The character a draft makes, by the same function that makes every character
 * (`CharacterStorage.createBaseCharacter`): so what the creator shows is what the player gets.
 */
export const characterOf = (draft: Draft): Character => {
    const character = CharacterStorage.createBaseCharacter(
        draft.name.trim() || NAMELESS, 'user', draft.raceId, draft.classId, draft.professionId, draft.backgroundId, '');
    character.sex = draft.sex;
    character.appearance = draft.appearance;
    return character;
};

// --- What is kept when the page is left ----------------------------------------------------------

const KEPT = 'adventures.creator.draft';

export interface Kept {
    draft: Draft;
    /** The step they were on. */
    step: number;
}

/** Remembers a draft that was begun. Storage that is full or forbidden only means it is not kept. */
export const keepDraft = (kept: Kept): void => {
    try {
        window.localStorage.setItem(KEPT, JSON.stringify(kept));
    } catch { /* not kept: nothing else is lost */ }
};

export const keptDraft = (): Kept | null => {
    try {
        const stored = window.localStorage.getItem(KEPT);
        if (!stored) return null;
        const read = JSON.parse(stored) as Partial<Kept>;
        const draft = soundDraft(read.draft);
        if (!draft) return null;
        const step = typeof read.step === 'number' ? Math.max(0, Math.min(REVIEW, Math.floor(read.step))) : 0;
        return { draft, step };
    } catch {
        return null;
    }
};

export const forgetDraft = (): void => {
    try {
        window.localStorage.removeItem(KEPT);
    } catch { /* nothing to forget */ }
};

// --- What the creator says about a character ----------------------------------------------------

const signed = (value: number): string => (value > 0 ? `+${value}` : `${value}`);

/** A race's or a background's changes to attributes, as words: "+2 Dexterity". */
export const attributeChanges = (changes: Partial<CharacterAttributes> | undefined): string[] =>
    ATTRIBUTE_ORDER
        .filter(key => (changes?.[key] ?? 0) !== 0)
        .map(key => `${signed(changes![key]!)} ${ATTRIBUTE_GUIDES[key].name}`);

export interface AttributeLine {
    key: keyof CharacterAttributes;
    name: string;
    value: number;
    /** What it is for. */
    use: string;
    /** Where the number comes from: "1 to begin with", "+2 Elf", "+1 Noble". */
    from: string[];
}

/** Each attribute of a new character, with where it comes from. */
export const attributeLines = (character: Character): AttributeLine[] => ATTRIBUTE_ORDER.map(key => {
    const race = character.race.attributeModifiers[key] ?? 0;
    const background = character.background.skillBonuses?.[key] ?? 0;
    const from = ['1 to begin with'];
    if (race) from.push(`${signed(race)} ${character.race.name}`);
    if (background) from.push(`${signed(background)} ${character.background.name}`);
    return { key, name: ATTRIBUTE_GUIDES[key].name, value: character.attributes[key], use: ATTRIBUTE_GUIDES[key].use, from };
});

/**
 * What a race's gifts do, in the words for somebody who will have them.
 *
 * Worked out from the same reading of `specialAbilities` that the fights use (`Abilities.ts`),
 * so a gift is only named here if a rule answers to it.
 */
export const raceGifts = (race: Pick<Race, 'specialAbilities' | 'size' | 'speed'>): string[] => {
    const traits = traitsFrom(race.specialAbilities ?? []);
    const gifts: string[] = [];
    if (traits.toughness > 0) gifts.push(`Tough: ${traits.toughness} less from every blow, on top of armor.`);
    if (traits.wards > 0) gifts.push('Shakes off spells more easily.');
    if (traits.elusive > 0) gifts.push('Hard to get a fix on: harder to hit.');
    if (traits.keenSenses) gifts.push('Keen senses: foes that are hard to get a fix on are not, for them.');
    if (traits.seesInDark > 0) gifts.push(`Sees in the dark: ${traits.seesInDark} cells of an unlit floor without a light.`);
    if (traits.charges > 0) gifts.push(`Charges: ${traits.charges} more damage on a blow that follows a run.`);
    if (traits.regenerates > 0) gifts.push(`Heals by themselves: ${traits.regenerates} health back each turn.`);
    if (race.size === 'small') gifts.push('Small.');
    return gifts;
};

export interface Outfit {
    /** What they wear and hold, by name. */
    worn: string[];
    /** What is in the pack besides, by name, with how many where there are several. */
    packed: string[];
}

/** What a new character sets out with. */
export const outfitOf = (character: Character): Outfit => {
    const name = (id: string | undefined): string | undefined => wornItem(id)?.name;
    /* What is seen on them first, then the rest in the order it is held. */
    const first: Array<keyof Character['equipment']> = ['main_hand', 'off_hand', 'ranged', 'chest', 'head'];
    const slots = [...first, ...(Object.keys(character.equipment) as Array<keyof Character['equipment']>).filter(slot => !first.includes(slot))];
    const worn = slots.map(slot => name(character.equipment[slot])).filter((one): one is string => Boolean(one));
    const packed = character.inventory.items
        .map(item => {
            const said = name(item.itemId);
            return said ? (item.quantity > 1 ? `${said} ×${item.quantity}` : said) : undefined;
        })
        .filter((one): one is string => Boolean(one));
    return { worn, packed };
};

export interface Summary {
    /** "Human Fighter". */
    kind: string;
    health: number;
    focus: number;
    gold: number;
    attributes: AttributeLine[];
    /** Skills they have a start in, by name. */
    skills: string[];
    /** Spells they know, with what each does. */
    spells: Array<{ name: string; does: string }>;
    outfit: Outfit;
    gifts: string[];
}

/** Everything the review says about the character that is about to be made. */
export const summaryOf = (character: Character): Summary => ({
    kind: `${character.race.name} ${character.characterClass.name}`,
    health: character.maxHealth,
    focus: maxFocusOf(character),
    gold: character.gold?.gold ?? 0,
    attributes: attributeLines(character),
    skills: Object.entries(character.skills)
        .filter(([, skill]) => skill.level > 0)
        .map(([id]) => SKILLS[id]?.name ?? id),
    spells: (character.knownSpells ?? [])
        .map(id => spellById(id))
        .filter((spell): spell is NonNullable<ReturnType<typeof spellById>> => Boolean(spell))
        .map(spell => ({ name: spell.name, does: spell.description })),
    outfit: outfitOf(character),
    gifts: raceGifts(character.race)
});
