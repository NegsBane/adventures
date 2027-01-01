/**
 * A character's appearance: reading it from anywhere it may come from, and saying it in the engine's words.
 *
 * It ends in pictures and styles, and a backup or a shared preset may hold anything. So nothing of it is believed: only
 * plain numbers, yes and no, short words, colors and lists of those get through here. Whether a word means something is
 * for the catalog to say, wherever it is used.
 */

import { hashSeed } from '../../../shared/utils/Rng';
import { figureSexOf } from '../../sprites/utils/Figures';
import { Appearance, AppearanceValue } from '../types/Appearance';
import { Character } from '../types/Character';

/** Ids of the catalog: "hair.color". */
const ID = /^[a-zA-Z][\w]{0,40}(\.[a-zA-Z][\w]{0,40})?$/;
/** Words of choices, and colors. */
const WORD = /^[\w-]{0,40}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
/** A picture of the player's own for a tattoo: small, and nothing but a picture. */
const PICTURE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
const PICTURE_LIMIT = 48 * 1024;

const MOST_VALUES = 500;
const MOST_LAYERS = 32;

const soundWord = (value: unknown): value is string =>
    typeof value === 'string' && (WORD.test(value) || COLOR.test(value) || (value.length <= PICTURE_LIMIT && PICTURE.test(value)));

const soundSingle = (value: unknown): value is number | boolean | string =>
    typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)) || soundWord(value);

const soundValue = (value: unknown): AppearanceValue | undefined => {
    if (soundSingle(value)) return value;
    if (!Array.isArray(value)) return undefined;
    return value.slice(0, MOST_LAYERS)
        .filter((layer): layer is Record<string, unknown> => Boolean(layer) && typeof layer === 'object' && !Array.isArray(layer))
        .map(layer => Object.fromEntries(Object.entries(layer).filter(([key, one]) => ID.test(key) && soundSingle(one))) as Record<string, number | boolean | string>);
};

/** Something that was read as an appearance, without anything that cannot belong to one; undefined if it is none. */
export const soundAppearance = (value: unknown): Appearance | undefined => {
    if (!value || typeof value !== 'object') return undefined;
    const { seed, set } = value as Partial<Appearance>;
    if (!set || typeof set !== 'object' || Array.isArray(set)) return undefined;
    const kept: Record<string, AppearanceValue> = {};
    Object.entries(set).slice(0, MOST_VALUES).forEach(([key, one]) => {
        const said = ID.test(key) ? soundValue(one) : undefined;
        if (said !== undefined) kept[key] = said;
    });
    return { v: 1, seed: typeof seed === 'number' && Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % 0x7fffffff : 0, set: kept };
};

/** What the engine makes a body from (`custom` in `native/README.md`). */
export interface BodyConfig {
    [key: string]: unknown;
    v: 1;
    species: string;
    sex: string;
    seed: number;
    set: Record<string, AppearanceValue>;
}

/**
 * What was usual when nobody could choose yet, where it is something else today: whoever is from then
 * stays as they were. A fenhorn had green skin; those who are made now begin with a blue-gray one.
 */
const BEFORE: Record<string, Appearance['set']> = {
    fenhorn: { 'skin.tone': '#8fb8ae', 'eyes.color': '#2a4a3a' }
};

/** The looks of whoever was made before there was a choice. */
export const earlierLooks = (character: Pick<Character, 'id' | 'race'>): Appearance =>
    ({ v: 1, seed: hashSeed(`looks:${character.id}`) % 0x7fffffff, set: BEFORE[character.race.id] ?? {} });

/**
 * Somebody's body. Whoever was made before there was a choice has the usual looks of their race as
 * they were then, with chance that is always the same for them.
 */
export const bodyOf = (character: Pick<Character, 'id' | 'race' | 'sex' | 'appearance'>): BodyConfig => {
    const own = character.appearance ?? earlierLooks(character);
    return {
        v: 1,
        species: character.race.id,
        sex: figureSexOf(character),
        seed: own.seed,
        set: own.set
    };
};
