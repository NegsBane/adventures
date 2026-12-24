/**
 * The kit a new character walks out with.
 */

import { CharacterStorage } from '../CharacterStorage';

describe('starting equipment', () => {
    /**
     * Class, profession and background lists overlap — a ranger who was a local hero packed a
     * rope twice. It went in as two entries with one id: two `×1` rows and a duplicate React key.
     */
    it('packs what the lists share as one counted entry', () => {
        const ranger = CharacterStorage.createBaseCharacter(
            'Ash', 'user', 'elf', 'ranger', 'hunter', 'local_hero', 'human_warrior');

        const ids = ranger.inventory.items.map(slot => slot.itemId);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('keeps the count — a fighter who was a local hero carries two rations as one ×2', () => {
        const fighter = CharacterStorage.createBaseCharacter(
            'Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');

        expect(fighter.inventory.items.some(slot => slot.quantity > 1)).toBe(true);
    });
});
