/**
 * Persistence for runs in progress.
 *
 * Uses the shared AdventuresDB connection declared in shared/utils/StorageSchema.ts.
 */

import { createEntityStore } from '../../../shared/utils/EntityStore';
import { GameSession, migrateSession } from '../types/GameSession';

const store = createEntityStore<GameSession>({
    storeName: 'sessions',
    localStorageKey: 'adventures_sessions',
    // Migrating here rather than at each call site means a save from an older build is
    // repaired once, on the single path every reader shares.
    revive: raw => migrateSession({
        ...raw,
        createdAt: new Date(raw.createdAt),
        updatedAt: new Date(raw.updatedAt)
    })
});

export const SessionStorage = {
    initialize: () => store.initialize(),
    getAllSessions: () => store.getAll(),
    getSessionById: (id: string) => store.getById(id),
    deleteSession: (id: string) => store.remove(id),
    clearAll: () => store.clear(),
    isUsingFallback: () => store.isUsingFallback(),

    saveSession: (session: GameSession) => store.save({ ...session, updatedAt: new Date() }),

    /** The run belonging to a party, if one exists. */
    getSessionForParty: async (partyId: string): Promise<GameSession | null> => {
        const sessions = await store.getAll();
        return sessions.find(session => session.partyId === partyId) ?? null;
    }
};
