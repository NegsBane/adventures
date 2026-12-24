/**
 * Persistence for parties. Built on the shared EntityStore (ADR-004 keeps this separate
 * from runtime session state, which arrives in Slice 1).
 *
 * Uses the shared `AdventuresDB` connection declared in `shared/utils/StorageSchema.ts`,
 * which owns store creation and versioning for every store (ADR-008, now resolved).
 */

import { createEntityStore } from '../../../shared/utils/EntityStore';
import { Party } from '../types/Party';

const store = createEntityStore<Party>({
    storeName: 'parties',
    localStorageKey: 'adventures_parties',
    revive: raw => ({
        ...raw,
        createdAt: new Date(raw.createdAt),
        updatedAt: new Date(raw.updatedAt)
    })
});

export const PartyStorage = {
    initialize: () => store.initialize(),
    getAllParties: () => store.getAll(),
    getPartyById: (id: string) => store.getById(id),
    deleteParty: (id: string) => store.remove(id),
    clearAll: () => store.clear(),
    isUsingFallback: () => store.isUsingFallback(),

    saveParty: (party: Party) => store.save({ ...party, updatedAt: new Date() })
};
