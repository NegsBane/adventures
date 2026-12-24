/**
 * Who holds which ground.
 *
 * Territory follows the same rule as everything else in an unbounded world (ADR-010): it is
 * a **pure function of position and seed**, so the map does not have to be enumerated or
 * stored to know that a place three regions east is Crown land.
 *
 * Except when it has changed hands. That is real history and cannot be regenerated, so it
 * is the one thing stored — a small override map, exactly as `discoveredLocationIds` stores
 * discovery. The pattern throughout: regenerate what is derivable, persist only what the
 * player changed.
 *
 * Control is coherent at *region* scale rather than per location, so a faction holds a
 * stretch of country and the borders between them are somewhere you can stand — which is
 * what makes "helping one angers another" a geography rather than a menu.
 */

import { hashLattice } from '../../world/utils/WorldNoise';
import { deriveSeed } from '../../../shared/utils/Rng';
import { REGION_CHUNKS, CHUNK_SIZE } from '../../world/utils/ChunkGeneration';
import { Position } from '../../room-editor/types/Room';
import { FactionId, FACTION_ORDER } from '../types/Faction';

/** Tiles to a region. Territory is uniform within one. */
const REGION_TILES = CHUNK_SIZE * REGION_CHUNKS;

const floorDiv = (value: number, divisor: number): number => Math.floor(value / divisor);

/** Locations whose control has changed hands, keyed by location id. */
export type TerritoryOverrides = Record<string, FactionId>;

/**
 * The faction that holds a stretch of country, before any conquest.
 *
 * Region-scale so control forms contiguous blocks rather than a checkerboard. Two
 * neighbouring settlements usually answer to the same power, and where they do not, the
 * border is somewhere the player can actually travel to.
 */
export const baseFactionAt = (worldSeed: number, position: Position): FactionId => {
    const rx = floorDiv(position.x, REGION_TILES);
    const ry = floorDiv(position.y, REGION_TILES);

    const roll = hashLattice(rx, ry, deriveSeed(worldSeed, 'territory'));
    const index = Math.min(
        FACTION_ORDER.length - 1,
        Math.floor(roll * FACTION_ORDER.length)
    );
    return FACTION_ORDER[index];
};

/**
 * Who holds a location now — conquest first, geography second.
 *
 * Taking a settlement therefore overrides its region without rewriting the world, and the
 * surrounding country still answers to whoever held it originally. That is what an enclave
 * looks like, and it costs one map entry to represent.
 */
export const factionForLocation = (
    worldSeed: number,
    location: { id: string; position: Position },
    overrides: TerritoryOverrides = {}
): FactionId => overrides[location.id] ?? baseFactionAt(worldSeed, location.position);

/**
 * Record that a location has changed hands.
 *
 * An override matching the region's natural holder is dropped rather than stored, so
 * retaking somewhere returns it to being derivable and the stored history stays as small as
 * the player's actual footprint on the world.
 */
export const setTerritory = (
    overrides: TerritoryOverrides,
    worldSeed: number,
    location: { id: string; position: Position },
    faction: FactionId
): TerritoryOverrides => {
    const next = { ...overrides };

    if (baseFactionAt(worldSeed, location.position) === faction) {
        delete next[location.id];
        return next;
    }

    next[location.id] = faction;
    return next;
};

/** True when control here is the player's doing rather than the world's. */
export const hasChangedHands = (
    overrides: TerritoryOverrides,
    location: { id: string }
): boolean => Object.prototype.hasOwnProperty.call(overrides, location.id);
