/**
 * IndexedDB-based storage manager for Adventures game
 * Provides a robust, scalable storage solution for game data
 */

export interface StorageSchema {
    version: number;
    stores: {
        items: {
            keyPath: 'id';
            indexes: {
                category: 'category';
                name: 'name';
                weight: 'weight';
            };
        };
        characters: {
            keyPath: 'id';
            indexes: {
                name: 'name';
                class: 'class';
                level: 'level';
            };
        };
        gameState: {
            keyPath: 'id';
            indexes: {
                type: 'type';
                lastModified: 'lastModified';
            };
        };
        maps: {
            keyPath: 'id';
            indexes: {
                name: 'name';
                type: 'type';
                size: 'size';
            };
        };
    };
}

export interface BaseEntity {
    id: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface StorageOptions {
    dbName?: string;
    version?: number;
    onUpgrade?: (db: IDBDatabase, oldVersion: number, newVersion: number) => void;
}

export class GameStorageManager {
    private static instance: GameStorageManager;
    private db: IDBDatabase | null = null;
    private dbName: string;
    private version: number;
    private initPromise: Promise<IDBDatabase> | null = null;

    /**
     * Version 2 added `races` and `voices`; 3 added `spells`; 4 added `conditions`. **5 takes
     * all five of those away again, along with `rooms`.**
     *
     * They held the authored catalogue, which is files now — `public/assets/*.json`, read at
     * startup and never written. A database that still carried a copy would be a second
     * answer to the same question, and the stale one, since nothing in the game has written
     * to it since the in-app editors were removed. So the upgrade deletes them: the data is not lost, it is
     * in the files, and the browser reclaims the space.
     *
     * The number has to go up or `onupgradeneeded` never fires — the reason it was raised
     * four times before, when the problem was the opposite one. `setupDatabase` creates only
     * what is missing and drops only what is dead, so an upgrade touches nothing a run owns.
     */
    static readonly VERSION = 5;

    constructor(options: StorageOptions = {}) {
        this.dbName = options.dbName || 'AdventuresGameDB';
        this.version = options.version || GameStorageManager.VERSION;
    }

    static getInstance(options?: StorageOptions): GameStorageManager {
        if (!GameStorageManager.instance) {
            GameStorageManager.instance = new GameStorageManager(options);
        }
        return GameStorageManager.instance;
    }

    /**
     * Initialize the database connection
     */
    async initialize(): Promise<IDBDatabase> {
        if (this.db) {
            return this.db;
        }

        if (this.initPromise) {
            return this.initPromise;
        }

        this.initPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onerror = () => {
                reject(new Error(`Failed to open database: ${request.error?.message}`));
            };

            request.onsuccess = () => {
                this.db = request.result;
                console.log(`✅ Database "${this.dbName}" initialized successfully`);
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = (event.target as IDBOpenDBRequest).result;
                this.setupDatabase(db, event.oldVersion, event.newVersion || 1);
            };
        });

        return this.initPromise;
    }

    /**
     * Set up database schema and indexes
     */
    private setupDatabase(db: IDBDatabase, oldVersion: number, newVersion: number): void {
        console.log(`🔄 Upgrading database from version ${oldVersion} to ${newVersion}`);

        // Items store
        if (!db.objectStoreNames.contains('items')) {
            const itemsStore = db.createObjectStore('items', { keyPath: 'id' });
            itemsStore.createIndex('category', 'category', { unique: false });
            itemsStore.createIndex('name', 'name', { unique: false });
            itemsStore.createIndex('weight', 'weight', { unique: false });
            console.log('📦 Created items store with indexes');
        }

        // Characters store
        if (!db.objectStoreNames.contains('characters')) {
            const charactersStore = db.createObjectStore('characters', { keyPath: 'id' });
            charactersStore.createIndex('name', 'name', { unique: false });
            charactersStore.createIndex('class', 'class', { unique: false });
            charactersStore.createIndex('level', 'level', { unique: false });
            console.log('👤 Created characters store with indexes');
        }

        // Game state store
        if (!db.objectStoreNames.contains('gameState')) {
            const gameStateStore = db.createObjectStore('gameState', { keyPath: 'id' });
            gameStateStore.createIndex('type', 'type', { unique: false });
            gameStateStore.createIndex('lastModified', 'lastModified', { unique: false });
            console.log('💾 Created gameState store with indexes');
        }

        // Maps store
        if (!db.objectStoreNames.contains('maps')) {
            const mapsStore = db.createObjectStore('maps', { keyPath: 'id' });
            mapsStore.createIndex('name', 'name', { unique: false });
            mapsStore.createIndex('type', 'type', { unique: false });
            mapsStore.createIndex('size', 'size', { unique: false });
            console.log('🗺️ Created maps store with indexes');
        }

        /*
         * The catalogue stores, removed rather than left lying about.
         *
         * `rooms`, `races`, `voices`, `spells` and `conditions` each held a list that is now
         * an asset file. Nothing in the game reads them and nothing writes them, so leaving
         * them would leave a copy of the catalogue that can only ever go out of date — and
         * the next person to find it would reasonably assume it was live.
         *
         * Safe on an install that never had them: `deleteObjectStore` is guarded, and this
         * only ever runs inside `onupgradeneeded`, which is the one place a schema may
         * change.
         */
        ['rooms', 'races', 'voices', 'spells', 'conditions']
            .filter(name => db.objectStoreNames.contains(name))
            .forEach(name => {
                db.deleteObjectStore(name);
                console.log(`🧹 Dropped the ${name} store; that catalogue is a file now`);
            });
    }

    /**
     * Generic method to save data to any store
     */
    async save<T extends BaseEntity>(storeName: string, data: T): Promise<T> {
        const db = await this.initialize();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);

            const dataWithTimestamps = {
                ...data,
                updatedAt: new Date(),
                createdAt: data.createdAt || new Date(),
            };

            const request = store.put(dataWithTimestamps);

            request.onerror = () => {
                reject(new Error(`Failed to save to ${storeName}: ${request.error?.message}`));
            };

            request.onsuccess = () => {
                resolve(dataWithTimestamps);
            };
        });
    }

    /**
     * Generic method to get data by ID
     */
    async get<T>(storeName: string, id: string): Promise<T | null> {
        const db = await this.initialize();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.get(id);

            request.onerror = () => {
                reject(new Error(`Failed to get from ${storeName}: ${request.error?.message}`));
            };

            request.onsuccess = () => {
                resolve(request.result || null);
            };
        });
    }

    /**
     * Generic method to get all data from a store
     */
    async getAll<T>(storeName: string): Promise<T[]> {
        const db = await this.initialize();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();

            request.onerror = () => {
                reject(new Error(`Failed to get all from ${storeName}: ${request.error?.message}`));
            };

            request.onsuccess = () => {
                resolve(request.result || []);
            };
        });
    }

    /**
     * Generic method to delete data by ID
     */
    async delete(storeName: string, id: string): Promise<void> {
        const db = await this.initialize();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(id);

            request.onerror = () => {
                reject(new Error(`Failed to delete from ${storeName}: ${request.error?.message}`));
            };

            request.onsuccess = () => {
                resolve();
            };
        });
    }

    /**
     * Query data using indexes
     */
    async query<T>(
        storeName: string,
        indexName: string,
        value: IDBValidKey,
        direction: IDBCursorDirection = 'next'
    ): Promise<T[]> {
        const db = await this.initialize();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const index = store.index(indexName);
            const request = index.openCursor(IDBKeyRange.only(value), direction);

            const results: T[] = [];

            request.onerror = () => {
                reject(new Error(`Failed to query ${storeName}: ${request.error?.message}`));
            };

            request.onsuccess = () => {
                const cursor = request.result;
                if (cursor) {
                    results.push(cursor.value);
                    cursor.continue();
                } else {
                    resolve(results);
                }
            };
        });
    }

    /**
     * Count records in a store
     */
    async count(storeName: string): Promise<number> {
        const db = await this.initialize();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.count();

            request.onerror = () => {
                reject(new Error(`Failed to count ${storeName}: ${request.error?.message}`));
            };

            request.onsuccess = () => {
                resolve(request.result);
            };
        });
    }

    /**
     * Clear all data from a store
     */
    async clear(storeName: string): Promise<void> {
        const db = await this.initialize();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.clear();

            request.onerror = () => {
                reject(new Error(`Failed to clear ${storeName}: ${request.error?.message}`));
            };

            request.onsuccess = () => {
                resolve();
            };
        });
    }

    /**
     * Close the database connection
     */
    close(): void {
        if (this.db) {
            this.db.close();
            this.db = null;
            this.initPromise = null;
            console.log('📤 Database connection closed');
        }
    }

    /**
     * Delete the entire database
     */
    static async deleteDatabase(dbName: string = 'AdventuresGameDB'): Promise<void> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.deleteDatabase(dbName);

            request.onerror = () => {
                reject(new Error(`Failed to delete database: ${request.error?.message}`));
            };

            request.onsuccess = () => {
                console.log(`🗑️ Database "${dbName}" deleted successfully`);
                resolve();
            };
        });
    }
}
