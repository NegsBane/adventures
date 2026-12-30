/**
 * The map inside a base: generated chunk by chunk, compiled into rooms the game can play on.
 *
 * ## Generated
 *
 * Every tile of a base is a pure function of the base's seed, its biome, the layer and the
 * chunk (`generateBaseChunk`), so ground nobody has touched is never saved. Each chunk is made
 * by the generator version recorded for it, so changing the generator later cannot scramble
 * ground the party has already seen.
 *
 * ## Compiled, one room per chunk
 *
 * Movement, combat, light and drawing all work on a `MapInstance` of `Room`s. So each chunk
 * with anything visible in it is compiled into a room of its own, 16 by 16, placed at the
 * chunk's corner — base coordinates are map coordinates. A compiled room is never saved.
 *
 * - **Cleared** ground is the biome's own ground, walkable, with whatever stands on it.
 * - **Uncleared** ground that can be seen is drawn as what it is, and blocks.
 * - **Hidden** ground is `void`: black, and nobody walks on it.
 *
 * A cell also carries what only the live world shows (`RoomCell.properties`, read by
 * `live-world/utils/Places.ts`): `under`, the floor a built thing stands on; `look`, what
 * uncleared ground looks like there (`TileKind.look`); and on hidden ground close to the known,
 * `glimpse`, what stands there (`glimpsedTiles`). No rule asks for any of them.
 *
 * A room's id carries a fingerprint of its cells, so when one tile changes only that chunk
 * (and any neighbour whose frontier moved) gets a new room; the rest keep theirs
 * (`compileBaseLayer`). Chunks with nothing visible are generated ahead but never compiled, so
 * nothing is drawn for them.
 *
 * The origin chunk's room comes first, because the first room is the one the party arrives on.
 */

import { Room, RoomCell, CellType, Position, CELL_TYPES } from '../../room-editor/types/Room';
import { MapInstance, MapInstanceRoom } from '../../world/types/World';
import { Biome } from '../../world/types/Biome';
import { hashLattice } from '../../world/utils/WorldNoise';
import { deriveSeed } from '../../../shared/utils/Rng';
import { themeFor } from '../../game-map/data/TownThemes';
import { tileKind, pickKind, SURFACE_TABLES, OPEN_KIND, OPEN_SHARE, OPEN_FROM_WEIGHT, V1_SURFACE, UNDERGROUND_TABLE, undergroundTable, TileTable } from './TileKinds';
import { setPieceIn, setPieceKind } from './SetPieces';
import { DenSite, DEN_TYPES, denSiteIn } from './Dens';
import { TileCategory, tileRecipe } from './TileRecipes';
import { stepCostsOf } from '../utils/Haulage';
import { HIGHEST_LEDGE, wildLevel } from './BaseRelief';

/** Broken, these are rubble and can be walked through: `utils/Breaking.BARRIERS`, kept here to spare an import cycle. */
const BROKEN_THROUGH: TileCategory[] = ['walls', 'doors', 'fences'];
import { landAt, Land, LandKind, riverAtBase, isPinnedLand } from '../utils/Overland';
import { Base, BaseLayer } from '../types/Base';
import {
    BASE_CHUNK_SIZE, BASE_GENERATOR_VERSION, chunkKey, parseKey, startingLayout, storedTile,
    isCleared, visibleTiles, visibleChunks, residentChunks, layersOf, layerOf, tileKey, chunkOf, localOf, EIGHT_WAYS
} from '../utils/BaseTiles';

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

/** One generated tile: what kind of thing stands there, and how it is drawn. */
export interface GeneratedTile {
    kind: string;
    cell: CellType;
    /** The ground it shows once cleared: the cleared ground of the land it lies in. */
    ground: CellType;
}

const tileOf = (kindId: string, ground: CellType): GeneratedTile =>
    ({ kind: kindId, cell: tileKind(kindId)?.cell ?? 'rock', ground });

/** The ground a cleared tile shows: the biome's, or bare rock below the surface. */
const clearedGround = (biome: Biome, depth: number): CellType =>
    depth > 0 ? 'silt' : themeFor(biome).verge;

/** What each kind of land past the founding tile is made of, where it is not a biome's own. */
const EDGE_KIND: Partial<Record<LandKind, string>> = {
    shore: 'shingle', water: 'open_water', town: 'town_wall', dungeon: 'rock_face'
};

/**
 * The generated ground of one chunk: what every tile is before anybody clears it.
 * Rows of tiles, `[y][x]` within the chunk.
 *
 * - **Version 1** drew from a first, small table, and is kept exactly (`V1_SURFACE`).
 * - **Version 2** draws from each biome's full table (`SURFACE_TABLES`) and places set pieces
 *   (`SetPieces.ts`).
 * - **Version 4** is version 3's ground exactly, with a hidden den in some chunks (`Dens.ts`).
 * - **Version 3** does the same, and past the founding tile follows the overland tile each base
 *   tile lies in (`utils/Overland.ts`): that tile's biome, a shore and open water where it is
 *   ocean, a wall where it is a town, a rock face where it is a dungeon. It needs the base, for
 *   its position and its world; without them it is version 2. New chunks are made by it.
 *
 * - **Version 6** is version 5's ground with an overland river running across it, where the base
 *   reaches a river's tile (`Overland.riverAtBase`): river water, which cannot be cleared.
 *
 * Underground is the same in both, until the underground tables arrive.
 */
export const generateBaseChunk = (options: {
    seed: number;
    biome: Biome;
    depth: number;
    cx: number;
    cy: number;
    generatorVersion?: number;
    /** The base, which version 3 reads for its position and its world. */
    base?: Base;
    /** No open ground: the ground dens are placed from (`baseDenSite`), as version 6 had it. */
    plain?: boolean;
}): GeneratedTile[][] => {
    const { seed, biome, depth, cx, cy, base } = options;
    const version = options.generatorVersion ?? BASE_GENERATOR_VERSION;
    const surface = version <= 1 ? V1_SURFACE : SURFACE_TABLES;
    /*
     * Version 7: a fifth of a land's common ground is open (`TileKind.open`), by a roll of its own,
     * so everything else lies exactly where version 6 put it.
     */
    const openStream = deriveSeed(seed, `base:v7:open:${depth}`);
    const openings: Array<{ x: number; y: number; kind: string; was: string }> = [];
    const opened = (kindId: string, table: TileTable, landBiome: Biome, at: Position): string => {
        const open = OPEN_KIND[landBiome];
        if (version < 7 || depth !== 0 || !open || options.plain) return kindId;
        const weight = table.find(([id]) => id === kindId)?.[1] ?? 0;
        if (weight < OPEN_FROM_WEIGHT || tileKind(kindId)?.closed) return kindId;
        if (hashLattice(at.x, at.y, openStream) < OPEN_SHARE) {
            openings.push({ x: at.x - cx * BASE_CHUNK_SIZE, y: at.y - cy * BASE_CHUNK_SIZE, kind: open, was: kindId });
        }
        return kindId;
    };
    /* Underground: version 5's tables by depth and biome; before it, one table for every layer. */
    const own = depth > 0
        ? (version >= 5 ? undergroundTable(biome, depth) : UNDERGROUND_TABLE)
        : surface[biome] ?? surface[Biome.Grassland];
    /*
     * Version 3 draws from version 2's stream: it changes only what lies past the founding tile,
     * so the founding tile's own ground is the same in both, and a version-2 chunk meets a
     * version-3 one without a seam.
     */
    const stream = deriveSeed(seed, `base:v${Math.min(version, 2)}:layer:${depth}`);
    /* A chunk drawn before the base knew its world keeps that ground (`Overland.adoptWorld`). */
    const follows = version >= 3 && depth === 0 && base?.worldSeed !== undefined && !isPinnedLand(base, cx, cy);
    const landOf = (at: Position): Land | null => (follows && base ? landAt(base, at) : null);
    const rivers = version >= 6 && follows;

    const rows: GeneratedTile[][] = [];
    for (let y = 0; y < BASE_CHUNK_SIZE; y++) {
        const row: GeneratedTile[] = [];
        for (let x = 0; x < BASE_CHUNK_SIZE; x++) {
            const at = { x: cx * BASE_CHUNK_SIZE + x, y: cy * BASE_CHUNK_SIZE + y };
            const roll = hashLattice(at.x, at.y, stream);
            const land = landOf(at);
            /* A river over the land, from version 6; not through a town's wall, a rock face or the sea. */
            if (rivers && base && (!land || land.kind === 'founding' || land.kind === 'land' || land.kind === 'shore') && riverAtBase(base, at)) {
                row.push(tileOf('river_water', 'sand'));
            } else if (!land || land.kind === 'founding') {
                row.push(tileOf(opened(pickKind(own, roll), own, biome, at), clearedGround(biome, depth)));
            } else if (land.kind === 'land') {
                const table = SURFACE_TABLES[land.biome] ?? own;
                row.push(tileOf(opened(pickKind(table, roll), table, land.biome, at), clearedGround(land.biome, depth)));
            } else {
                row.push(tileOf(EDGE_KIND[land.kind]!, land.kind === 'shore' ? 'sand' : clearedGround(land.biome, depth)));
            }
        }
        rows.push(row);
    }

    {
        const piece = chunkSetPiece(options);
        piece?.room.cells.forEach((line, py) => line.forEach((cell, px) => {
            if (cell.type === 'void') return;
            const under = rows[piece.at.y + py][piece.at.x + px];
            if (tileKind(under.kind)?.closed) return;
            rows[piece.at.y + py][piece.at.x + px] = { kind: setPieceKind(cell.type), cell: cell.type, ground: under.ground };
        }));
    }
    /*
     * The open ground, last: never under a set piece, and never on a hidden den's ground, which
     * is placed from the plain rows exactly as version 6 placed it (`baseDenSite`).
     */
    if (openings.length > 0) {
        const den = base ? denSiteIn({
            base, depth, cx, cy, generatorVersion: version, rows, setPiece: chunkSetPiece(options) !== null
        }) : null;
        const denTiles = new Set((den?.tiles ?? []).map(at => `${at.x - cx * BASE_CHUNK_SIZE},${at.y - cy * BASE_CHUNK_SIZE}`));
        openings.forEach(({ x, y, kind, was }) => {
            if (rows[y][x].kind !== was || denTiles.has(`${x},${y}`)) return;
            rows[y][x] = tileOf(kind, rows[y][x].ground);
        });
    }
    return rows;
};

/**
 * The set piece in a chunk, if it has one (version 2 on): only on the land the chunk's middle
 * lies in, and only if that is land.
 */
export const chunkSetPiece = (options: Parameters<typeof generateBaseChunk>[0]): ReturnType<typeof setPieceIn> => {
    const { seed, biome, depth, cx, cy, base } = options;
    const version = options.generatorVersion ?? BASE_GENERATOR_VERSION;
    if (version < 2) return null;
    const follows = version >= 3 && depth === 0 && base?.worldSeed !== undefined && !isPinnedLand(base, cx, cy);
    const middle = follows && base ? landAt(base, { x: cx * BASE_CHUNK_SIZE + 8, y: cy * BASE_CHUNK_SIZE + 8 }) : null;
    const pieceBiome = !middle || middle.kind === 'founding' ? biome : middle.kind === 'land' ? middle.biome : null;
    return pieceBiome ? setPieceIn({ seed, biome: pieceBiome, depth, cx, cy, chunkSize: BASE_CHUNK_SIZE }) : null;
};

/** The generated ground under one tile of a base, as it was before anybody touched it. */
export const generatedTileAt = (base: Base, depth: number, position: Position): GeneratedTile => {
    const layer = layerOf(base, depth) ?? layersOf(base)[0];
    const { cx, cy } = chunkOf(position);
    const local = localOf(position);
    return generatedChunk({
        seed: base.seed, biome: base.biome, depth: layer.depth, cx, cy, base,
        generatorVersion: layer.chunks[chunkKey(cx, cy)]?.generatorVersion
    })[local.y][local.x];
};

/**
 * Generated chunks, kept a while so the map is not regenerated on every change, and so the
 * ring beyond the known ground is ready before the party reaches it. Safe to drop at any time,
 * because generation is pure: a chunk comes back the same.
 */
const GENERATED = new Map<string, GeneratedTile[][]>();
const KEEP_GENERATED = 512;

/** Where a generated chunk is kept: everything it was made from. */
const cacheKey = (options: Parameters<typeof generateBaseChunk>[0]): string => {
    const { seed, biome, depth, cx, cy, base } = options;
    const version = options.generatorVersion ?? BASE_GENERATOR_VERSION;
    const world = version >= 3 && base?.worldSeed !== undefined
        ? `|${base.worldSeed}@${base.position.x},${base.position.y}` : '';
    return `${seed}|${biome}|${depth}|${cx},${cy}|v${version}${world}${options.plain ? '|plain' : ''}`;
};

export const generatedChunk = (options: Parameters<typeof generateBaseChunk>[0]): GeneratedTile[][] => {
    const key = cacheKey(options);
    const kept = GENERATED.get(key);
    if (kept) {
        GENERATED.delete(key);
        GENERATED.set(key, kept);
        return kept;
    }
    const made = generateBaseChunk(options);
    GENERATED.set(key, made);
    while (GENERATED.size > KEEP_GENERATED) {
        const oldest = GENERATED.keys().next();
        if (oldest.done) break;
        GENERATED.delete(oldest.value);
    }
    return made;
};

/**
 * The den hidden in one chunk of a base, if it has one — found or not. Pure, like the ground it
 * is part of: see `Dens.denSiteIn`.
 */
export const baseDenSite = (base: Base, depth: number, cx: number, cy: number): DenSite | null => {
    const layer = layerOf(base, depth);
    const generatorVersion = layer?.chunks[chunkKey(cx, cy)]?.generatorVersion ?? BASE_GENERATOR_VERSION;
    const options = { seed: base.seed, biome: base.biome, depth, cx, cy, base, generatorVersion };
    /* From the plain ground, so open ground (version 7) moves no den. */
    const rows = generatedChunk({ ...options, plain: true });
    return denSiteIn({ base, depth, cx, cy, generatorVersion, rows, setPiece: chunkSetPiece(options) !== null });
};

/** Whether a chunk has been generated and is being kept. For tests. */
export const isGenerated = (options: Parameters<typeof generateBaseChunk>[0]): boolean => GENERATED.has(cacheKey(options));

/** What the ground comes down to, and stays level at: the sea, a river, their shore, and the wall of a town. */
const AT_THE_WATER = new Set(['open_water', 'river_water', 'shingle', 'town_wall']);
/** How far off water still brings the ground down to it, in steps. */
const SHORE = 3;
/** Levels worked out before: asked for on every step of everybody, and the same each time. */
const LEVELS = new Map<string, Map<string, number>>();

/**
 * How high a tile of a base lies, in steps of half a meter (`game-map/utils/Relief.ts`): as somebody
 * has leveled it, or as it was made (`BaseRelief.ts`). Always 0 below ground, and on a base founded
 * before there were heights.
 */
export const baseLevelAt = (base: Base, depth: number, position: Position): number => {
    if (!base.relief || depth !== 0) return 0;
    const { cx, cy } = chunkOf(position);
    const leveled = layerOf(base, 0)?.chunks[chunkKey(cx, cy)]?.levels?.[tileKey(localOf(position))];
    if (leveled !== undefined) return leveled;

    const wild = `${base.seed}|${base.biome}|${base.worldSeed ?? ''}@${base.position.x},${base.position.y}`;
    let known = LEVELS.get(wild);
    if (!known) {
        if (LEVELS.size > 8) LEVELS.clear();
        LEVELS.set(wild, known = new Map());
    }
    const memory = known;
    /* Open water, not a spring or a pool somebody can clear: that lies where the ground is. */
    const isWater = (at: Position): boolean => {
        const key = `w${tileKey(at)}`;
        const kept = memory.get(key);
        if (kept !== undefined) return kept === 1;
        const wet = AT_THE_WATER.has(generatedTileAt(base, 0, at).kind);
        memory.set(key, wet ? 1 : 0);
        return wet;
    };
    /** As the land would have it. */
    const rough = (tile: Position): number => {
        const key = `~${tileKey(tile)}`;
        const kept = memory.get(key);
        if (kept !== undefined) return kept;
        let toWater = Infinity;
        for (let dy = -SHORE; dy <= SHORE; dy++) {
            for (let dx = -SHORE; dx <= SHORE; dx++) {
                const off = Math.max(Math.abs(dx), Math.abs(dy));
                if (off < toWater && isWater({ x: tile.x + dx, y: tile.y + dy })) toWater = off;
            }
        }
        const level = wildLevel({ seed: base.seed, biome: base.biome, at: tile, toWater });
        memory.set(key, level);
        return level;
    };
    const key = tileKey(position);
    let level = memory.get(key);
    if (level === undefined) {
        /*
         * And nowhere a ledge higher than `HIGHEST_LEDGE`: whoever jumps down one without a plank for
         * stairs has to be able to jump up again.
         */
        level = Infinity;
        for (let dy = -3; dy <= 3; dy++) {
            for (let dx = -3; dx <= 3; dx++) {
                level = Math.min(level, rough({ x: position.x + dx, y: position.y + dy }) + HIGHEST_LEDGE * Math.max(Math.abs(dx), Math.abs(dy)));
            }
        }
        memory.set(key, level);
    }
    return level;
};

// ---------------------------------------------------------------------------
// Compiling
// ---------------------------------------------------------------------------

export const baseMapId = (baseId: string, depth = 0): string =>
    depth === 0 ? `basemap_${baseId}` : `basemap_${baseId}_d${depth}`;

/** A short name for a text: the same for the same one. */
const hashOf = (text: string): string => {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
    return (hash >>> 0).toString(36);
};

/** A short fingerprint of a chunk's cells, so a changed chunk gets a new room id. */
const fingerprint = (cells: RoomCell[][]): string => {
    let hash = 0x811c9dc5;
    for (const row of cells) {
        for (const cell of row) {
            /* With its uncleared mark: open ground cleared can come out the same type, and walkable. */
            const { uncleared, under, look, glimpse } = cell.properties ?? {};
            const text = `${cell.type}${cell.walkable ? '+' : '-'}${[uncleared, under, look, glimpse].filter(one => typeof one === 'string').join('/')}`;
            for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
        }
    }
    return (hash >>> 0).toString(36);
};

/** What stands on a cleared tile of the starting camp, if anything. */
const campAt = (depth: number): Map<string, CellType> => {
    if (depth !== 0) return new Map();
    const layout = startingLayout();
    return new Map<string, CellType>([
        [tileKey(layout.campfire), 'campfire'],
        [tileKey(layout.chest), 'chest'],
        [tileKey(layout.bedroll), 'bedroll'],
        [tileKey(layout.exit), 'exit']
    ]);
};

/**
 * How a tile not yet cleared is marked on the map (`RoomCell.properties.uncleared`): `open`
 * ground is walked on before it is cleared; `blocked` ground stops a party until it is, though
 * its picture is one a party walks on. Drawn by `DungeonView`.
 */
export type Uncleared = 'open' | 'blocked';

/**
 * Cleared ground as the live world has it. In the mountains and the swamp the flat map's is loose
 * rubble: among real heaps of stones, ground that was cleared looked as if it still had to be.
 */
export const clearedLook = (ground: CellType): CellType => (ground === 'rubble' ? 'grass' : ground);

/** One chunk, as a room. */
export const compileChunk = (options: {
    base: Base;
    layer: BaseLayer;
    cx: number;
    cy: number;
    visible: Set<string>;
    /** Hidden tiles whose look the live world is told (`glimpsedTiles`). */
    glimpsed?: Set<string>;
}): Room => {
    const { base, layer, cx, cy, visible, glimpsed } = options;
    const generated = generatedChunk({
        seed: base.seed, biome: base.biome, depth: layer.depth, cx, cy, base,
        generatorVersion: layer.chunks[chunkKey(cx, cy)]?.generatorVersion
    });
    const camp = campAt(layer.depth);
    /* A den its creatures still hold is drawn as their ground, not yet the base's. */
    const site = base.dens ? baseDenSite(base, layer.depth, cx, cy) : null;
    const held = site && base.dens?.[site.id]?.state === 'held'
        ? new Set(site.tiles.map(tileKey)) : null;
    const denFloor = site ? DEN_TYPES[site.type].floor : null;

    const cells: RoomCell[][] = generated.map((row, y) => row.map((wild, x): RoomCell => {
        const at: Position = { x: cx * BASE_CHUNK_SIZE + x, y: cy * BASE_CHUNK_SIZE + y };
        if (isCleared(layer, at)) {
            const stored = storedTile(layer, at);
            /*
             * A broken tile keeps its type and its place; it simply does nothing until mended. A
             * broken wall, door, gate or fence is rubble, and lets anybody through
             * (`utils/Breaking.ts`).
             */
            if (stored?.state === 'broken' && BROKEN_THROUGH.includes(tileRecipe(stored.recipe ?? '')?.category ?? 'floors')) {
                return { type: 'rubble', walkable: true };
            }
            const standing = (stored?.built as CellType | undefined) ?? camp.get(tileKey(at));
            /* Walked on as the cell is: a floor is, a wall and the camp's fire are not. */
            if (standing) {
                return {
                    type: standing, walkable: standing === 'exit' || CELL_TYPES[standing]?.walkable === true,
                    ...(stored?.under ? { properties: { under: stored.under.built } } : {})
                };
            }
            if (held?.has(tileKey(at)) && denFloor) return { type: denFloor, walkable: true };
            /* A set piece's floor stays its own floor once it is cleared. */
            if (wild.kind === 'set_piece_floor') return { type: wild.cell, walkable: true };
            return { type: wild.ground, walkable: true, ...(clearedLook(wild.ground) !== wild.ground ? { properties: { look: clearedLook(wild.ground) } } : {}) };
        }
        /* Ground a hazard has filled is drawn as what it is now: rubble, water, lava. */
        const refill = storedTile(layer, at)?.refill;
        /*
         * Named as the log names it: *Scrub*, not the picture's *Hedge* (the Phase 1 playtest).
         * `DungeonView` shows a cell's own title before its picture's name.
         */
        const named = (kind: string): { properties?: Record<string, unknown> } => {
            const { name, look } = tileKind(kind) ?? {};
            return name ? { properties: { title: name, ...(look ? { look } : {}) } } : {};
        };
        if (refill && visible.has(tileKey(at))) return { type: tileKind(refill.kind)?.cell ?? wild.cell, walkable: false, ...named(refill.kind) };
        if (!visible.has(tileKey(at))) {
            return { type: 'void', walkable: false, ...(glimpsed && (glimpsed.has(tileKey(at)) || wild.kind === 'open_water') ? { properties: { glimpse: tileLook(refill?.kind ?? wild.kind, wild.cell) } } : {}) };
        }
        /* Open ground is walked on before it is cleared (`TileKind.open`). */
        const open = tileKind(wild.kind)?.open === true;
        /*
         * Marked as not yet cleared wherever it could pass for cleared ground (`UNCLEARED`): open
         * ground, walked on but not the base's; and ground that blocks though its picture is one a
         * party walks on, a dune of sand beside cleared sand. A thicket or a boulder says so itself.
         */
        const uncleared: Uncleared | null = open ? 'open' : CELL_TYPES[wild.cell]?.walkable ? 'blocked' : null;
        if (!uncleared) return { type: wild.cell, walkable: open, ...named(wild.kind) };
        return { type: wild.cell, walkable: open, properties: { ...named(wild.kind).properties, uncleared } };
    }));

    /* How high it all lies, on a base with hills: of its hidden tiles as well, for what the fog stands on. */
    const heights = base.relief && layer.depth === 0
        ? cells.map((row, y) => row.map((_, x) => baseLevelAt(base, 0, { x: cx * BASE_CHUNK_SIZE + x, y: cy * BASE_CHUNK_SIZE + y })))
        : undefined;
    const levels = heights ? `_${hashOf(heights.map(row => row.join()).join(';'))}` : '';

    return {
        id: `basechunk_${base.id}_${layer.depth}_${cx}_${cy}_${fingerprint(cells)}${levels}`,
        name: base.name,
        description: 'Your own ground.',
        dimensions: { width: BASE_CHUNK_SIZE, height: BASE_CHUNK_SIZE },
        cells,
        ...(heights ? { heights } : {}),
        createdAt: new Date(0),
        updatedAt: new Date(0),
        tags: ['base', base.biome],
        difficulty: 1
    };
};

export interface CompiledLayer {
    /** One room per chunk with anything visible in it, the origin chunk's first. */
    rooms: Array<{ cx: number; cy: number; room: Room }>;
    /** Every chunk generated, drawn or not: the discovered ones and the ring beyond them. */
    resident: string[];
}

/**
 * Every visible chunk of a layer, compiled.
 *
 * `previous` is the rooms compiled last time, by id. A chunk whose cells come out the same has
 * the same id, and gets the room it had rather than a copy — so a change to one tile replaces
 * one room, and the rest of the map is left exactly as it was.
 */
export const compileBaseLayer = (
    base: Base,
    depth = 0,
    previous?: Map<string, Room>
): CompiledLayer => {
    const layer = layerOf(base, depth) ?? layersOf(base)[0];
    const visible = seenTiles(base, layer);
    const glimpsed = glimpsedTiles(base, layer, visible);
    const drawn = [...visibleChunks(visible)].map(parseKey)
        .sort((a, b) => (Math.abs(a.x) + Math.abs(a.y)) - (Math.abs(b.x) + Math.abs(b.y)) || a.y - b.y || a.x - b.x);

    const rooms = drawn.map(({ x: cx, y: cy }) => {
        const room = compileChunk({ base, layer, cx, cy, visible, glimpsed });
        return { cx, cy, room: previous?.get(room.id) ?? room };
    });

    /* And the ring one chunk beyond the known ground, generated ahead and kept ready. */
    const resident = [...residentChunks(layer)];
    resident.forEach(key => {
        const { x: cx, y: cy } = parseKey(key);
        generatedChunk({
            seed: base.seed, biome: base.biome, depth: layer.depth, cx, cy, base,
            generatorVersion: layer.chunks[key]?.generatorVersion
        });
    });

    return { rooms, resident };
};

/** How far sight carries across open ground past what can be seen from the cleared, in steps. */
export const OPEN_SIGHT = 4;

/**
 * What can be seen of a layer: the cleared and the tiles beside it (`BaseTiles.visibleTiles`), and
 * on the surface, across open ground (`TileKind.open`) up to `OPEN_SIGHT` steps further. Bounded,
 * so open land never reveals itself without end.
 */
export const seenTiles = (base: Base, layer: BaseLayer): Set<string> => {
    const seen = visibleTiles(layer);
    if (layer.depth !== 0) return seen;
    const open = (at: Position) => !isCleared(layer, at) && tileKind(generatedTileAt(base, 0, at).kind)?.open === true;
    let frontier = [...seen].map(parseKey).filter(open);
    for (let step = 0; step < OPEN_SIGHT && frontier.length > 0; step++) {
        const next: Position[] = [];
        frontier.forEach(at => EIGHT_WAYS.forEach(way => {
            const beside = { x: at.x + way.x, y: at.y + way.y };
            const key = tileKey(beside);
            if (seen.has(key)) return;
            seen.add(key);
            if (open(beside)) next.push(beside);
        }));
        frontier = next;
    }
    return seen;
};

/** What a kind of tile is on the live world's stage. */
const tileLook = (kind: string, cell: CellType): string => tileKind(kind)?.look ?? tileKind(kind)?.cell ?? cell;
/**
 * Whether the stage lets somebody onto a tile that looks so. Between trees too: a trunk is all that
 * stops anybody there.
 */
const lookLetsBy = (look: string): boolean => ['meadow', 'tree', 'pine'].includes(look) || CELL_TYPES[look as CellType]?.walkable === true;

/** How far past what can be seen the live world knows what stands there, in tiles. */
export const GLIMPSE = 3;

/**
 * Hidden tiles whose look the live world is told all the same, a few steps past what can be seen.
 *
 * On the flat map a cleared tile uncovers its neighbors out of the black, and that is how it
 * should be. From where the party stands it looked wrong: a tree came down, and trees and boulders
 * appeared in the open land behind it. So what stands behind the edge stands there already, and
 * what comes into being with a clear is three tiles further on, in the fog.
 *
 * The open sea is known as far as the map goes: there is nothing to explore on it.
 *
 * Still out of reach: ground that one could walk on, and wood, stay in the fog until they are seen.
 * The fog has trees of its own at its edge, the same that stand there when it goes.
 */
export const glimpsedTiles = (base: Base, layer: BaseLayer, visible: Set<string>): Set<string> => {
    const letsBy = (at: Position): boolean => {
        const wild = generatedTileAt(base, layer.depth, at);
        return lookLetsBy(tileLook(storedTile(layer, at)?.refill?.kind ?? wild.kind, wild.cell));
    };
    const glimpsed = new Set<string>();
    const reached = new Set(visible);
    let frontier = [...visible];
    for (let step = 0; step < GLIMPSE; step++) {
        const next: string[] = [];
        frontier.forEach(key => {
            const from = parseKey(key);
            EIGHT_WAYS.forEach(way => {
                const at = { x: from.x + way.x, y: from.y + way.y };
                const beside = tileKey(at);
                if (reached.has(beside)) return;
                reached.add(beside);
                next.push(beside);
                if (!letsBy(at)) glimpsed.add(beside);
            });
        });
        frontier = next;
    }
    return glimpsed;
};

/**
 * The base's map for one layer, ready to enter: its rooms and an instance of them.
 *
 * In the shape `generateLocationMap` hands back for a town or a dungeon, so entering a base
 * goes the same way entering any place does. The instance has no one on it; the caller keeps
 * whoever was standing on a stored copy.
 */
export const buildBaseMap = (
    base: Base,
    depth = 0,
    previous?: Map<string, Room>
): { room: Room; instance: MapInstance; rooms: Room[]; instances: MapInstance[] } => {
    const layer = layerOf(base, depth) ?? layersOf(base)[0];
    const compiled = compileBaseLayer(base, layer.depth, previous);
    const id = baseMapId(base.id, layer.depth);

    const placed: MapInstanceRoom[] = compiled.rooms.map(({ cx, cy, room }) => ({
        instanceId: `${id}_c${cx}_${cy}`,
        roomTemplateId: room.id,
        origin: { x: cx * BASE_CHUNK_SIZE, y: cy * BASE_CHUNK_SIZE },
        exploredCells: [],
        consumedPlacements: []
    }));

    const instance: MapInstance = {
        id,
        locationId: base.id,
        name: base.name,
        level: layer.depth,
        seed: base.seed,
        underground: layer.underground,
        rooms: placed,
        connections: [],
        entities: [],
        /* A road is cheaper to step along (`utils/Haulage.ts`). */
        stepCosts: stepCostsOf(base, layer.depth)
    };
    const rooms = compiled.rooms.map(one => one.room);
    return { room: rooms[0], instance, rooms, instances: [instance] };
};

/** Whether a map is one of a base's layers. */
export const isBaseMapInstance = (instance: MapInstance): boolean => instance.id.startsWith('basemap_');

/**
 * A stored base map with its rooms brought up to date from the base, keeping everything the
 * save owns — who is standing where, and what has burned or been worked.
 */
export const refreshBaseMap = (stored: MapInstance, fresh: MapInstance): MapInstance => ({
    ...stored,
    name: fresh.name,
    underground: fresh.underground,
    rooms: fresh.rooms,
    stepCosts: fresh.stepCosts
});
