/**
 * What a character's last meal and drink are doing for them.
 *
 * Its own module, and a small one, because of who reads it: the skill check
 * (`character-builder/utils/SkillCheckSystem.ts`) sums this beside injuries and conditions, and
 * the kitchen (`Kitchen.ts`) rolls skill checks. Were this in the kitchen, the two would import
 * each other. Nothing here imports anything but types.
 */

import { Character, CharacterAttributes, Nourishment } from '../../character-builder/types/Character';

const ATTRIBUTE_NAMES: Record<keyof CharacterAttributes, string> = {
    strength: 'Strength',
    dexterity: 'Dexterity',
    constitution: 'Constitution',
    intuition: 'Intuition',
    knowledge: 'Knowledge',
    charisma: 'Charisma'
};

/** The meal and the drink, whichever they have had, and a good night's rest (`Character.rested`). */
export const nourishmentOf = (character: Character): Nourishment[] =>
    [character.fed?.meal, character.fed?.drink, character.rested].filter((one): one is Nourishment => !!one);

/**
 * The bonus to one attribute from what they last ate and drank.
 *
 * Read at the point of use, never written into `attributes` — the rule injuries, conditions and
 * worn magic already keep, and for the same reason: whatever replaces the meal would otherwise
 * have to subtract it exactly.
 */
export const fedAttributeBonus = (
    character: Character,
    attribute: keyof CharacterAttributes
): number =>
    nourishmentOf(character).reduce((total, one) => total + (one.bonuses[attribute] ?? 0), 0);

/** *+2 Constitution, +1 Strength*, largest first. */
export const describeBonuses = (bonuses: Partial<CharacterAttributes>): string =>
    (Object.entries(bonuses) as Array<[keyof CharacterAttributes, number]>)
        .filter(([, by]) => by !== 0)
        .sort((a, b) => b[1] - a[1])
        .map(([attribute, by]) => `${by > 0 ? '+' : '−'}${Math.abs(by)} ${ATTRIBUTE_NAMES[attribute]}`)
        .join(', ');
