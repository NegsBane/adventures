/**
 * A fresh IndexedDB per test, for anything that touches a real store.
 *
 * Lifted out of `SpellStorage.test.ts` when the component tests needed the same thing. It is
 * three lines of knowledge and every one of them is the sort that is learned once, painfully:
 * **missing any of the three hangs the run rather than failing it**, because an open
 * IndexedDB handle keeps the event loop alive, so Jest finishes the tests and then simply
 * never exits.
 *
 *   1. The **connection**, via `close()`. `deleteDatabase` blocks for ever against an open
 *      handle, and the blocked event is not an error.
 *   2. The `GameStorageManager` **singleton**, which memoises that connection on a static.
 *   3. Each storage class's own cached manager, which is a second static.
 *
 * Reset all three or the isolation is imaginary: the next test reuses the last one's handle
 * and passes for the wrong reason.
 *
 * The caller names the storage classes it used, because the alternative is importing every
 * store in the game into every test that touches one.
 */

/** A storage class as far as this is concerned: something with a memoised manager on it. */
type Cached = { storage?: unknown };

export const wipeStorage = async (...used: unknown[]): Promise<void> => {
    const { GameStorageManager } = await import('../shared/utils/GameStorageManager');

    const statics = GameStorageManager as unknown as { instance?: { close(): void } };
    statics.instance?.close();
    statics.instance = undefined;

    used.forEach(one => { (one as Cached).storage = null; });

    await new Promise<void>(resolve => {
        const request = indexedDB.deleteDatabase('AdventuresGameDB');
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
        request.onblocked = () => resolve();
    });
};
