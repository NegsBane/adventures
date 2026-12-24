/**
 * Test factory for Character objects.
 *
 * Character embeds full Race / Class / Profession / Background / Avatar snapshots, so
 * building one inline in every test is noisy. This produces a valid default that tests
 * override only where it matters to them.
 */

import { Character, CharacterAttributes, calculateHealth, calculateCarryingCapacity } from '../features/character-builder/types/Character';
import { Item, ItemCategory } from '../features/items/types/Item';

export interface CharacterOverrides {
    /** Distinct ids matter wherever two characters interact — handing over an item, say. */
    id?: string;
    name?: string;
    level?: number;
    experience?: number;
    attributes?: Partial<CharacterAttributes>;
    hitDieType?: 4 | 6 | 8 | 10 | 12;
    availableAttributePoints?: number;
    inventoryItems?: Array<{ itemId: string; quantity: number }>;
    equipment?: Record<string, string>;
}

export const makeCharacter = (overrides: CharacterOverrides = {}): Character => {
    const attributes: CharacterAttributes = {
        strength: 10,
        dexterity: 10,
        constitution: 10,
        intuition: 10,
        knowledge: 10,
        charisma: 10,
        ...overrides.attributes
    };

    const character = {
        id: overrides.id ?? 'char_test',
        name: overrides.name ?? 'Test Character',
        controlType: 'user',
        level: overrides.level ?? 1,
        attributes,
        skills: {},
        currentHealth: 0,
        maxHealth: 0,
        race: {
            id: 'human',
            name: 'Human',
            description: '',
            attributeModifiers: {},
            size: 'medium',
            speed: 6
        },
        characterClass: {
            id: 'fighter',
            name: 'Fighter',
            description: '',
            primaryAttribute: 'strength',
            startingEquipment: [],
            hitDieType: overrides.hitDieType ?? 10
        },
        profession: { id: 'p', name: 'Profession', description: '', startingEquipment: [], startingGold: 0 },
        background: { id: 'b', name: 'Background', description: '' },
        avatar: { id: 'a', name: '', imageData: '', category: 'human' },
        equipment: overrides.equipment ?? {},
        inventory: { capacity: 0, items: overrides.inventoryItems ?? [] },
        experience: overrides.experience ?? 0,
        nextLevelExperience: 1000,
        availableAttributePoints: overrides.availableAttributePoints ?? 0,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01')
    } as unknown as Character;

    character.maxHealth = calculateHealth(character);
    character.currentHealth = character.maxHealth;
    character.inventory.capacity = calculateCarryingCapacity(character);
    return character;
};

/** Minimal item, typed as a real Item so it satisfies both weight and combat helpers. */
export const makeItem = (
    id: string,
    weight: number,
    category: ItemCategory = 'General Gear',
    name = `Item ${id}`
): Item => ({ id, name, weight, category });
