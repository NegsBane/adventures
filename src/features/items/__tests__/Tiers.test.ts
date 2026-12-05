/**
 * Item tiers — Common to Mythical, +0 to +5 — and where each turns up.
 */

import {
    TIERS, withTiers, derive, tierRank, isPlain, isVariant, rollTier, tierCeiling, chooseTiered,
    itemPower, variantId
} from '../utils/Tiers';
import { ALL_ITEMS } from '../data';
import { Item } from '../types/Item';
import { createRng } from '../../../shared/utils/Rng';
import { toCopper } from '../../trade/utils/Pricing';
import { spellOfItem } from '../../magic/utils/Power';

const tiered = withTiers(ALL_ITEMS);
const byName = (name: string): Item => {
    const found = tiered.find(item => item.name === name);
    if (!found) throw new Error(`no ${name}`);
    return found;
};

describe('a plain item', () => {
    it('comes in all six tiers, the bonus in its own numbers', () => {
        expect(byName('Shortsword').damage).toBe('1d6');
        expect(byName('Uncommon Shortsword').damage).toBe('1d6+1');
        expect(byName('Mythical Shortsword').damage).toBe('1d6+5');
    });

    it('adds the tier to armour — Rare Leather is 2+2, Masterwork 2+3', () => {
        expect(byName('Leather Armor').armorValue).toBe(2);
        expect(byName('Rare Leather Armor').armorValue).toBe(4);
        expect(byName('Masterwork Leather Armor').armorValue).toBe(5);
    });

    it('does shields the same way', () => {
        expect(byName('Legendary Buckler').armorValue).toBe(5);
    });

    it('costs more the finer it is', () => {
        const plain = toCopper(byName('Longsword').price!);
        expect(toCopper(byName('Rare Longsword').price!)).toBe(plain * 4);
    });

    it('has stable ids a pack or a slot can hold', () => {
        expect(byName('Rare Longsword').id).toBe(variantId('1', 'rare'));
        expect(isVariant(byName('Rare Longsword'))).toBe(true);
        expect(isVariant(byName('Longsword'))).toBe(false);
    });
});

describe('a named item', () => {
    it('has one tier and no variants', () => {
        expect(tiered.filter(item => item.name.endsWith('Vorpal Sword'))).toHaveLength(1);
        expect(byName('Vorpal Sword').tier).toBe('mythical');
    });

    it('keeps the dice it was written with and adds its tier on top', () => {
        // Written 1d8+3, and Mythical is +5.
        expect(byName('Vorpal Sword').damage).toBe('1d8+8');
    });

    it('takes the bonus as a bound bonus when its dice cannot be rewritten', () => {
        const flame = byName('Flame-tongue Sword');
        expect(flame.damage).toBe('1d8+1d6');
        expect(flame.damageBonus).toBe(tierRank('legendary'));
    });
});

describe('the tier step', () => {
    it('is safe to run twice', () => {
        expect(withTiers(tiered)).toEqual(tiered);
    });

    it('leaves alone what a tier cannot improve', () => {
        /* Rope has no die, armour or power to raise. (This was the Chair Leg, until the
           improvised weapons were given the damage they had been missing.) */
        expect(tiered.filter(item => item.name.startsWith('Rope') || item.name.includes(' Rope ('))).toHaveLength(
            ALL_ITEMS.filter(item => item.name.startsWith('Rope')).length);
        expect(tiered.filter(item => item.name.includes('Rations'))).toHaveLength(
            ALL_ITEMS.filter(item => item.name.includes('Rations')).length);
    });

    it('gives magic items power by tier', () => {
        const wand = byName('Rare Wand of Embers');
        expect(itemPower(wand)).toBe(2);
        expect(spellOfItem(wand)?.power).toBe(2);
        expect(spellOfItem(byName('Wand of Embers'))?.power).toBeUndefined();
    });

    it('never changes a Common item', () => {
        const sword = ALL_ITEMS.find(item => item.name === 'Longsword')!;
        expect(derive(sword, 'common')).toBe(sword);
    });
});

describe('which tiers turn up where', () => {
    it('keeps a starting cellar to Uncommon at most, and opens up with danger', () => {
        expect(tierCeiling(1)).toBe(1);
        expect(tierCeiling(3)).toBe(2);
        expect(tierCeiling(9)).toBe(5);

        for (let seed = 0; seed < 300; seed++) {
            expect(tierRank(rollTier(createRng(`t${seed}`), 1))).toBeLessThanOrEqual(1);
        }
    });

    it('makes the finer tiers rarer', () => {
        const counts = Object.fromEntries(TIERS.map(tier => [tier, 0])) as Record<string, number>;
        for (let seed = 0; seed < 2000; seed++) counts[rollTier(createRng(`d${seed}`), 10)]++;

        expect(counts.common).toBeGreaterThan(counts.uncommon);
        expect(counts.uncommon).toBeGreaterThan(counts.rare);
        expect(counts.rare).toBeGreaterThan(counts.legendary);
    });

    it('never picks a derived version directly, nor a named item beyond reach', () => {
        const weapons = tiered.filter(item => item.category === 'Weapon');
        for (let seed = 0; seed < 300; seed++) {
            const picked = chooseTiered(createRng(`c${seed}`), tiered, weapons, 1)!;
            expect(tierRank(picked.tier)).toBeLessThanOrEqual(1);
            if (isVariant(picked)) expect(isPlain(tiered.find(item => item.id === picked.baseId)!)).toBe(true);
        }
    });
});
