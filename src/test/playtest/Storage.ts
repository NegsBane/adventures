/**
 * The stores, in memory, so a playthrough is a real save.
 *
 * The component tests mock each store with `jest.fn()` and hand back fixed answers, which is
 * right for asking *does this screen do that*. It is wrong for playing: a stub that always
 * returns the same party cannot be walked through a day, because nothing the game writes
 * comes back.
 *
 * So these are working stores with the real shapes — a run started here can be played,
 * saved, reloaded and switched to, exactly as in the browser. The only thing missing is
 * IndexedDB, and what IndexedDB adds is durability across reloads rather than behaviour.
 *
 * `reset()` is the whole of the lifecycle. Every store is a `Map`.
 */

import { Character } from '../../features/character-builder/types/Character';
import { Party } from '../../features/party/types/Party';
import { GameSession } from '../../features/game-map/types/GameSession';
import { World } from '../../features/world/types/World';
import { Room } from '../../features/room-editor/types/Room';
import { Item } from '../../features/items/types/Item';
import { Base } from '../../features/bases/types/Base';

export interface Shelf {
    characters: Map<string, Character>;
    parties: Map<string, Party>;
    sessions: Map<string, GameSession>;
    worlds: Map<string, World>;
    rooms: Map<string, Room>;
    items: Item[];
    bases: Map<string, Base>;
    /** Every write, in order, so a playthrough can be asked what it actually persisted. */
    writes: string[];
}

export const shelf: Shelf = {
    characters: new Map(),
    parties: new Map(),
    sessions: new Map(),
    worlds: new Map(),
    rooms: new Map(),
    items: [],
    bases: new Map(),
    writes: []
};

export const resetShelf = (items: Item[] = []): void => {
    shelf.characters.clear();
    shelf.parties.clear();
    shelf.sessions.clear();
    shelf.worlds.clear();
    shelf.rooms.clear();
    shelf.items = items;
    shelf.bases.clear();
    shelf.writes = [];
};

const note = (what: string): void => { shelf.writes.push(what); };

/* ---- the store surfaces the game actually calls -------------------------- */

export const characterShelf = {
    getAllCharacters: async (): Promise<Character[]> => [...shelf.characters.values()],
    getCharacterById: async (id: string): Promise<Character | null> =>
        shelf.characters.get(id) ?? null,
    saveCharacter: async (character: Character): Promise<void> => {
        shelf.characters.set(character.id, character);
        note(`character:${character.name}`);
    },
    deleteCharacter: async (id: string): Promise<void> => {
        shelf.characters.delete(id);
        note(`character-gone:${id}`);
    },
    initialize: async (): Promise<void> => undefined
};

export const partyShelf = {
    getAllParties: async (): Promise<Party[]> => [...shelf.parties.values()],
    getPartyById: async (id: string): Promise<Party | null> => shelf.parties.get(id) ?? null,
    saveParty: async (party: Party): Promise<void> => {
        /*
         * Stamped on write, as the real store does.
         *
         * `updatedAt` is what decides which game resumes, so a shelf that did not touch it
         * would make switching games silently do nothing — which is a behaviour worth
         * being able to play through rather than a detail of persistence.
         */
        shelf.parties.set(party.id, { ...party, updatedAt: new Date() });
        note(`party:${party.name}`);
    },
    deleteParty: async (id: string): Promise<void> => { shelf.parties.delete(id); },
    clearAll: async (): Promise<void> => { shelf.parties.clear(); }
};

export const sessionShelf = {
    getSessionForParty: async (partyId: string): Promise<GameSession | null> =>
        [...shelf.sessions.values()].find(one => one.partyId === partyId) ?? null,
    saveSession: async (session: GameSession): Promise<void> => {
        shelf.sessions.set(session.id, session);
        note(`session:day-${session.dayNumber}`);
    },
    deleteSession: async (id: string): Promise<void> => { shelf.sessions.delete(id); },
    clearAll: async (): Promise<void> => { shelf.sessions.clear(); }
};

export const worldShelf = {
    getWorldById: async (id: string): Promise<World | null> => shelf.worlds.get(id) ?? null,
    saveWorld: async (world: World): Promise<void> => {
        shelf.worlds.set(world.id, world);
        note(`world:${world.name}`);
    },
    deleteWorld: async (id: string): Promise<void> => { shelf.worlds.delete(id); },
    clearAll: async (): Promise<void> => { shelf.worlds.clear(); },
    discoverLocation: async (world: World, locationId: string): Promise<World> => {
        if (world.discoveredLocationIds.includes(locationId)) return world;

        const updated: World = {
            ...world,
            discoveredLocationIds: [...world.discoveredLocationIds, locationId]
        };

        shelf.worlds.set(updated.id, updated);
        note(`discovered:${locationId}`);
        return updated;
    }
};

export const itemShelf = {
    loadItemsWithValidation: async (): Promise<Item[]> => shelf.items,
    loadItems: async (): Promise<Item[]> => shelf.items,
    saveItems: async (items: Item[]): Promise<void> => { shelf.items = items; },
    keepItem: async (item: Item): Promise<void> => { shelf.items = [...shelf.items, item]; }
};

export const baseShelf = {
    initialize: async (): Promise<void> => undefined,
    getAllBases: async (): Promise<Base[]> => [...shelf.bases.values()],
    getBaseById: async (id: string): Promise<Base | null> => shelf.bases.get(id) ?? null,
    getBasesForParty: async (partyId: string): Promise<Base[]> =>
        [...shelf.bases.values()].filter(one => one.partyId === partyId),
    saveBase: async (base: Base): Promise<void> => {
        shelf.bases.set(base.id, base);
        note(`base:${base.name}`);
    },
    deleteBase: async (id: string): Promise<void> => { shelf.bases.delete(id); },
    deleteBasesForParty: async (partyId: string): Promise<void> => {
        [...shelf.bases.values()].filter(one => one.partyId === partyId).forEach(one => shelf.bases.delete(one.id));
    },
    clearAll: async (): Promise<void> => { shelf.bases.clear(); },
    isUsingFallback: (): boolean => false
};
