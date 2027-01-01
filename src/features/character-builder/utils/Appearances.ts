/**
 * Appearances as the creator, the mirror and chance need them: what is usual, what stays when the
 * race changes, somebody at random. What every adjustment means is the catalog's to say
 * (`data/Customization.ts`); here it only meets the characters of this game.
 */

import { Config, Json, convert, randomize, readConfig } from '../../../shared/customization';
import { Rng } from '../../../shared/utils/Rng';
import { customization } from '../data/Customization';
import { Appearance, AppearanceValue } from '../types/Appearance';
import { Character } from '../types/Character';
import { soundAppearance } from './Looks';

/** Seeds stay below this, wherever they are kept (`Looks.soundAppearance`). */
const SEEDS = 0x7fffffff;

export type Kin = { raceId: string; sex: 'female' | 'male' };

/** How wild chance is: 0 modest, 0.5 as people are, 1 wild. Strangers should be told apart, and not stared at. */
export const STRANGE = 0.4;

/** The usual looks of whoever they are. */
export const usualLooks = (seed = 1): Appearance => ({ v: 1, seed, set: {} });

/** In the words of the library: with race and sex, which a character has beside their looks. */
export const configOf = ({ raceId, sex }: Kin, looks: Appearance): Config => ({ ...looks, species: raceId, sex });

export const looksOf = (config: Config): Appearance => ({ v: 1, seed: config.seed % SEEDS, set: config.set as Record<string, AppearanceValue> });

/** An appearance from anywhere, with only what somebody of this race and sex can have; undefined if it is none. */
export const looksFor = (kin: Kin, value: unknown): Appearance | undefined => {
    const sound = soundAppearance(value);
    if (!sound) return undefined;
    const config = readConfig(configOf(kin, sound), customization());
    return config ? looksOf(config) : undefined;
};

/** The same person of another race or sex: a tall elf becomes a tall dwarf, and what has no meaning any more goes. */
export const carriedOver = (looks: Appearance, from: Kin, to: Kin): Appearance => {
    if (from.raceId === to.raceId && from.sex === to.sex) return looks;
    const next = convert(configOf(from, looks), customization(), to.raceId, to.sex);
    return next ? looksOf(next.config) : usualLooks(looks.seed);
};

/** Somebody by chance: the same seed gives the same person. `constraints`: `RandomOptions` of the library. */
export const chanceLooks = (kin: Kin, seed: number, strength = STRANGE, constraints?: Json): Appearance => {
    const whole = Math.abs(Math.floor(seed)) % SEEDS;
    const plain = configOf(kin, usualLooks(whole));
    if (!customization().sheet(kin.raceId, kin.sex)) return usualLooks(whole);
    return looksOf(randomize(plain, customization(), { seed: whole, strength, constraints }).config);
};

/**
 * Looks of their own for somebody the world has made: a companion, a sellsword, a recruit. By a
 * stream of their own, so the same person looks the same whenever they are made, and everything else
 * that chance decides about them stays as it was. Call it once their race and sex are settled.
 */
export const withOwnLooks = (character: Character, rng: Rng): Character => {
    if (!customization().sheet(character.race.id, character.sex ?? 'female')) return character;
    character.appearance = chanceLooks({ raceId: character.race.id, sex: character.sex ?? 'female' }, rng.derive('looks').seed);
    return character;
};

/** Drawn as the other sex from now on, with what still suits them. */
export const withSex = (character: Character, before: 'female' | 'male', sex: 'female' | 'male'): Character => ({
    ...character, sex,
    ...(character.appearance
        ? { appearance: carriedOver(character.appearance, { raceId: character.race.id, sex: before }, { raceId: character.race.id, sex }) }
        : {})
});

/** Whether a race has looks to choose at all. */
export const hasLooks = (raceId: string): boolean => customization().sheet(raceId, 'female') !== null;
