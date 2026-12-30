/**
 * Founding a base: where it may go, what it costs, and what the party finds when it gets there.
 *
 * ## Where
 *
 * - **At least `MIN_FOUNDING_DISTANCE` tiles from any town, dungeon or base**, counted the
 *   way the overland is walked: eight ways, so a diagonal step is one tile. Seeded places
 *   count whether or not the party has found them, because they are there either way.
 * - **Not on a resource node** that still has something in it. A used-up node is gone from
 *   the map, so its tile is open ground again.
 * - **Not on the ocean**, the only ground the party cannot stand on.
 *
 * ## What it costs
 *
 * One **Base Charter**, matched on the item's name as every tool and material in the game is,
 * so the catalogue can be edited without touching this. Whoever is carrying one gives it up.
 *
 * ## What is there
 *
 * The whole origin chunk starts cleared, with the charter's camp on it — a campfire, a
 * storage chest and a bedroll — and the tile back out to the overland. That is a fixed layout
 * rather than something generated, so it costs nothing to save (`startingLayout`).
 *
 * Pure, so every rule here can be tested without a world, a party or a save.
 */

import { Position } from '../../room-editor/types/Room';
import { Biome, BIOMES } from '../../world/types/Biome';
import { WorldLocation } from '../../world/types/World';
import { ViewportBounds } from '../../world/utils/ChunkManager';
import { liveNodeAt } from '../../gathering/utils/Nodes';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { removeFromInventory } from '../../character-builder/utils/EquipmentManager';
import { deriveSeed } from '../../../shared/utils/Rng';
import { Base } from '../types/Base';
import { BASE_RELIEF } from '../data/BaseRelief';
import { discover, surfaceLayer } from './BaseTiles';

/** The item that founds a base. Matched on the name. */
export const BASE_CHARTER = 'Base Charter';

/** How many overland tiles a base must keep from any town, dungeon or other base. */
export const MIN_FOUNDING_DISTANCE = 3;

/** Overland distance: eight ways, so a diagonal step counts as one tile. */
export const overlandDistance = (a: Position, b: Position): number =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * What founding needs to know about the overland.
 *
 * A narrow slice of the chunk manager rather than the manager itself, so a test can hand
 * over a few tiles and a location or two.
 */
export interface FoundingGround {
    biomeAt(position: Position): Biome;
    /** Every seeded location in the bounds, found or not. */
    locationsInBounds(bounds: ViewportBounds): WorldLocation[];
}

/** The tiles closer than the minimum distance to this one, as bounds. */
const tooCloseBounds = (position: Position): ViewportBounds => {
    const reach = MIN_FOUNDING_DISTANCE - 1;
    return {
        minX: position.x - reach,
        minY: position.y - reach,
        maxX: position.x + reach,
        maxY: position.y + reach
    };
};

/** A place, in the words a refusal uses. A place not yet found is not named. */
const describePlace = (location: WorldLocation, discovered: string[]): string => {
    if (!discovered.includes(location.id)) {
        return location.kind === 'city' ? 'a settlement' : 'somewhere not yet explored';
    }
    return location.name;
};

/**
 * Why a base cannot be founded here, or `null` if it can.
 *
 * Says nothing about the charter: whether the party has one is a separate question
 * (`charterHolder`), so the button can say *where* is wrong even before one is bought.
 */
export const foundingRefusal = (options: {
    position: Position;
    ground: FoundingGround;
    worldSeed: number;
    /** What has been taken from the overland's nodes — `GameSession.harvests`. */
    harvests?: Record<string, number>;
    /** Ids of the locations the party has found, so an unfound one is not named. */
    discovered?: string[];
    /** The party's bases. */
    bases: Base[];
}): string | null => {
    const { position, ground, worldSeed, harvests, discovered = [], bases } = options;

    if (!BIOMES[ground.biomeAt(position)].passable) {
        return 'A base cannot be founded on open water.';
    }

    const node = liveNodeAt(position, worldSeed, harvests);
    if (node) {
        return `The ${node.kind.name} is in the way. Found the base on open ground.`;
    }

    const rule = `A base must stand at least ${MIN_FOUNDING_DISTANCE} tiles from any town, dungeon or base.`;

    const place = ground.locationsInBounds(tooCloseBounds(position))
        .filter(location => overlandDistance(location.position, position) < MIN_FOUNDING_DISTANCE)
        .sort((a, b) => overlandDistance(a.position, position) - overlandDistance(b.position, position))[0];
    if (place) return `Too close to ${describePlace(place, discovered)}. ${rule}`;

    /* A tile another base has grown into is that base's ground. */
    const grown = bases.find(one => (one.absorbed ?? []).some(tile => tile.x === position.x && tile.y === position.y));
    if (grown) return `That ground is part of ${grown.name}.`;

    /* The distance counts from founding tiles only, so one base may grow right up to another. */
    const base = bases.find(one => overlandDistance(one.position, position) < MIN_FOUNDING_DISTANCE);
    if (base) return `Too close to ${base.name}. ${rule}`;

    return null;
};

/** Whoever in the party is carrying a Base Charter, first in marching order. */
export const charterHolder = (members: Character[], items: Item[]): Character | null => {
    const charters = new Set(items.filter(item => item.name === BASE_CHARTER).map(item => item.id));
    return members.find(member =>
        (member.inventory?.items ?? []).some(entry => charters.has(entry.itemId) && entry.quantity > 0)
    ) ?? null;
};

/** The base's name: its biome and *Camp*, numbered if the party already has one of those. */
export const nameForBase = (biome: Biome, bases: Base[]): string => {
    const plain = `${BIOMES[biome].name} Camp`;
    const taken = new Set(bases.map(base => base.name));
    if (!taken.has(plain)) return plain;

    let number = 2;
    while (taken.has(`${plain} ${number}`)) number++;
    return `${plain} ${number}`;
};

/**
 * A base's id: the party and the tile. The party too, because every save keeps its bases in
 * the one store, and two games can each have a base on the same coordinates of their own worlds.
 */
export const baseIdAt = (partyId: string, position: Position): string =>
    `base_${partyId}_${position.x}_${position.y}`;

/** A new base record. Any number per party: there is no cap. */
export const createBase = (options: {
    partyId: string;
    position: Position;
    biome: Biome;
    worldSeed: number;
    day: number;
    bases: Base[];
    now?: Date;
    /** The name the player gives it. Without one, or with one another base has, it is called by its land. */
    name?: string;
}): Base => {
    const { partyId, position, biome, worldSeed, day, bases, now = new Date() } = options;
    const id = baseIdAt(partyId, position);
    const wanted = (options.name ?? '').replace(/\s+/g, ' ').trim();
    const known = bases.some(one => one.name.toLowerCase() === wanted.toLowerCase());
    /* With its surface, and the chunks the cleared start brings into view already known. */
    return discover({
        id,
        partyId,
        name: wanted && !known ? wanted : nameForBase(biome, bases),
        position: { x: position.x, y: position.y },
        biome,
        seed: deriveSeed(worldSeed, id),
        worldSeed,
        relief: BASE_RELIEF,
        foundedDay: day,
        createdAt: now,
        updatedAt: now,
        layers: [surfaceLayer()]
    }).base;
};

export type FoundingResult =
    | { ok: true; base: Base; holder: Character }
    | { ok: false; reason: string };

/**
 * Found a base here, if the party can: checks the ground and the charter, takes one charter
 * from whoever carries it, and makes the record.
 *
 * Returns the holder as they are without the charter, for the caller to save with the base.
 */
export const foundBase = (options: {
    partyId: string;
    position: Position;
    ground: FoundingGround;
    worldSeed: number;
    day: number;
    members: Character[];
    items: Item[];
    bases: Base[];
    harvests?: Record<string, number>;
    discovered?: string[];
    now?: Date;
    /** The name to give it (`createBase`). */
    name?: string;
}): FoundingResult => {
    const refusal = foundingRefusal(options);
    if (refusal) return { ok: false, reason: refusal };

    const holder = charterHolder(options.members, options.items);
    if (!holder) return { ok: false, reason: `Founding a base takes a ${BASE_CHARTER}, bought in town.` };

    const charters = new Set(options.items.filter(item => item.name === BASE_CHARTER).map(item => item.id));
    const carried = holder.inventory.items.find(entry => charters.has(entry.itemId) && entry.quantity > 0);
    if (!carried) return { ok: false, reason: `Founding a base takes a ${BASE_CHARTER}, bought in town.` };

    return {
        ok: true,
        base: createBase({
            partyId: options.partyId,
            position: options.position,
            biome: options.ground.biomeAt(options.position),
            worldSeed: options.worldSeed,
            day: options.day,
            bases: options.bases,
            now: options.now,
            name: options.name
        }),
        holder: removeFromInventory(holder, carried.itemId, 1)
    };
};

// The starting camp lives with the rest of the tile rules; it is re-exported here for callers.
export { startingLayout, isClearedAtStart } from './BaseTiles';
export type { StartingLayout } from './BaseTiles';
