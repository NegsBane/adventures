import { Item, ItemCategory } from '../features/items/types/Item';

/**
 * Test data factories for creating mock objects
 * Follows the Factory pattern for consistent test data generation
 */

export const createMockItem = (overrides: Partial<Item> = {}): Item => ({
    id: 'test-item-1',
    name: 'Test Item',
    weight: 1.5,
    category: 'Weapon',
    ...overrides,
});

export const createMockItems = (count: number = 3): Item[] => {
    return Array.from({ length: count }, (_, index) =>
        createMockItem({
            id: `test-item-${index + 1}`,
            name: `Test Item ${index + 1}`,
            weight: (index + 1) * 0.5,
        })
    );
};

export const createMockWeapon = (overrides: Partial<Item> = {}): Item =>
    createMockItem({
        category: 'Weapon',
        name: 'Test Sword',
        weight: 2.0,
        ...overrides,
    });

export const createMockArmor = (overrides: Partial<Item> = {}): Item =>
    createMockItem({
        category: 'Armor',
        name: 'Test Shield',
        weight: 3.0,
        ...overrides,
    });

export const createMockFood = (overrides: Partial<Item> = {}): Item =>
    createMockItem({
        category: 'Food',
        name: 'Test Bread',
        weight: 0.1,
        ...overrides,
    });

// Form data factories
export const createValidFormData = () => ({
    name: 'Valid Item Name',
    category: 'Weapon' as ItemCategory,
    weight: 1.5,
});

export const createInvalidFormData = () => ({
    name: '', // Invalid: empty name
    category: 'Weapon' as ItemCategory,
    weight: -1, // Invalid: negative weight
});

// Local storage mock data
export const createMockLocalStorageData = (items: Item[] = createMockItems()) => ({
    items: JSON.stringify(items),
});

// DOM element factories
export const createMockInputEvent = (value: string) => ({
    target: { value },
    preventDefault: jest.fn(),
    stopPropagation: jest.fn(),
});

export const createMockSubmitEvent = () => ({
    preventDefault: jest.fn(),
    stopPropagation: jest.fn(),
});
