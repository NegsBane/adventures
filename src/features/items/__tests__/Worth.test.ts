/**
 * Chalk, a sledgehammer and a grappling hook cost the same three silver and six copper, because one
 * fallback priced everything the catalogue does not. These say what a sensible price is: ordered as
 * anybody would order them, on the scale of the prices that were written by hand, and no two very
 * different things on the same one by accident.
 */

import { ALL_ITEMS } from '../data';
import { Item } from '../types/Item';
import { atTier, withTiers } from '../utils/Tiers';
import { secondHand, worthOf } from '../utils/Worth';

const cu = (item: Item): number => {
    const { gold, silver, copper } = worthOf(item);
    return gold * 100 + silver * 10 + copper;
};
const named = (name: string): Item => ALL_ITEMS.find(item => item.name === name) ?? ALL_ITEMS.find(item => item.name.startsWith(name))!;
const unpriced = ALL_ITEMS.filter(item => !item.price);
const costs = (...names: string[]): number[] => names.map(name => cu(named(name)));
const rising = (list: number[]): boolean => list.every((one, at) => at === 0 || one > list[at - 1]);

it('keeps the price of whatever has one', () => {
    expect(cu(named('Longsword'))).toBe(1500);
});

it('prices everything, and nothing at nothing', () => {
    unpriced.forEach(item => expect([item.name, cu(item) > 0]).toEqual([item.name, true]));
});

it('knows chalk from a hook from a hammer, and orders things as anybody would', () => {
    expect(rising(costs('Chalk (', 'Grappling hook', 'Sledgehammer'))).toBe(true);
    expect(rising(costs('Dagger', 'Mace', 'Battleaxe', 'Great Axe'))).toBe(true);
    expect(rising(costs('Cap', 'Leather Armor', 'Chainmail', 'Full Plate'))).toBe(true);
    expect(rising(costs('Turnips', 'Rye Bread', 'Roast Chicken', 'Smoked Ham'))).toBe(true);
    expect(rising(costs('Clay', 'Iron Ore', 'Copper Ingot', 'Steel Ingot'))).toBe(true);
});

it('asks more for a finer make of the same thing', () => {
    const catalog = withTiers(ALL_ITEMS);
    const mace = catalog.find(item => item.name === 'Mace')!;
    expect(cu(atTier(catalog, mace, 'rare'))).toBeGreaterThan(3 * cu(mace));
});

/**
 * Among tools and small gear, two things may cost the same if they are alike: about as heavy, and
 * used for something alike. More than four on one price, or one eight times as heavy as another, is
 * a price nobody chose.
 */
it('has no two very different tools share a price by accident', () => {
    const gear = unpriced.filter(item => !['Weapon', 'Armor', 'Food', 'Materials'].includes(item.category) && !item.name.startsWith('Crude '));
    const shared = new Map<number, Item[]>();
    gear.forEach(item => shared.set(cu(item), [...(shared.get(cu(item)) ?? []), item]));
    const strange = [...shared].filter(([, items]) => {
        const weights = items.map(item => Math.max(0.5, item.weight));
        return items.length > 4 || Math.max(...weights) / Math.min(...weights) > 8;
    }).map(([price, items]) => `${price}: ${items.map(item => item.name).join(', ')}`);
    expect(strange).toEqual([]);
});

/** Loot is mostly arms, and all of it sold for the fallback: at their full share a purse would fill in an afternoon. */
it('gives less for arms out of a ruin than for goods', () => {
    expect(secondHand(named('Mace'))).toBeLessThan(0.5);
    expect(secondHand(named('Longsword'))).toBe(1);
    expect(secondHand(named('Grappling hook'))).toBe(1);
});
