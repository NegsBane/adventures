/**
 * Containers — the slot that holds what everything else is carried in.
 *
 * Checked against the real catalogue, because containers are recognised by name and the
 * catalogue is full of near misses: pouches that are props, tools or ammunition.
 */

import { ALL_ITEMS } from '../../data';
import { Item } from '../../types/Item';
import { containerCapacity, describeContainer, isContainer } from '../Containers';
import { getValidSlotsForItem, equipItem } from '../../../character-builder/utils/EquipmentManager';
import { calculateWeightLoad } from '../../../character-builder/utils/WeightSystem';
import { CharacterStorage } from '../../../character-builder/utils/CharacterStorage';
import { makeCharacter } from '../../../../test/characterFactory';

const named = (name: string): Item => {
    const item = ALL_ITEMS.find(one => one.name === name);
    if (!item) throw new Error(`No item called ${name}`);
    return item;
};

const CONTAINERS = [
    'Backpack', 'Saddlebags', 'Empty sacks / Pouches', 'Feed bag', 'Leather belt (tool loops)',
    'Herbal pouch (foraging use)', 'Bait pouch', 'Coin pouch', 'Map case', 'Scroll case'
];

describe('what is a container', () => {
    it('recognises the containers in the catalogue, and nothing else', () => {
        const found = ALL_ITEMS.filter(isContainer).map(item => item.name);
        expect(found.sort()).toEqual([...CONTAINERS].sort());
    });

    /** Pouches that are something else first. */
    it('is not fooled by a name', () => {
        ['Fake coin pouch', 'Coal pouch', 'Dust pouch (detect footprints)', 'Pouch of Lead Shot',
            'Pipe & tobacco pouch', 'Sling / Pouch for stones', 'Case of Steel Bolts']
            .forEach(name => expect(isContainer(named(name))).toBe(false));
    });

    it('weighs nothing', () => {
        CONTAINERS.forEach(name => expect(named(name).weight).toBe(0));
    });

    it('holds more or less depending on what it is', () => {
        expect(containerCapacity(named('Backpack'))).toBeGreaterThan(containerCapacity(named('Empty sacks / Pouches')));
        expect(containerCapacity(named('Empty sacks / Pouches'))).toBeGreaterThan(containerCapacity(named('Coin pouch')));
        expect(containerCapacity(named('Coin pouch'))).toBeGreaterThan(containerCapacity(named('Scroll case')));
        expect(containerCapacity(named('Hammer'))).toBe(0);
    });

    it('says what it adds', () => {
        expect(describeContainer(named('Backpack'))).toMatch(/carry 30 lb more\.$/);
        expect(describeContainer(named('Hammer'))).toBeNull();
    });
});

describe('wearing one', () => {
    it('goes in the container slot and nowhere else', () => {
        expect(getValidSlotsForItem(named('Backpack'))).toEqual(['container']);
        expect(getValidSlotsForItem(named('Scroll case'))).toEqual(['container']);
    });

    /** The room counts only while it is worn: a backpack in the pack is luggage. */
    it('lets them carry more only while it is worn', () => {
        const backpack = named('Backpack');
        const carried = makeCharacter({ inventoryItems: [{ itemId: backpack.id, quantity: 1 }] });
        const before = calculateWeightLoad(carried, ALL_ITEMS).maxCapacity;

        const worn = equipItem(carried, backpack, 'container');
        expect(worn.ok).toBe(true);
        expect(calculateWeightLoad(worn.character, ALL_ITEMS).maxCapacity)
            .toBe(before + containerCapacity(backpack));
    });

    it('sets a new character out wearing the backpack in their kit', () => {
        const fighter = CharacterStorage.createBaseCharacter(
            'Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');

        expect(fighter.equipment.container).toBe(named('Backpack').id);
        expect(fighter.inventory.items.some(slot => slot.itemId === named('Backpack').id)).toBe(false);
    });
});
