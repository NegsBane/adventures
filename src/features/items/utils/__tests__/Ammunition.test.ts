/**
 * Specialty ammunition, and the three faults that checking it turned up.
 *
 * The rule is *a quiver makes the right weapon better*, and every interesting case is about
 * what **right** means. All three regressions guarded below were found by asking one
 * question of the whole catalogue — *is every weapon any ammunition fits actually a ranged
 * weapon?* — so that question is asked here too, over the real weapon list rather than a
 * handful of fixtures.
 */

import { Item } from '../../types/Item';
import { WEAPONS, AMMUNITION } from '../../data';
import { ammunitionKind, isAmmunition, fitsWeapon, ammunitionEffect } from '../Ammunition';
import { isRanged } from '../../../game-map/utils/Reach';

const weapon = (name: string): Item => {
    const found = WEAPONS.find(one => one.name === name);
    if (!found) throw new Error(`no weapon called ${name} in the catalogue`);
    return found;
};

const quiver = (name: string): Item => {
    const found = AMMUNITION.find(one => one.name === name);
    if (!found) throw new Error(`no ammunition called ${name}`);
    return found;
};

describe('what ammunition is', () => {
    it('knows its own kinds', () => {
        expect(ammunitionKind(quiver('Quiver of Bodkin Arrows'))?.id).toBe('arrow');
        expect(ammunitionKind(quiver('Case of Steel Bolts'))?.id).toBe('bolt');
        expect(ammunitionKind(quiver('Pouch of Lead Shot'))?.id).toBe('shot');
        expect(ammunitionKind(weapon('Longsword'))).toBeNull();
    });

    it('counts every shipped quiver as ammunition', () => {
        AMMUNITION.forEach(one => expect(isAmmunition(one)).toBe(true));
    });

    it('puts all of it in the ammunition slot', () => {
        AMMUNITION.forEach(one => expect(one.slot).toBe('ammunition'));
    });
});

describe('what fits what', () => {
    it('matches arrows to bows and bolts to crossbows', () => {
        expect(fitsWeapon(quiver('Quiver of Bodkin Arrows'), weapon('Longbow'))).toBe(true);
        expect(fitsWeapon(quiver('Case of Steel Bolts'), weapon('Heavy Crossbow'))).toBe(true);
        expect(fitsWeapon(quiver('Pouch of Lead Shot'), weapon('Sling'))).toBe(true);
    });

    /**
     * *Crossbow* contains *bow*, which the first version of the rule did not survive.
     *
     * Ordering the kinds bolts-first does not help: that decides what the **ammunition** is,
     * and this decides what the **weapon** is — two questions asked of two different strings.
     * The arrow rule carries its own exclusion.
     */
    it('does not let arrows improve a crossbow', () => {
        expect(fitsWeapon(quiver('Quiver of Bodkin Arrows'), weapon('Heavy Crossbow')))
            .toBe(false);
        expect(fitsWeapon(quiver('Case of Steel Bolts'), weapon('Longbow'))).toBe(false);
    });

    it('does nothing for a weapon of the wrong sort entirely', () => {
        expect(fitsWeapon(quiver('Quiver of Bodkin Arrows'), weapon('Longsword'))).toBe(false);
        expect(fitsWeapon(quiver('Quiver of Bodkin Arrows'), undefined)).toBe(false);
    });

    /**
     * A compound name is still a bow — `Moonbow`, `Starbow`.
     *
     * These were the catalogue's two melee bows: `reachOf` matched `\bbow\b` and a leading
     * word boundary means a compound name never matches, so both came out at reach 1 where
     * every other bow is 8. The ammunition only found it; the fault was in `Reach.ts`.
     */
    it('fits the bows whose names are one word', () => {
        ['Moonbow', 'Starbow'].forEach(name => {
            expect(isRanged(weapon(name))).toBe(true);
            expect(fitsWeapon(quiver('Quiver of Broadhead Arrows'), weapon(name))).toBe(true);
        });
    });

    /**
     * The question that found all three, asked of the whole catalogue.
     *
     * These are bonuses to **ranged** attacks. A spear used to take throwing knives, and a
     * weapon called `Ballista Bolt` — ammunition filed as a weapon — used to take a case of
     * bolts. Both were the pattern disagreeing with what the game already knew about reach.
     */
    it('never improves a melee weapon, anywhere in the catalogue', () => {
        const melee = AMMUNITION.flatMap(ammo =>
            WEAPONS.filter(one => fitsWeapon(ammo, one) && !isRanged(one))
                .map(one => `${ammo.name} fits ${one.name}`));

        expect(melee).toEqual([]);
    });

    it('still fits a useful number of things, so the check above is not vacuous', () => {
        const pairs = AMMUNITION.flatMap(ammo =>
            WEAPONS.filter(one => fitsWeapon(ammo, one)));

        expect(pairs.length).toBeGreaterThan(50);
    });
});

describe('what the pairing is worth', () => {
    it('reports the damage a fitting quiver adds', () => {
        const effect = ammunitionEffect(quiver('Quiver of Bodkin Arrows'), weapon('Longbow'));
        expect(effect?.damage).toBe(2);
        expect(effect?.reading).toContain('Longbow');
    });

    it('reports an element instead, where that is what the quiver carries', () => {
        const effect = ammunitionEffect(quiver('Quiver of Fire Arrows'), weapon('Longbow'));
        expect(effect?.element).toBe('fire');
        expect(effect?.damage).toBe(0);
    });

    /**
     * `null` rather than a silent zero, and the difference matters to the caller: *these
     * broadheads do nothing for a crossbow* is worth saying out loud, where a zero is
     * indistinguishable from the rules not existing.
     */
    it('says nothing at all when the two do not go together', () => {
        expect(ammunitionEffect(quiver('Quiver of Bodkin Arrows'), weapon('Longsword')))
            .toBeNull();
    });
});
