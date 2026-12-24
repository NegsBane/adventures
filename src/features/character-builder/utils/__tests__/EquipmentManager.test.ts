import {
    getValidSlotsForItem,
    canEquip,
    getPreferredSlot,
    equipItem,
    unequipSlot,
    addToInventory,
    removeFromInventory,
    getInventoryQuantity,
    getEquippedEntries
} from '../EquipmentManager';
import { Item } from '../../../items/types/Item';
import { makeCharacter } from '../../../../test/characterFactory';

const item = (id: string, name: string, category: Item['category'], extra: Partial<Item> = {}): Item =>
    ({ id, name, weight: 5, category, ...extra });

const sword = item('sword', 'Longsword', 'Weapon', { damage: '1d8' });
const dagger = item('dagger', 'Dagger', 'Weapon', { damage: '1d4' });
const shield = item('shield', 'Kite Shield', 'Armor', { armorValue: 2 });
const helm = item('helm', 'Great Helm', 'Armor', { armorValue: 2 });
const plate = item('plate', 'Full Plate', 'Armor', { armorValue: 8 });
const boots = item('boots', 'Sabatons', 'Armor', { armorValue: 1 });
const gauntlets = item('gaunt', 'Fingered Gauntlets', 'Armor', { armorValue: 1 });
const greaves = item('greaves', 'Greaves', 'Armor', { armorValue: 2 });
const bread = item('bread', 'Bread', 'Food');

describe('EquipmentManager', () => {
    describe('slot inference', () => {
        it('sends weapons to either hand', () => {
            expect(getValidSlotsForItem(sword)).toEqual(['main_hand', 'off_hand']);
        });

        it('sends shields to the off hand', () => {
            expect(getValidSlotsForItem(shield)).toEqual(['off_hand']);
        });

        it('recognises head armour by name', () => {
            ['Great Helm', 'Skullcap', 'Coif', 'Kettle Hat', 'Bascinet', 'Armet']
                .forEach(name => expect(getValidSlotsForItem(item('x', name, 'Armor'))).toEqual(['head']));
        });

        it('recognises hand, foot and leg armour', () => {
            expect(getValidSlotsForItem(gauntlets)).toEqual(['hands']);
            expect(getValidSlotsForItem(boots)).toEqual(['feet']);
            expect(getValidSlotsForItem(greaves)).toEqual(['legs']);
        });

        it('defaults other armour to the chest', () => {
            expect(getValidSlotsForItem(plate)).toEqual(['chest']);
            expect(getValidSlotsForItem(item('x', 'Elf-woven Chain Shirt', 'Armor'))).toEqual(['chest']);
        });

        it('honours an explicit slot over inference', () => {
            const cursed = item('x', 'Great Helm', 'Armor', { slot: 'back' });
            expect(getValidSlotsForItem(cursed)).toEqual(['back']);
        });

        it('treats non-equippable categories as unequippable', () => {
            expect(getValidSlotsForItem(bread)).toEqual([]);
        });
    });

    describe('canEquip', () => {
        it('accepts a valid slot', () => {
            expect(canEquip(sword, 'main_hand').ok).toBe(true);
        });

        it('rejects a mismatched slot with a reason', () => {
            const result = canEquip(sword, 'feet');
            expect(result.ok).toBe(false);
            expect(result.reason).toMatch(/does not fit/);
        });

        it('rejects an unequippable item', () => {
            expect(canEquip(bread, 'chest')).toEqual({
                ok: false,
                reason: 'Bread cannot be equipped'
            });
        });

        // Charter: no class silos — a Heavy Armor Battle-Mage must be possible.
        it('does not consider class, race or profession', () => {
            const mage = makeCharacter({ hitDieType: 6 });
            mage.characterClass = { ...mage.characterClass, id: 'mage', name: 'Mage' };
            const withPlate = addToInventory(mage, 'plate');

            const result = equipItem(withPlate, plate);

            expect(result.ok).toBe(true);
            expect(result.character.equipment.chest).toBe('plate');
        });
    });

    describe('inventory', () => {
        it('adds and stacks by item id', () => {
            let character = makeCharacter();
            character = addToInventory(character, 'bread', 2);
            character = addToInventory(character, 'bread', 3);

            expect(getInventoryQuantity(character, 'bread')).toBe(5);
            expect(character.inventory.items).toHaveLength(1);
        });

        it('removes and drops entries that hit zero', () => {
            let character = addToInventory(makeCharacter(), 'bread', 2);
            character = removeFromInventory(character, 'bread', 2);

            expect(getInventoryQuantity(character, 'bread')).toBe(0);
            expect(character.inventory.items).toHaveLength(0);
        });

        it('ignores non-positive quantities', () => {
            const character = makeCharacter();
            expect(addToInventory(character, 'bread', 0)).toBe(character);
            expect(removeFromInventory(character, 'bread', -1)).toBe(character);
        });

        // ADR-006: capacity is never enforced.
        it('never refuses an item however overloaded', () => {
            let character = makeCharacter();
            for (let i = 0; i < 200; i++) character = addToInventory(character, `bulk_${i}`, 99);

            expect(character.inventory.items).toHaveLength(200);
        });

        it('does not mutate the original character', () => {
            const before = makeCharacter();
            addToInventory(before, 'bread');
            expect(before.inventory.items).toHaveLength(0);
        });
    });

    describe('equipItem', () => {
        it('moves an item from the pack into its slot', () => {
            const character = addToInventory(makeCharacter(), 'sword');
            const result = equipItem(character, sword);

            expect(result.ok).toBe(true);
            expect(result.character.equipment.main_hand).toBe('sword');
            expect(getInventoryQuantity(result.character, 'sword')).toBe(0);
        });

        it('refuses to equip something not in the pack', () => {
            const result = equipItem(makeCharacter(), sword);
            expect(result.ok).toBe(false);
            expect(result.reason).toMatch(/not in your pack/);
        });

        it('prefers an empty hand over displacing a held weapon', () => {
            let character = addToInventory(makeCharacter(), 'sword');
            character = addToInventory(character, 'dagger');

            const first = equipItem(character, sword);
            const second = equipItem(first.character, dagger);

            expect(second.character.equipment.main_hand).toBe('sword');
            expect(second.character.equipment.off_hand).toBe('dagger');
        });

        // Never lose gear to a swap — the charter rules out punitive setbacks.
        it('returns a displaced item to the pack', () => {
            let character = addToInventory(makeCharacter(), 'plate');
            character = addToInventory(character, 'helm');
            character = { ...character, equipment: { chest: 'oldarmor' } };

            const result = equipItem(character, plate, 'chest');

            expect(result.ok).toBe(true);
            expect(result.displacedItemId).toBe('oldarmor');
            expect(getInventoryQuantity(result.character, 'oldarmor')).toBe(1);
        });

        it('refuses an explicit slot the item does not fit', () => {
            const character = addToInventory(makeCharacter(), 'sword');
            const result = equipItem(character, sword, 'head');

            expect(result.ok).toBe(false);
            expect(result.character.equipment.head).toBeUndefined();
        });

        it('equips a full set across distinct slots', () => {
            let character = makeCharacter();
            [sword, shield, helm, plate, boots, gauntlets, greaves].forEach(piece => {
                character = addToInventory(character, piece.id);
            });
            [sword, shield, helm, plate, boots, gauntlets, greaves].forEach(piece => {
                character = equipItem(character, piece).character;
            });

            expect(getEquippedEntries(character)).toHaveLength(7);
            expect(character.equipment.main_hand).toBe('sword');
            expect(character.equipment.off_hand).toBe('shield');
            expect(character.equipment.head).toBe('helm');
            expect(character.equipment.chest).toBe('plate');
            expect(character.equipment.feet).toBe('boots');
            expect(character.equipment.hands).toBe('gaunt');
            expect(character.equipment.legs).toBe('greaves');
        });
    });

    describe('unequipSlot', () => {
        it('returns the item to the pack', () => {
            const character = { ...makeCharacter(), equipment: { main_hand: 'sword' } };
            const result = unequipSlot(character, 'main_hand');

            expect(result.ok).toBe(true);
            expect(result.character.equipment.main_hand).toBeUndefined();
            expect(getInventoryQuantity(result.character, 'sword')).toBe(1);
        });

        it('reports an empty slot', () => {
            const result = unequipSlot(makeCharacter(), 'main_hand');
            expect(result.ok).toBe(false);
            expect(result.reason).toMatch(/already empty/);
        });

        it('round-trips equip then unequip', () => {
            const start = addToInventory(makeCharacter(), 'sword');
            const equipped = equipItem(start, sword).character;
            const unequipped = unequipSlot(equipped, 'main_hand').character;

            expect(getInventoryQuantity(unequipped, 'sword')).toBe(1);
            expect(getEquippedEntries(unequipped)).toHaveLength(0);
        });
    });

    describe('getPreferredSlot', () => {
        it('returns the first free valid slot', () => {
            const character = { ...makeCharacter(), equipment: { main_hand: 'sword' } };
            expect(getPreferredSlot(dagger, character)).toBe('off_hand');
        });

        it('falls back to the first valid slot when all are full', () => {
            const character = { ...makeCharacter(), equipment: { main_hand: 'a', off_hand: 'b' } };
            expect(getPreferredSlot(dagger, character)).toBe('main_hand');
        });

        it('returns null for an unequippable item', () => {
            expect(getPreferredSlot(bread, makeCharacter())).toBeNull();
        });
    });
});
