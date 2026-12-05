/**
 * Storage Performance Comparison Tool
 * Demonstrates the benefits of IndexedDB vs localStorage
 */

import { ItemStorage } from './ItemStorage';
import { EnhancedItemStorage } from './EnhancedItemStorage';
import { Item } from '../types/Item';

export interface PerformanceResult {
    operation: string;
    storageType: 'localStorage' | 'IndexedDB';
    executionTime: number;
    itemCount: number;
    success: boolean;
    error?: string;
}

export class StoragePerformanceComparison {

    /**
     * Generate test items for performance testing
     */
    private static generateTestItems(count: number): Omit<Item, 'id'>[] {
        const categories = ['Weapon', 'Armor', 'Food'] as const;
        const weaponNames = ['Sword', 'Axe', 'Bow', 'Dagger', 'Mace', 'Spear'];
        const armorNames = ['Helmet', 'Chestplate', 'Boots', 'Gloves', 'Shield'];
        const foodNames = ['Bread', 'Potion', 'Apple', 'Cheese', 'Meat'];

        const items: Omit<Item, 'id'>[] = [];

        for (let i = 0; i < count; i++) {
            const category = categories[i % categories.length];
            let name: string;

            switch (category) {
                case 'Weapon':
                    name = weaponNames[i % weaponNames.length] + ` ${Math.floor(i / weaponNames.length) + 1}`;
                    break;
                case 'Armor':
                    name = armorNames[i % armorNames.length] + ` ${Math.floor(i / armorNames.length) + 1}`;
                    break;
                case 'Food':
                    name = foodNames[i % foodNames.length] + ` ${Math.floor(i / foodNames.length) + 1}`;
                    break;
            }

            items.push({
                name,
                weight: Math.random() * 20 + 0.5,
                category
            });
        }

        return items;
    }

    /**
     * Test localStorage performance
     */
    static async testLocalStoragePerformance(itemCount: number): Promise<PerformanceResult[]> {
        const results: PerformanceResult[] = [];

        try {
            // Test loading
            const loadStart = performance.now();
            const existingItems = ItemStorage.loadItems();
            const loadTime = performance.now() - loadStart;

            results.push({
                operation: 'Load Items',
                storageType: 'localStorage',
                executionTime: loadTime,
                itemCount: existingItems.length,
                success: true
            });

            // Test adding items
            const testItems = this.generateTestItems(itemCount);
            const addStart = performance.now();

            for (const item of testItems) {
                ItemStorage.addItem(item);
            }

            const addTime = performance.now() - addStart;

            results.push({
                operation: 'Add Items',
                storageType: 'localStorage',
                executionTime: addTime,
                itemCount,
                success: true
            });

            // Test querying (filter by category)
            const queryStart = performance.now();
            const allItems = ItemStorage.loadItems();
            const weaponItems = allItems.filter(item => item.category === 'Weapon');
            const queryTime = performance.now() - queryStart;

            results.push({
                operation: 'Query by Category',
                storageType: 'localStorage',
                executionTime: queryTime,
                itemCount: weaponItems.length,
                success: true
            });

        } catch (error) {
            results.push({
                operation: 'localStorage Test',
                storageType: 'localStorage',
                executionTime: 0,
                itemCount: 0,
                success: false,
                error: String(error)
            });
        }

        return results;
    }

    /**
     * Test IndexedDB performance
     */
    static async testIndexedDBPerformance(itemCount: number): Promise<PerformanceResult[]> {
        const results: PerformanceResult[] = [];

        try {
            // Test loading
            const loadStart = performance.now();
            const existingItems = await EnhancedItemStorage.loadItems();
            const loadTime = performance.now() - loadStart;

            results.push({
                operation: 'Load Items',
                storageType: 'IndexedDB',
                executionTime: loadTime,
                itemCount: existingItems.length,
                success: true
            });

            // Test adding items
            const testItems = this.generateTestItems(itemCount);
            const addStart = performance.now();

            for (const item of testItems) {
                await EnhancedItemStorage.addItem(item);
            }

            const addTime = performance.now() - addStart;

            results.push({
                operation: 'Add Items',
                storageType: 'IndexedDB',
                executionTime: addTime,
                itemCount,
                success: true
            });

            // Test querying (using index)
            const queryStart = performance.now();
            const weaponItems = await EnhancedItemStorage.getItemsByCategory('Weapon');
            const queryTime = performance.now() - queryStart;

            results.push({
                operation: 'Query by Category',
                storageType: 'IndexedDB',
                executionTime: queryTime,
                itemCount: weaponItems.length,
                success: true
            });

        } catch (error) {
            results.push({
                operation: 'IndexedDB Test',
                storageType: 'IndexedDB',
                executionTime: 0,
                itemCount: 0,
                success: false,
                error: String(error)
            });
        }

        return results;
    }

    /**
     * Run comprehensive performance comparison
     */
    static async runComparison(itemCounts: number[] = [100, 500, 1000]): Promise<{
        localStorage: PerformanceResult[];
        indexedDB: PerformanceResult[];
        summary: string;
    }> {
        console.log('🏃‍♂️ Starting storage performance comparison...');

        const localStorageResults: PerformanceResult[] = [];
        const indexedDBResults: PerformanceResult[] = [];

        for (const count of itemCounts) {
            console.log(`Testing with ${count} items...`);

            // Test localStorage
            const localResults = await this.testLocalStoragePerformance(count);
            localStorageResults.push(...localResults);

            // Test IndexedDB
            const indexedResults = await this.testIndexedDBPerformance(count);
            indexedDBResults.push(...indexedResults);
        }

        // Generate summary
        const summary = this.generateSummary(localStorageResults, indexedDBResults);

        return {
            localStorage: localStorageResults,
            indexedDB: indexedDBResults,
            summary
        };
    }

    /**
     * Generate performance summary
     */
    private static generateSummary(
        localStorageResults: PerformanceResult[],
        indexedDBResults: PerformanceResult[]
    ): string {
        const avgLocalTime = localStorageResults
            .filter(r => r.success)
            .reduce((sum, r) => sum + r.executionTime, 0) / localStorageResults.length;

        const avgIndexedTime = indexedDBResults
            .filter(r => r.success)
            .reduce((sum, r) => sum + r.executionTime, 0) / indexedDBResults.length;

        const improvement = ((avgLocalTime - avgIndexedTime) / avgLocalTime * 100).toFixed(1);

        return `
📊 Performance Comparison Summary:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
localStorage average: ${avgLocalTime.toFixed(2)}ms
IndexedDB average: ${avgIndexedTime.toFixed(2)}ms
Performance improvement: ${improvement}%

🚀 IndexedDB Benefits:
• Asynchronous operations (non-blocking UI)
• Indexed queries (faster category filtering)
• Larger storage capacity (GBs vs MBs)
• Better error handling and transactions
• Schema versioning for future upgrades
`;
    }

    /**
     * Display comparison results in console
     */
    static displayResults(results: {
        localStorage: PerformanceResult[];
        indexedDB: PerformanceResult[];
        summary: string;
    }): void {
        console.group('📊 Storage Performance Results');

        console.group('localStorage Results');
        console.table(results.localStorage);
        console.groupEnd();

        console.group('IndexedDB Results');
        console.table(results.indexedDB);
        console.groupEnd();

        console.log(results.summary);
        console.groupEnd();
    }
}
