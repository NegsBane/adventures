/**
 * Every weapon in the catalogue says what it hits for.
 *
 * Reported: Twin Blades listed as a weapon with no damage. 42 of the catalogue's weapons had
 * none — the knuckles and claws, the exotic and improvised ones, the paired weapons, and ten
 * magic ones. One loading path guessed a die from the name, but the catalogue itself is what
 * the shop, the tiers and the editor read, so they showed nothing.
 *
 * Ammunition is left out: it adds to the weapon that fires it rather than hitting on its own.
 */

import { ALL_ITEMS, WEAPONS } from '../data';
import { parseDiceTerms } from '../../game-map/utils/Dice';

const wielded = ALL_ITEMS.filter(item => item.category === 'Weapon' && item.slot !== 'ammunition');

it('gives every wielded weapon a damage roll the dice can read', () => {
    const missing = wielded.filter(item => !item.damage).map(item => item.name);
    const unreadable = wielded
        .filter(item => item.damage && parseDiceTerms(item.damage) === null)
        .map(item => `${item.name}: ${item.damage}`);

    expect(missing).toEqual([]);
    expect(unreadable).toEqual([]);
});

it('includes the reported Twin Blades', () => {
    expect(WEAPONS.find(item => item.name === 'Twin Blades')?.damage).toBeTruthy();
});
