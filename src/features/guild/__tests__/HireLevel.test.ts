/**
 * Somebody hired at level 5 is a level-5 character.
 *
 * Reported: *"Hired a level 5 gnome sorcerer. They seem to only have level 1 stats and possibly
 * spells."* The hire was made at level 1 and then labelled with the level. Companions met on the
 * road were made the same way.
 */

import { generateHire } from '../utils/HireGeneration';
import { createCompanion } from '../../game-map/utils/Spawning';
import { createRng } from '../../../shared/utils/Rng';
import { spellsFor } from '../../magic/data/Spellbook';
import { calculateTotalExperienceRequired, relevelled } from '../../character-builder/utils/ExperienceSystem';

/* The same stream at two levels gives the same person — the draws all come before levelling. */
const atLevels = (seed: string) => ({
    one: generateHire(createRng(seed), 1).character,
    five: generateHire(createRng(seed), 5).character
});

it('has the health, attributes and experience of the level it is hired at', () => {
    for (let at = 0; at < 20; at++) {
        const { one, five } = atLevels(`hire-${at}`);
        const primary = five.characterClass.primaryAttribute;

        expect(five.level).toBe(5);
        expect(five.characterClass.id).toBe(one.characterClass.id);
        expect(five.maxHealth).toBeGreaterThan(one.maxHealth);
        expect(five.currentHealth).toBe(five.maxHealth);
        expect(five.attributes[primary]).toBe(one.attributes[primary] + 4);
        expect(five.availableAttributePoints ?? 0).toBe(0);
        expect(five.experience).toBe(calculateTotalExperienceRequired(5));
    }
});

it('knows more than the spells a caster starts with', () => {
    let casters = 0;
    for (let at = 0; at < 40; at++) {
        const { one, five } = atLevels(`caster-${at}`);
        if (spellsFor(one).length === 0) continue;
        casters++;
        const grew = spellsFor(five).length > spellsFor(one).length
            || Object.values(five.spellPower ?? {}).some(power => (power ?? 0) > 0);
        expect(grew).toBe(true);
        expect(five.spellOffer).toBeUndefined();
    }
    expect(casters).toBeGreaterThan(0);
});

it('levels a companion met on the road too', () => {
    const one = createCompanion(createRng('road'), 1);
    const four = createCompanion(createRng('road'), 4);

    expect(four.level).toBe(4);
    expect(four.maxHealth).toBeGreaterThan(one.maxHealth);
});

/* A save made before this: the member is labelled level 5 with nothing behind it. */
it('repairs a member already labelled with a level they never had', () => {
    const labelled = { ...generateHire(createRng('old-save'), 1).character, level: 5 };
    const fixed = relevelled(labelled)!;

    expect(fixed).not.toBeNull();
    expect(fixed.level).toBe(5);
    expect(fixed.experience).toBe(calculateTotalExperienceRequired(5));
    expect(fixed.maxHealth).toBeGreaterThan(labelled.maxHealth);

    /* And somebody levelled properly is left alone. */
    expect(relevelled(fixed)).toBeNull();
    expect(relevelled(generateHire(createRng('new'), 5).character)).toBeNull();
});
