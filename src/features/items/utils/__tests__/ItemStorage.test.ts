import { ItemStorage, DEFAULT_ITEMS } from '../ItemStorage';
import { createMockItems } from '../../../../test/factories';

// Mock localStorage
const mockLocalStorage = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
    value: mockLocalStorage,
    writable: true,
});


describe('ItemStorage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('loadItems', () => {
        it('should return default items when localStorage is empty', () => {
            mockLocalStorage.getItem.mockReturnValue(null);

            const result = ItemStorage.loadItems();

            expect(result).toEqual(DEFAULT_ITEMS);
            expect(mockLocalStorage.getItem).toHaveBeenCalledWith('adventures_items');
        });

        it('should return parsed items from localStorage', () => {
            const mockItems = createMockItems(2);
            mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockItems));

            const result = ItemStorage.loadItems();

            expect(result).toEqual(mockItems);
            expect(mockLocalStorage.getItem).toHaveBeenCalledWith('adventures_items');
        });
    });

    describe('saveItems', () => {
        it('should save items to localStorage', () => {
            const mockItems = createMockItems(3);

            ItemStorage.saveItems(mockItems);

            expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
                'adventures_items',
                JSON.stringify(mockItems)
            );
        });
    });

    describe('addItem', () => {
        it('should add new item and return the new item', () => {
            const existingItems = createMockItems(2);
            const newItemData = { name: 'New Item', weight: 1.5, category: 'Weapon' as const };

            mockLocalStorage.getItem.mockReturnValue(JSON.stringify(existingItems));

            const result = ItemStorage.addItem(newItemData);

            expect(result).toMatchObject(newItemData);
            expect(result.id).toBeDefined();
            expect(typeof result.id).toBe('string');
        });
    });
});
