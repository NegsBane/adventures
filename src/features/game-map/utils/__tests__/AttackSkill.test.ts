/**
 * A shot is rolled with `ranged_weapons`, a swing with `melee_weapons`.
 *
 * Every attack used to be Strength and `melee_weapons`, bow or not, so an archer's sword arm
 * improved with every arrow and the ranged skill in the catalogue was never rolled.
 */

import { attackSkillOf } from '../Reach';
import { resolveAttack } from '../Combat';
import { makeCharacter } from '../../../../test/characterFactory';
import { Item } from '../../../items/types/Item';

const bow: Item = { id: 'bow', name: 'Longbow', weight: 2, category: 'Weapon', damage: '1d8' };
const sling: Item = { id: 'sling', name: 'Sling', weight: 1, category: 'Weapon', damage: '1d4' };
const dagger: Item = { id: 'dagger', name: 'Dagger', weight: 1, category: 'Weapon', damage: '1d4' };
const spear: Item = { id: 'spear', name: 'Spear', weight: 3, category: 'Weapon', damage: '1d6' };
const sword: Item = { id: 'sword', name: 'Longsword', weight: 3, category: 'Weapon', damage: '1d8' };
const ITEMS = [bow, sling, dagger, spear, sword];

describe('attackSkillOf', () => {
    it('rolls a bow or a sling as ranged, near or far', () => {
        expect(attackSkillOf(bow, 5)).toBe('ranged_weapons');
        expect(attackSkillOf(bow, 1)).toBe('ranged_weapons');
        expect(attackSkillOf(sling, 3)).toBe('ranged_weapons');
    });

    it('rolls a dagger as ranged when thrown and melee hand to hand', () => {
        expect(attackSkillOf(dagger, 3)).toBe('ranged_weapons');
        expect(attackSkillOf(dagger, 1)).toBe('melee_weapons');
        expect(attackSkillOf(dagger)).toBe('melee_weapons');
    });

    it('rolls a spear, a sword and a fist as melee', () => {
        expect(attackSkillOf(spear, 2)).toBe('melee_weapons');
        expect(attackSkillOf(sword, 1)).toBe('melee_weapons');
        expect(attackSkillOf(undefined, 1)).toBe('melee_weapons');
    });
});

describe('resolveAttack', () => {
    const archer = (weapon: string) => makeCharacter({
        id: 'archer',
        equipment: { main_hand: weapon },
        attributes: {
            strength: 3, dexterity: 17, constitution: 10,
            intuition: 10, knowledge: 10, charisma: 10
        }
    });

    it('backs a shot with Dexterity and the ranged skill', () => {
        const result = resolveAttack({
            attacker: archer('bow'), defender: makeCharacter({ id: 'target' }),
            items: ITEMS, distance: 5, rollFn: () => 0.5, checkRollFn: () => 0.5
        });

        expect(result.check.checker.attribute).toBe(17);
        expect(result.check.skillProgression?.skillUsed?.skillId).toBe('ranged_weapons');
    });

    it('backs a swing with Strength and the melee skill', () => {
        const result = resolveAttack({
            attacker: archer('sword'), defender: makeCharacter({ id: 'target' }),
            items: ITEMS, distance: 1, rollFn: () => 0.5, checkRollFn: () => 0.5
        });

        expect(result.check.checker.attribute).toBe(3);
        expect(result.check.skillProgression?.skillUsed?.skillId).toBe('melee_weapons');
    });
});
