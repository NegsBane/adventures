/**
 * §7.6 Crafting — salvage, binding and the masterwork roll.
 */

import {
    ESSENCES,
    addEssence,
    essenceCount,
    spendEssences,
    totalEssences,
    salvageYield,
    describeSalvage
} from '../types/Essence';
import {
    forge,
    masterworkChance,
    canAfford,
    MASTERWORK_FLOOR,
    MASTERWORK_CEILING
} from '../utils/Forge';
import { Item } from '../../items/types/Item';
import { makeCharacter } from '../../../test/characterFactory';
import { resolveAttack } from '../../game-map/utils/Combat';

const item = (overrides: Partial<Item> = {}): Item => ({
    id: 'itm_test',
    name: 'Hand Axe',
    weight: 4,
    category: 'Weapon',
    damage: '1d6',
    price: { gold: 1, silver: 0, copper: 0 },
    ...overrides
});

const crafter = (craftingLevel: number) => {
    const character = makeCharacter({ name: 'Bryn' });
    character.id = 'c_smith';
    character.skills.crafting = { ...character.skills.crafting, level: craftingLevel };
    return character;
};

describe('the essence pouch', () => {
    it('starts empty', () => {
        expect(totalEssences({})).toBe(0);
        expect(essenceCount({}, 'ember')).toBe(0);
    });

    it('accumulates', () => {
        const pouch = addEssence(addEssence({}, 'ember', 2), 'ember', 1);
        expect(essenceCount(pouch, 'ember')).toBe(3);
    });

    it('never goes negative, whatever it is handed', () => {
        expect(essenceCount({ ember: -5 }, 'ember')).toBe(0);
        expect(essenceCount(addEssence({}, 'ember', -3), 'ember')).toBe(0);
    });

    it('spends what it has', () => {
        const pouch = addEssence({}, 'ember', 3);
        expect(spendEssences(pouch, { ember: 2 })).toEqual({ ember: 1 });
    });

    /** A half-applied recipe would leave the player short with nothing to show. */
    it('refuses a recipe it cannot cover, rather than partly paying it', () => {
        const pouch = { ember: 1, ward: 5 };
        expect(spendEssences(pouch, { ember: 2, ward: 1 })).toBeNull();
        // …and the original is untouched.
        expect(pouch).toEqual({ ember: 1, ward: 5 });
    });

    it('does not mutate the pouch it is given', () => {
        const pouch = { ember: 3 };
        spendEssences(pouch, { ember: 1 });
        addEssence(pouch, 'ember', 1);
        expect(pouch).toEqual({ ember: 3 });
    });
});

describe('salvage', () => {
    /** The design goal in the vision's own words: "makes even junk loot valuable". */
    it('yields something from anything', () => {
        [
            item(),
            item({ category: 'Armor', price: { gold: 0, silver: 1, copper: 0 } }),
            item({ category: 'General Gear', price: undefined })
        ].forEach(candidate => {
            expect(totalEssences(salvageYield(candidate))).toBeGreaterThan(0);
        });
    });

    it('gives offensive essences for weapons and defensive ones for armour', () => {
        const fromWeapon = Object.keys(salvageYield(item()))[0];
        const fromArmour = Object.keys(salvageYield(item({ category: 'Armor' })))[0];

        expect(ESSENCES[fromWeapon].kind).toBe('damage');
        expect(ESSENCES[fromArmour].kind).toBe('armour');
    });

    it('pays more for something valuable', () => {
        const cheap = salvageYield(item({ price: { gold: 0, silver: 1, copper: 0 } }));
        const dear = salvageYield(item({ price: { gold: 9, silver: 0, copper: 0 } }));
        expect(totalEssences(dear)).toBeGreaterThan(totalEssences(cheap));
    });

    /** Deterministic acquisition: there is no better outcome to reload for. */
    it('is a pure function of the item', () => {
        expect(salvageYield(item())).toEqual(salvageYield(item()));
    });

    it('says what it will give before it is done', () => {
        expect(describeSalvage(item())).toMatch(/\d+ × \w+/);
    });
});

/**
 * The Lore Archive's crafting payout (§7.8).
 *
 * The vision asks that collecting fragments *"could unlock new crafting recipes"*, and this
 * game has essences and bindings rather than a recipe book — so its version of that is the
 * party learning what the old work put inside the things it made. Before the second chapter
 * a magical thing melted down gives up what was bound into it and the rest goes on the
 * floor; after it, they get the metal as well.
 *
 * Two properties carry it, and the second is the one that keeps it charter-safe.
 */
describe('what the old work left in a thing', () => {
    /** A wand: magical, so it salvages into the element it casts rather than into scrap. */
    const wand = item({
        id: 'itm_wand', name: 'Wand of Cinders', category: 'General Gear',
        magic: { use: 'passive', resistances: ['fire'] }
    });

    it('gives back the binding and the metal, once the party knows to look', () => {
        const ignorant = salvageYield(wand);
        const knowing = salvageYield(wand, { knowsTheOldWork: true });

        expect(Object.keys(ignorant)).toHaveLength(1);
        expect(Object.keys(knowing)).toHaveLength(2);
        expect(totalEssences(knowing)).toBeGreaterThan(totalEssences(ignorant));
    });

    /**
     * Additive rather than better.
     *
     * Everything the party could recover before, they still recover — so nothing they
     * melted down in the first twenty hours becomes, in hindsight, the wrong decision. That
     * is the difference between a payout and a punishment for not having read enough yet.
     */
    it('takes nothing away from what they could already get', () => {
        const ignorant = salvageYield(wand);
        const knowing = salvageYield(wand, { knowsTheOldWork: true });

        Object.entries(ignorant).forEach(([id, count]) => {
            expect(knowing[id]).toBe(count);
        });
    });

    /** And it is about the old work, not about everything — a plain axe is still an axe. */
    it('changes nothing about melting down something ordinary', () => {
        expect(salvageYield(item(), { knowsTheOldWork: true })).toEqual(salvageYield(item()));
    });

    it('still promises exactly what it will deliver', () => {
        const knowledge = { knowsTheOldWork: true };
        const promised = describeSalvage(wand, knowledge);

        Object.values(salvageYield(wand, knowledge)).forEach(count => {
            expect(promised).toContain(String(count));
        });
        expect(promised.split(',')).toHaveLength(2);
    });

    /** Still deterministic: knowing more is not a re-roll. */
    it('is a pure function of the item and what is known about it', () => {
        expect(salvageYield(wand, { knowsTheOldWork: true }))
            .toEqual(salvageYield(wand, { knowsTheOldWork: true }));
    });
});

describe('masterworkChance', () => {
    it('is zero for a novice', () => {
        expect(masterworkChance(0)).toBe(0);
        expect(masterworkChance(MASTERWORK_FLOOR - 1)).toBe(0);
    });

    it('rises with skill', () => {
        expect(masterworkChance(60)).toBeGreaterThan(masterworkChance(40));
    });

    /** A certainty would make the roll meaningless. */
    it('never reaches certainty', () => {
        expect(masterworkChance(1000)).toBe(MASTERWORK_CEILING);
        expect(MASTERWORK_CEILING).toBeLessThan(1);
    });
});

describe('forge', () => {
    it('refuses an empty recipe rather than duplicating the item', () => {
        expect(forge({ base: item(), essences: {}, crafter: crafter(50), day: 1 })).toBeNull();
        expect(forge({ base: item(), essences: { ember: 0 }, crafter: crafter(50), day: 1 })).toBeNull();
    });

    it('binds damage into a weapon', () => {
        const result = forge({ base: item(), essences: { ember: 2 }, crafter: crafter(0), day: 1 })!;
        expect(result.item.damageBonus).toBeGreaterThanOrEqual(2);
    });

    it('binds armour into a piece of armour', () => {
        const base = item({ category: 'Armor', damage: undefined, armorValue: 1 });
        const result = forge({ base, essences: { ward: 2 }, crafter: crafter(0), day: 1 })!;
        expect(result.item.armorValue).toBeGreaterThan(1);
    });

    it('makes a bound item lighter when lightness goes in', () => {
        const result = forge({ base: item(), essences: { lightness: 2 }, crafter: crafter(0), day: 1 })!;
        expect(result.item.weight).toBeLessThan(item().weight);
    });

    /** A weightless item would break the encumbrance maths ADR-001 keeps. */
    it('never produces a weightless item', () => {
        const result = forge({
            base: item({ weight: 0.5 }), essences: { lightness: 20 }, crafter: crafter(0), day: 1
        })!;
        expect(result.item.weight).toBeGreaterThan(0);
    });

    it('gives the crafted piece its own id, leaving the original alone', () => {
        const base = item();
        const result = forge({ base, essences: { ember: 1 }, crafter: crafter(0), day: 1 })!;

        expect(result.item.id).not.toBe(base.id);
        expect(base.damageBonus).toBeUndefined();
    });

    /**
     * The charter's "no slot machines" rule, reconciled with the vision's masterwork RNG:
     * the roll is seeded from the attempt, so reloading and repeating it changes nothing.
     */
    it('is reproducible for the same attempt', () => {
        const attempt = () => forge({
            base: item(), essences: { ember: 1, ward: 1 }, crafter: crafter(60), day: 4
        })!;

        expect(attempt().item).toEqual(attempt().item);
        expect(attempt().masterwork).toBe(attempt().masterwork);
    });

    it('is a different attempt on a different day', () => {
        const onDay = (day: number) => forge({
            base: item(), essences: { ember: 1 }, crafter: crafter(60), day
        })!;

        // Not necessarily a different outcome, but a different draw — so the ids differ.
        const ids = new Set([1, 2, 3, 4, 5].map(day => onDay(day).item.id));
        expect(ids.size).toBeGreaterThan(1);
    });

    it('names a masterwork distinctly', () => {
        // A highly skilled crafter over many recipes should land at least one.
        const results = Array.from({ length: 60 }, (_, index) => forge({
            base: item(), essences: { ember: 1 }, crafter: crafter(200), day: index
        })!);

        const masterworks = results.filter(result => result.masterwork);
        expect(masterworks.length).toBeGreaterThan(0);
        masterworks.forEach(result => {
            expect(result.item.name).not.toBe(item().name);
            expect(result.description).toMatch(/masterwork/i);
        });
    });

    /** No crafting failure that eats materials and returns nothing. */
    it('always returns the item, masterwork or not', () => {
        Array.from({ length: 30 }, (_, day) => forge({
            base: item(), essences: { ember: 2 }, crafter: crafter(30), day
        })).forEach(result => {
            expect(result).not.toBeNull();
            expect(result!.item.damageBonus).toBeGreaterThanOrEqual(2);
        });
    });

    it('never charges gold', () => {
        const base = item();
        const result = forge({ base, essences: { ember: 1 }, crafter: crafter(0), day: 1 })!;
        expect(result.item.price).toEqual(base.price);
    });
});

describe('canAfford', () => {
    it('allows a recipe the pouch covers exactly', () => {
        expect(canAfford({ ember: 2 }, { ember: 2 })).toBe(true);
    });

    it('refuses one short', () => {
        expect(canAfford({ ember: 1 }, { ember: 2 })).toBe(false);
    });

    it('checks every ingredient, not just the first', () => {
        expect(canAfford({ ember: 5, ward: 0 }, { ember: 1, ward: 1 })).toBe(false);
    });
});

/**
 * Crafting has to change a fight, or it is decoration.
 *
 * `damageBonus` is a new field on `Item`; this pins that combat actually reads it.
 *
 * Exact now that `resolveAttack` threads a `checkRollFn` into the hit check as well as a
 * `rollFn` into the damage die. This was sampled across hundreds of attacks when only the
 * damage roll was injectable — whether a blow landed was genuinely random, so the comparison
 * had to be statistical.
 */
describe('bound gear in combat', () => {
    /** One attack with every roll pinned, so only the weapon differs. */
    const strike = (weapon: Item) => {
        const attacker = makeCharacter({ name: 'Aldric' });
        const defender = makeCharacter({ name: 'Goblin' });
        defender.currentHealth = 5000;
        defender.maxHealth = 5000;
        attacker.equipment = { main_hand: weapon.id };

        // A maximum check roll lands the blow; a maximum damage die fixes the dice part.
        return resolveAttack({
            attacker,
            defender,
            items: [weapon],
            rollFn: () => 0.99,
            checkRollFn: () => 0.99
        });
    };

    it('hits harder with essences bound in', () => {
        const plain = strike(item());
        const bound = strike(item({ id: 'itm_bound', damageBonus: 3 }));

        expect(plain.hit).toBe(true);
        expect(bound.hit).toBe(true);
        expect(bound.rawDamage - plain.rawDamage).toBe(3);
    });

    it('ignores a negative bonus, should one ever be stored', () => {
        expect(strike(item({ id: 'itm_odd', damageBonus: -5 })).rawDamage)
            .toBe(strike(item()).rawDamage);
    });
});
