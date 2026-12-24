import { migrateCharacterRaceModifiers } from '../RaceModifierMigration';
import { CharacterStorage } from '../CharacterStorage';
import { MONSTER_RACES } from '../../data/MonsterRaces';
import { Character, Race, calculateHealth, calculateCarryingCapacity } from '../../types/Character';

jest.mock('../CharacterStorage', () => ({
    CharacterStorage: {
        initialize: jest.fn().mockResolvedValue(undefined),
        getAllCharacters: jest.fn(),
        saveCharacter: jest.fn().mockResolvedValue(undefined)
    }
}));

const mockedStorage = CharacterStorage as jest.Mocked<typeof CharacterStorage>;

const CANONICAL_GOBLIN = MONSTER_RACES.find(r => r.id === 'goblin')!;

/** The goblin race as it looked while every modifier was inflated by +4. */
const inflatedGoblin = (): Race => ({
    ...CANONICAL_GOBLIN,
    attributeModifiers: {
        strength: (CANONICAL_GOBLIN.attributeModifiers.strength || 0) + 4,
        dexterity: (CANONICAL_GOBLIN.attributeModifiers.dexterity || 0) + 4,
        constitution: (CANONICAL_GOBLIN.attributeModifiers.constitution || 0) + 4,
        intuition: (CANONICAL_GOBLIN.attributeModifiers.intuition || 0) + 4,
        knowledge: (CANONICAL_GOBLIN.attributeModifiers.knowledge || 0) + 4,
        charisma: (CANONICAL_GOBLIN.attributeModifiers.charisma || 0) + 4
    }
});

const buildCharacter = (race: Race, allocatedPoints = 0): Character => {
    const attributes = {
        strength: 1 + (race.attributeModifiers.strength || 0) + allocatedPoints,
        dexterity: 1 + (race.attributeModifiers.dexterity || 0),
        constitution: 1 + (race.attributeModifiers.constitution || 0),
        intuition: 1 + (race.attributeModifiers.intuition || 0),
        knowledge: 1 + (race.attributeModifiers.knowledge || 0),
        charisma: 1 + (race.attributeModifiers.charisma || 0)
    };

    const character = {
        id: 'char_test_1',
        name: 'Goblin Ted',
        controlType: 'monster',
        level: 1,
        attributes,
        skills: {},
        currentHealth: 0,
        maxHealth: 0,
        race,
        characterClass: { id: 'fighter', name: 'Fighter', description: '', primaryAttribute: 'strength', startingEquipment: [], hitDieType: 10 },
        profession: { id: 'p', name: 'P', description: '', startingEquipment: [], startingGold: 0 },
        background: { id: 'b', name: 'B', description: '' },
        avatar: { id: 'a', name: '', imageData: '', category: 'monster' },
        equipment: {},
        inventory: { capacity: 0, items: [] },
        experience: 0,
        nextLevelExperience: 1000,
        createdAt: new Date(),
        updatedAt: new Date()
    } as unknown as Character;

    character.maxHealth = calculateHealth(character);
    character.currentHealth = character.maxHealth;
    character.inventory.capacity = calculateCarryingCapacity(character);
    return character;
};

describe('migrateCharacterRaceModifiers', () => {
    beforeEach(() => {
        mockedStorage.saveCharacter.mockClear();
    });

    it('removes inflated race modifiers from a saved character', async () => {
        const character = buildCharacter(inflatedGoblin());
        // Sanity: the inflated character is +4 on every attribute.
        expect(character.attributes.strength).toBe(1 + (-1) + 4);
        expect(character.attributes.dexterity).toBe(1 + 2 + 4);

        mockedStorage.getAllCharacters.mockResolvedValue([character]);

        const result = await migrateCharacterRaceModifiers({ force: true });

        expect(result.changed).toBe(1);
        expect(result.errors).toEqual([]);
        expect(character.attributes).toEqual({
            strength: 1 + (CANONICAL_GOBLIN.attributeModifiers.strength || 0),
            dexterity: 1 + (CANONICAL_GOBLIN.attributeModifiers.dexterity || 0),
            constitution: 1 + (CANONICAL_GOBLIN.attributeModifiers.constitution || 0),
            intuition: 1 + (CANONICAL_GOBLIN.attributeModifiers.intuition || 0),
            knowledge: 1 + (CANONICAL_GOBLIN.attributeModifiers.knowledge || 0),
            charisma: 1 + (CANONICAL_GOBLIN.attributeModifiers.charisma || 0)
        });
        expect(mockedStorage.saveCharacter).toHaveBeenCalledWith(character);
    });

    it('recalculates derived max health and carrying capacity', async () => {
        const character = buildCharacter(inflatedGoblin());
        const inflatedHealth = character.maxHealth;
        const inflatedCapacity = character.inventory.capacity;

        mockedStorage.getAllCharacters.mockResolvedValue([character]);
        await migrateCharacterRaceModifiers({ force: true });

        // Strength drops by 4, so capacity drops by 4 * 5 lbs.
        expect(character.inventory.capacity).toBe(inflatedCapacity - 20);
        expect(character.maxHealth).toBeLessThan(inflatedHealth);
        expect(character.maxHealth).toBe(calculateHealth(character));
        // Current health must never exceed the new maximum.
        expect(character.currentHealth).toBeLessThanOrEqual(character.maxHealth);
    });

    it('preserves attribute points allocated on level-up', async () => {
        const character = buildCharacter(inflatedGoblin(), 3);
        mockedStorage.getAllCharacters.mockResolvedValue([character]);

        await migrateCharacterRaceModifiers({ force: true });

        // The 3 allocated points survive; only the +4 race inflation is removed.
        expect(character.attributes.strength).toBe(1 + (CANONICAL_GOBLIN.attributeModifiers.strength || 0) + 3);
    });

    it('leaves correctly-created characters untouched', async () => {
        const character = buildCharacter(CANONICAL_GOBLIN);
        const before = { ...character.attributes };

        mockedStorage.getAllCharacters.mockResolvedValue([character]);
        const result = await migrateCharacterRaceModifiers({ force: true });

        expect(result.changed).toBe(0);
        expect(character.attributes).toEqual(before);
        expect(mockedStorage.saveCharacter).not.toHaveBeenCalled();
    });

    it('is idempotent when run a second time', async () => {
        const character = buildCharacter(inflatedGoblin());
        mockedStorage.getAllCharacters.mockResolvedValue([character]);

        await migrateCharacterRaceModifiers({ force: true });
        const afterFirstRun = { ...character.attributes };

        const second = await migrateCharacterRaceModifiers({ force: true });

        expect(second.changed).toBe(0);
        expect(character.attributes).toEqual(afterFirstRun);
    });

    it('skips characters whose race is no longer known', async () => {
        const character = buildCharacter({ ...inflatedGoblin(), id: 'not_a_real_race' });
        const before = { ...character.attributes };

        mockedStorage.getAllCharacters.mockResolvedValue([character]);
        const result = await migrateCharacterRaceModifiers({ force: true });

        expect(result.changed).toBe(0);
        expect(result.unknownRaces).toContain('not_a_real_race');
        expect(character.attributes).toEqual(before);
    });
});
