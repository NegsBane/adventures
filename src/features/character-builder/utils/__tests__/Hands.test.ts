import { ALL_ITEMS } from '../../../items/data';
import { calculateArmorBonus, getEquippedWeapon } from '../../../game-map/utils/Combat';
import { isMadeForRange } from '../../../items/utils/RangedWeapons';
import { makeCharacter } from '../../../../test/characterFactory';
import { Character, Equipment } from '../../types/Character';
import { equipItem, getValidSlotsForItem } from '../EquipmentManager';
import { canSwap, handsOf, shootsNow, withOtherDrawn, withSettledHands } from '../Hands';

const named = (name: string) => ALL_ITEMS.find(item => item.name === name)!;
const itemOf = (id: string) => ALL_ITEMS.find(item => item.id === id);
const [sword, bow, dagger, trident, shield] = ['Longsword', 'Longbow', 'Dagger', 'Trident', 'Round Shield'].map(named);
const wearing = (equipment: Equipment, more: Partial<Character> = {}): Character => ({ ...makeCharacter({ name: 'Wren' }), equipment, ...more });
const weaponOf = (who: Character) => getEquippedWeapon(who, ALL_ITEMS)?.name;

describe('a bow and a blade at once', () => {
    it('has a slot for what shoots, and leaves the hands to what does not', () => {
        expect(getValidSlotsForItem(bow)).toEqual(['ranged']);
        expect(getValidSlotsForItem(sword)).not.toContain('ranged');
        expect(isMadeForRange(dagger)).toBe(false);
        ALL_ITEMS.filter(item => item.slot === 'ammunition').forEach(item => expect(getValidSlotsForItem(item)).not.toContain('ranged'));
    });

    it('strikes with the one that is drawn, and changes from one to the other', () => {
        const who = wearing({ main_hand: sword.id, off_hand: shield.id, ranged: bow.id });
        expect(weaponOf(who)).toBe('Longsword');
        const shooting = withOtherDrawn(who)!;
        expect(weaponOf(shooting)).toBe('Longbow');
        expect(handsOf(shooting).off).toBeUndefined();
        expect(weaponOf(withOtherDrawn(shooting)!)).toBe('Longsword');
    });

    it('has the shield on the back while it shoots, where it stops nothing', () => {
        const who = wearing({ main_hand: sword.id, off_hand: shield.id, ranged: bow.id });
        expect(calculateArmorBonus(who, ALL_ITEMS) - calculateArmorBonus(withOtherDrawn(who)!, ALL_ITEMS)).toBe(shield.armorValue);
    });

    it('shoots with nothing else to hold, and has nothing to change to', () => {
        const archer = wearing({ ranged: bow.id });
        expect(shootsNow(archer)).toBe(true);
        expect(canSwap(archer)).toBe(false);
        expect(withOtherDrawn(archer)).toBeNull();
    });

    it('draws what somebody takes up, and not the blade for a shield', () => {
        const who = wearing({ main_hand: sword.id }, { inventory: { capacity: 99, items: [{ itemId: bow.id, quantity: 1 }, { itemId: shield.id, quantity: 1 }] } });
        const armed = equipItem(who, bow).character;
        expect(armed.equipment).toMatchObject({ main_hand: sword.id, ranged: bow.id });
        expect(weaponOf(armed)).toBe('Longbow');
        expect(weaponOf(equipItem(armed, shield).character)).toBe('Longbow');
    });
});

describe('hands from before they had rules', () => {
    it('puts a bow in its slot, still drawn', () => {
        const settled = withSettledHands(wearing({ main_hand: bow.id, off_hand: shield.id }), itemOf)!;
        expect(settled.equipment).toEqual({ ranged: bow.id, off_hand: shield.id });
        expect(weaponOf(settled)).toBe('Longbow');
        expect(withSettledHands(settled, itemOf)).toBeNull();
    });

    it('puts a trident from the off hand in the one that strikes, and the dagger beside it', () => {
        expect(getValidSlotsForItem(trident)).toEqual(['main_hand']);
        const settled = withSettledHands(wearing({ main_hand: dagger.id, off_hand: trident.id }), itemOf)!;
        expect(settled.equipment).toEqual({ main_hand: trident.id, off_hand: dagger.id });
        expect(weaponOf(settled)).toBe('Trident');
    });

    it('loses nothing: a second long weapon goes in the pack', () => {
        const settled = withSettledHands(wearing({ main_hand: trident.id, off_hand: trident.id }, { inventory: { capacity: 99, items: [] } }), itemOf)!;
        expect(settled.equipment).toEqual({ main_hand: trident.id });
        expect(settled.inventory.items).toEqual([{ itemId: trident.id, quantity: 1 }]);
    });

    it('leaves alone whoever holds things as they should be', () => {
        expect(withSettledHands(wearing({ main_hand: sword.id, off_hand: dagger.id }), itemOf)).toBeNull();
    });
});
