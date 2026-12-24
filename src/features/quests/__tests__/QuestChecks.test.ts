/**
 * A job's skill check is a fair chance for a new character.
 *
 * It took 4 or 5 off everybody: a modifier made for attributes around 10, on ones that start between 1 and 5.
 */

import { questCheckBonus } from '../utils/QuestChecks';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';

const ranger = () => CharacterStorage.createBaseCharacter(
    'Aelric', 'user', 'human', 'ranger', 'hunter', 'woodlander', 'human_rogue');

it('adds the attribute and the skill, never a penalty for a new character', () => {
    const aelric = ranger();
    const survival = aelric.attributes.intuition + (aelric.skills.survival?.level ?? 0);

    expect(questCheckBonus(aelric, 'survival')).toBe(survival);
    expect(questCheckBonus(aelric, 'survival')).toBeGreaterThan(0);
    expect(questCheckBonus(aelric, 'arcana')).toBe(aelric.attributes.knowledge);
});

it('gives a new character better than even odds at an 11', () => {
    const bonus = questCheckBonus(ranger(), 'survival');
    const passing = Array.from({ length: 20 }, (_, die) => die + 1 + bonus).filter(total => total >= 11);

    expect(passing.length).toBeGreaterThanOrEqual(10);
});
