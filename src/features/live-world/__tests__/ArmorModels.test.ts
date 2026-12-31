/** Every piece of armor has a model of its own in the engine, and whoever wears it is seen in it. */

import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { getValidSlotsForItem } from '../../character-builder/utils/EquipmentManager';
import { makeCharacter } from '../../../test/characterFactory';
import { Equipment } from '../../character-builder/types/Character';
import { armorModelOf } from '../utils/ArmorModels';
import { lookOfCharacter } from '../utils/Looks';
import { ARMOR_MODELS } from '../data/ArmorModels';

const WORN = ['chest', 'head', 'hands', 'legs', 'feet', 'back'];
const pieces = ALL_ITEMS.filter(item => WORN.includes(getValidSlotsForItem(item)[0]));
const named = (name: string) => ALL_ITEMS.find(item => item.name === name)!;
const folk = (equipment: Equipment) => lookOfCharacter({ ...makeCharacter({ name: 'Wren' }), equipment }).look.folk!;
/** A suit is there for both bodies. */
const filesOf = (item: Item) => {
    const model = armorModelOf(item)!;
    const [name, version] = model.split('_');
    return getValidSlotsForItem(item)[0] === 'chest' ? ['M', 'F'].map(sex => name + sex + (version ? `_${version}` : '')) : [model];
};

it('has a model for everything that is worn', () => {
    expect(pieces.length).toBeGreaterThan(80);
    expect(pieces.filter(item => filesOf(item).some(file => !ARMOR_MODELS.has(file))).map(item => `${item.name}: ${filesOf(item)}`)).toEqual([]);
});

it('has another one for each', () => {
    const seen = new Map<string, string>();
    pieces.forEach(item => {
        const model = armorModelOf(item)!;
        expect([item.name, seen.get(model)]).toEqual([item.name, undefined]);
        seen.set(model, item.name);
    });
});

it('tells the engine what is worn, also of a finer make', () => {
    expect(folk({ chest: named('Scale Mail').id, head: `${named('Sallet').id}~rare`, legs: named('Schynbalds').id, back: named('Shadow Cloak').id }).wears)
        .toEqual({ chest: 'ScaleMail', head: 'Sallet_2', legs: 'Schynbalds', back: 'ShadowCloak' });
    expect(folk({}).wears).toBeUndefined();
});

it('leaves the hands free under what lies around the arms', () => {
    expect(folk({ hands: named('Couters').id }).wears).toEqual({ arms: 'Couters' });
    expect(folk({ hands: named('Mitten Gauntlets').id }).wears).toEqual({ hands: 'MittenGauntlets' });
});
