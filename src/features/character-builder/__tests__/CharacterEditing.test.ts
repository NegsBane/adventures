/**
 * §7.10 Character editing — a free respec, and renaming.
 */

import {
    ATTRIBUTE_KEYS,
    attributeFloor,
    spentPoints,
    respecPool,
    applyRespec,
    applyIdentity
} from '../utils/CharacterEditing';
import { CharacterStorage } from '../utils/CharacterStorage';
import { EXPERIENCE_SYSTEM } from '../utils/ExperienceSystem';
import { RACES } from '../data/Races';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';
import { Character, CharacterAttributes } from '../types/Character';

const fresh = (raceId = 'human'): Character =>
    CharacterStorage.createBaseCharacter(
        'Aldric', 'user', raceId, CLASSES[0].id, PROFESSIONS[0].id, BACKGROUNDS[0].id, ''
    );

const withPoints = (character: Character, spend: Partial<CharacterAttributes>, banked = 0) => {
    const edited: Character = {
        ...character,
        attributes: { ...character.attributes },
        availableAttributePoints: banked
    };
    Object.entries(spend).forEach(([key, points]) => {
        edited.attributes[key as keyof CharacterAttributes] += points ?? 0;
    });
    return edited;
};

describe('attributeFloor', () => {
    /**
     * The floor is *reconstructed* from race and background rather than stored, so this is
     * the test that matters: if creation and reconstruction ever disagree, a respec would
     * quietly hand out or destroy points.
     */
    it('matches what creation actually produced, for every race', () => {
        RACES.forEach(race => {
            const character = fresh(race.id);
            expect(attributeFloor(character)).toEqual(character.attributes);
        });
    });

    it('leaves a fresh character with nothing to reclaim', () => {
        RACES.forEach(race => {
            expect(spentPoints(fresh(race.id))).toBe(0);
        });
    });

    it('reflects the racial modifiers', () => {
        const human = attributeFloor(fresh('human'));
        const elf = attributeFloor(fresh('elf'));
        expect(human).not.toEqual(elf);
    });
});

describe('the respec pool', () => {
    it('counts points already spent', () => {
        const character = withPoints(fresh(), { strength: 3 });
        expect(spentPoints(character)).toBe(3);
        expect(respecPool(character)).toBe(3);
    });

    it('includes points banked from levelling', () => {
        const character = withPoints(fresh(), { strength: 2 }, 4);
        expect(respecPool(character)).toBe(6);
    });

    /** A character below their own floor should read as nothing to reclaim, not as debt. */
    it('never goes negative on a character below its own floor', () => {
        const character = fresh();
        character.attributes.strength = 0;
        expect(spentPoints(character)).toBeGreaterThanOrEqual(0);
        expect(respecPool(character)).toBeGreaterThanOrEqual(0);
    });
});

describe('applyRespec', () => {
    it('moves points from one attribute to another', () => {
        const character = withPoints(fresh(), { strength: 4 });
        const floor = attributeFloor(character);

        const result = applyRespec(character, {
            ...floor,
            knowledge: floor.knowledge + 4
        });

        expect(result.success).toBe(true);
        expect(result.character!.attributes.knowledge).toBe(floor.knowledge + 4);
        expect(result.character!.attributes.strength).toBe(floor.strength);
    });

    /** The vision's avoid-list names "skill respec costs" outright. */
    it('costs nothing', () => {
        const character = withPoints(fresh(), { strength: 4 });
        const floor = attributeFloor(character);

        const result = applyRespec(character, { ...floor, dexterity: floor.dexterity + 4 });

        expect(result.character!.availableAttributePoints).toBe(0);
        expect(respecPool(result.character!)).toBe(respecPool(character));
    });

    it('banks anything left unassigned rather than losing it', () => {
        const character = withPoints(fresh(), { strength: 4 });
        const floor = attributeFloor(character);

        const result = applyRespec(character, { ...floor, strength: floor.strength + 1 });

        expect(result.success).toBe(true);
        expect(result.character!.availableAttributePoints).toBe(3);
    });

    it('refuses to spend more than the pool holds', () => {
        const character = withPoints(fresh(), { strength: 2 });
        const floor = attributeFloor(character);

        // Over the pool of 2 but well under the attribute cap, so this exercises the pool
        // check rather than the ceiling — +99 would have been refused for the wrong reason.
        const result = applyRespec(character, { ...floor, strength: floor.strength + 5 });
        expect(result.success).toBe(false);
        expect(result.message).toMatch(/available/i);
    });

    /** Race and background are history, not build — they cannot be redistributed. */
    it('refuses to take an attribute below its racial floor', () => {
        const character = withPoints(fresh(), { strength: 3 });
        const floor = attributeFloor(character);

        const result = applyRespec(character, { ...floor, strength: floor.strength - 1 });
        expect(result.success).toBe(false);
        expect(result.message).toMatch(/who they are/i);
    });

    it('refuses to exceed the attribute maximum', () => {
        const character = withPoints(fresh(), {}, 500);
        const floor = attributeFloor(character);

        const result = applyRespec(character, {
            ...floor,
            strength: EXPERIENCE_SYSTEM.MAX_ATTRIBUTE + 1
        });
        expect(result.success).toBe(false);
        expect(result.message).toMatch(/exceed/i);
    });

    it('refuses fractional values', () => {
        const character = withPoints(fresh(), {}, 4);
        const floor = attributeFloor(character);

        const result = applyRespec(character, { ...floor, strength: floor.strength + 1.5 });
        expect(result.success).toBe(false);
    });

    it('never mutates the character it was given', () => {
        const character = withPoints(fresh(), { strength: 4 });
        const before = { ...character.attributes };
        const floor = attributeFloor(character);

        applyRespec(character, { ...floor, charisma: floor.charisma + 4 });

        expect(character.attributes).toEqual(before);
    });

    it('recalculates health when constitution moves', () => {
        const character = withPoints(fresh(), { strength: 6 });
        const floor = attributeFloor(character);

        const result = applyRespec(character, {
            ...floor,
            constitution: floor.constitution + 6
        });

        expect(result.character!.maxHealth).toBeGreaterThan(character.maxHealth);
    });

    /**
     * Coming out of an edit fully healed would make the editor a healing item; coming out
     * at the old absolute would be a silent nerf. The ratio is what is preserved.
     */
    it('keeps a wounded character wounded, proportionally', () => {
        const character = withPoints(fresh(), { strength: 6 });
        character.currentHealth = Math.floor(character.maxHealth / 2);
        const floor = attributeFloor(character);

        const result = applyRespec(character, {
            ...floor,
            constitution: floor.constitution + 6
        });

        const ratio = result.character!.currentHealth / result.character!.maxHealth;
        expect(ratio).toBeGreaterThan(0.4);
        expect(ratio).toBeLessThan(0.6);
    });

    it('never revives a downed character', () => {
        const character = withPoints(fresh(), { strength: 4 });
        character.currentHealth = 0;
        const floor = attributeFloor(character);

        const result = applyRespec(character, {
            ...floor,
            constitution: floor.constitution + 4
        });

        expect(result.character!.currentHealth).toBe(0);
    });

    it('recalculates carrying capacity when strength moves', () => {
        const character = withPoints(fresh(), {}, 8);
        const floor = attributeFloor(character);

        const result = applyRespec(character, { ...floor, strength: floor.strength + 8 });

        expect(result.character!.inventory.capacity)
            .toBeGreaterThan(character.inventory.capacity);
    });

    it('leaves race, class and background alone', () => {
        const character = withPoints(fresh(), { strength: 3 });
        const floor = attributeFloor(character);

        const result = applyRespec(character, { ...floor, knowledge: floor.knowledge + 3 });

        expect(result.character!.race).toEqual(character.race);
        expect(result.character!.characterClass).toEqual(character.characterClass);
        expect(result.character!.background).toEqual(character.background);
    });

    it('can be done repeatedly with no drift in the pool', () => {
        let character = withPoints(fresh(), { strength: 5 });
        const pool = respecPool(character);
        const floor = attributeFloor(character);

        for (const key of ATTRIBUTE_KEYS) {
            const result = applyRespec(character, { ...floor, [key]: floor[key] + 5 });
            expect(result.success).toBe(true);
            character = result.character!;
            expect(respecPool(character)).toBe(pool);
        }
    });
});

describe('applyIdentity', () => {
    it('renames', () => {
        expect(applyIdentity(fresh(), { name: 'Bryn' }).name).toBe('Bryn');
    });

    it('trims a name', () => {
        expect(applyIdentity(fresh(), { name: '  Bryn  ' }).name).toBe('Bryn');
    });

    /** A nameless character cannot be told apart in any list. */
    it('refuses an empty name and keeps the old one', () => {
        const character = fresh();
        expect(applyIdentity(character, { name: '   ' }).name).toBe(character.name);
        expect(applyIdentity(character, { name: '' }).name).toBe(character.name);
    });

    it('changes the portrait', () => {
        expect(applyIdentity(fresh(), { avatarId: 'human_mage' }).avatar.id).toBe('human_mage');
    });

    it('leaves the portrait alone when none is given', () => {
        const character = fresh();
        expect(applyIdentity(character, { name: 'Bryn' }).avatar).toEqual(character.avatar);
    });

    it('does not mutate the character it was given', () => {
        const character = fresh();
        applyIdentity(character, { name: 'Bryn' });
        expect(character.name).toBe('Aldric');
    });
});
