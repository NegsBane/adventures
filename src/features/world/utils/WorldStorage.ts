/**
 * Persistence for worlds.
 *
 * Stores only what cannot be regenerated: the seed, the spawn origin, and which locations
 * the party has discovered. Terrain and location *placement* are pure functions of the seed
 * (ADR-010), so persisting them would be both wasteful and impossible for an unbounded world.
 *
 * Uses the shared AdventuresDB connection declared in shared/utils/StorageSchema.ts.
 */

import { createEntityStore } from '../../../shared/utils/EntityStore';
import { World } from '../types/World';

const store = createEntityStore<World>({
    storeName: 'worlds',
    localStorageKey: 'adventures_worlds',
    revive: raw => ({
        ...raw,
        createdAt: new Date(raw.createdAt),
        updatedAt: new Date(raw.updatedAt)
    })
});

export const WorldStorage = {
    initialize: () => store.initialize(),
    getAllWorlds: () => store.getAll(),
    getWorldById: (id: string) => store.getById(id),
    deleteWorld: (id: string) => store.remove(id),
    clearAll: () => store.clear(),
    isUsingFallback: () => store.isUsingFallback(),

    saveWorld: (world: World) => store.save({ ...world, updatedAt: new Date() }),

    /** Record a location the party has found. Idempotent. */
    discoverLocation: async (world: World, locationId: string): Promise<World> => {
        if (world.discoveredLocationIds.includes(locationId)) return world;
        const updated: World = {
            ...world,
            discoveredLocationIds: [...world.discoveredLocationIds, locationId],
            updatedAt: new Date()
        };
        await store.save(updated);
        return updated;
    }
};
