/**
 * Field Medicine closes what it can once, and the rest wants sleep.
 *
 * Free, instant and repeatable, it replaced resting altogether: the 2026-10-10 playtest took a
 * paladin from 32% to full in ten clicks with the date unchanged, after every fight.
 */

import { mendWith } from '../Attempts';
import { skillUseById, SkillTarget } from '../SkillUses';
import { makeCharacter } from '../../../../test/characterFactory';
import { Character } from '../../../character-builder/types/Character';

const tend = skillUseById('tend')!;

const person = (health: number, extra: Partial<Character> = {}): Character => ({
    ...makeCharacter({ id: 'bram', name: 'Bram' }),
    currentHealth: health,
    maxHealth: 20,
    ...extra
});

const offered = (who: Character) =>
    tend.applies({ kind: 'creature', who } as SkillTarget, { actor: who, from: { x: 0, y: 0 }, friendly: true });

describe('tending', () => {
    it('heals once, and marks them tended', () => {
        const who = person(5);
        expect(offered(who)).toBe(true);

        mendWith(who, { dice: '1d8' });
        expect(who.currentHealth).toBeGreaterThan(5);
        expect(who.tendedSinceRest).toBe(true);
    });

    it('is not offered again for wounds already dressed', () => {
        const who = person(5, { tendedSinceRest: true });
        expect(offered(who)).toBe(false);
    });

    it('heals nothing more if tried anyway, and says why', () => {
        const who = person(5, { tendedSinceRest: true });
        const said = mendWith(who, { dice: '1d8' });
        expect(who.currentHealth).toBe(5);
        expect(said).toMatch(/already dressed; the rest wants sleep/);
    });

    it('still gets somebody up who is down', () => {
        const who = person(0, { tendedSinceRest: true });
        expect(offered(who)).toBe(true);
        mendWith(who, { dice: '1d8' });
        expect(who.currentHealth).toBeGreaterThan(0);
    });

    it('still draws a poison out of somebody already tended', () => {
        const who = person(5, {
            tendedSinceRest: true,
            conditions: [{ id: 'poisoned', name: 'Poisoned', rounds: 3 }]
        });
        expect(offered(who)).toBe(true);
        expect(mendWith(who, { dice: '1d8', eases: ['poisoned'] })).toMatch(/no longer poisoned/);
    });
});
