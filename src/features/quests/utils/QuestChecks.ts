/**
 * What a party member brings when a job asks for a skill: the bonus `rollAgainst` adds to a d100,
 * five points on the die for each point here.
 *
 * The attribute as it stands, plus the skill. It was a D&D modifier,
 * `floor((attribute − 10) / 2)`, which assumes attributes around 10; here they start between
 * 1 and 5, so the term was −4 or −5 for everybody and an *"11 or better"* check needed about
 * 15 on the die. A playtest took four days of retries to pass one, rolling totals of −1 and −4.
 * `checkFor` in `data/Templates.ts` sets 11–13 at level 1 — a fair chance for this bonus, and it
 * grows as attributes and skills do.
 */

import { Character } from '../../character-builder/types/Character';
import { SKILLS } from '../../character-builder/types/Skills';
import { Item } from '../../items/types/Item';
import { socialWornBy } from '../../items/utils/SocialItems';

/**
 * @param items The catalogue, so that what is in the social slot can count — a signet ring
 *   when a job asks for Persuasion (`items/utils/SocialItems.ts`). Left out, it does not.
 */
export const questCheckBonus = (character: Character, skillId: string, items: Item[] = []): number => {
    const ability = SKILLS[skillId]?.attribute;
    const natural = ability ? character.attributes[ability] ?? 0 : 0;
    const trained = character.skills?.[skillId];
    const social = socialWornBy(character, skillId, items)?.by ?? 0;
    return natural + (trained?.level ?? 0) + (trained?.bonus ?? 0) + social;
};
