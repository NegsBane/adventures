/** Every weapon and every shield has a model of its own in the engine, and is held as what it is. */

import { ALL_ITEMS } from '../../items/data';
import { getValidSlotsForItem } from '../../character-builder/utils/EquipmentManager';
import { makeCharacter } from '../../../test/characterFactory';
import { Character, Equipment } from '../../character-builder/types/Character';
import { lookOfCharacter } from '../utils/Looks';
import { isPair, modelNamed, modelOf } from '../utils/ArmsModels';
import { ARMS_MODELS } from '../data/ArmsModels';

const named = (name: string) => ALL_ITEMS.find(item => item.name === name)!;
const armsOf = (equipment: Equipment, more: Partial<Character> = {}) => lookOfCharacter({ ...makeCharacter({ name: 'Wren' }), equipment, ...more }).arms!;

it('has a model for everything that goes in a hand', () => {
    const missing = ALL_ITEMS
        .filter(item => (item.category === 'Weapon' && item.slot !== 'ammunition') || (item.category === 'Armor' && getValidSlotsForItem(item).includes('off_hand')))
        .filter(item => !ARMS_MODELS.has(modelOf(item)!))
        .map(item => item.name);
    expect(missing).toEqual([]);
});

it('makes the name of a model from the name of a thing', () => {
    expect(['Kite Shield', "Druid's Staff", 'Dragon-slaying Spear', 'Cat-o-Nine-Tails', 'Dragon Bone Crossbow'].map(modelNamed))
        .toEqual(['KiteShield', 'DruidsStaff', 'DragonSlayingSpear', 'CatONineTails', 'DragonboneCrossbow']);
});

it('puts each thing in its hand, and says how it is used beside', () => {
    expect(armsOf({ main_hand: named('Katana').id, off_hand: named('Tower Shield').id }))
        .toMatchObject({ weapon: 'sword', model: 'Katana', other: 'shield', otherModel: 'TowerShield' });
    expect(armsOf({ main_hand: `${named('Katana').id}~rare` })).toMatchObject({ model: 'Katana', other: 'none' });
    expect(armsOf({ main_hand: named('Great Axe').id })).toMatchObject({ weapon: 'hammer', model: 'GreatAxe' });
    expect(armsOf({ main_hand: named('Longsword').id, ranged: named('Longbow').id }, { drawn: 'ranged' })).toMatchObject({ weapon: 'bow', model: 'Longbow', other: 'none' });
});

it('has one of a pair in each hand, while the other is free', () => {
    expect(armsOf({ main_hand: named('Twin Axes').id })).toMatchObject({ model: 'TwinAxes', other: 'dagger', otherModel: 'TwinAxes' });
    expect(armsOf({ main_hand: named('Twin Axes').id, off_hand: named('Buckler').id })).toMatchObject({ other: 'shield', otherModel: 'Buckler' });
    expect(isPair(named('Longsword'))).toBe(false);
});
