/**
 * Spell power: the same spell, cast harder — and raised on levelling instead of learning.
 */

import {
    MAX_POWER, POWER_RESIST_STEP, canEmpower, empower, growDice, powerOf, raiseSpell,
    refusalToRaise, castableSpellsFor, nameAtPower
} from '../utils/Power';
import { offerFor, hasOffer, raisableFor, raiseOffered, learnOffered } from '../utils/Advancement';
import { spellById } from '../data/Spellbook';
import { castSpell } from '../utils/Casting';
import { Spell } from '../types/Spell';
import { makeCharacter } from '../../../test/characterFactory';
import { Character } from '../../character-builder/types/Character';

const spell = (id: string): Spell => {
    const found = spellById(id);
    if (!found) throw new Error(`no spell ${id}`);
    return found;
};

const wizard = (overrides: Partial<Character> = {}): Character => ({
    ...makeCharacter({ id: 'w', name: 'Wren', level: 3, attributes: { knowledge: 14, intuition: 12 } }),
    knownSpells: ['flame_dart', 'guiding_light'],
    ...overrides
});

describe('growDice', () => {
    it('adds +1 at odd levels and a die at even ones', () => {
        expect(growDice('1d6', 0)).toBe('1d6');
        expect(growDice('1d6', 1)).toBe('1d6+1');
        expect(growDice('1d6', 2)).toBe('2d6');
        expect(growDice('1d6', 3)).toBe('2d6+1');
        expect(growDice('1d6', 5)).toBe('3d6+1');
        expect(growDice('1d4+1', 1)).toBe('1d4+2');
    });

    it('leaves dice it cannot read as written', () => {
        expect(growDice('1d8+1d6', 3)).toBe('1d8+1d6');
    });
});

describe('empower', () => {
    it('grows damage, and a condition by a round a level', () => {
        const bolt = empower(spell('flame_dart'), 2);
        const damage = bolt.payloads.find(p => p.kind === 'damage');
        const burning = bolt.payloads.find(p => p.kind === 'condition');

        expect(damage && damage.kind === 'damage' && damage.dice).toBe('2d4+1');
        expect(burning && burning.kind === 'condition' && burning.rounds).toBe(4);
        expect(bolt.power).toBe(2);
    });

    it('grows healing', () => {
        const cure = empower(spell('mending_touch'), 1);
        expect(cure.payloads[0].kind === 'healing' && cure.payloads[0].dice).toBe('1d8+1');
    });

    it('does not touch the spell it was given', () => {
        const bolt = spell('flame_dart');
        empower(bolt, 3);
        expect(bolt.power).toBeUndefined();
        expect(bolt.payloads[0].kind === 'damage' && bolt.payloads[0].dice).toBe('1d4+1');
    });

    it('stops at the maximum', () => {
        expect(empower(spell('flame_dart'), 9).power).toBe(MAX_POWER);
    });

    it('leaves a spell that cannot grow exactly as it was', () => {
        const light = spell('guiding_light');
        expect(canEmpower(light)).toBe(false);
        expect(empower(light, 3)).toBe(light);
    });

    it('respects an author who says a spell does not grow', () => {
        expect(canEmpower({ ...spell('flame_dart'), empowers: false })).toBe(false);
    });

    it('is harder to resist — the caster’s side of the check is higher by a step a level', () => {
        const caster = wizard();
        const target = makeCharacter({ id: 't', name: 'Target' });
        const checks: number[] = [];

        [0, 3].forEach(level => {
            castSpell({
                caster: { ...caster, focus: 99 },
                spell: empower(spell('flame_dart'), level),
                targets: [{ character: { ...target, currentHealth: 99, maxHealth: 99 }, friendly: false }],
                items: [],
                rollFn: () => 1,
                checkRollFn: () => 50
            }).outcomes.slice(0, 1).forEach(outcome => {
                const total = outcome.check?.checkerSkillInfo?.situationalBonus;
                if (total !== undefined) checks.push(total);
            });
        });

        expect(checks).toHaveLength(2);
        expect(checks).toEqual([0, 3 * POWER_RESIST_STEP]);
    });
});

describe('a character’s power', () => {
    it('is 0 until raised, and rises a level at a time', () => {
        const before = wizard();
        const after = raiseSpell(raiseSpell(before, 'flame_dart'), 'flame_dart');

        expect(powerOf(before, 'flame_dart')).toBe(0);
        expect(powerOf(after, 'flame_dart')).toBe(2);
        expect(before.spellPower).toBeUndefined();
    });

    it('is what the character casts', () => {
        const raised = { ...wizard(), spellPower: { flame_dart: 1 } };
        const bolt = castableSpellsFor(raised).find(one => one.id === 'flame_dart')!;

        expect(bolt.power).toBe(1);
        expect(nameAtPower(bolt)).toBe('Flame Dart (power 1)');
    });

    it('refuses past the maximum, and for a spell that cannot grow', () => {
        const full = { ...wizard(), spellPower: { flame_dart: MAX_POWER } };
        expect(refusalToRaise(full, spell('flame_dart'))).toMatch(/full power/);
        expect(refusalToRaise(full, spell('guiding_light'))).toMatch(/does not grow/);
    });
});

describe('a level’s choice', () => {
    it('offers the known spells that can grow beside the new ones', () => {
        const levelled = wizard();
        levelled.spellOffer = offerFor(levelled, 3);

        expect(hasOffer(levelled)).toBe(true);
        expect(raisableFor(levelled).map(one => one.id)).toEqual(['flame_dart']);
    });

    it('spends the level on a raise, and then there is no new spell as well', () => {
        const levelled = wizard();
        levelled.spellOffer = offerFor(levelled, 3);
        const offered = levelled.spellOffer?.spellIds[0];

        expect(raiseOffered(levelled, 'flame_dart').ok).toBe(true);
        expect(powerOf(levelled, 'flame_dart')).toBe(1);
        expect(levelled.spellOffer).toBeUndefined();
        if (offered) expect(learnOffered(levelled, offered).ok).toBe(false);
    });

    it('still stands when there is nothing new to learn but something to raise', () => {
        const levelled = wizard({ level: 1, attributes: { ...wizard().attributes, knowledge: 1, intuition: 1 } });
        const offer = offerFor(levelled, 1);
        levelled.spellOffer = offer;

        expect(offer).toBeDefined();
        expect(hasOffer(levelled)).toBe(true);
    });

    it('offers nothing to somebody who casts nothing', () => {
        const fighter = { ...makeCharacter({ id: 'f', name: 'Bram' }), knownSpells: [] as string[] };
        expect(offerFor({ ...fighter, controlType: 'monster' }, 2)).toBeUndefined();
    });
});
