/**
 * The rules of magic that would break **silently**.
 *
 * Each of these is a property nobody could see failing from inside the game. An aimed spell
 * defended twice just feels weak; a hold that renews for ever just feels unfair; a potion that
 * healed differently from a caster would take months to notice. They were all measured once by
 * throwaway scripts during the build. This is those scripts, kept.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { castSpell, elementMultiplier, RESISTED, VULNERABLE } from '../utils/Casting';
import { applyItem } from '../utils/MagicalItems';
import { applyCondition, tickConditions, modifiersFrom } from '../utils/Conditions';
import { chargesOf, gearAttributeBonus, rechargeOvernight } from '../utils/Gear';
import { calculateWeaponBonus } from '../../game-map/utils/Combat';
import { spellById } from '../data/Spellbook';
import { BUILT_IN_CONDITIONS } from '../data/BuiltInConditions';

const being = (over: Partial<Character> = {}): Character => ({
    id: 'x', name: 'Subject', controlType: 'monster', level: 3,
    attributes: {
        strength: 10, dexterity: 10, constitution: 10,
        intuition: 10, knowledge: 14, charisma: 10
    },
    skills: {}, currentHealth: 200, maxHealth: 400,
    race: { id: 'r', name: 'R', description: '', attributeModifiers: {}, size: 'medium', speed: 5 },
    characterClass: {
        id: 'c', name: 'C', description: '',
        primaryAttribute: 'strength', startingEquipment: [], hitDieType: 8
    },
    profession: { id: 'p', name: 'P', description: '', startingEquipment: [], startingGold: 0 },
    background: { id: 'b', name: 'B', description: '' },
    avatar: { id: 'a', name: 'A', imageData: '', category: 'other' },
    equipment: {}, inventory: { capacity: 100, items: [] },
    experience: 0, nextLevelExperience: 1000,
    createdAt: new Date(), updatedAt: new Date(),
    ...over
});

const PLATE: Item = {
    id: 'plate', name: 'Plate', weight: 0, category: 'Armor', armorValue: 8
};
const RING: Item = {
    id: 'ring', name: 'Ring of Giant Strength', weight: 0.1, category: 'General Gear',
    slot: 'ring_1', magic: { use: 'passive', attributeBonuses: { strength: 5 } }
};
const SWORD: Item = {
    id: 'sword', name: 'Longsword', weight: 8, category: 'Weapon', damage: '1d8'
};
const POTION: Item = {
    id: 'potion', name: 'Potion of Healing', weight: 0.5, category: 'Medical Supplies',
    magic: { spellId: 'cure_wounds', use: 'consumed' }
};
const WAND: Item = {
    id: 'wand', name: 'Wand of Embers', weight: 1, category: 'General Gear',
    magic: { spellId: 'fire_bolt', use: 'charges', maxCharges: 3 }
};

const ITEMS = [PLATE, RING, SWORD, POTION, WAND];

/** Enough casts that a difference of a point would show. */
const RUNS = 2000;

const meanDamage = (spellId: string, victim: () => Character): number => {
    const caster = being({ id: 'caster', name: 'Caster' });
    let total = 0;

    for (let run = 0; run < RUNS; run++) {
        const target = victim();
        const before = target.currentHealth;
        castSpell({
            caster,
            spell: spellById(spellId)!,
            targets: [{ character: target, friendly: false }],
            items: ITEMS
        });
        total += before - target.currentHealth;
    }

    return total / RUNS;
};

describe('one defence per payload', () => {
    /**
     * An aimed spell takes the **armour path** — armour in the opposed check, and armour again
     * off what gets through. If it also allowed a dexterity save, armour would be counted twice
     * and every aimed spell in the game would quietly be half as good as its card says. That
     * fault never announces itself; it just makes magic feel weak.
     *
     * The control is the half that proves it: an **area** spell allows a dexterity save, so
     * armour must buy nothing at all against one.
     */
    it('lets armour matter against an aimed spell', () => {
        const bare = meanDamage('fire_bolt', () => being());
        const armoured = meanDamage('fire_bolt', () => being({ equipment: { chest: 'plate' } }));

        expect(armoured).toBeLessThan(bare);
    });

    it('lets armour buy nothing against an area spell', () => {
        const bare = meanDamage('fireball', () => being());
        const armoured = meanDamage('fireball', () => being({ equipment: { chest: 'plate' } }));

        // Noise only. Anything larger means armour has leaked into the dodge.
        expect(Math.abs(bare - armoured)).toBeLessThan(bare * 0.1);
    });
});

describe('resistance', () => {
    /** Read off `specialAbilities`, which the roster has always carried and nothing read. */
    const withTrait = (trait: string) => being({
        race: {
            id: 'r', name: 'R', description: '', attributeModifiers: {},
            size: 'medium', speed: 5, specialAbilities: [trait]
        }
    });

    it('halves rather than nullifying, whatever the roster calls it', () => {
        // The roster says "immunity"; a spec-check wall is not on the menu, so it halves.
        expect(elementMultiplier(withTrait('Fire Immunity'), 'fire')).toBe(RESISTED);
        expect(elementMultiplier(withTrait('Cold Immunity'), 'frost')).toBe(RESISTED);
    });

    it('doubles for a vulnerability', () => {
        expect(elementMultiplier(withTrait('Antimagic Vulnerability'), 'arcane')).toBe(VULNERABLE);
    });

    it('does nothing to an element it says nothing about', () => {
        expect(elementMultiplier(withTrait('Fire Immunity'), 'frost')).toBe(1);
    });

    it('never reduces a landed hit to nothing', () => {
        const mean = meanDamage('fire_bolt', () => withTrait('Fire Immunity'));
        expect(mean).toBeGreaterThan(0);
    });
});

describe('conditions', () => {
    it.each(BUILT_IN_CONDITIONS.map(one => [one.id, one] as const))(
        '%s ends on its own',
        (_id, condition) => {
            const subject = being({ currentHealth: 9999, maxHealth: 9999 });
            applyCondition(subject, {
                id: condition.id, name: condition.name, rounds: condition.maxRounds
            });

            let rounds = 0;
            while ((subject.conditions?.length ?? 0) > 0 && rounds < 100) {
                tickConditions(subject);
                rounds++;
            }

            expect(subject.conditions ?? []).toHaveLength(0);
        }
    );

    /**
     * The one the plan got wrong.
     *
     * *Replace only with a longer application* sounds airtight and is not: `paralysed` lasts two
     * rounds, so re-casting it every round always beats the one round remaining and it renews
     * for ever. Measured at **40 of 40 rounds held** before a hold was made un-renewable and
     * given a `steadied` marker on the way out.
     */
    it('cannot hold somebody for ever by re-applying', () => {
        const victim = being({ currentHealth: 9999, maxHealth: 9999 });
        let held = 0;

        for (let round = 0; round < 40; round++) {
            applyCondition(victim, { id: 'paralysed', name: 'Held', rounds: 2 });
            if (tickConditions(victim).prevented) held++;
        }

        expect(held).toBeLessThanOrEqual(20);
    });

    it('adds up what several conditions are doing', () => {
        const subject = being();
        applyCondition(subject, { id: 'frozen', name: 'Frozen', rounds: 3 });
        applyCondition(subject, { id: 'entangled', name: 'Entangled', rounds: 3 });

        const mods = modifiersFrom(subject);
        expect(mods.speed).toBeGreaterThan(0);
        expect(mods.attributes.dexterity ?? 0).toBeLessThan(0);
        expect(mods.prevented).toBe(false);
    });
});

describe('magical items', () => {
    /**
     * The property the whole plan was ordered around: **an item and a caster produce identical
     * results for the same spell**. If a potion had needed its own healing code the facet model
     * would have failed, and this is where it would show.
     */
    it('heals identically from a potion and from a caster', () => {
        const fixed = () => 0.5;

        const drinker = being({ currentHealth: 100 });
        drinker.inventory.items = [{ itemId: 'potion', quantity: 1 }];
        applyItem({
            user: drinker, item: POTION,
            targets: [{ character: drinker, friendly: true }],
            items: ITEMS, rollFn: fixed
        });

        const cleric = being({ currentHealth: 100 });
        castSpell({
            caster: cleric, spell: spellById('cure_wounds')!,
            targets: [{ character: cleric, friendly: true }],
            items: ITEMS, rollFn: fixed
        });

        expect(drinker.currentHealth).toBe(cleric.currentHealth);
    });

    it('destroys a consumed item and removes it from the pack', () => {
        const drinker = being();
        drinker.inventory.items = [{ itemId: 'potion', quantity: 1 }];

        applyItem({
            user: drinker, item: POTION,
            targets: [{ character: drinker, friendly: true }],
            items: ITEMS
        });

        expect(drinker.inventory.items).toHaveLength(0);
    });

    it('refuses a spent wand with a reason, and does not destroy it', () => {
        const wielder = being();
        wielder.inventory.items = [{ itemId: 'wand', quantity: 1 }];
        const target = being();

        for (let shot = 0; shot < 3; shot++) {
            applyItem({
                user: wielder, item: WAND,
                targets: [{ character: target, friendly: false }], items: ITEMS
            });
        }

        const spent = applyItem({
            user: wielder, item: WAND,
            targets: [{ character: target, friendly: false }], items: ITEMS
        });

        expect(spent.ok).toBe(false);
        expect(spent.refusal).toBeTruthy();
        expect(wielder.inventory.items).toHaveLength(1);
        expect(chargesOf(wielder, WAND)).toBe(0);
    });

    /**
     * Absent means *full*, so a spent wand has to write `0` explicitly — otherwise it refills
     * itself by being saved and loaded.
     */
    it('keeps a spent wand spent across a save and load', () => {
        const wielder = being();
        wielder.inventory.items = [{ itemId: 'wand', quantity: 1, charges: 0 }];

        const revived = JSON.parse(JSON.stringify(wielder)) as Character;
        expect(chargesOf(revived, WAND)).toBe(0);

        rechargeOvernight(revived, ITEMS);
        expect(chargesOf(revived, WAND)).toBe(1);
    });

    it('reads a worn ring without writing it into the attributes', () => {
        const ringed = being({ equipment: { main_hand: 'sword', ring_1: 'ring' } });
        const bare = being({ equipment: { main_hand: 'sword' } });

        expect(gearAttributeBonus(ringed, 'strength', ITEMS)).toBe(5);
        expect(gearAttributeBonus(bare, 'strength', ITEMS)).toBe(0);

        // Read at the point of use — taking the ring off can never leave a residue.
        expect(ringed.attributes.strength).toBe(10);
        expect(calculateWeaponBonus(ringed, ITEMS))
            .toBe(calculateWeaponBonus(bare, ITEMS) + 5);
    });

    /**
     * Equipment stores ids, which cannot tell *the player found two of these* from *the same
     * object listed twice* — so once is the reading that is never accidentally generous.
     */
    it('counts one ring once, however many slots hold it', () => {
        const doubled = being({ equipment: { ring_1: 'ring', ring_2: 'ring' } });
        expect(gearAttributeBonus(doubled, 'strength', ITEMS)).toBe(5);
    });
});
