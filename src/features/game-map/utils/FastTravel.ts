/**
 * Fast travel between places the party has already found.
 *
 * An unbounded world (ADR-010) makes walking back somewhere a real cost, and the charter is
 * clear that the player's time is not the difficulty. So: anywhere already discovered can be
 * returned to directly.
 *
 * ## What it costs
 *
 * Not nothing — **days**. The journey is skipped, not erased. Because the calendar drives
 * season and weather, crossing the continent can land the party in a different season than
 * they set out in, which is the intended trade: fast travel buys safety and keystrokes, and
 * pays for it in the world moving on. Nothing here can fail, and nothing is gated.
 *
 * ## Why destinations are regenerated rather than stored
 *
 * Locations are a pure function of position and seed, so the world stores only the *ids* of
 * what has been discovered (ADR-010). Those ids carry the coordinates that produced them,
 * so a full destination list is rebuilt on demand via `locationById`. Discovery stays cheap
 * to save, and a location's name and difficulty keep exactly one source of truth.
 */

import { Position } from '../../room-editor/types/Room';
import { World, WorldLocation } from '../../world/types/World';
import { locationById } from '../../world/utils/ChunkGeneration';
import { GameSession, isOnOverworld } from '../types/GameSession';

/**
 * Tiles covered per day on a known route.
 *
 * Deliberately better than walking — overland travel averages a handful of tiles a day
 * because terrain and weather charge for every step. Following a road you have already
 * walked is the reward for having walked it.
 */
export const FAST_TRAVEL_TILES_PER_DAY = 10;

/** Chebyshev distance: diagonal travel is not penalised over straight travel here. */
export const tileDistance = (from: Position, to: Position): number =>
    Math.max(Math.abs(from.x - to.x), Math.abs(from.y - to.y));

/**
 * Days spent reaching a destination. Always at least one — no journey is free, and a
 * zero-cost hop between neighbouring towns would make the overworld pointless.
 */
export const fastTravelDays = (from: Position, to: Position): number =>
    Math.max(1, Math.ceil(tileDistance(from, to) / FAST_TRAVEL_TILES_PER_DAY));

export interface FastTravelDestination {
    location: WorldLocation;
    /** Tiles away, for ordering and for showing the player what they are choosing. */
    distance: number;
    /** Days the journey will take. */
    days: number;
    /** True when the party is already standing on it. */
    here: boolean;
}

/**
 * Everywhere the party could go, nearest first.
 *
 * Ids that no longer resolve are dropped rather than throwing: a save opened against a
 * different world seed should lose a menu entry, not the game.
 */
export const fastTravelDestinations = (
    world: World | null,
    from: Position,
    /**
     * Places that are not seeded, and so are not on the discovered list: the party's own
     * bases (`bases/utils/BaseLocation.ts`). A base is always known to the party that made it.
     */
    ownPlaces: WorldLocation[] = []
): FastTravelDestination[] => {
    if (!world) return [];

    return [
        ...world.discoveredLocationIds
            .map(id => locationById(world.seed, id))
            .filter((location): location is WorldLocation => location !== null),
        ...ownPlaces
    ]
        .map(location => ({
            location,
            distance: tileDistance(from, location.position),
            days: fastTravelDays(from, location.position),
            here: location.position.x === from.x && location.position.y === from.y
        }))
        .sort((a, b) => a.distance - b.distance);
};

/**
 * Whether the party may set out right now.
 *
 * Travelling is refused inside a location or mid-encounter — not as a gate, but because
 * teleporting out of a fight would undercut every consequence the combat system has. Leave
 * first, then travel.
 */
export const canFastTravel = (session: GameSession | null, world: World | null): boolean =>
    session !== null &&
    world !== null &&
    isOnOverworld(session) &&
    session.turnState === null &&
    !session.captured;
