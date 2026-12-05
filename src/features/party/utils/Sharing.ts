/**
 * Passing things between party members.
 *
 * ADR-006 keeps inventory per character rather than pooling it, which is the right call —
 * who is carrying the rope matters when only one person is standing next to the pit, and a
 * shared bag would quietly delete the weight system. The cost of that decision is that there
 * has to be a way to hand something over, and until now there was not: an item picked up by
 * whoever happened to be leading stayed with them for the rest of the run.
 *
 * ## Deliberately not a validity check
 *
 * Handing a companion more than they can comfortably carry is allowed. Weight is a *soft*
 * penalty in this game (ADR-001) — it costs skill checks and movement and never forbids —
 * so refusing the transfer would invent a hard rule the rest of the system does not have.
 * The panel shows both members' load before and after instead, which is the charter's
 * preference throughout: make the consequence visible, then let the player choose it.
 */

import { Character } from '../../character-builder/types/Character';
import {
    addToInventory,
    removeFromInventory,
    getInventoryQuantity
} from '../../character-builder/utils/EquipmentManager';

export interface TransferResult {
    ok: boolean;
    reason?: string;
    /** The giver and the receiver, updated. Unchanged objects when `ok` is false. */
    from: Character;
    to: Character;
}

/**
 * Move `quantity` of an item from one character to another.
 *
 * Refuses rather than transferring what it can: a hand-over that silently moved two of the
 * three you asked for is the sort of quiet surprise the charter's clarity rule rules out.
 */
export const transferItem = (
    from: Character,
    to: Character,
    itemId: string,
    quantity = 1
): TransferResult => {
    if (from.id === to.id) {
        return { ok: false, reason: 'They already have it.', from, to };
    }

    if (quantity <= 0) {
        return { ok: false, reason: 'Nothing to hand over.', from, to };
    }

    const held = getInventoryQuantity(from, itemId);
    if (held < quantity) {
        return { ok: false, reason: 'They are not carrying that many.', from, to };
    }

    /*
     * Equipped gear is not in the pack.
     *
     * `inventory` and `equipment` are separate on a Character, so a sword in someone's hand
     * is not a quantity that can be moved. Unequipping first is the player's decision to
     * make, and making it implicitly here would disarm somebody mid-dungeon.
     */
    return {
        ok: true,
        from: removeFromInventory(from, itemId, quantity),
        to: addToInventory(to, itemId, quantity)
    };
};
