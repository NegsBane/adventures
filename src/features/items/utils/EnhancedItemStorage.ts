/**
 * Enhanced ItemStorage using IndexedDB with localStorage fallback
 * Provides backward compatibility while offering improved performance and features
 */

import { Item } from '../types/Item';
import { GameStorageManager, BaseEntity } from '../../../shared/utils/GameStorageManager';
import { StorageMigrationManager } from '../../../shared/utils/StorageMigrationManager';
import { ALL_ITEMS } from '../data';
import { loadCatalogue } from '../../../shared/utils/Assets';
import { withTiers } from './Tiers';

const LEGACY_STORAGE_KEY = 'adventures_items';

// Default items as specified in the requirements
/**
 * The catalogue the game ships with, assembled from its four halves.
 *
 * One array again, in the order it has always been in, so `loadItemsWithValidation` and
 * everything downstream of it are unaffected by the split. See `items/data/` for the
 * pieces; the reason they are pieces is that the whole came to nearly three thousand
 * lines in the middle of the file that reads and writes them.
 */
/** The shipped catalogue, assembled beside the data it is made of. */
const DEFAULT_ITEMS: Item[] = ALL_ITEMS;


type ItemWithMetadata = Item & BaseEntity;

/**
 * A stored record, as an `Item`.
 *
 * Every read path here used to rebuild the item field by field — an allow-list naming four
 * of the ten fields `Item` has. That silently dropped `price`, `image`, `slot`, `damage`,
 * `armorValue` and `damageBonus` on the way out of storage: a weapon with an essence bound
 * into it came back plain, and a shop had nothing to charge for.
 *
 * `ItemWithMetadata` is `Item & BaseEntity`, and `BaseEntity` is `{ id, createdAt,
 * updatedAt }` — all three of which an item is happy to carry. So the copy stripped nothing
 * and existed for no reason, and a pass-through cannot lose a field somebody adds next year.
 *
 * `RoomStorage` had the identical bug, and there it lost the field that says which rooms are
 * buildings — which is what emptied every town of its buildings.
 */
const asItem = (stored: ItemWithMetadata): Item => stored;

export class EnhancedItemStorage {
    private static gameStorage: GameStorageManager;
    private static migrationManager: StorageMigrationManager;
    private static initialized = false;

    /**
     * Initialize the enhanced storage system
     */
    static async initialize(): Promise<void> {
        if (this.initialized) return;

        try {
            this.gameStorage = GameStorageManager.getInstance();
            this.migrationManager = new StorageMigrationManager();

            // Initialize the database
            await this.gameStorage.initialize();

            // Check if migration is needed
            if (await this.migrationManager.needsMigration()) {
                console.log('🔄 Migration needed, transferring data from localStorage...');
                await this.migrationManager.migrateItems();
            }

            // Check if we need to initialize with default items
            const existingItems = await this.gameStorage.getAll<ItemWithMetadata>('items');
            if (existingItems.length === 0) {
                console.log('📦 No items found, initializing with default items...');
                await this.initializeDefaultItems();
            }

            this.initialized = true;
            console.log('✅ Enhanced ItemStorage initialized successfully');

        } catch (error) {
            console.error('❌ Failed to initialize enhanced storage, falling back to localStorage:', error);
            // Continue with localStorage as fallback
        }
    }

    /**
     * Load all items with enhanced features
     */
    static async loadItems(): Promise<Item[]> {
        try {
            await this.initialize();

            const items = await this.gameStorage.getAll<ItemWithMetadata>('items');
            return items.map(asItem);

        } catch (error) {
            console.error('Error loading items from IndexedDB, falling back to localStorage:', error);
            return this.loadItemsFromLocalStorage();
        }
    }

    /**
     * Save items (batch operation)
     */
    static async saveItems(items: Item[]): Promise<void> {
        try {
            await this.initialize();

            // Clear existing items and save new ones
            await this.gameStorage.clear('items');

            for (const item of items) {
                const itemWithMetadata: ItemWithMetadata = {
                    ...item,
                    createdAt: new Date(),
                    updatedAt: new Date()
                };
                await this.gameStorage.save('items', itemWithMetadata);
            }

        } catch (error) {
            console.error('Error saving items to IndexedDB, falling back to localStorage:', error);
            this.saveItemsToLocalStorage(items);
        }
    }

    /** One more item beside those that are kept: nothing else is written, or lost if the page closes meanwhile. */
    static async keepItem(item: Item): Promise<void> {
        await this.initialize();
        await this.gameStorage.save('items', { ...item, createdAt: new Date(), updatedAt: new Date() } as ItemWithMetadata);
    }

    /**
     * Add a new item
     */
    static async addItem(item: Omit<Item, 'id'>): Promise<Item> {
        try {
            await this.initialize();

            const newItem: ItemWithMetadata = {
                ...item,
                id: this.generateId(),
                createdAt: new Date(),
                updatedAt: new Date()
            };

            await this.gameStorage.save('items', newItem);

            return {
                id: newItem.id,
                name: newItem.name,
                weight: newItem.weight,
                category: newItem.category,
                damage: newItem.damage,
                armorValue: newItem.armorValue,
                price: newItem.price
            };

        } catch (error) {
            console.error('Error adding item to IndexedDB, falling back to localStorage:', error);
            return this.addItemToLocalStorage(item);
        }
    }

    /**
     * Update an existing item
     */
    static async updateItem(updatedItem: Item): Promise<void> {
        try {
            await this.initialize();

            const existing = await this.gameStorage.get<ItemWithMetadata>('items', updatedItem.id);
            if (existing) {
                const itemWithMetadata: ItemWithMetadata = {
                    ...updatedItem,
                    createdAt: existing.createdAt,
                    updatedAt: new Date()
                };
                await this.gameStorage.save('items', itemWithMetadata);
            }

        } catch (error) {
            console.error('Error updating item in IndexedDB, falling back to localStorage:', error);
            this.updateItemInLocalStorage(updatedItem);
        }
    }

    /**
     * Delete an item
     */
    static async deleteItem(id: string): Promise<void> {
        try {
            await this.initialize();
            await this.gameStorage.delete('items', id);

        } catch (error) {
            console.error('Error deleting item from IndexedDB, falling back to localStorage:', error);
            this.deleteItemFromLocalStorage(id);
        }
    }

    /**
     * Get items by category (enhanced query)
     */
    static async getItemsByCategory(category: string): Promise<Item[]> {
        try {
            await this.initialize();

            const items = await this.gameStorage.query<ItemWithMetadata>('items', 'category', category);
            return items.map(asItem);

        } catch (error) {
            console.error('Error querying items by category, falling back to basic filter:', error);
            const allItems = await this.loadItems();
            return allItems.filter(item => item.category === category);
        }
    }

    /**
     * Search items by name (enhanced query)
     */
    static async searchItemsByName(searchTerm: string): Promise<Item[]> {
        try {
            await this.initialize();

            const allItems = await this.gameStorage.getAll<ItemWithMetadata>('items');
            const filtered = allItems.filter(item =>
                item.name.toLowerCase().includes(searchTerm.toLowerCase())
            );

            return filtered.map(asItem);

        } catch (error) {
            console.error('Error searching items, falling back to basic search:', error);
            const allItems = await this.loadItems();
            return allItems.filter(item =>
                item.name.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }
    }

    /**
     * Get storage statistics
     */
    static async getStorageStats(): Promise<{
        totalItems: number;
        storageType: 'IndexedDB' | 'localStorage';
        itemsByCategory: Record<string, number>;
    }> {
        try {
            await this.initialize();

            const totalItems = await this.gameStorage.count('items');
            const allItems = await this.loadItems();

            const itemsByCategory = allItems.reduce((acc, item) => {
                acc[item.category] = (acc[item.category] || 0) + 1;
                return acc;
            }, {} as Record<string, number>);

            return {
                totalItems,
                storageType: 'IndexedDB',
                itemsByCategory
            };

        } catch (error) {
            const items = this.loadItemsFromLocalStorage();
            const itemsByCategory = items.reduce((acc, item) => {
                acc[item.category] = (acc[item.category] || 0) + 1;
                return acc;
            }, {} as Record<string, number>);

            return {
                totalItems: items.length,
                storageType: 'localStorage',
                itemsByCategory
            };
        }
    }

    /**
     * Debug utility to get detailed storage information
     */
    static async getDebugInfo(): Promise<{
        storageType: 'IndexedDB' | 'localStorage';
        totalItems: number;
        defaultItemsCount: number;
        missingDefaultItems: string[];
        itemsByCategory: Record<string, number>;
        isInitialized: boolean;
    }> {
        try {
            await this.initialize();

            const items = await this.gameStorage.getAll<ItemWithMetadata>('items');
            const loadedItems = items.map(asItem);

            const existingNames = new Set(loadedItems.map(item => item.name));
            const existingIds = new Set(loadedItems.map(item => item.id));

            // Find missing items and log details for debugging
            const missingDefaultItems = DEFAULT_ITEMS.filter(defaultItem => {
                const hasName = existingNames.has(defaultItem.name);
                const hasId = existingIds.has(defaultItem.id);

                if (!hasName && !hasId) {
                    // Completely missing
                    return true;
                } else if (!hasName && hasId) {
                    // ID exists but name doesn't match - possible corruption
                    console.warn(`🔍 Item with ID ${defaultItem.id} exists but name mismatch. Expected: ${defaultItem.name}`);
                    return false; // Don't count as missing since ID exists
                } else if (hasName && !hasId) {
                    // Name exists but ID doesn't match - possible duplicate
                    console.warn(`🔍 Item with name ${defaultItem.name} exists but ID mismatch. Expected: ${defaultItem.id}`);
                    return false; // Don't count as missing since name exists
                }

                return false; // Item exists correctly
            }).map(item => item.name);

            const itemsByCategory = loadedItems.reduce((acc, item) => {
                acc[item.category] = (acc[item.category] || 0) + 1;
                return acc;
            }, {} as Record<string, number>);

            return {
                storageType: 'IndexedDB',
                totalItems: loadedItems.length,
                defaultItemsCount: DEFAULT_ITEMS.length,
                missingDefaultItems,
                itemsByCategory,
                isInitialized: this.initialized
            };

        } catch (error) {
            console.error('Debug info failed, using localStorage:', error);
            const items = this.loadItemsFromLocalStorage();

            const existingNames = new Set(items.map(item => item.name));
            const missingDefaultItems = DEFAULT_ITEMS.filter(defaultItem =>
                !existingNames.has(defaultItem.name)
            ).map(item => item.name);

            const itemsByCategory = items.reduce((acc, item) => {
                acc[item.category] = (acc[item.category] || 0) + 1;
                return acc;
            }, {} as Record<string, number>);

            return {
                storageType: 'localStorage',
                totalItems: items.length,
                defaultItemsCount: DEFAULT_ITEMS.length,
                missingDefaultItems,
                itemsByCategory,
                isInitialized: this.initialized
            };
        }
    }

    // === Private methods ===

    private static async initializeDefaultItems(): Promise<void> {
        for (const item of DEFAULT_ITEMS) {
            const itemWithMetadata: ItemWithMetadata = {
                ...item,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            await this.gameStorage.save('items', itemWithMetadata);
        }
    }

    // === localStorage fallback methods ===

    private static loadItemsFromLocalStorage(): Item[] {
        try {
            const stored = localStorage.getItem(LEGACY_STORAGE_KEY);
            if (stored) {
                return JSON.parse(stored);
            }
            this.saveItemsToLocalStorage(DEFAULT_ITEMS);
            return DEFAULT_ITEMS;
        } catch (error) {
            console.error('Error loading items from localStorage:', error);
            return DEFAULT_ITEMS;
        }
    }

    private static saveItemsToLocalStorage(items: Item[]): void {
        try {
            localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(items));
        } catch (error) {
            console.error('Error saving items to localStorage:', error);
        }
    }

    private static addItemToLocalStorage(item: Omit<Item, 'id'>): Item {
        const items = this.loadItemsFromLocalStorage();
        const newItem: Item = {
            ...item,
            id: this.generateId()
        };
        items.push(newItem);
        this.saveItemsToLocalStorage(items);
        return newItem;
    }

    private static updateItemInLocalStorage(updatedItem: Item): void {
        const items = this.loadItemsFromLocalStorage();
        const index = items.findIndex(item => item.id === updatedItem.id);
        if (index !== -1) {
            items[index] = updatedItem;
            this.saveItemsToLocalStorage(items);
        }
    }

    private static deleteItemFromLocalStorage(id: string): void {
        const items = this.loadItemsFromLocalStorage();
        const filteredItems = items.filter(item => item.id !== id);
        this.saveItemsToLocalStorage(filteredItems);
    }

    private static generateId(): string {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    /**
     * Force reinitialize default items (useful for connected clients)
     */
    static async forceReinitializeDefaults(): Promise<void> {
        try {
            console.log('🔄 Force reinitializing default items...');
            await this.initialize();

            // Update existing items with missing fields first
            await this.updateExistingItemsWithMissingFields();

            // Clear existing items first (optional - comment out if you want to keep user items)
            // await this.gameStorage.clearStore('items');

            // Add all default items, checking for duplicates
            let addedCount = 0;
            let skippedCount = 0;

            for (const item of DEFAULT_ITEMS) {
                const existing = await this.gameStorage.get<ItemWithMetadata>('items', item.id);
                if (!existing) {
                    const itemWithMetadata: ItemWithMetadata = {
                        ...item,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    };
                    try {
                        await this.gameStorage.save('items', itemWithMetadata);
                        addedCount++;

                        // Verify the item was saved correctly
                        const verification = await this.gameStorage.get<ItemWithMetadata>('items', item.id);
                        if (!verification) {
                            console.error(`❌ Failed to verify save for item: ${item.name} (ID: ${item.id})`);
                        }
                    } catch (error) {
                        console.error(`❌ Failed to save item ${item.name} (ID: ${item.id}):`, error);
                    }
                } else {
                    skippedCount++;
                }
            }

            console.log(`✅ Reinitialized: ${addedCount} added, ${skippedCount} skipped, ${DEFAULT_ITEMS.length} total`);
        } catch (error) {
            console.error('❌ Failed to force reinitialize defaults, using localStorage fallback:', error);
            // Force save to localStorage as backup
            this.saveItemsToLocalStorage(DEFAULT_ITEMS);
        }
    }

    /**
     * Get total count of default items available
     */
    static getDefaultItemsCount(): number {
        return DEFAULT_ITEMS.length;
    }

    /**
     * Enhanced load items with better fallback and validation
     */
    /**
     * The catalogue the game plays with: the asset file, plus whatever this run invented.
     *
     * ## Two halves that used to be one
     *
     * This read the whole catalogue out of IndexedDB and seeded any shipped item the store
     * was missing, because storage owned the catalogue and an in-app Item screen wrote to
     * it. That screen is gone, so the **authored** half is an asset file
     * and nothing in the game writes to it.
     *
     * What is left in storage is the half that was always a fact about a *run* rather than
     * about the game: gear the party crafted, and relics the world invented.
     * `mintItem` puts them there, an inventory holds ids, and a pack that named an item the catalogue
     * had never heard of would draw as nothing.
     *
     * ## Merged by id, assets first
     *
     * Which also repairs a save made before this: those carry all 558 shipped items in
     * their own store, and taking the asset version of any id the file knows about leaves
     * exactly the minted ones behind. No migration, no delete — the duplicates simply stop
     * being read.
     */
    static async loadItemsWithValidation(): Promise<Item[]> {
        /* Every plain item in all six tiers — see `items/utils/Tiers.ts`. What a run crafted is not tiered. */
        const authored = withTiers(await loadCatalogue<Item>('items.json', () => ALL_ITEMS));
        const known = new Set(authored.map(item => item.id));

        try {
            await this.initialize();
            const stored = await this.gameStorage.getAll<ItemWithMetadata>('items');
            const minted = stored.map(asItem).filter(item => !known.has(item.id));

            if (minted.length > 0) {
                console.log(`🔨 ${minted.length} item(s) this run made`);
            }

            return [...authored, ...minted];
        } catch (error) {
            /*
             * The assets are the game; the store is what one run added to it. Losing the
             * second is a run missing its own crafted sword, which is bad. Refusing to
             * start over it would be worse.
             */
            console.error('❌ Could not read what this run made:', error);
            return authored;
        }
    }

    /**
     * Force fix for specific missing items (workaround for storage issues)
     */
    static async forceFitMissingItems(): Promise<string[]> {
        const fixed: string[] = [];

        try {
            await this.initialize();

            // Get current debug info to identify missing items
            const debugInfo = await this.getDebugInfo();

            if (debugInfo.missingDefaultItems.length > 0) {
                console.log(`🔧 Force-fixing ${debugInfo.missingDefaultItems.length} missing items...`);

                for (const missingItemName of debugInfo.missingDefaultItems) {
                    // Find the default item definition
                    const defaultItem = DEFAULT_ITEMS.find(item => item.name === missingItemName);

                    if (defaultItem) {
                        console.log(`🔧 Force-adding missing item: ${defaultItem.name} (ID: ${defaultItem.id})`);

                        // Force save the item with a new unique ID to avoid conflicts
                        const itemWithMetadata: ItemWithMetadata = {
                            ...defaultItem,
                            id: defaultItem.id + '_fixed_' + Date.now(), // Ensure unique ID
                            createdAt: new Date(),
                            updatedAt: new Date()
                        };

                        try {
                            await this.gameStorage.save('items', itemWithMetadata);
                            fixed.push(defaultItem.name);
                            console.log(`✅ Successfully force-added: ${defaultItem.name}`);
                        } catch (error) {
                            console.error(`❌ Failed to force-add ${defaultItem.name}:`, error);
                        }
                    }
                }
            }
        } catch (error) {
            console.error('❌ Force fix failed:', error);
        }

        return fixed;
    }

    /**
     * Fix item name mismatches (when ID exists but name doesn't match)
     */
    static async fixItemNameMismatches(): Promise<string[]> {
        const fixed: string[] = [];

        try {
            await this.initialize();

            const items = await this.gameStorage.getAll<ItemWithMetadata>('items');
            const loadedItems = items.map(asItem);

            console.log('🔍 Checking for name mismatches...');

            // Check each default item to see if there's a name mismatch
            for (const defaultItem of DEFAULT_ITEMS) {
                const existingItem = loadedItems.find(item => item.id === defaultItem.id);

                if (existingItem && existingItem.name !== defaultItem.name) {
                    console.log(`🔧 Name mismatch found: ID ${defaultItem.id}`);
                    console.log(`  - Current name: "${existingItem.name}"`);
                    console.log(`  - Expected name: "${defaultItem.name}"`);

                    // Fix the item by updating it with the correct name
                    const correctedItem: ItemWithMetadata = {
                        ...defaultItem,
                        createdAt: new Date(),
                        updatedAt: new Date()
                    };

                    try {
                        await this.gameStorage.save('items', correctedItem);
                        fixed.push(`${defaultItem.name} (was: ${existingItem.name})`);
                        console.log(`✅ Fixed name mismatch: ${defaultItem.id} -> ${defaultItem.name}`);
                    } catch (error) {
                        console.error(`❌ Failed to fix name mismatch for ${defaultItem.id}:`, error);
                    }
                }
            }

            if (fixed.length === 0) {
                console.log('✅ No name mismatches found');
            } else {
                console.log(`🔧 Fixed ${fixed.length} name mismatches:`, fixed);
            }

        } catch (error) {
            console.error('❌ Fix name mismatches failed:', error);
        }

        return fixed;
    }

    /**
     * Direct fix for the Shortsword ID "2" name mismatch issue
     */
    static async fixShortswordDirectly(): Promise<boolean> {
        try {
            await this.initialize();

            console.log('🗡️ Directly fixing Shortsword (ID: 2)...');

            // Define the correct Shortsword
            const correctShortsword: ItemWithMetadata = {
                id: '2',
                name: 'Shortsword',
                weight: 4,
                category: 'Weapon',
                createdAt: new Date(),
                updatedAt: new Date()
            };

            // Force save it
            await this.gameStorage.save('items', correctShortsword);


            // Verify the fix
            const verification = await this.gameStorage.get<ItemWithMetadata>('items', '2');
            if (verification && verification.name === 'Shortsword') {
                console.log('✅ Shortsword directly fixed successfully');
                return true;
            } else {
                console.error('❌ Shortsword direct fix verification failed');
                return false;
            }

        } catch (error) {
            console.error('❌ Direct Shortsword fix failed:', error);
            return false;
        }
    }

    /**
     * Update existing items with missing damage/armor fields
     */
    static async updateExistingItemsWithMissingFields(): Promise<void> {
        try {
            console.log('🔄 Updating existing items with missing damage/armor fields...');
            await this.initialize();

            // First, let's see what we have in storage
            const allStoredItems = await this.gameStorage.getAll<ItemWithMetadata>('items');
            console.log(`📊 Found ${allStoredItems.length} items in storage`);

            let updatedCount = 0;
            let foundCount = 0;
            let missingItemsCount = 0;

            for (const defaultItem of DEFAULT_ITEMS) {
                const existing = await this.gameStorage.get<ItemWithMetadata>('items', defaultItem.id);

                if (existing) {
                    foundCount++;
                    let needsUpdate = false;
                    const updates: Partial<ItemWithMetadata> = {};

                    console.log(`🔍 Checking ${existing.name}:`, {
                        hasPrice: !!existing.price,
                        hasDamage: !!existing.damage,
                        hasArmorValue: existing.armorValue !== undefined,
                        shouldHavePrice: !!defaultItem.price,
                        shouldHaveDamage: !!defaultItem.damage,
                        shouldHaveArmorValue: defaultItem.armorValue !== undefined
                    });

                    // Check if damage field is missing but should exist
                    if (defaultItem.damage && !existing.damage) {
                        updates.damage = defaultItem.damage;
                        needsUpdate = true;
                        console.log(`  ➕ Adding damage: ${defaultItem.damage}`);
                    }

                    // Check if armorValue field is missing but should exist
                    if (defaultItem.armorValue !== undefined && existing.armorValue === undefined) {
                        updates.armorValue = defaultItem.armorValue;
                        needsUpdate = true;
                        console.log(`  ➕ Adding armorValue: ${defaultItem.armorValue}`);
                    }

                    // Check if price field is missing but should exist
                    if (defaultItem.price && !existing.price) {
                        updates.price = defaultItem.price;
                        needsUpdate = true;
                        console.log(`  ➕ Adding price:`, defaultItem.price);
                    }

                    if (needsUpdate) {
                        const updatedItem: ItemWithMetadata = {
                            ...existing,
                            ...updates,
                            updatedAt: new Date()
                        };

                        await this.gameStorage.save('items', updatedItem);
                        updatedCount++;
                        console.log(`✅ Updated ${existing.name} with missing fields:`, updates);
                    } else {
                        console.log(`  ✓ ${existing.name} already has all required fields`);
                    }
                } else {
                    missingItemsCount++;
                    console.log(`❌ Item ${defaultItem.name} (ID: ${defaultItem.id}) not found in storage - will be added by missing items logic`);
                }
            }

            console.log(`✅ Update summary: ${updatedCount} updated, ${foundCount} found, ${missingItemsCount} missing`);
        } catch (error) {
            console.error('❌ Failed to update existing items:', error);
        }
    }

    /**
     * Force refresh all default items (overwrites existing ones with complete data)
     */
    static async forceRefreshAllDefaults(): Promise<void> {
        try {
            console.log('🔄 Force refreshing ALL default items with complete data...');
            await this.initialize();

            let refreshedCount = 0;

            for (const defaultItem of DEFAULT_ITEMS) {
                // Enhance the item with missing fields
                const enhancedItem = this.enhanceItemWithMissingFields(defaultItem);

                const itemWithMetadata: ItemWithMetadata = {
                    ...enhancedItem,
                    createdAt: new Date(),
                    updatedAt: new Date()
                };

                await this.gameStorage.save('items', itemWithMetadata);
                refreshedCount++;
                console.log(`✅ Refreshed ${enhancedItem.name} with complete data:`, {
                    damage: enhancedItem.damage,
                    armorValue: enhancedItem.armorValue,
                    price: enhancedItem.price
                });
            }

            console.log(`✅ Force refreshed ${refreshedCount} default items`);
        } catch (error) {
            console.error('❌ Failed to force refresh defaults:', error);
        }
    }

    /**
     * Enhance an item with missing damage, armor, and price fields based on item type and name
     */
    private static enhanceItemWithMissingFields(item: Item): Item {
        const enhanced = { ...item };

        // Add damage for weapons if missing
        if (item.category === 'Weapon' && !item.damage) {
            enhanced.damage = this.getDefaultDamageForWeapon(item.name);
        }

        // Add armor value for armor if missing
        if (item.category === 'Armor' && item.armorValue === undefined) {
            enhanced.armorValue = this.getDefaultArmorValueForArmor(item.name);
        }

        // Add price if missing
        if (!item.price) {
            enhanced.price = this.getDefaultPriceForItem(item.name, item.category);
        }

        return enhanced;
    }

    /**
     * Get default damage value based on weapon name/type
     */
    private static getDefaultDamageForWeapon(weaponName: string): string {
        const name = weaponName.toLowerCase();

        // Two-handed/large weapons
        if (name.includes('greatsword') || name.includes('claymore') || name.includes('zweihander')) return '2d6';
        if (name.includes('battleaxe') || name.includes('warhammer') || name.includes('maul')) return '1d10';
        if (name.includes('greataxe') || name.includes('great axe')) return '1d12';

        // One-handed swords
        if (name.includes('longsword') || name.includes('katana') || name.includes('tachi') || name.includes('broadsword')) return '1d8';
        if (name.includes('shortsword') || name.includes('scimitar') || name.includes('cutlass') || name.includes('wakizashi')) return '1d6';

        // Daggers and small weapons
        if (name.includes('dagger') || name.includes('tanto') || name.includes('stiletto')) return '1d4';

        // Axes
        if (name.includes('handaxe') || name.includes('hatchet')) return '1d6';
        if (name.includes('axe') && !name.includes('great')) return '1d8';

        // Hammers and maces
        if (name.includes('hammer') && !name.includes('war') && !name.includes('great')) return '1d6';
        if (name.includes('mace') || name.includes('club')) return '1d6';

        // Spears and polearms
        if (name.includes('spear') || name.includes('lance') || name.includes('pike')) return '1d8';
        if (name.includes('halberd') || name.includes('glaive') || name.includes('poleaxe')) return '1d10';

        // Ranged weapons
        if (name.includes('bow') || name.includes('crossbow')) return '1d8';
        if (name.includes('sling')) return '1d4';

        // Unarmed/exotic
        if (name.includes('knuckles') || name.includes('claw') || name.includes('fist')) return '1d4';
        if (name.includes('whip')) return '1d4';
        if (name.includes('flail')) return '1d8';

        // Default for unknown weapons
        return '1d6';
    }

    /**
     * Get default armor value based on armor name/type
     */
    private static getDefaultArmorValueForArmor(armorName: string): number {
        const name = armorName.toLowerCase();

        // Heavy armor
        if (name.includes('plate') || name.includes('full plate')) return 8;
        if (name.includes('splint') || name.includes('banded')) return 7;
        if (name.includes('chain mail') || name.includes('chainmail')) return 6;
        if (name.includes('scale') || name.includes('lamellar')) return 5;

        // Medium armor
        if (name.includes('breastplate') || name.includes('half plate')) return 4;
        if (name.includes('chain shirt') || name.includes('ring mail')) return 3;
        if (name.includes('studded leather')) return 2;

        // Light armor
        if (name.includes('leather') || name.includes('hide')) return 1;
        if (name.includes('padded') || name.includes('cloth')) return 1;

        // Shields
        if (name.includes('shield')) {
            if (name.includes('tower')) return 3;
            if (name.includes('large')) return 2;
            return 1; // small/medium shields
        }

        // Default for unknown armor
        return 2;
    }

    /**
     * Get default price based on item name and category
     */
    private static getDefaultPriceForItem(itemName: string, category: string): { gold: number; silver: number; copper: number } {
        const name = itemName.toLowerCase();

        if (category === 'Weapon') {
            // Expensive weapons
            if (name.includes('greatsword') || name.includes('claymore')) return { gold: 50, silver: 0, copper: 0 };
            if (name.includes('katana') || name.includes('tachi')) return { gold: 100, silver: 0, copper: 0 };
            if (name.includes('battleaxe') || name.includes('warhammer')) return { gold: 30, silver: 0, copper: 0 };

            // Medium weapons
            if (name.includes('longsword') || name.includes('broadsword')) return { gold: 15, silver: 0, copper: 0 };
            if (name.includes('shortsword') || name.includes('scimitar')) return { gold: 10, silver: 0, copper: 0 };
            if (name.includes('axe')) return { gold: 12, silver: 0, copper: 0 };
            if (name.includes('spear') || name.includes('pike')) return { gold: 8, silver: 0, copper: 0 };

            // Cheap weapons
            if (name.includes('dagger') || name.includes('knife')) return { gold: 2, silver: 0, copper: 0 };
            if (name.includes('club') || name.includes('staff')) return { gold: 0, silver: 2, copper: 0 };
            if (name.includes('knuckles') || name.includes('claw')) return { gold: 1, silver: 0, copper: 0 };

            // Default weapon price
            return { gold: 5, silver: 0, copper: 0 };
        }

        if (category === 'Armor') {
            // Heavy armor
            if (name.includes('plate')) return { gold: 1500, silver: 0, copper: 0 };
            if (name.includes('splint') || name.includes('banded')) return { gold: 200, silver: 0, copper: 0 };
            if (name.includes('chain mail')) return { gold: 75, silver: 0, copper: 0 };

            // Medium armor
            if (name.includes('breastplate')) return { gold: 400, silver: 0, copper: 0 };
            if (name.includes('chain shirt')) return { gold: 50, silver: 0, copper: 0 };
            if (name.includes('studded leather')) return { gold: 45, silver: 0, copper: 0 };

            // Light armor
            if (name.includes('leather')) return { gold: 10, silver: 0, copper: 0 };
            if (name.includes('padded')) return { gold: 5, silver: 0, copper: 0 };

            // Shields
            if (name.includes('shield')) return { gold: 10, silver: 0, copper: 0 };

            // Default armor price
            return { gold: 25, silver: 0, copper: 0 };
        }

        // Other categories
        if (category === 'Tool') return { gold: 2, silver: 0, copper: 0 };
        if (category === 'Consumable') return { gold: 0, silver: 5, copper: 0 };
        if (category === 'Miscellaneous') return { gold: 1, silver: 0, copper: 0 };
        if (category === 'Currency') return { gold: 1, silver: 0, copper: 0 };

        // Default price
        return { gold: 1, silver: 0, copper: 0 };
    }
}
