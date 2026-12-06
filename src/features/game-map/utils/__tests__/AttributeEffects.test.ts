/**
 * What each attribute does, as the character sheet's hover tips say it.
 *
 * Asked for 2026-12-06: a player with a point to spend could not tell which attribute raises
 * focus. The part worth guarding is "one more point" — focus and health move only on every
 * second point, and the tip must say when a point would buy nothing, and why.
 */

import { attributeRules, baseJobsOf, nextPointGains, skillsOf } from '../AttributeEffects';
import { makeCharacter } from '../../../../test/characterFactory';
import { Character } from '../../../character-builder/types/Character';
import { maxFocusOf } from '../../../magic/utils/Casting';

const withAttributes = (attributes: Partial<Character['attributes']>, level = 2): Character => {
    const base = makeCharacter({ id: 'val', name: 'Valhanna', level });
    return {
        ...base,
        attributes: { strength: 1, dexterity: 1, constitution: 1, intuition: 1, knowledge: 1, charisma: 1, ...attributes }
    };
};

describe('which attribute raises focus', () => {
    it('says Knowledge and Intuition set it, and the others do not mention it', () => {
        expect(attributeRules('knowledge').join(' ')).toMatch(/Focus/);
        expect(attributeRules('intuition').join(' ')).toMatch(/Focus/);
        (['strength', 'dexterity', 'constitution', 'charisma'] as const)
            .forEach(one => expect(attributeRules(one).join(' ')).not.toMatch(/Focus/));
    });

    it('says the point raises focus when it does, with the numbers the game uses', () => {
        const val = withAttributes({ knowledge: 1, intuition: 1 });
        const now = maxFocusOf(val);
        expect(nextPointGains(val, 'knowledge')).toContain(`Focus ${now} → ${now + 1}.`);
        expect(nextPointGains(val, 'intuition')).toContain(`Focus ${now} → ${now + 1}.`);
    });

    it('says when one point would not, and that the next would', () => {
        const val = withAttributes({ knowledge: 2, intuition: 1 });
        expect(nextPointGains(val, 'knowledge')[0]).toMatch(/^Focus stays \d+: it rises on every second point/);
    });

    it('says when the other one is higher, so this one does not count', () => {
        const val = withAttributes({ knowledge: 1, intuition: 4 });
        expect(nextPointGains(val, 'knowledge')[0]).toMatch(/Intuition is higher/);
    });
});

describe('what a point does elsewhere', () => {
    it('raises maximum health on every second point of Constitution, and says which', () => {
        const gains = (constitution: number) => nextPointGains(withAttributes({ constitution }), 'constitution')[0];
        const lines = [1, 2, 3, 4].map(gains);
        expect(lines.filter(line => line === '+1 maximum health.')).toHaveLength(2);
        expect(lines.filter(line => /does not change/.test(line))).toHaveLength(2);
    });

    it('adds 5 lb of carrying for a point of Strength', () => {
        expect(nextPointGains(withAttributes({ strength: 2 }), 'strength')[0]).toBe('+5 lb carrying capacity.');
    });

    it('names initiative, dodging and ranged attacks for Dexterity', () => {
        expect(nextPointGains(withAttributes({}), 'dexterity')).toEqual(['+1 to initiative, dodging and ranged attacks.']);
    });

    it('shows no code names to a player', () => {
        (['strength', 'dexterity', 'constitution', 'intuition', 'knowledge', 'charisma'] as const)
            .forEach(one => attributeRules(one).forEach(rule => expect(rule).not.toMatch(/`/)));
    });
});

describe('skills and base jobs', () => {
    it('lists the skills each attribute carries, from the skills table', () => {
        expect(skillsOf('dexterity')).toEqual(expect.arrayContaining(['Dodge', 'Ranged Weapons', 'Stealth']));
        expect(skillsOf('knowledge')).toEqual(expect.arrayContaining(['Arcana', 'Religion']));
        expect(skillsOf('constitution')).toEqual([]);
    });

    it('lists the base jobs it suits, from the roles table', () => {
        expect(baseJobsOf('charisma')).toContain('Innkeeper');
        expect(baseJobsOf('strength')).toContain('Builder');
    });
});
