/**
 * Tests for ItemIconService
 */

import { ItemIconService } from '../ItemIconService';
import { Item } from '../../types/Item';

describe('ItemIconService', () => {
    beforeEach(() => {
        ItemIconService.clearCache();
    });

    describe('getItemIcon', () => {
        it('should return existing image if item already has one', () => {
            const item: Item = {
                id: '1',
                name: 'Test Item',
                weight: 1,
                category: 'Weapon',
                image: 'data:image/png;base64,test'
            };

            const icon = ItemIconService.getItemIcon(item);
            expect(icon).toBe('data:image/png;base64,test');
        });

        it('should generate weapon icon for weapon items', () => {
            const item: Item = {
                id: '1',
                name: 'Longsword',
                weight: 3,
                category: 'Weapon'
            };

            const icon = ItemIconService.getItemIcon(item);
            expect(icon).toBeTruthy();
            expect(icon).toMatch(/^data:image\/svg\+xml;base64,/);
        });

        it('should generate armor icon for armor items', () => {
            const item: Item = {
                id: '1',
                name: 'Chainmail',
                weight: 25,
                category: 'Armor'
            };

            const icon = ItemIconService.getItemIcon(item);
            expect(icon).toBeTruthy();
            expect(icon).toMatch(/^data:image\/svg\+xml;base64,/);
        });

        it('should generate category icon for other items', () => {
            const item: Item = {
                id: '1',
                name: 'Healing Potion',
                weight: 0.5,
                category: 'Food'
            };

            const icon = ItemIconService.getItemIcon(item);
            expect(icon).toBeTruthy();
            expect(icon).toMatch(/^data:image\/svg\+xml;base64,/);
        });

        it('should generate different icons for different armor types', () => {
            const shield: Item = { id: '1', name: 'Buckler', weight: 3, category: 'Armor' };
            const helmet: Item = { id: '2', name: 'Great Helm', weight: 10, category: 'Armor' };
            const bodyArmor: Item = { id: '3', name: 'Chainmail', weight: 25, category: 'Armor' };

            const shieldIcon = ItemIconService.getItemIcon(shield);
            const helmetIcon = ItemIconService.getItemIcon(helmet);
            const bodyArmorIcon = ItemIconService.getItemIcon(bodyArmor);

            expect(shieldIcon).not.toBe(helmetIcon);
            expect(helmetIcon).not.toBe(bodyArmorIcon);
            expect(shieldIcon).not.toBe(bodyArmorIcon);
        });
    });

    describe('updateItemWithIcon', () => {
        it('should add icon to item without image', () => {
            const item: Item = {
                id: '1',
                name: 'Longsword',
                weight: 3,
                category: 'Weapon'
            };

            const updatedItem = ItemIconService.updateItemWithIcon(item);
            expect(updatedItem.image).toBeTruthy();
            expect(updatedItem.image).toMatch(/^data:image\/svg\+xml;base64,/);
        });

        it('should preserve existing image', () => {
            const item: Item = {
                id: '1',
                name: 'Test Item',
                weight: 1,
                category: 'Weapon',
                image: 'data:image/png;base64,test'
            };

            const updatedItem = ItemIconService.updateItemWithIcon(item);
            expect(updatedItem.image).toBe('data:image/png;base64,test');
        });
    });

    describe('updateItemsWithIcons', () => {
        it('should update multiple items with icons', () => {
            const items: Item[] = [
                { id: '1', name: 'Longsword', weight: 3, category: 'Weapon' },
                { id: '2', name: 'Chainmail', weight: 25, category: 'Armor' },
                { id: '3', name: 'Healing Potion', weight: 0.5, category: 'Food' }
            ];

            const updatedItems = ItemIconService.updateItemsWithIcons(items);

            expect(updatedItems).toHaveLength(3);
            updatedItems.forEach(item => {
                expect(item.image).toBeTruthy();
                expect(item.image).toMatch(/^data:image\/svg\+xml;base64,/);
            });
        });
    });

    describe('caching', () => {
        it('should cache generated icons', () => {
            const item: Item = {
                id: '1',
                name: 'Longsword',
                weight: 3,
                category: 'Weapon'
            };

            // First call
            const icon1 = ItemIconService.getItemIcon(item);
            const stats1 = ItemIconService.getCacheStats();

            // Second call should use cached version
            const icon2 = ItemIconService.getItemIcon(item);
            const stats2 = ItemIconService.getCacheStats();

            expect(icon1).toBe(icon2);
            expect(stats1.size).toBe(stats2.size); // Cache size shouldn't change
        });

        it('should track cache statistics', () => {
            const weapon: Item = { id: '1', name: 'Longsword', weight: 3, category: 'Weapon' };
            const armor: Item = { id: '2', name: 'Chainmail', weight: 25, category: 'Armor' };

            ItemIconService.getItemIcon(weapon);
            ItemIconService.getItemIcon(armor);

            const stats = ItemIconService.getCacheStats();
            expect(stats.size).toBe(2);
            expect(stats.weaponIcons).toBe(1);
            expect(stats.armorIcons).toBe(1);
        });

        it('should clear cache', () => {
            const item: Item = { id: '1', name: 'Longsword', weight: 3, category: 'Weapon' };

            ItemIconService.getItemIcon(item);
            expect(ItemIconService.getCacheStats().size).toBeGreaterThan(0);

            ItemIconService.clearCache();
            expect(ItemIconService.getCacheStats().size).toBe(0);
        });
    });
});
