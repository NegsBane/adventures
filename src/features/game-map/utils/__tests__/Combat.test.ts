import {
    COMBAT,
    resolveAttack,
    calculateWeaponBonus,
    calculateArmorBonus,
    getEquippedWeapon,
    isDowned,
    reviveCharacter
} from '../Combat';
import { makeCharacter } from '../../../../test/characterFactory';
import { Item } from '../../../items/types/Item';

const sword: Item = { id: 'sword', name: 'Longsword', weight: 8, category: 'Weapon', damage: '1d8' };
const dagger: Item = { id: 'dagger', name: 'Dagger', weight: 2, category: 'Weapon', damage: '1d4' };
const greatsword: Item = { id: 'gs', name: 'Greatsword', weight: 15, category: 'Weapon', damage: '2d6' };
const mail: Item = { id: 'mail', name: 'Chainmail', weight: 25, category: 'Armor', armorValue: 5 };
const helm: Item = { id: 'helm', name: 'Helm', weight: 3, category: 'Armor', armorValue: 2 };
const ration: Item = { id: 'ration', name: 'Ration', weight: 1, category: 'Food' };

const ITEMS = [sword, dagger, greatsword, mail, helm, ration];

/** Math.random values: checker roll, opposer roll, skill progression, then damage dice. */
const mockSequence = (...values: number[]) => {
    let i = 0;
    jest.spyOn(Math, 'random').mockImplementation(() =>
        values[Math.min(i++, values.length - 1)]
    );
};
const d100 = (roll: number) => (roll - 1) / 100;

describe('a bow at arm’s length', () => {
    const BOWS = [{ id: 'bow', name: 'Longbow', category: 'Weapon', damage: '1d8', weight: 3 }, { id: 'jav', name: 'Javelin', category: 'Weapon', damage: '1d8', weight: 3 }] as unknown as Item[];
    const shot = (weapon: string, distance?: number) => resolveAttack({
        attacker: makeCharacter({ name: 'Wren', equipment: { ranged: weapon } }), defender: { ...makeCharacter({ name: 'Troll' }), currentHealth: 99, maxHealth: 99 },
        items: BOWS, distance, rollFn: () => 0.99, checkRollFn: () => 0.5, glancing: 1
    });

    it('does half of what it does from afar, and says why', () => {
        const [near, far] = [shot('bow', 1), shot('bow', 4)];
        expect(near.rawDamage).toBe(Math.max(1, Math.round(far.rawDamage / 2)));
        expect(shot('bow').rawDamage).toBe(near.rawDamage);
        expect(near.description).toMatch(/too near for the bow$/);
        expect(far.description).not.toMatch(/too near/);
    });

    it('is not so for what is thrown', () => {
        expect(shot('jav', 1).rawDamage).toBe(shot('jav', 4).rawDamage);
    });
});

describe('Combat', () => {
    describe('equipment resolution', () => {
        it('finds a weapon in the main hand', () => {
            const character = makeCharacter({ equipment: { main_hand: 'sword' } });
            expect(getEquippedWeapon(character, ITEMS)?.id).toBe('sword');
        });

        it('falls back to the off hand', () => {
            const character = makeCharacter({ equipment: { off_hand: 'dagger' } });
            expect(getEquippedWeapon(character, ITEMS)?.id).toBe('dagger');
        });

        it('ignores non-weapons in a weapon slot', () => {
            const character = makeCharacter({ equipment: { main_hand: 'ration' } });
            expect(getEquippedWeapon(character, ITEMS)).toBeUndefined();
        });

        it('returns nothing when unarmed', () => {
            expect(getEquippedWeapon(makeCharacter(), ITEMS)).toBeUndefined();
        });
    });

    // Regression against the old hardcoded literals (weapon 3, armor 2) at the GameMap
    // call sites — the TODO recorded in docs/Skill-System.md.
    describe('bonuses come from real equipment, not literals', () => {
        it('scales the weapon bonus with the weapon', () => {
            const withDagger = makeCharacter({ equipment: { main_hand: 'dagger' } });
            const withGreatsword = makeCharacter({ equipment: { main_hand: 'gs' } });

            expect(calculateWeaponBonus(withGreatsword, ITEMS))
                .toBeGreaterThan(calculateWeaponBonus(withDagger, ITEMS));
        });

        it('gives no weapon bonus when unarmed', () => {
            expect(calculateWeaponBonus(makeCharacter(), ITEMS)).toBe(0);
        });

        it('sums armorValue across every equipped piece', () => {
            const armoured = makeCharacter({ equipment: { chest: 'mail', head: 'helm' } });
            expect(calculateArmorBonus(armoured, ITEMS)).toBe(7);
        });

        it('gives no armour bonus when unequipped', () => {
            expect(calculateArmorBonus(makeCharacter(), ITEMS)).toBe(0);
        });

        it('ignores equipped items with no armorValue', () => {
            const character = makeCharacter({ equipment: { main_hand: 'sword' } });
            expect(calculateArmorBonus(character, ITEMS)).toBe(0);
        });
    });

    describe('resolveAttack', () => {
        it('applies damage and writes currentHealth on a hit', () => {
            // attacker wins decisively, then the damage die rolls minimum
            mockSequence(d100(99), d100(1), 0.99, 0);
            const attacker = makeCharacter({ name: 'Aldric', equipment: { main_hand: 'sword' } });
            const defender = makeCharacter({ name: 'Goblin' });
            const before = defender.currentHealth;

            const result = resolveAttack({ attacker, defender, items: ITEMS, rollFn: () => 0 });

            expect(result.hit).toBe(true);
            expect(result.damage).toBeGreaterThan(0);
            expect(defender.currentHealth).toBe(before - result.damage);
            expect(result.defenderHealthAfter).toBe(defender.currentHealth);
        });

        it('deals no damage and leaves health untouched on a miss', () => {
            mockSequence(d100(1), d100(99), 0.99);
            const attacker = makeCharacter({ name: 'Aldric' });
            const defender = makeCharacter({ name: 'Goblin' });
            const before = defender.currentHealth;

            const result = resolveAttack({ attacker, defender, items: ITEMS, rollFn: () => 0 });

            expect(result.hit).toBe(false);
            expect(result.damage).toBe(0);
            expect(defender.currentHealth).toBe(before);
            expect(result.description).toMatch(/misses/);
        });

        it('uses unarmed damage with no weapon', () => {
            mockSequence(d100(99), d100(1), 0.99);
            const result = resolveAttack({
                attacker: makeCharacter(),
                defender: makeCharacter(),
                items: ITEMS,
                rollFn: () => 0
            });

            expect(result.weaponName).toBe('Unarmed');
            expect(result.hit).toBe(true);
        });

        it('armour absorbs damage', () => {
            mockSequence(d100(99), d100(1), 0.99);
            const attacker = makeCharacter({ equipment: { main_hand: 'sword' } });
            const armoured = makeCharacter({ equipment: { chest: 'mail' } });

            const result = resolveAttack({ attacker, defender: armoured, items: ITEMS, rollFn: () => 0 });

            if (result.hit) {
                expect(result.armorAbsorbed).toBeGreaterThan(0);
                expect(result.damage).toBeLessThan(result.rawDamage);
            }
        });

        it('a connecting hit always deals at least the minimum', () => {
            mockSequence(d100(99), d100(1), 0.99);
            const attacker = makeCharacter({ equipment: { main_hand: 'dagger' } });
            const tank = makeCharacter({ equipment: { chest: 'mail', head: 'helm' } });

            const result = resolveAttack({ attacker, defender: tank, items: ITEMS, rollFn: () => 0 });

            if (result.hit) expect(result.damage).toBeGreaterThanOrEqual(COMBAT.MINIMUM_DAMAGE_ON_HIT);
        });

        it('never drives health below zero', () => {
            mockSequence(d100(99), d100(1), 0.99);
            const attacker = makeCharacter({ equipment: { main_hand: 'gs' } });
            const defender = makeCharacter();
            defender.currentHealth = 1;

            const result = resolveAttack({ attacker, defender, items: ITEMS, rollFn: () => 0.99 });

            expect(defender.currentHealth).toBe(0);
            expect(result.defenderDowned).toBe(true);
        });

        // Charter + ADR-009: a downed character is never removed.
        it('leaves a downed defender intact rather than deleting them', () => {
            mockSequence(d100(99), d100(1), 0.99);
            const defender = makeCharacter({ name: 'Aldric' });
            defender.currentHealth = 1;

            resolveAttack({
                attacker: makeCharacter({ equipment: { main_hand: 'gs' } }),
                defender,
                items: ITEMS,
                rollFn: () => 0.99
            });

            expect(defender.name).toBe('Aldric');
            expect(defender.maxHealth).toBeGreaterThan(0);
            expect(isDowned(defender)).toBe(true);
        });

        it('reports not-downed while health remains', () => {
            mockSequence(d100(99), d100(1), 0.99);
            const defender = makeCharacter();
            defender.currentHealth = defender.maxHealth;

            const result = resolveAttack({
                attacker: makeCharacter(),
                defender,
                items: ITEMS,
                rollFn: () => 0
            });

            expect(result.defenderDowned).toBe(false);
        });

        it('carries the underlying skill check through', () => {
            mockSequence(d100(99), d100(1), 0.99);
            const result = resolveAttack({
                attacker: makeCharacter({ name: 'Aldric' }),
                defender: makeCharacter({ name: 'Goblin' }),
                items: ITEMS,
                rollFn: () => 0
            });

            expect(result.check.checker.roll).toBe(99);
            expect(result.check.description).toBe('Aldric attacks Goblin');
        });
    });

    describe('downed state', () => {
        it('detects zero and negative health', () => {
            const character = makeCharacter();
            expect(isDowned(character)).toBe(false);
            character.currentHealth = 0;
            expect(isDowned(character)).toBe(true);
        });

        it('revives to a minimum footing', () => {
            const character = makeCharacter();
            character.currentHealth = 0;

            reviveCharacter(character);

            expect(isDowned(character)).toBe(false);
            expect(character.currentHealth).toBe(1);
        });

        it('never revives above max health', () => {
            const character = makeCharacter();
            character.currentHealth = 0;
            reviveCharacter(character, 9999);
            expect(character.currentHealth).toBeLessThanOrEqual(character.maxHealth);
        });
    });
});
