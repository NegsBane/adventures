/**
 * Hybrid Food Data Manager
 * Supports both code-defined defaults and external data loading
 */

import { Item } from '../types/Item';
import { EnhancedItemStorage } from './EnhancedItemStorage';

interface FoodDataSource {
    source: 'code' | 'json' | 'api' | 'user';
    items: Item[];
    priority: number;
}

export class HybridFoodManager {
    private static dataSources: FoodDataSource[] = [];

    // Code-based defaults (current approach)
    static addCodeDefinedFoods(items: Item[]) {
        this.dataSources.push({
            source: 'code',
            items,
            priority: 1 // Lowest priority (fallback)
        });
    }

    // JSON file loading
    static async loadFromJson(url: string) {
        try {
            const response = await fetch(url);
            const items: Item[] = await response.json();

            this.dataSources.push({
                source: 'json',
                items,
                priority: 2
            });
        } catch (error) {
            console.warn('Failed to load foods from JSON:', error);
        }
    }

    // User modifications
    static addUserCustomizations(items: Item[]) {
        this.dataSources.push({
            source: 'user',
            items,
            priority: 3 // Highest priority
        });
    }

    // Merge all sources by priority
    static async initializeAllFoods() {
        // Sort by priority (highest first)
        const sortedSources = this.dataSources.sort((a, b) => b.priority - a.priority);

        const allItems = new Map<string, Item>();

        // Apply in reverse priority order (code -> json -> user)
        for (const source of sortedSources.reverse()) {
            for (const item of source.items) {
                allItems.set(item.name, item);
            }
        }

        // Add to storage
        for (const item of allItems.values()) {
            await EnhancedItemStorage.addItem(item);
        }
    }
}
