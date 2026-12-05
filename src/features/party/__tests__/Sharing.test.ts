/**
 * Handing things between party members.
 *
 * ADR-006 keeps inventory per character, which is right and which had a cost nobody had
 * paid: whatever the leader picked up stayed with the leader for the whole run.
 */

import { transferItem } from '../utils/Sharing';
import {
    addToInventory,
    getInventoryQuantity
} from '../../character-builder/utils/EquipmentManager';
import { makeCharacter } from '../../../test/characterFactory';

const ada = (quantity = 1) => addToInventory(makeCharacter({ id: 'ada', name: 'Ada' }), 'rope', quantity);
const bram = () => makeCharacter({ id: 'bram', name: 'Bram' });

describe('transferItem', () => {
    it('moves an item from one pack to another', () => {
        const from = ada(3);
        const to = bram();

        const result = transferItem(from, to, 'rope', 2);

        expect(result.ok).toBe(true);
        expect(getInventoryQuantity(result.from, 'rope')).toBe(1);
        expect(getInventoryQuantity(result.to, 'rope')).toBe(2);
    });

    it('empties the entry when the last one goes', () => {
        const result = transferItem(ada(1), bram(), 'rope', 1);
        expect(result.from.inventory.items.some(entry => entry.itemId === 'rope')).toBe(false);
    });

    it('stacks onto what the receiver already has', () => {
        const to = addToInventory(bram(), 'rope', 4);
        const result = transferItem(ada(1), to, 'rope', 1);
        expect(getInventoryQuantity(result.to, 'rope')).toBe(5);
    });

    /** Partly completing a hand-over is the kind of quiet surprise the charter rules out. */
    it('refuses rather than moving what it can', () => {
        const from = ada(1);
        const result = transferItem(from, bram(), 'rope', 3);

        expect(result.ok).toBe(false);
        expect(result.reason).toMatch(/carrying/i);
        expect(getInventoryQuantity(result.from, 'rope')).toBe(1);
    });

    it('refuses an item nobody is carrying', () => {
        expect(transferItem(makeCharacter({ id: 'ada' }), bram(), 'rope').ok).toBe(false);
    });

    it('refuses nothing at all', () => {
        expect(transferItem(ada(2), bram(), 'rope', 0).ok).toBe(false);
    });

    it('refuses handing something to yourself', () => {
        const solo = ada(2);
        const result = transferItem(solo, solo, 'rope', 1);

        expect(result.ok).toBe(false);
        expect(getInventoryQuantity(result.from, 'rope')).toBe(2);
    });

    it('leaves the originals untouched', () => {
        const from = ada(3);
        const to = bram();

        transferItem(from, to, 'rope', 1);

        expect(getInventoryQuantity(from, 'rope')).toBe(3);
        expect(getInventoryQuantity(to, 'rope')).toBe(0);
    });

    /**
     * Weight is a soft penalty in this game (ADR-001) — it costs skill checks and movement
     * and never forbids. Refusing an overloading hand-over would invent a hard rule the rest
     * of the system does not have; the sheet shows both loads instead.
     */
    it('allows a hand-over that overloads the receiver', () => {
        const from = addToInventory(makeCharacter({ id: 'ada', name: 'Ada' }), 'anvil', 40);
        const to = makeCharacter({ id: 'bram', name: 'Bram', attributes: { strength: 3 } });

        const result = transferItem(from, to, 'anvil', 40);

        expect(result.ok).toBe(true);
        expect(getInventoryQuantity(result.to, 'anvil')).toBe(40);
    });
});
