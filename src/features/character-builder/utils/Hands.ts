/**
 * What somebody holds now: the weapon they shoot with, or what they fight with hand to hand.
 *
 * Both are worn at once, a bow in the slot for it and a blade and a shield in the hands, and one of the
 * two is drawn (`Character.drawn`). Changing from one to the other used to mean opening the sheet and
 * searching the pack for the other weapon. Now it is a key.
 */

import { Item } from '../../items/types/Item';
import { isLongWeapon } from '../../items/utils/LongWeapons';
import { isMadeForRange } from '../../items/utils/RangedWeapons';
import { Character } from '../types/Character';
import { addToInventory } from './EquipmentManager';

type Armed = Pick<Character, 'equipment' | 'drawn'>;

/** Whether the bow is in hand: when they chose it, or when there is no other weapon to hold. */
export const shootsNow = ({ equipment, drawn }: Armed): boolean =>
    Boolean(equipment?.ranged) && (drawn === 'ranged' || !equipment.main_hand);

/** The items in both hands, by id. A bow takes both of them: the shield is on the back meanwhile. */
export const handsOf = (who: Armed): { main?: string; off?: string } =>
    (shootsNow(who) ? { main: who.equipment.ranged } : { main: who.equipment?.main_hand, off: who.equipment?.off_hand });

/** Whether there is anything to change to: a weapon for afar, and one for near. */
export const canSwap = ({ equipment }: Armed): boolean => Boolean(equipment?.ranged && equipment.main_hand);

/** The same person with the other weapon drawn, or null where there is only one. */
export const withOtherDrawn = <T extends Character>(who: T): T | null =>
    (canSwap(who) ? { ...who, drawn: shootsNow(who) ? 'melee' : 'ranged' } : null);

/**
 * Somebody from before the hands had these rules, holding things by them: null where nothing has to change.
 * A bow goes from the hand to the slot for it, and stays drawn. A trident in the off hand goes to the one that
 * strikes, and a dagger that was there goes to the other; what fits neither goes in the pack.
 */
export const withSettledHands = <T extends Character>(who: T, itemOf: (id: string) => Item | undefined): T | null => {
    const equipment = { ...who.equipment };
    const itemIn = (id: string | undefined): Item | undefined => (id ? itemOf(id) : undefined);
    let { drawn, inventory } = who;
    let changed = false;

    if (!equipment.ranged && isMadeForRange(itemIn(equipment.main_hand))) {
        equipment.ranged = equipment.main_hand;
        delete equipment.main_hand;
        drawn = 'ranged';
        changed = true;
    }
    if (isLongWeapon(itemIn(equipment.off_hand))) {
        const [long, held] = [equipment.off_hand!, equipment.main_hand];
        delete equipment.off_hand;
        if (isLongWeapon(itemIn(held))) {
            inventory = addToInventory(who, long).inventory;
        } else {
            equipment.main_hand = long;
            if (held) equipment.off_hand = held;
        }
        changed = true;
    }
    return changed ? { ...who, equipment, inventory, drawn } : null;
};
