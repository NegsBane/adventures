/**
 * A base's store, standing in as one more pack for the Crafting tab.
 *
 * The plan asks that the Crafting tab draw from base storage while the party is at the base.
 * Every recipe there already draws from the whole party's packs, holder by holder, and hands
 * back whoever it changed (`crafting/utils/Workshop.ts`, `Kitchen.ts`). So the store joins the
 * party as one more holder — a stand-in whose pack is what the base holds — and when the
 * Crafting tab hands it back, what is left in that pack is written back to the base. Nothing in
 * the Crafting tab had to learn what a base is.
 *
 * The stand-in is never a party member: it is passed only to the Crafting tab, it never rolls
 * (the crafter does), and it never holds equipment.
 */

import { Character } from '../../character-builder/types/Character';
import { Base } from '../types/Base';
import { goodsOf } from './Goods';

/** The id the stand-in carries, so its change can be told from a member's. */
export const STORE_HOLDER_ID = 'base_store';

export const isStoreHolder = (character: Character): boolean => character.id === STORE_HOLDER_ID;

/** The base's store, as a holder with a pack. `template` is any member, for the shape. */
export const storeHolder = (base: Base, template: Character): Character => ({
    ...template,
    id: STORE_HOLDER_ID,
    name: `${base.name}'s store`,
    inventory: {
        capacity: 0,
        items: Object.entries(goodsOf(base).items)
            .filter(([, quantity]) => quantity > 0)
            .map(([itemId, quantity]) => ({ itemId, quantity }))
    },
    equipment: {}
});

/** The base with its stored items set to what the stand-in's pack holds now. Loads are kept. */
export const withStoreFrom = (base: Base, holder: Character): Base => ({
    ...base,
    goods: {
        ...goodsOf(base),
        items: Object.fromEntries(holder.inventory.items
            .filter(entry => entry.quantity > 0)
            .map(entry => [entry.itemId, entry.quantity]))
    }
});
