/**
 * A small IndexedDB-backed entity store with a localStorage fallback.
 *
 * `CharacterStorage`, `RoomStorage` and `ItemStorage` each hand-rolled this same pattern.
 * Slice 0 adds a fourth store (parties) and Slices 1 and 3 add two more (sessions, world),
 * so the boilerplate is factored out here rather than copied again.
 *
 * Two deliberate improvements over the hand-rolled versions:
 *
 * 1. **Lazy auto-initialization.** The existing stores fall back to localStorage whenever
 *    their `db` handle is null — including when `initialize()` simply has not been called
 *    yet. That reads the wrong backing store and then writes to it, silently splitting the
 *    data. `RaceModifierMigration` has an explicit comment working around exactly this.
 *    Here, every operation awaits initialization first, so the bug cannot occur.
 *
 * 2. **A `revive` hook.** Persisted records lose their Date types. Each store declares how
 *    to rehydrate once, instead of every read path remembering to do it.
 */

import { openDatabase as openSharedDatabase } from './StorageSchema';

export interface StoredEntity {
    id: string;
}

export interface EntityStoreOptions<T extends StoredEntity> {
    /**
     * Object store name. Must be declared in `SCHEMA.stores` (shared/utils/StorageSchema.ts)
     * — the schema owns creation, so a store not declared there will not exist.
     */
    storeName: string;
    /** Key used by the localStorage fallback. */
    localStorageKey: string;
    /** Rehydrate a raw persisted record — typically restoring Date fields. */
    revive?: (raw: T) => T;
}

export interface EntityStore<T extends StoredEntity> {
    /** Opens the database. Optional — every method does this itself. */
    initialize(): Promise<void>;
    getAll(): Promise<T[]>;
    getById(id: string): Promise<T | null>;
    save(entity: T): Promise<void>;
    saveAll(entities: T[]): Promise<void>;
    remove(id: string): Promise<void>;
    clear(): Promise<void>;
    /** True when running on the localStorage fallback rather than IndexedDB. */
    isUsingFallback(): boolean;
}

export const createEntityStore = <T extends StoredEntity>(
    options: EntityStoreOptions<T>
): EntityStore<T> => {
    const { storeName, localStorageKey, revive } = options;

    let db: IDBDatabase | null = null;
    let initPromise: Promise<void> | null = null;

    const reviveOne = (raw: T): T => (revive ? revive(raw) : raw);

    /**
     * Open via the shared schema registry rather than a private database.
     *
     * Every store shares one connection and one version, so creation order can no longer
     * decide what the database contains (ADR-008).
     */
    const openConnection = (): Promise<void> =>
        openSharedDatabase().then(shared => {
            // Guard against a store that exists in code but not in the schema.
            if (shared && !shared.objectStoreNames.contains(storeName)) {
                console.warn(`[${storeName}] not declared in SCHEMA, using localStorage`);
                db = null;
                return;
            }
            db = shared;
        });

    // Initialization is memoised, so concurrent callers share one open request.
    const ensureReady = (): Promise<void> => {
        if (!initPromise) initPromise = openConnection();
        return initPromise;
    };

    // ---- localStorage fallback -------------------------------------------------

    const readFallback = (): T[] => {
        try {
            const raw = localStorage.getItem(localStorageKey);
            if (!raw) return [];
            const parsed: unknown = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed.map(entry => reviveOne(entry as T)) : [];
        } catch (error) {
            console.error(`[${storeName}] Failed to read fallback storage:`, error);
            return [];
        }
    };

    const writeFallback = (entities: T[]): void => {
        try {
            localStorage.setItem(localStorageKey, JSON.stringify(entities));
        } catch (error) {
            console.error(`[${storeName}] Failed to write fallback storage:`, error);
        }
    };

    // ---- IndexedDB helpers -----------------------------------------------------

    const runRequest = <R>(
        mode: IDBTransactionMode,
        operation: (store: IDBObjectStore) => IDBRequest<R>
    ): Promise<R> =>
        new Promise<R>((resolve, reject) => {
            const transaction = db!.transaction([storeName], mode);
            const request = operation(transaction.objectStore(storeName));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });

    return {
        initialize: ensureReady,

        isUsingFallback: () => db === null,

        async getAll(): Promise<T[]> {
            await ensureReady();
            if (!db) return readFallback();
            const rows = await runRequest<T[]>('readonly', store => store.getAll());
            return rows.map(reviveOne);
        },

        async getById(id: string): Promise<T | null> {
            await ensureReady();
            if (!db) return readFallback().find(entity => entity.id === id) ?? null;
            const row = await runRequest<T | undefined>('readonly', store => store.get(id));
            return row ? reviveOne(row) : null;
        },

        async save(entity: T): Promise<void> {
            await ensureReady();
            if (!db) {
                const all = readFallback();
                const index = all.findIndex(existing => existing.id === entity.id);
                if (index >= 0) all[index] = entity;
                else all.push(entity);
                writeFallback(all);
                return;
            }
            await runRequest('readwrite', store => store.put(entity));
        },

        async saveAll(entities: T[]): Promise<void> {
            await ensureReady();
            if (!db) {
                const all = readFallback();
                entities.forEach(entity => {
                    const index = all.findIndex(existing => existing.id === entity.id);
                    if (index >= 0) all[index] = entity;
                    else all.push(entity);
                });
                writeFallback(all);
                return;
            }
            // One transaction for the whole batch, so a partial write cannot land.
            await new Promise<void>((resolve, reject) => {
                const transaction = db!.transaction([storeName], 'readwrite');
                const store = transaction.objectStore(storeName);
                entities.forEach(entity => store.put(entity));
                transaction.oncomplete = () => resolve();
                transaction.onerror = () => reject(transaction.error);
            });
        },

        async remove(id: string): Promise<void> {
            await ensureReady();
            if (!db) {
                writeFallback(readFallback().filter(entity => entity.id !== id));
                return;
            }
            await runRequest('readwrite', store => store.delete(id));
        },

        async clear(): Promise<void> {
            await ensureReady();
            if (!db) {
                writeFallback([]);
                return;
            }
            await runRequest('readwrite', store => store.clear());
        }
    };
};
