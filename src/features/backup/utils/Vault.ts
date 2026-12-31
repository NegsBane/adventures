/**
 * Everything the game keeps in the browser, read at once and written at once.
 *
 * Past the storage classes, on purpose. They stamp what they save with the time of saving and take
 * one record each; a backup wants the records exactly as they lie there, all from one moment, and
 * a restore has to land whole or not at all.
 *
 * ## All or nothing, over two databases
 *
 * The games are in `AdventuresDB`, and one transaction over all of its stores is the moment of
 * truth: it lands or it does not. What the runs have made is in `AdventuresGameDB`, and no
 * transaction reaches over both. So the made items go first, where alone they change nothing, and
 * are put back as they were if the games do not land. What only has to go (`clear`) goes last. A
 * window closed anywhere in between leaves either the old games or the new ones, with all they need.
 *
 * Where the browser has no IndexedDB, the stores are in localStorage (`EntityStore`), and the same
 * order holds there.
 */

import { openDatabase } from '../../../shared/utils/StorageSchema';
import { GameStorageManager } from '../../../shared/utils/GameStorageManager';
import { loadCatalogue } from '../../../shared/utils/Assets';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { EnhancedItemStorage } from '../../items/utils/EnhancedItemStorage';
import { withTiers } from '../../items/utils/Tiers';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { BackupError, emptyShelf, Shelf, ShelfName, Stored } from './Format';

/** The stores of `AdventuresDB`, and where each is when there is no database. */
const GAMES: Record<Exclude<ShelfName, 'items'>, string> = {
    characters: 'adventures_characters',
    parties: 'adventures_parties',
    sessions: 'adventures_sessions',
    worlds: 'adventures_worlds',
    scores: 'adventures_scores',
    bases: 'adventures_bases'
};
const GAME_STORES = Object.keys(GAMES) as Array<Exclude<ShelfName, 'items'>>;
const ITEMS_KEY = 'adventures_items';

/** Kept in localStorage but no choice of the player's: the stores above, and what has been corrected here. */
const NOT_SETTINGS = new Set([
    ...Object.values(GAMES), ITEMS_KEY,
    'adventures_race_modifier_migration_v1', 'adventures_shield_merge_v1', 'adventures_migration_completed'
]);

export const isSettingKey = (key: string): boolean => key.startsWith('adventures') && !NOT_SETTINGS.has(key);

export interface Change {
    /** Everything there is goes first: a full restore. */
    clear?: boolean;
    remove?: Partial<Record<ShelfName, string[]>>;
    put: Shelf;
    /** With `clear`: the choices about how the game is shown, in place of those here. */
    settings?: Record<string, string>;
}

/* ---- localStorage ---------------------------------------------------------- */

const readText = (key: string): string | null => {
    try {
        return window.localStorage.getItem(key) ?? null;
    } catch {
        return null;
    }
};

const writeText = (key: string, value: string | null): void => {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
};

const readList = (key: string): Stored[] => {
    try {
        const list: unknown = JSON.parse(readText(key) ?? '[]');
        return Array.isArray(list) ? list as Stored[] : [];
    } catch {
        return [];
    }
};

export const readSettings = (): Record<string, string> => {
    const found: Record<string, string> = {};
    try {
        for (let at = 0; at < window.localStorage.length; at++) {
            const key = window.localStorage.key(at);
            const value = key !== null && isSettingKey(key) ? readText(key) : null;
            if (key !== null && value !== null) found[key] = value;
        }
    } catch {
        /* A browser that keeps nothing has no choices to back up. */
    }
    return found;
};

/** Puts these in place of the choices here, and answers how to put the old ones back. */
const swapSettings = (next: Record<string, string>): (() => void) => {
    const before = readSettings();
    const put = (from: Record<string, string>, to: Record<string, string>) => {
        Object.keys(from).filter(key => !(key in to)).forEach(key => writeText(key, null));
        Object.entries(to).forEach(([key, value]) => writeText(key, value));
    };
    const back = () => put(readSettings(), before);
    try {
        put(before, Object.fromEntries(Object.entries(next).filter(([key]) => isSettingKey(key))));
    } catch (error) {
        back();
        throw error;
    }
    return back;
};

/* ---- Items ----------------------------------------------------------------- */

/** The ids of the items that come with the game: they are in its files, and never in a backup. */
export const shippedItemIds = async (): Promise<Set<string>> =>
    new Set(withTiers(await loadCatalogue<Item>('items.json', () => ALL_ITEMS)).map(item => item.id));

const itemsDatabase = async (): Promise<IDBDatabase | null> => {
    try {
        await EnhancedItemStorage.initialize();
        return await GameStorageManager.getInstance().initialize();
    } catch {
        return null;
    }
};

/* ---- Transactions ---------------------------------------------------------- */

/**
 * One transaction, over when it has truly landed.
 *
 * Told by `oncomplete`, not by the last request: a disk that is full is found out at the very end,
 * after every request has succeeded, and only `onabort` says so.
 */
const inOne = <T>(db: IDBDatabase, stores: string[], mode: IDBTransactionMode, work: (transaction: IDBTransaction) => () => T): Promise<T> =>
    new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(stores, mode);
        let result: () => T;
        let thrown: unknown = null;
        transaction.oncomplete = () => resolve(result());
        transaction.onabort = () => reject(thrown ?? transaction.error ?? new Error('The write was stopped.'));
        try {
            result = work(transaction);
        } catch (error) {
            /* What was already asked for is taken back. */
            thrown = error;
            transaction.abort();
        }
    });

const readAll = <Name extends string>(db: IDBDatabase, stores: Name[]): Promise<Record<Name, Stored[]>> =>
    inOne(db, stores, 'readonly', transaction => {
        const asked = stores.map(name => [name, transaction.objectStore(name).getAll()] as const);
        return () => Object.fromEntries(asked.map(([name, request]) => [name, request.result as Stored[]])) as Record<Name, Stored[]>;
    });

/** Puts and removes items, and answers how to undo exactly that. */
const changeItems = async (db: IDBDatabase | null, put: Stored[], gone: string[]): Promise<() => Promise<void>> => {
    if (put.length === 0 && gone.length === 0) return async () => undefined;
    const touched = new Set([...put.map(one => one.id), ...gone]);

    if (!db) {
        const before = readText(ITEMS_KEY);
        writeText(ITEMS_KEY, JSON.stringify([...readList(ITEMS_KEY).filter(one => !touched.has(one.id)), ...put]));
        return async () => writeText(ITEMS_KEY, before);
    }
    const before = (await readAll(db, ['items'])).items.filter(one => touched.has(one.id));
    const write = (puts: Stored[], removes: string[]) => inOne(db, ['items'], 'readwrite', transaction => {
        const store = transaction.objectStore('items');
        removes.forEach(id => store.delete(id));
        puts.forEach(one => store.put(one));
        return () => undefined;
    });
    await write(put, gone);
    const had = new Set(before.map(one => one.id));
    return () => write(before, put.map(one => one.id).filter(id => !had.has(id)));
};

/* ---- The two things this file is for --------------------------------------- */

/** All of it, from one moment, with only those items that did not come with the game. */
export const readShelf = async (): Promise<Shelf> => {
    /* First, since it may still have to bring characters over from where an older build kept them. */
    await CharacterStorage.initialize();
    const db = await openDatabase();
    const games = db
        ? await readAll(db, GAME_STORES)
        : Object.fromEntries(GAME_STORES.map(name => [name, readList(GAMES[name])])) as Record<ShelfName, Stored[]>;

    const itemsDb = await itemsDatabase();
    const items = itemsDb ? (await readAll(itemsDb, ['items'])).items : readList(ITEMS_KEY);
    const shipped = await shippedItemIds();
    return { ...emptyShelf(), ...games, items: items.filter(one => !shipped.has(one.id)) };
};

const isFull = (error: unknown): boolean => (error as { name?: string } | null)?.name === 'QuotaExceededError';

/** Writes it all, or leaves everything as it was and says why. */
export const writeShelf = async (change: Change): Promise<void> => {
    const { clear = false, put, remove = {}, settings } = change;
    const db = await openDatabase();
    const itemsDb = await itemsDatabase();
    /* Undone in the opposite order. */
    const undo: Array<() => void | Promise<void>> = [];

    try {
        if (clear && settings) undo.unshift(swapSettings(settings));
        undo.unshift(await changeItems(itemsDb, put.items, remove.items ?? []));

        if (db) {
            await inOne(db, GAME_STORES, 'readwrite', transaction => {
                GAME_STORES.forEach(name => {
                    const store = transaction.objectStore(name);
                    if (clear) store.clear();
                    remove[name]?.forEach(id => store.delete(id));
                    put[name].forEach(one => store.put(one));
                });
                return () => undefined;
            });
        } else {
            GAME_STORES.forEach(name => {
                const before = readText(GAMES[name]);
                const replaced = new Set([...(remove[name] ?? []), ...put[name].map(one => one.id)]);
                const kept = clear ? [] : readList(GAMES[name]).filter(one => !replaced.has(one.id));
                undo.unshift(() => writeText(GAMES[name], before));
                writeText(GAMES[name], JSON.stringify([...kept, ...put[name]]));
            });
        }
    } catch (error) {
        console.error('A backup could not be written, and everything is put back:', error);
        for (const step of undo) {
            try {
                await step();
            } catch (undoError) {
                console.error('Could not put something back:', undoError);
            }
        }
        throw isFull(error)
            ? new BackupError('full', 'There is not enough room for this backup in the browser. Everything here is as it was.')
            : new BackupError('failed', 'The backup could not be written. Everything here is as it was.');
    }

    if (!clear) return;
    /* The new games have landed. What is left of the old ones is only taking up room. */
    try {
        const [shipped, kept] = [await shippedItemIds(), new Set(put.items.map(one => one.id))];
        const items = itemsDb ? (await readAll(itemsDb, ['items'])).items : readList(ITEMS_KEY);
        await changeItems(itemsDb, [], items.map(one => one.id).filter(id => !shipped.has(id) && !kept.has(id)));
        /* An older build's characters, which `CharacterStorage` would bring back on the next start. */
        if (db) writeText(GAMES.characters, null);
    } catch (error) {
        console.error('Could not clear away what an old game had made:', error);
    }
};
