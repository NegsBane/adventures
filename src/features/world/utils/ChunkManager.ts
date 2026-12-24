/**
 * Chunk cache and viewport queries.
 *
 * Holds generated chunks in memory with LRU eviction, so an unbounded world costs a bounded
 * amount of memory. Evicting is safe precisely because generation is pure — a discarded
 * chunk regenerates identically on return, so nothing is lost.
 *
 * Runtime state that must *not* be regenerated (a looted chest, a cleared spawn) belongs to
 * the session, not the chunk — ADR-004 again, one level up.
 */

import { Position } from '../../room-editor/types/Room';
import { WorldLocation } from '../types/World';
import { Biome, BIOMES } from '../types/Biome';
import {
    CHUNK_SIZE,
    WorldChunk,
    TerrainTile,
    generateChunk,
    chunkCoordFor,
    chunkKey
} from './ChunkGeneration';

export interface ViewportBounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}

export interface ChunkManager {
    readonly worldSeed: number;
    /** Chunk, generating it if absent. */
    getChunk(cx: number, cy: number): WorldChunk;
    /** Terrain at an absolute tile. */
    tileAt(position: Position): TerrainTile;
    biomeAt(position: Position): Biome;
    travelCostAt(position: Position): number;
    isPassable(position: Position): boolean;
    /** Every location in the chunks covering `bounds`. */
    locationsInBounds(bounds: ViewportBounds): WorldLocation[];
    /** A location standing exactly on this tile, if any. */
    locationAt(position: Position): WorldLocation | null;
    /** Ensure every chunk covering `bounds` is resident. Returns how many were generated. */
    ensureBounds(bounds: ViewportBounds): number;
    /** Chunks currently held. */
    residentChunkCount(): number;
    /** Drop everything. Safe — chunks regenerate identically. */
    clear(): void;
}

export interface ChunkManagerOptions {
    /**
     * Maximum resident chunks. At 16×16 tiles a chunk is 256 tiles, so 512 chunks is
     * roughly 131k tiles — comfortably more than any viewport needs, while bounding memory
     * during long exploration.
     */
    maxChunks?: number;
}

export const createChunkManager = (
    worldSeed: number,
    options: ChunkManagerOptions = {}
): ChunkManager => {
    const maxChunks = options.maxChunks ?? 512;

    // Map preserves insertion order, which gives LRU for free: delete-then-set on access
    // moves an entry to the end, so the oldest key is always first.
    const cache = new Map<string, WorldChunk>();

    const touch = (key: string, chunk: WorldChunk): WorldChunk => {
        cache.delete(key);
        cache.set(key, chunk);
        return chunk;
    };

    const evictIfNeeded = () => {
        while (cache.size > maxChunks) {
            const oldest = cache.keys().next();
            if (oldest.done) break;
            cache.delete(oldest.value);
        }
    };

    const getChunk = (cx: number, cy: number): WorldChunk => {
        const key = chunkKey(cx, cy);
        const existing = cache.get(key);
        if (existing) return touch(key, existing);

        const generated = generateChunk(worldSeed, cx, cy);
        cache.set(key, generated);
        evictIfNeeded();
        return generated;
    };

    const tileAt = (position: Position): TerrainTile => {
        const { cx, cy } = chunkCoordFor(position);
        const chunk = getChunk(cx, cy);
        // Modulo that stays non-negative for coordinates left of / above the origin.
        const localX = ((position.x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const localY = ((position.y % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        return chunk.tiles[localY][localX];
    };

    const chunksCovering = (bounds: ViewportBounds): WorldChunk[] => {
        const first = chunkCoordFor({ x: bounds.minX, y: bounds.minY });
        const last = chunkCoordFor({ x: bounds.maxX, y: bounds.maxY });

        const chunks: WorldChunk[] = [];
        for (let cy = first.cy; cy <= last.cy; cy++) {
            for (let cx = first.cx; cx <= last.cx; cx++) {
                chunks.push(getChunk(cx, cy));
            }
        }
        return chunks;
    };

    return {
        worldSeed,
        getChunk,
        tileAt,
        biomeAt: position => tileAt(position).biome,
        travelCostAt: position => {
            const biome = BIOMES[tileAt(position).biome];
            return biome.passable ? biome.travelCost : Infinity;
        },
        isPassable: position => BIOMES[tileAt(position).biome].passable,

        locationsInBounds: bounds =>
            chunksCovering(bounds)
                .flatMap(chunk => chunk.locations)
                .filter(location =>
                    location.position.x >= bounds.minX && location.position.x <= bounds.maxX &&
                    location.position.y >= bounds.minY && location.position.y <= bounds.maxY),

        locationAt: position => {
            const { cx, cy } = chunkCoordFor(position);
            return getChunk(cx, cy).locations.find(location =>
                location.position.x === position.x && location.position.y === position.y
            ) ?? null;
        },

        ensureBounds: bounds => {
            const before = cache.size;
            chunksCovering(bounds);
            return Math.max(0, cache.size - before);
        },

        residentChunkCount: () => cache.size,
        clear: () => cache.clear()
    };
};

/** Viewport bounds centred on a position, in tiles. */
export const boundsAround = (
    centre: Position,
    width: number,
    height: number
): ViewportBounds => {
    const halfWidth = Math.floor(width / 2);
    const halfHeight = Math.floor(height / 2);
    return {
        minX: centre.x - halfWidth,
        minY: centre.y - halfHeight,
        maxX: centre.x - halfWidth + width - 1,
        maxY: centre.y - halfHeight + height - 1
    };
};
