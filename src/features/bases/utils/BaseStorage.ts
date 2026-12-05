/**
 * Persistence for bases.
 *
 * A store of its own rather than a field on the session. That keeps the session small, and
 * keeps base data clear of the whole-session saves that `keepGrowOnly` exists to reconcile.
 * A party is a save, so every base belongs to one, and `deleteGame` deletes them with it.
 *
 * Uses the shared AdventuresDB connection declared in shared/utils/StorageSchema.ts.
 */

import { createEntityStore } from '../../../shared/utils/EntityStore';
import { Base } from '../types/Base';

const store = createEntityStore<Base>({
    storeName: 'bases',
    localStorageKey: 'adventures_bases',
    revive: raw => ({
        ...raw,
        createdAt: new Date(raw.createdAt),
        updatedAt: new Date(raw.updatedAt)
    })
});

export const BaseStorage = {
    initialize: () => store.initialize(),
    getAllBases: () => store.getAll(),
    getBaseById: (id: string) => store.getById(id),
    /** One party's bases, oldest first. */
    getBasesForParty: async (partyId: string): Promise<Base[]> =>
        (await store.getAll())
            .filter(base => base.partyId === partyId)
            .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    saveBase: (base: Base) => store.save({ ...base, updatedAt: new Date() }),
    deleteBase: (id: string) => store.remove(id),
    /** Every base a party owns. For deleting a game. */
    deleteBasesForParty: async (partyId: string): Promise<void> => {
        const owned = (await store.getAll()).filter(base => base.partyId === partyId);
        await Promise.all(owned.map(base => store.remove(base.id)));
    },
    clearAll: () => store.clear(),
    isUsingFallback: () => store.isUsingFallback()
};
