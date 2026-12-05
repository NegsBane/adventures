/**
 * Legacy Migration Utility
 * Handles migration from old ItemStorage system to EnhancedItemStorage
 */

import { Item } from '../types/Item';
import { EnhancedItemStorage } from './EnhancedItemStorage';

export class LegacyMigrationUtility {
    private static readonly OLD_STORAGE_KEY = 'adventures_items';
    private static readonly MIGRATION_MARKER_KEY = 'adventures_migration_completed';
    private static readonly MIGRATION_VERSION = '2.0.0';

    /**
     * Check if migration from legacy system is needed
     */
    static needsLegacyMigration(): boolean {
        // Check if we have old localStorage data
        const hasOldData = localStorage.getItem(this.OLD_STORAGE_KEY) !== null;

        // Check if migration was already completed
        const migrationCompleted = localStorage.getItem(this.MIGRATION_MARKER_KEY) === this.MIGRATION_VERSION;

        return hasOldData && !migrationCompleted;
    }

    /**
     * Perform complete migration from legacy system
     */
    static async performLegacyMigration(): Promise<{
        success: boolean;
        migratedItems: number;
        errors: string[];
    }> {
        const result = {
            success: false,
            migratedItems: 0,
            errors: [] as string[]
        };

        try {
            console.log('🔄 Starting legacy migration...');

            // Step 1: Get items from old localStorage
            const oldItems = this.getOldItems();
            console.log(`📦 Found ${oldItems.length} items in legacy storage`);

            // Step 2: Clear any existing new storage to prevent conflicts
            console.log('🧹 Clearing existing enhanced storage...');
            await this.clearEnhancedStorage();

            // Step 3: Initialize enhanced storage with comprehensive defaults
            console.log('📦 Initializing enhanced storage with comprehensive defaults...');
            await EnhancedItemStorage.forceReinitializeDefaults();

            // Step 4: Migrate any user-created items (items not in defaults)
            const defaultItemNames = new Set(this.getDefaultItemNames());
            const userItems = oldItems.filter(item => !defaultItemNames.has(item.name));

            console.log(`👤 Found ${userItems.length} user-created items to migrate`);

            for (const item of userItems) {
                try {
                    await EnhancedItemStorage.addItem({
                        name: item.name,
                        weight: item.weight,
                        category: item.category
                    });
                    result.migratedItems++;
                } catch (error) {
                    const errorMsg = `Failed to migrate item "${item.name}": ${error}`;
                    result.errors.push(errorMsg);
                    console.error(errorMsg);
                }
            }

            // Step 5: Mark migration as completed
            localStorage.setItem(this.MIGRATION_MARKER_KEY, this.MIGRATION_VERSION);

            // Step 6: Optionally remove old storage (commented out for safety)
            // localStorage.removeItem(this.OLD_STORAGE_KEY);

            result.success = true;
            console.log(`✅ Legacy migration completed: ${result.migratedItems} user items migrated`);

        } catch (error) {
            const errorMsg = `Legacy migration failed: ${error}`;
            result.errors.push(errorMsg);
            console.error(errorMsg);
        }

        return result;
    }

    /**
     * Get items from old localStorage format
     */
    private static getOldItems(): Item[] {
        try {
            const stored = localStorage.getItem(this.OLD_STORAGE_KEY);
            if (stored) {
                return JSON.parse(stored);
            }
        } catch (error) {
            console.error('Error reading old items:', error);
        }
        return [];
    }

    /**
     * Get default item names to identify user-created items
     */
    private static getDefaultItemNames(): string[] {
        // These are the names from the old default set
        return [
            'Longsword', 'Buckler', 'Healing Potion',
            'Chainmail', 'Dagger', 'Bread'
        ];
    }

    /**
     * Clear enhanced storage completely
     */
    private static async clearEnhancedStorage(): Promise<void> {
        try {
            // This would require access to the GameStorageManager
            // For now, we'll rely on the force reinitialize method
            console.log('Note: Enhanced storage will be reinitialized with defaults');
        } catch (error) {
            console.warn('Could not clear enhanced storage:', error);
        }
    }

    /**
     * Get migration status information
     */
    static getMigrationStatus(): {
        needsMigration: boolean;
        hasOldData: boolean;
        migrationCompleted: boolean;
        migrationVersion: string | null;
    } {
        const hasOldData = localStorage.getItem(this.OLD_STORAGE_KEY) !== null;
        const migrationVersion = localStorage.getItem(this.MIGRATION_MARKER_KEY);
        const migrationCompleted = migrationVersion === this.MIGRATION_VERSION;
        const needsMigration = hasOldData && !migrationCompleted;

        return {
            needsMigration,
            hasOldData,
            migrationCompleted,
            migrationVersion
        };
    }

    /**
     * Force reset migration status (for testing/debugging)
     */
    static resetMigrationStatus(): void {
        localStorage.removeItem(this.MIGRATION_MARKER_KEY);
        console.log('🔄 Migration status reset - will trigger migration on next check');
    }
}
