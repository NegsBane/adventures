/**
 * Stationed members — the plan's *Party, workers & travel*.
 *
 * "Stationed" means benched at a base, and is kept apart from the guild's bench on purpose:
 *
 * - **Leaving somebody here** takes them out of the party's active roster and puts a station on
 *   the base (`BaseStation`). They are not on the guild's bench (`Party.reserveIds`), so no guild
 *   lists them: they can only be picked up here.
 * - **Taking them back** puts them back in the active roster, if there is room.
 * - **The last active member** can never be left behind: somebody has to go on.
 * - **A member on the guild's bench** has to rejoin the party at a guild before being stationed.
 *   A base has nobody to hand them over.
 *
 * A stationed member stands on the base's map as a figure, as a townsperson stands in a town:
 * drawn from the base, never a token on the map, so no roster change moves them and no fight
 * counts them. Where they are at an hour of the day is worked out from their role (`Posts.ts`);
 * where they were left, or the nearest tile free to stand on if that ground is built over since, is
 * their place when they have none (`standingSpots`).
 *
 * Pure: every change hands back a new party and a new base for the caller to save.
 */

import type { WorkKind } from '../../live-world/types';
import { Position } from '../../room-editor/types/Room';
import { Party, addMember, PARTY_LIMITS } from '../../party/types/Party';
import { Character } from '../../character-builder/types/Character';
import { formatDate } from '../../world/types/Calendar';
import { Base, BaseStation } from '../types/Base';
import { campCellAt, isCleared, layerOf, storedTile, tileKey } from './BaseTiles';
import { tileRecipe } from '../data/TileRecipes';
import { heldDenAt } from './Dens';

/** Who is stationed at a base, in the order they were left. */
export const stationsAt = (base: Base): BaseStation[] => base.stationed ?? [];

/** Where a character is stationed, if they are, among a party's bases. */
export const stationOf = (bases: Base[], characterId: string): { base: Base; station: BaseStation } | null => {
    for (const base of bases) {
        const station = stationsAt(base).find(one => one.characterId === characterId);
        if (station) return { base, station };
    }
    return null;
};

/** Everybody stationed at any of a party's bases. */
export const stationedIds = (bases: Base[]): string[] =>
    bases.flatMap(base => stationsAt(base).map(one => one.characterId));

/** Why a member cannot be left at this base, or `null` if they can. */
export const stationRefusal = (options: {
    party: Party;
    bases: Base[];
    characterId: string;
    /** Their name, for the sentence. */
    name: string;
}): string | null => {
    const { party, bases, characterId, name } = options;
    const already = stationOf(bases, characterId);
    if (already) return `${name} is already stationed at ${already.base.name}.`;
    if (party.reserveIds.includes(characterId)) {
        return `${name} is on the guild's bench. Take them back into the party at a guild first, then leave them here.`;
    }
    if (!party.memberIds.includes(characterId)) return `${name} is not with the party.`;
    if (party.memberIds.length <= PARTY_LIMITS.MIN_ACTIVE_MEMBERS) {
        return `${name} is the last of the party. Somebody has to go on.`;
    }
    return null;
};

/** Leave a member at a base. Check `stationRefusal` first; this does not. */
export const stationMember = (options: {
    party: Party;
    base: Base;
    characterId: string;
    day: number;
    at: Position;
}): { party: Party; base: Base } => {
    const { party, base, characterId, day, at } = options;
    return {
        party: {
            ...party,
            memberIds: party.memberIds.filter(id => id !== characterId),
            marchingOrder: party.marchingOrder.filter(id => id !== characterId),
            updatedAt: new Date()
        },
        base: {
            ...base,
            stationed: [...stationsAt(base), { characterId, since: day, at: { ...at }, role: null }],
            updatedAt: new Date()
        }
    };
};

/** Why a stationed member cannot rejoin the party, or `null` if they can. */
export const rejoinRefusal = (options: {
    party: Party;
    base: Base;
    characterId: string;
    name: string;
}): string | null => {
    const { party, base, characterId, name } = options;
    if (!stationsAt(base).some(one => one.characterId === characterId)) return `${name} is not stationed here.`;
    if (party.memberIds.length >= PARTY_LIMITS.MAX_ACTIVE_MEMBERS) {
        return `The party is full, at ${PARTY_LIMITS.MAX_ACTIVE_MEMBERS}. Leave somebody here first.`;
    }
    return null;
};

/** Take a stationed member back into the party. Check `rejoinRefusal` first; this does not. */
export const rejoinMember = (options: { party: Party; base: Base; characterId: string }): { party: Party; base: Base } => {
    const { party, base, characterId } = options;
    return {
        party: addMember(party, characterId),
        base: {
            ...base,
            stationed: stationsAt(base).filter(one => one.characterId !== characterId),
            updatedAt: new Date()
        }
    };
};

/**
 * Put right a party and its bases that disagree: anybody both in the party (active or on the
 * guild's bench) and stationed is in the party, and their station goes.
 *
 * A change of station saves two records, the party and the base. If only one of them was saved,
 * the member is in both, and the party is the one to trust. Hands back only the bases changed.
 */
export const reconcileStations = (party: Party, bases: Base[]): Base[] => {
    const inParty = new Set([...party.memberIds, ...party.reserveIds]);
    return bases.flatMap(base => {
        const kept = stationsAt(base).filter(one => !inParty.has(one.characterId));
        return kept.length === stationsAt(base).length ? [] : [{ ...base, stationed: kept }];
    });
};

/**
 * Whether somebody can stand on a tile of a base's surface: cleared ground with nothing built on
 * it but a floor or a road, not one of the charter's camp (its fire, chest, bedroll or the way out),
 * and not in a den still held.
 */
export const canStandAt = (base: Base, at: Position): boolean => {
    const layer = layerOf(base, 0);
    if (!layer || !isCleared(layer, at)) return false;
    if (campCellAt(0, at)) return false;
    const built = storedTile(layer, at);
    if (built?.built) {
        const category = built.recipe ? tileRecipe(built.recipe)?.category : undefined;
        if (category !== 'floors' && category !== 'roads') return false;
    }
    return heldDenAt(base, 0, at) === null;
};

/** How far out to look for somewhere to stand, in tiles. */
const SPOT_SEARCH = 16;

/**
 * Where each stationed member stands: where they were left, or the nearest free tile to it, each
 * on a tile of their own. In the order they were left, so the first left keeps their place.
 */
export const standingSpots = (base: Base): Map<string, Position> => {
    const spots = new Map<string, Position>();
    const taken = new Set<string>();
    stationsAt(base).forEach(station => {
        const free = (at: Position) => !taken.has(tileKey(at)) && canStandAt(base, at);
        let found: Position | null = free(station.at) ? station.at : null;
        for (let ring = 1; !found && ring <= SPOT_SEARCH; ring++) {
            for (let dy = -ring; dy <= ring && !found; dy++) {
                for (let dx = -ring; dx <= ring && !found; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
                    const at = { x: station.at.x + dx, y: station.at.y + dy };
                    if (free(at)) found = at;
                }
            }
        }
        if (!found) return;
        taken.add(tileKey(found));
        spots.set(station.characterId, found);
    });
    return spots;
};

/** A member stationed at the base the party is in, for the map and the panels. */
export interface StationedHere {
    character: Character;
    station: BaseStation;
    /** Where they stand at this hour (`Posts.ts`), or `null` if nowhere is free. */
    at: Position | null;
    /** What they are at there, and what they are seen doing in the live world. */
    place?: Position;
    work?: WorkKind;
}

/** How somebody is, in a few words. */
export const statusOf = (character: Character): string => {
    const injuries = (character.injuries ?? []).filter(one => !one.scarred);
    const health = character.currentHealth <= 0
        ? 'Down'
        : character.currentHealth >= character.maxHealth
            ? 'Whole'
            : `Hurt: ${character.currentHealth} of ${character.maxHealth} health`;
    return injuries.length > 0 ? `${health}, with ${injuries.map(one => one.name.toLowerCase()).join(', ')}` : health;
};

/** How long somebody has been stationed, from the day they were left. */
export const stationedFor = (station: BaseStation, day: number): string => {
    const days = Math.max(0, Math.floor(day) - Math.floor(station.since));
    const since = `Here since ${formatDate(station.since)}`;
    return days === 0 ? `${since}, today` : `${since}, ${days} day${days === 1 ? '' : 's'}`;
};
