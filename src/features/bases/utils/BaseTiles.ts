/**
 * The state of a base's tiles: what is cleared, what can be seen, and which chunks are known.
 *
 * ## Only what changed is stored
 *
 * A tile is **Hidden**, **Uncleared**, **Cleared**, **Built** or **Broken**. The first two are
 * never stored: they are worked out from the cleared ground round them. The origin chunk of
 * the surface starts cleared by rule (`startingLayout`), so it costs nothing either. Everything
 * else that differs from the generated ground is a `BaseTile` in its chunk's `tiles`.
 *
 * ## What can be seen
 *
 * Cleared ground, and the uncleared tiles next to it (any of eight ways): the frontier. The
 * rest is hidden and drawn black. That is worked out here rather than stored, because an
 * unbounded map cannot afford a fog entry for every tile.
 *
 * ## Which chunks are known
 *
 * A chunk is discovered once any of its tiles can be seen, and that, unlike visibility, is
 * stored, with the generator version that made it. The chunks one step beyond the discovered
 * ones are generated ahead, so the edge of the known ground is always ready.
 *
 * Pure, so every rule here can be tested on its own.
 */

import { CellType, Position } from '../../room-editor/types/Room';
import { ViewportBounds } from '../../world/utils/ChunkManager';
import { CHUNK_SIZE } from '../../world/utils/ChunkGeneration';
import { Base, BaseChunk, BaseLayer, BaseTile } from '../types/Base';

/** A base's chunks are the overland's size: 16 by 16. */
export const BASE_CHUNK_SIZE = CHUNK_SIZE;

/**
 * The version of the base generator that new chunks are made by. Raise it when the generator
 * changes, and keep the old branch, so chunks already discovered keep their ground.
 *
 * 5: the underground tables by depth and biome (`TileKinds.undergroundTable`). The surface is
 * as version 4's.
 *
 * 6: an overland river runs across the base's land as river water (`Overland.riverAtBase`).
 * Everything else as version 5's.
 *
 * 7: open ground on the surface (`TileKinds.OPEN_SURFACE`), walked and seen across before it is
 * cleared. Everything else as version 6's.
 */
export const BASE_GENERATOR_VERSION = 7;

// ---------------------------------------------------------------------------
// Coordinates
// ---------------------------------------------------------------------------

const mod = (value: number): number => ((value % BASE_CHUNK_SIZE) + BASE_CHUNK_SIZE) % BASE_CHUNK_SIZE;

export const chunkOf = (position: Position): { cx: number; cy: number } => ({
    cx: Math.floor(position.x / BASE_CHUNK_SIZE),
    cy: Math.floor(position.y / BASE_CHUNK_SIZE)
});

/** A position within its chunk, 0 to 15 each way. */
export const localOf = (position: Position): Position => ({ x: mod(position.x), y: mod(position.y) });

export const chunkKey = (cx: number, cy: number): string => `${cx},${cy}`;
export const tileKey = (position: Position): string => `${position.x},${position.y}`;

export const parseKey = (key: string): Position => {
    const [x, y] = key.split(',').map(Number);
    return { x, y };
};

/** The tiles a chunk covers, in base coordinates. */
export const chunkBounds = (cx: number, cy: number): ViewportBounds => ({
    minX: cx * BASE_CHUNK_SIZE,
    minY: cy * BASE_CHUNK_SIZE,
    maxX: cx * BASE_CHUNK_SIZE + BASE_CHUNK_SIZE - 1,
    maxY: cy * BASE_CHUNK_SIZE + BASE_CHUNK_SIZE - 1
});

export const EIGHT_WAYS: Position[] = [
    { x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 },
    { x: -1, y: 0 }, { x: 1, y: 0 },
    { x: -1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 1 }
];

// ---------------------------------------------------------------------------
// The starting camp
// ---------------------------------------------------------------------------

/**
 * What a new base looks like, in the base's own coordinates.
 *
 * The origin chunk is the one whose corner is (0, 0), so its tiles run from 0 to 15 each way.
 * The camp sits round its middle, with the way out just south of the fire, so the party arrives
 * beside its own camp.
 */
export interface StartingLayout {
    /** Every tile in these bounds starts cleared. */
    cleared: ViewportBounds;
    /** Where the party arrives, and the way back out to the overland. */
    exit: Position;
    campfire: Position;
    chest: Position;
    bedroll: Position;
}

export const startingLayout = (): StartingLayout => {
    const middle = Math.floor(BASE_CHUNK_SIZE / 2);
    return {
        cleared: chunkBounds(0, 0),
        exit: { x: middle, y: middle + 2 },
        campfire: { x: middle, y: middle },
        chest: { x: middle + 2, y: middle },
        bedroll: { x: middle - 2, y: middle }
    };
};

/**
 * What the charter's camp has standing on a tile of the surface, if anything: the campfire, the
 * chest, the bedroll and the way out. They are drawn by rule rather than saved, so anything that
 * asks what stands on a tile — a building's purpose looking for its chest, say — asks here too.
 */
export const campCellAt = (depth: number, position: Position): CellType | undefined => {
    if (depth !== 0) return undefined;
    const layout = startingLayout();
    const at = (spot: Position) => spot.x === position.x && spot.y === position.y;
    if (at(layout.campfire)) return 'campfire';
    if (at(layout.chest)) return 'chest';
    if (at(layout.bedroll)) return 'bedroll';
    if (at(layout.exit)) return 'exit';
    return undefined;
};

/** Whether a tile of the surface is cleared from the day the base is founded. */
export const isClearedAtStart = (position: Position): boolean => {
    const { cleared } = startingLayout();
    return position.x >= cleared.minX && position.x <= cleared.maxX
        && position.y >= cleared.minY && position.y <= cleared.maxY;
};

// ---------------------------------------------------------------------------
// Layers
// ---------------------------------------------------------------------------

export const surfaceLayer = (): BaseLayer => ({ depth: 0, underground: false, chunks: {} });

/**
 * A base's layers, surface first: exactly one surface layer, whatever the record says.
 *
 * A base saved before layers existed has none, and gets a fresh surface. A record with two
 * surfaces (which nothing writes) keeps the first.
 */
export const layersOf = (base: Base): BaseLayer[] => {
    const layers = base.layers ?? [];
    const surface = layers.find(layer => layer.depth === 0) ?? surfaceLayer();
    const below = layers
        .filter(layer => layer.depth > 0)
        .filter((layer, at, all) => all.findIndex(one => one.depth === layer.depth) === at)
        .sort((a, b) => a.depth - b.depth);
    return [{ ...surface, underground: false }, ...below];
};

export const layerOf = (base: Base, depth: number): BaseLayer | null =>
    layersOf(base).find(layer => layer.depth === depth) ?? null;

// ---------------------------------------------------------------------------
// Tiles
// ---------------------------------------------------------------------------

/** What the save says about a tile, if anything. */
export const storedTile = (layer: BaseLayer, position: Position): BaseTile | undefined => {
    const { cx, cy } = chunkOf(position);
    return layer.chunks[chunkKey(cx, cy)]?.tiles?.[tileKey(localOf(position))];
};

/** Open ground: cleared, built on or broken. Anything else is still to be cleared, or hidden. */
export const isCleared = (layer: BaseLayer, position: Position): boolean => {
    const stored = storedTile(layer, position);
    /* Ground a hazard has filled: rubble, floodwater, lava (`BaseTile.refill`). */
    if (stored?.refill) return false;
    if (stored?.state) return true;
    return layer.depth === 0 && isClearedAtStart(position);
};

/** Every cleared tile on a layer, in base coordinates. */
export const clearedTiles = (layer: BaseLayer): Position[] => {
    const found = new Map<string, Position>();
    if (layer.depth === 0) {
        const { cleared } = startingLayout();
        for (let y = cleared.minY; y <= cleared.maxY; y++) {
            for (let x = cleared.minX; x <= cleared.maxX; x++) found.set(tileKey({ x, y }), { x, y });
        }
    }
    Object.entries(layer.chunks).forEach(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        Object.entries(chunk.tiles ?? {}).forEach(([at, tile]) => {
            const local = parseKey(at);
            const position = { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y };
            /* Ground a hazard has filled is uncleared again, wherever it was (`BaseTile.refill`). */
            if (tile.refill) {
                found.delete(tileKey(position));
                return;
            }
            if (!tile.state) return;
            found.set(tileKey(position), position);
        });
    });
    return [...found.values()];
};

/** Every tile that can be seen: cleared ground and the frontier round it. */
export const visibleTiles = (layer: BaseLayer): Set<string> => {
    const seen = new Set<string>();
    clearedTiles(layer).forEach(position => {
        seen.add(tileKey(position));
        EIGHT_WAYS.forEach(step => seen.add(tileKey({ x: position.x + step.x, y: position.y + step.y })));
    });
    return seen;
};

/** The chunks with anything in them that can be seen. Only these are drawn. */
export const visibleChunks = (visible: Set<string>): Set<string> => {
    const chunks = new Set<string>();
    visible.forEach(key => {
        const { cx, cy } = chunkOf(parseKey(key));
        chunks.add(chunkKey(cx, cy));
    });
    return chunks;
};

/** The discovered chunks, and the ring one chunk beyond them: everything generated. */
export const residentChunks = (layer: BaseLayer): Set<string> => {
    const resident = new Set<string>();
    Object.entries(layer.chunks)
        .filter(([, chunk]) => chunk.discovered)
        .forEach(([key]) => {
            const { x: cx, y: cy } = parseKey(key);
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) resident.add(chunkKey(cx + dx, cy + dy));
            }
        });
    return resident;
};

/** Record as discovered every chunk with something visible in it. Only what is new changes. */
const discoverLayer = (layer: BaseLayer): { layer: BaseLayer; changed: boolean } => {
    const known = { ...layer.chunks };
    let changed = false;
    visibleChunks(visibleTiles(layer)).forEach(key => {
        const chunk = known[key];
        if (chunk?.discovered) return;
        known[key] = { ...(chunk ?? { generatorVersion: BASE_GENERATOR_VERSION }), discovered: true };
        changed = true;
    });
    return { layer: changed ? { ...layer, chunks: known } : layer, changed };
};

/** Record every newly visible chunk as discovered, on every layer. */
export const discover = (base: Base): { base: Base; changed: boolean } => {
    let changed = !base.layers || base.layers.length === 0;
    const layers = layersOf(base).map(layer => {
        const result = discoverLayer(layer);
        changed = changed || result.changed;
        return result.layer;
    });
    return { base: changed ? { ...base, layers } : base, changed };
};

/**
 * Change one tile, or put it back as generated with `null`, and discover whatever that brings
 * into view. Returns the new base; the caller saves it.
 */
/** The base with the ground of one tile dug down or filled up to a level (`BaseChunk.levels`). */
export const setLevel = (base: Base, depth: number, position: Position, level: number): Base => {
    const layers = layersOf(base);
    const { cx, cy } = chunkOf(position);
    const key = chunkKey(cx, cy);
    return {
        ...base,
        layers: layers.map(layer => {
            if (layer.depth !== depth) return layer;
            const chunk: BaseChunk = layer.chunks[key] ?? { generatorVersion: BASE_GENERATOR_VERSION, discovered: false };
            return { ...layer, chunks: { ...layer.chunks, [key]: { ...chunk, levels: { ...(chunk.levels ?? {}), [tileKey(localOf(position))]: level } } } };
        })
    };
};

export const setTile = (base: Base, depth: number, position: Position, tile: BaseTile | null): Base => {
    const layers = layersOf(base);
    const target = layers.find(layer => layer.depth === depth);
    if (!target) return base;

    const { cx, cy } = chunkOf(position);
    const key = chunkKey(cx, cy);
    const chunk: BaseChunk = target.chunks[key] ?? { generatorVersion: BASE_GENERATOR_VERSION, discovered: false };
    const tiles = { ...(chunk.tiles ?? {}) };
    if (tile) tiles[tileKey(localOf(position))] = tile;
    else delete tiles[tileKey(localOf(position))];

    const changedLayer: BaseLayer = { ...target, chunks: { ...target.chunks, [key]: { ...chunk, tiles } } };
    return discover({ ...base, layers: layers.map(layer => (layer.depth === depth ? changedLayer : layer)) }).base;
};
