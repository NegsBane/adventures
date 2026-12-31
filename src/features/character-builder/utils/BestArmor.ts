/**
 * The best armor that a party carries, on those it helps the most.
 *
 * Six people, a dozen packs' worth of loot and one item at a time: after a dungeon it took longer to
 * dress the party than to clear a floor. A piece goes to whoever gains the most by it, and of two who
 * gain the same to the one who has less on already. What it replaces goes into their pack, where the
 * next one may take it from.
 *
 * Only armor. A weapon is a way to fight, and a shield is a hand: both are the player's to choose.
 */

import { Item } from '../../items/types/Item';
import { Character, EquipmentSlot } from '../types/Character';
import { addToInventory, equipItem, getValidSlotsForItem, removeFromInventory } from './EquipmentManager';

const WORN: EquipmentSlot[] = ['head', 'chest', 'hands', 'legs', 'feet', 'back', 'neck'];

/** More than any party can carry: a stop for a mistake in the numbers, not a rule. */
const MOST = 200;

export interface Dressed {
    /** Everybody whose pack or gear is another now. */
    changed: Character[];
    /** What was put on, in the order it was: *Aldric: Breastplate*. */
    said: string[];
}

export const dressBest = (party: Character[], items: Item[]): Dressed => {
    const byId = new Map(items.map(item => [item.id, item]));
    const now = new Map(party.map(who => [who.id, who]));
    const touched = new Set<string>();
    const put = new Map<string, { who: string; slot: EquipmentSlot; item: string }>();
    const worth = (id: string | undefined): number => (id ? byId.get(id)?.armorValue ?? 0 : 0);
    const armorOf = (who: Character): number => WORN.reduce((sum, slot) => sum + worth(who.equipment[slot]), 0);

    for (let turn = 0; turn < MOST; turn++) {
        let best: { owner: string; item: Item; who: string; slot: EquipmentSlot; gain: number; has: number } | null = null;
        for (const owner of now.values()) {
            for (const entry of owner.inventory.items) {
                const item = byId.get(entry.itemId);
                if (!item || entry.quantity < 1 || !item.armorValue) continue;
                for (const slot of getValidSlotsForItem(item)) {
                    if (!WORN.includes(slot)) continue;
                    for (const who of now.values()) {
                        const gain = item.armorValue - worth(who.equipment[slot]);
                        const has = armorOf(who);
                        if (gain > 0 && (!best || gain > best.gain || (gain === best.gain && has < best.has))) {
                            best = { owner: owner.id, item, who: who.id, slot, gain, has };
                        }
                    }
                }
            }
        }
        if (!best) break;

        const { owner, item, who, slot } = best;
        if (owner !== who) {
            now.set(owner, removeFromInventory(now.get(owner)!, item.id, 1));
            now.set(who, addToInventory(now.get(who)!, item.id, 1));
        }
        const worn = equipItem(now.get(who)!, item, slot);
        if (!worn.ok) break;
        now.set(who, worn.character);
        touched.add(owner).add(who);
        put.set(`${who}:${slot}`, { who: worn.character.name, slot, item: item.name });
    }

    return {
        changed: [...now.values()].filter(who => touched.has(who.id)),
        said: [...put.values()].map(one => `${one.who}: ${one.item}`)
    };
};
