/**
 * The forecast says what the rules will do — so it is checked against the rules doing it.
 */

import { chanceToBeat, forecastBlow, forecastSpell, describeForecast } from '../Forecast';
import { resolveAttack } from '../Combat';
import { castSpell } from '../../../magic/utils/Casting';
import { spellById } from '../../../magic/data/Spellbook';
import { Character } from '../../../character-builder/types/Character';
import { Item } from '../../../items/types/Item';
import { makeCharacter } from '../../../../test/characterFactory';

const sword: Item = { id: 'sword', name: 'Longsword', weight: 8, category: 'Weapon', damage: '1d8' };
const mail: Item = { id: 'mail', name: 'Chainmail', weight: 25, category: 'Armor', armorValue: 5 };
const ITEMS = [sword, mail];

/** A seeded generator, so the comparison with real swings is the same every run. */
const seeded = (start: number) => {
    let seed = start;
    return () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
};

const fighter = () => makeCharacter({ id: 'a', name: 'Aldric', equipment: { main_hand: 'sword' } });
const goblin = (): Character => {
    const one = makeCharacter({ id: 'g', name: 'Goblin', equipment: { chest: 'mail' } });
    one.currentHealth = 40;
    one.maxHealth = 40;
    return one;
};

describe('chanceToBeat', () => {
    it('counts the ways two d100s can fall, ties to the defender', () => {
        expect(chanceToBeat(0)).toBeCloseTo(0.495, 5);
        expect(chanceToBeat(99)).toBe(0);
        expect(chanceToBeat(-100)).toBe(1);
        expect(chanceToBeat(-99)).toBeCloseTo(0.9999, 5);
    });
});

describe('forecastBlow', () => {
    it('gives the chance real swings land at, and a range they stay inside', () => {
        const forecast = forecastBlow({ attacker: fighter(), defender: goblin(), items: ITEMS });

        const rng = seeded(11);
        const spy = jest.spyOn(Math, 'random').mockImplementation(rng);
        let hits = 0;
        let dealt = 0;
        const RUNS = 4000;
        for (let swing = 0; swing < RUNS; swing++) {
            const result = resolveAttack({
                attacker: fighter(), defender: goblin(), items: ITEMS, rollFn: rng, checkRollFn: rng
            });
            if (result.hit) {
                hits += 1;
                dealt += result.damage;
                expect(result.damage).toBeGreaterThanOrEqual(forecast.min);
                expect(result.damage).toBeLessThanOrEqual(forecast.max);
            }
        }
        spy.mockRestore();

        expect(Math.abs(100 * hits / RUNS - forecast.chance)).toBeLessThan(3);
        expect(Math.abs(dealt / hits - forecast.typical)).toBeLessThanOrEqual(1.5);
        expect(forecast.min).toBeLessThanOrEqual(forecast.typical);
        expect(forecast.typical).toBeLessThanOrEqual(forecast.max);
        expect(forecast.chance).toBeGreaterThan(5);
        expect(forecast.chance).toBeLessThan(95);
    });

    it('changes nobody: the swing it imagines is struck on copies', () => {
        const attacker = fighter();
        const defender = goblin();
        const before = JSON.stringify([attacker, defender]);
        forecastBlow({ attacker, defender, items: ITEMS });
        expect(JSON.stringify([attacker, defender])).toBe(before);
    });

    it('says when a landing would finish them', () => {
        const defender = goblin();
        defender.currentHealth = 1;
        expect(forecastBlow({ attacker: fighter(), defender, items: ITEMS }).finishes).toBe('surely');
    });

    it('reads as a line', () => {
        expect(describeForecast({ chance: 62, min: 3, max: 9, typical: 5, kind: 'damage', finishes: 'maybe' }))
            .toBe('62% to hit · 3–9 damage, usually 5 · could finish it');
    });
});

describe('forecastSpell', () => {
    const caster = () => {
        const one = makeCharacter({ id: 'm', name: 'Mira', attributes: { knowledge: 14 } });
        one.focus = 20;
        return one;
    };

    it('gives the chance a bolt lands at, and its damage range', () => {
        const spell = spellById('flame_dart')!;
        const forecast = forecastSpell({
            caster: caster(), spell, target: { character: goblin(), friendly: false }, items: ITEMS
        })!;
        expect(forecast.kind).toBe('damage');

        const rng = seeded(5);
        const spy = jest.spyOn(Math, 'random').mockImplementation(rng);
        let landed = 0;
        const RUNS = 3000;
        for (let cast = 0; cast < RUNS; cast++) {
            const target = goblin();
            const result = castSpell({
                caster: caster(), spell, targets: [{ character: target, friendly: false }],
                items: ITEMS, rollFn: rng, checkRollFn: rng
            });
            const outcome = result.outcomes.find(one => one.damage > 0 || one.saved);
            if (outcome && !outcome.saved) {
                landed += 1;
                expect(outcome.damage).toBeGreaterThanOrEqual(forecast.min);
                expect(outcome.damage).toBeLessThanOrEqual(forecast.max);
            }
        }
        spy.mockRestore();

        expect(Math.abs(100 * landed / RUNS - forecast.chance)).toBeLessThan(3);
        expect(forecast.chance).toBeGreaterThan(5);
        expect(forecast.max).toBeGreaterThan(0);
    });

    it('forecasts healing as healing, and certain', () => {
        const patient = goblin();
        patient.currentHealth = 5;
        const forecast = forecastSpell({
            caster: caster(), spell: spellById('mending_touch')!,
            target: { character: patient, friendly: true }, items: ITEMS
        });
        expect(forecast).toMatchObject({ kind: 'heal', chance: 100 });
        expect(patient.currentHealth).toBe(5);
    });
});
