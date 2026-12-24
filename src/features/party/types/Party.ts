/**
 * Party model.
 *
 * Per ADR-002 (docs/Development-Plan.md), the party is a first-class entity from Slice 0 —
 * movement, turn order and combat are all built for 4-6 members from the start, because
 * widening them later is the most expensive retrofit in the project.
 *
 * Members are referenced by character id rather than embedded. `Character` already carries
 * full Race / Class / Profession / Background / Avatar snapshots, so embedding party members
 * would duplicate all of that and let the two copies drift.
 */

import { Price } from '../../items/types/Item';
import type { BaseBlueprint } from '../../bases/types/Base';
import type { Animal } from '../../bases/data/Animals';

export const PARTY_LIMITS = {
    /**
     * A game BEGINS here. The player starts with a single created character and grows the
     * party by finding companions through exploration and discovery, so solo play is a
     * fully supported state, not a degenerate one.
     */
    STARTING_ACTIVE_MEMBERS: 1,
    MIN_ACTIVE_MEMBERS: 1,
    /** The vision's full party is 4-6; 6 is the hard ceiling. */
    MAX_ACTIVE_MEMBERS: 6
} as const;

export interface Party {
    id: string;
    name: string;

    /** Characters currently adventuring. Ordered; see `marchingOrder`. */
    memberIds: string[];

    /** Characters benched at the guild. Swapped in via the guild (Slice 4). */
    reserveIds: string[];

    /**
     * Front-to-back ordering of `memberIds`. Drives formation, encounter placement, and
     * who is reachable in melee. Kept separate from `memberIds` so that reordering the
     * formation does not imply roster changes.
     */
    marchingOrder: string[];

    /** Shared purse. Inventory stays per-character (ADR-006). */
    gold: Price;
    /**
     * Boats and mounts, by id — see `Conveyance.ts`.
     *
     * The one possession that is **not** per-character. A horse is not in anybody’s
     * backpack: the party rides it together, it weighs nothing on a sheet, and changing
     * who leads does not change who owns the boat. Absent on a party saved before they
     * existed, which reads as owning none.
     */
    conveyances?: string[];
    /**
     * The party's crest: its colours, picked once (`bases/data/Decor.ts`). Banners, pennants and
     * tapestries at its bases are drawn in them (`game-map/utils/TerrainPictures.setCrest`).
     */
    crest?: { colour: string; secondary: string };
    /** Decor recipes the party has bought from a specialist merchant (`bases/utils/Visitors.ts`), by id. */
    knownRecipes?: string[];
    /** Farm animals the party has, bought or tamed, until it pens them at a base (`bases/utils/Animals.ts`). */
    animals?: Animal[];

    /**
     * Designs saved from the party's bases, to stamp down at any of them — see
     * `bases/utils/Blueprints.ts`. Absent reads as none.
     */
    blueprints?: BaseBlueprint[];

    /** Seed for this party's own derived randomness (hiring offers, etc.). */
    seed: number;

    createdAt: Date;
    updatedAt: Date;
}

export interface PartyValidationResult {
    valid: boolean;
    errors: string[];
}

const emptyPurse = (): Price => ({ gold: 0, silver: 0, copper: 0 });

export const createParty = (options: {
    name?: string;
    memberIds?: string[];
    reserveIds?: string[];
    gold?: Price;
    seed?: number;
} = {}): Party => {
    const memberIds = options.memberIds ? [...options.memberIds] : [];
    const now = new Date();

    return {
        id: `party_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
        name: options.name ?? 'New Party',
        memberIds,
        reserveIds: options.reserveIds ? [...options.reserveIds] : [],
        // Defaults to roster order; callers reorder deliberately.
        marchingOrder: [...memberIds],
        gold: options.gold ?? emptyPurse(),
        seed: options.seed ?? Math.floor(Math.random() * 0xffffffff),
        createdAt: now,
        updatedAt: now
    };
};

/**
 * Structural validation. Returns every problem rather than the first, so a caller can
 * present them together.
 */
export const validateParty = (party: Party): PartyValidationResult => {
    const errors: string[] = [];

    if (party.memberIds.length > PARTY_LIMITS.MAX_ACTIVE_MEMBERS) {
        errors.push(`A party may hold at most ${PARTY_LIMITS.MAX_ACTIVE_MEMBERS} active members`);
    }

    const duplicateActive = party.memberIds.filter((id, i) => party.memberIds.indexOf(id) !== i);
    if (duplicateActive.length > 0) {
        errors.push(`Duplicate active member(s): ${[...new Set(duplicateActive)].join(', ')}`);
    }

    const inBoth = party.memberIds.filter(id => party.reserveIds.includes(id));
    if (inBoth.length > 0) {
        errors.push(`Member(s) both active and in reserve: ${inBoth.join(', ')}`);
    }

    const orderSet = new Set(party.marchingOrder);
    if (orderSet.size !== party.marchingOrder.length) {
        errors.push('Marching order contains duplicates');
    }
    const missingFromOrder = party.memberIds.filter(id => !orderSet.has(id));
    if (missingFromOrder.length > 0) {
        errors.push(`Marching order is missing member(s): ${missingFromOrder.join(', ')}`);
    }
    const strayInOrder = party.marchingOrder.filter(id => !party.memberIds.includes(id));
    if (strayInOrder.length > 0) {
        errors.push(`Marching order references non-member(s): ${strayInOrder.join(', ')}`);
    }

    return { valid: errors.length === 0, errors };
};

/**
 * Start a new game: a party of exactly one, built around the player's created character.
 * Companions are added later via `addMember` as they are found.
 */
export const createSoloParty = (characterId: string, name?: string): Party =>
    createParty({ name: name ?? 'Lone Wanderer', memberIds: [characterId] });

/**
 * Add a character to the active roster, keeping marching order consistent.
 *
 * This is the recruitment seam. The primary source is exploration and discovery — meeting a
 * companion in the world — with guild hiring as a secondary route (Slice 4).
 */
export const addMember = (party: Party, characterId: string): Party => {
    if (party.memberIds.includes(characterId)) return party;
    if (party.memberIds.length >= PARTY_LIMITS.MAX_ACTIVE_MEMBERS) {
        throw new Error(`Party is full (${PARTY_LIMITS.MAX_ACTIVE_MEMBERS} members)`);
    }
    return {
        ...party,
        memberIds: [...party.memberIds, characterId],
        reserveIds: party.reserveIds.filter(id => id !== characterId),
        marchingOrder: [...party.marchingOrder, characterId],
        updatedAt: new Date()
    };
};

/** Move an active member to the reserve roster. */
export const benchMember = (party: Party, characterId: string): Party => {
    if (!party.memberIds.includes(characterId)) return party;
    return {
        ...party,
        memberIds: party.memberIds.filter(id => id !== characterId),
        marchingOrder: party.marchingOrder.filter(id => id !== characterId),
        reserveIds: party.reserveIds.includes(characterId)
            ? party.reserveIds
            : [...party.reserveIds, characterId],
        updatedAt: new Date()
    };
};

/** Swap an active member for one in reserve, preserving the formation slot. */
export const swapMember = (party: Party, activeId: string, reserveId: string): Party => {
    if (!party.memberIds.includes(activeId)) {
        throw new Error(`${activeId} is not an active party member`);
    }
    if (!party.reserveIds.includes(reserveId)) {
        throw new Error(`${reserveId} is not in the reserve roster`);
    }
    const replace = (ids: string[]) => ids.map(id => (id === activeId ? reserveId : id));
    return {
        ...party,
        memberIds: replace(party.memberIds),
        marchingOrder: replace(party.marchingOrder),
        reserveIds: party.reserveIds.map(id => (id === reserveId ? activeId : id)),
        updatedAt: new Date()
    };
};

/** Reorder the formation. Must be a permutation of the active roster. */
export const setMarchingOrder = (party: Party, order: string[]): Party => {
    const sameLength = order.length === party.memberIds.length;
    const samePeople = order.every(id => party.memberIds.includes(id));
    if (!sameLength || !samePeople || new Set(order).size !== order.length) {
        throw new Error('Marching order must be a permutation of the active roster');
    }
    return { ...party, marchingOrder: [...order], updatedAt: new Date() };
};
