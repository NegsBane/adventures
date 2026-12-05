/**
 * Central IndexedDB schema registry — the consolidation ADR-008 deferred to this point.
 *
 * ## The problem it solves
 *
 * IndexedDB creates object stores only inside an `onupgradeneeded` handler, and a database
 * has one version shared by every store in it. When each store opened its own connection
 * with its own version and its own upgrade handler, whichever opened *first* decided what
 * the database contained — so a second store could find its object store missing, or the
 * first could fail outright with a `VersionError`.
 *
 * ADR-008 sidestepped that by giving every store its own database, which works but scatters
 * the data and makes a cross-store migration impossible. With four stores now live, this
 * registry declares them all in one place under one monotonic version, and every store
 * shares a single connection whose upgrade handler creates whatever is missing.
 *
 * ## Adding a store
 *
 * Add an entry to `SCHEMA.stores` and bump `SCHEMA.version`. The upgrade handler creates
 * anything absent, so existing data survives.
 */

export interface StoreSchema {
    name: string;
    keyPath: string;
    indexes?: Array<{ name: string; keyPath: string; unique?: boolean }>;
}

export interface DatabaseSchema {
    name: string;
    version: number;
    stores: StoreSchema[];
}

export const SCHEMA: DatabaseSchema = {
    name: 'AdventuresDB',
    /**
     * Version 2 adds parties, sessions and worlds alongside the original `characters`
     * store, which `CharacterStorage` created at version 1. Version 3 adds `scores`, the
     * hall of fame — see `party/utils/HallOfFame.ts`. Version 4 adds `bases`, the bases a
     * party has founded — see `bases/utils/BaseStorage.ts`.
     */
    version: 4,
    stores: [
        {
            name: 'characters',
            keyPath: 'id',
            indexes: [
                { name: 'name', keyPath: 'name' },
                { name: 'level', keyPath: 'level' },
                { name: 'controlType', keyPath: 'controlType' }
            ]
        },
        { name: 'parties', keyPath: 'id', indexes: [{ name: 'name', keyPath: 'name' }] },
        { name: 'sessions', keyPath: 'id', indexes: [{ name: 'partyId', keyPath: 'partyId' }] },
        { name: 'worlds', keyPath: 'id', indexes: [{ name: 'name', keyPath: 'name' }] },
        { name: 'scores', keyPath: 'id' },
        { name: 'bases', keyPath: 'id', indexes: [{ name: 'partyId', keyPath: 'partyId' }] }
    ]
};

const hasIndexedDb = (): boolean => {
    try {
        return typeof indexedDB !== 'undefined' && indexedDB !== null;
    } catch {
        return false;
    }
};

/** Create any store or index the database is missing. Safe to run on every upgrade. */
const applySchema = (db: IDBDatabase, transaction: IDBTransaction | null): void => {
    SCHEMA.stores.forEach(store => {
        const objectStore = db.objectStoreNames.contains(store.name)
            ? transaction?.objectStore(store.name)
            : db.createObjectStore(store.name, { keyPath: store.keyPath });

        if (!objectStore) return;

        store.indexes?.forEach(index => {
            if (!objectStore.indexNames.contains(index.name)) {
                objectStore.createIndex(index.name, index.keyPath, { unique: index.unique ?? false });
            }
        });
    });
};

/**
 * The single shared connection.
 *
 * Memoised as a promise so concurrent callers await one open request rather than racing
 * several — parallel opens are exactly what produced the version conflicts before.
 */
let connection: Promise<IDBDatabase | null> | null = null;

export const openDatabase = (): Promise<IDBDatabase | null> => {
    if (connection) return connection;

    connection = new Promise<IDBDatabase | null>(resolve => {
        if (!hasIndexedDb()) {
            resolve(null);
            return;
        }

        let request: IDBOpenDBRequest;
        try {
            request = indexedDB.open(SCHEMA.name, SCHEMA.version);
        } catch {
            resolve(null);
            return;
        }

        request.onerror = () => {
            console.warn(`[storage] ${SCHEMA.name} unavailable, using localStorage`);
            resolve(null);
        };

        request.onsuccess = event => resolve((event.target as IDBOpenDBRequest).result);

        request.onupgradeneeded = event => {
            const target = event.target as IDBOpenDBRequest;
            applySchema(target.result, target.transaction);
        };

        // Another tab holds an older version open; fall back rather than hanging.
        request.onblocked = () => {
            console.warn('[storage] upgrade blocked by another tab, using localStorage');
            resolve(null);
        };
    });

    return connection;
};

/** Drop the memoised connection. Tests only. */
export const resetDatabaseConnection = (): void => {
    connection = null;
};
