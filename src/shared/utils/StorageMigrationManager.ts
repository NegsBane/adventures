/**
 * Migration utility to transfer data from localStorage to IndexedDB
 * Handles backward compatibility and data preservation during upgrades
 */

import { GameStorageManager, BaseEntity } from './GameStorageManager';
import { Item } from '../../features/items/types/Item';

export interface MigrationResult {
    success: boolean;
    migratedCount: number;
    errors: string[];
    storeName: string;
}

export class StorageMigrationManager {
    private gameStorage: GameStorageManager;

    constructor() {
        this.gameStorage = GameStorageManager.getInstance();
    }

    /**
     * Migrate items from localStorage to IndexedDB
     */
    async migrateItems(): Promise<MigrationResult> {
        const result: MigrationResult = {
            success: false,
            migratedCount: 0,
            errors: [],
            storeName: 'items'
        };

        try {
            // Check if we have existing IndexedDB items
            const existingItems = await this.gameStorage.getAll<Item & BaseEntity>('items');

            if (existingItems.length > 0) {
                console.log('📦 Items already exist in IndexedDB, skipping migration');
                result.success = true;
                result.migratedCount = existingItems.length;
                return result;
            }

            // Try to get items from localStorage
            const localStorageItems = this.getItemsFromLocalStorage();

            if (localStorageItems.length === 0) {
                console.log('📦 No items found in localStorage to migrate');
                result.success = true;
                return result;
            }

            // Migrate each item to IndexedDB
            console.log(`🔄 Migrating ${localStorageItems.length} items from localStorage to IndexedDB...`);

            for (const item of localStorageItems) {
                try {
                    const itemWithTimestamps: Item & BaseEntity = {
                        ...item,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    };

                    await this.gameStorage.save('items', itemWithTimestamps);
                    result.migratedCount++;
                } catch (error) {
                    const errorMessage = `Failed to migrate item ${item.id}: ${error}`;
                    result.errors.push(errorMessage);
                    console.error(errorMessage);
                }
            }

            result.success = result.errors.length === 0;

            if (result.success) {
                console.log(`✅ Successfully migrated ${result.migratedCount} items to IndexedDB`);
                // Optionally clear localStorage after successful migration
                // localStorage.removeItem('adventures_items');
            } else {
                console.warn(`⚠️ Migration completed with ${result.errors.length} errors`);
            }

        } catch (error) {
            result.errors.push(`Migration failed: ${error}`);
            console.error('❌ Items migration failed:', error);
        }

        return result;
    }

    /**
     * Get items from localStorage (legacy format)
     */
    private getItemsFromLocalStorage(): Item[] {
        try {
            const stored = localStorage.getItem('adventures_items');
            if (stored) {
                return JSON.parse(stored);
            }
        } catch (error) {
            console.error('Error reading items from localStorage:', error);
        }
        return [];
    }

    /**
     * Check if migration is needed
     */
    async needsMigration(): Promise<boolean> {
        try {
            // Check if we have data in localStorage but not in IndexedDB
            const localStorageItems = this.getItemsFromLocalStorage();
            const indexedDbItems = await this.gameStorage.getAll('items');

            return localStorageItems.length > 0 && indexedDbItems.length === 0;
        } catch (error) {
            console.error('Error checking migration status:', error);
            return false;
        }
    }

    /**
     * Run all migrations
     */
    async runAllMigrations(): Promise<MigrationResult[]> {
        console.log('🚀 Starting storage migration process...');

        const results: MigrationResult[] = [];

        // Migrate items
        const itemsResult = await this.migrateItems();
        results.push(itemsResult);

        // Add other migrations here as we add more features
        // const charactersResult = await this.migrateCharacters();
        // results.push(charactersResult);

        const totalMigrated = results.reduce((sum, result) => sum + result.migratedCount, 0);
        const totalErrors = results.reduce((sum, result) => sum + result.errors.length, 0);

        if (totalErrors === 0) {
            console.log(`✅ All migrations completed successfully! Migrated ${totalMigrated} records.`);
        } else {
            console.warn(`⚠️ Migrations completed with ${totalErrors} errors. ${totalMigrated} records migrated.`);
        }

        return results;
    }

    /**
     * Create a backup of current localStorage data
     */
    createLocalStorageBackup(): string {
        const backup = {
            timestamp: new Date().toISOString(),
            data: {
                items: this.getItemsFromLocalStorage(),
                // Add other localStorage keys as needed
            }
        };

        const backupString = JSON.stringify(backup, null, 2);
        console.log('💾 Created localStorage backup');
        return backupString;
    }

    /**
     * Save backup to file (browser download)
     */
    downloadBackup(): void {
        const backup = this.createLocalStorageBackup();
        const blob = new Blob([backup], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `adventures-backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        console.log('📥 Backup downloaded');
    }
}
