/**
 * The overworld minimap, as pixels.
 *
 * One pixel per tile, which is the whole idea: the main view draws a glyph and a tooltip per
 * tile and can therefore show about thirty by twenty of them. At a pixel each the same panel
 * holds a hundred and fifty by a hundred and ten, and the shape of the coastline you have been
 * walking along for an hour becomes visible for the first time.
 *
 * ## Why this file has no canvas in it
 *
 * Everything here is a pure function from world state to colours. The component wrapping it
 * does nothing but push the result into an `ImageData` — so the rules that actually matter
 * (what counts as explored, what a town looks like, what happens at a chunk boundary) are
 * testable without a rendering context, and a test failure points at the rule rather than at
 * jsdom.
 *
 * ## Exploration is per chunk, not per tile
 *
 * A concession to ADR-010's unbounded world, and a deliberate one. Tile-level fog on a world
 * with no edges grows without limit — a long run walking ten thousand tiles would carry a
 * hundred thousand keys in its save — whereas a chunk is sixteen tiles square and one key
 * covers two hundred and fifty-six of them.
 *
 * It reveals in squares, which is honest about what the party did: the overworld has no fog of
 * war within the viewport, so a tile counts as seen once it has been *on screen*, and what has
 * been on screen is most of a chunk at a time anyway.
 */

import { Position } from '../../room-editor/types/Room';
import { Biome, BIOMES } from '../../world/types/Biome';
import { WorldLocation } from '../../world/types/World';
import { CHUNK_SIZE, chunkCoordFor, chunkKey } from '../../world/utils/ChunkGeneration';

/**
 * The window, in tiles. Odd on both axes so the party sits on the exact centre pixel.
 *
 * Sized to the context panel at two screen pixels per tile — the panel is 260 to 340 CSS
 * pixels wide, so a hundred and fifty-one tiles fills it without the browser having to
 * interpolate between them.
 */
export const MINIMAP_WIDTH = 151;
export const MINIMAP_HEIGHT = 111;

/**
 * Screen pixels per tile.
 *
 * The canvas is always one *data* pixel per tile; this only enlarges what is drawn. Kept an
 * integer on purpose — `image-rendering: pixelated` at a fractional ratio gives some tiles two
 * screen pixels and their neighbours one, so a straight coastline comes out visibly ragged.
 *
 * Lives here rather than in the stylesheet so the overlay's size is derived from the tile
 * count instead of being a second pair of numbers that can drift away from it.
 */
export const MINIMAP_SCALE = 2;

/**
 * Screen pixels per tile in the corner of the map, where the window has room for it: half again
 * as wide and as high as `MINIMAP_SCALE` draws it, and the same piece of country, so every tile
 * is larger and easier to find. In the dialog that shows the map in large it stays at
 * `MINIMAP_SCALE`, which that dialog enlarges by itself.
 */
export const MINIMAP_CORNER_SCALE = 3;

/**
 * The part of the window a minimap in the corner may take. Beside it are the date and the party's
 * portraits, under it the menu with its cards, and the log and the actions lie along the bottom.
 */
export const CORNER_SHARE = { width: 0.36, height: 0.5 };

/**
 * How many times a minimap's unit it is drawn in the corner: `most` where the window has room,
 * fewer in a smaller window, and never fewer than `least`, the size it had before it grew. Whole
 * numbers only, for the reason `MINIMAP_SCALE` is one. Without a window to measure, `most`.
 */
export const cornerFit = (
    most: number, least: number, unit: { width: number; height: number }, viewport: { width: number; height: number } | null
): number => {
    if (!viewport) return most;
    let times = most;
    while (times > least && (unit.width * times > viewport.width * CORNER_SHARE.width
        || unit.height * times > viewport.height * CORNER_SHARE.height)) times--;
    return times;
};

/** Towns, so they stand out. Nothing else in a natural landscape is this colour. */
export const TOWN_COLOUR = '#ff00ff';

/**
 * Dungeons, and also everything not yet seen.
 *
 * The same colour on purpose: a dungeon reads as a hole in the world rather than a marker on
 * it, which is what one is. The cost is that a dungeon in explored country looks briefly like
 * a gap in the map — worth knowing, and a one-line change here if it ever grates.
 */
export const DUNGEON_COLOUR = '#000000';
export const UNEXPLORED_COLOUR = '#000000';

/** The party's own bases — see `features/bases`. A warm orange, unlike town or ground. */
export const BASE_COLOUR = '#ff8c1a';

/** The party's own tile, and the only thing here that is not in the brief. */
export const PARTY_COLOUR = '#ffffff';

/**
 * Rivers (`world/utils/Rivers.ts`): the overland's own river blue (`TerrainPictures.riverPicture`),
 * a shade brighter than a lake so a river reads as running into one rather than as part of it.
 */
export const RIVER_COLOUR = '#5ea8e0';

/**
 * Roads (`world/utils/Roads.ts`): a pale track. Paler than the overland's road tan on purpose:
 * that tan is within a shade of the desert's minimap colour, and a road across the sands would
 * vanish. A road over a river is a bridge, and is drawn as road.
 */
export const ROAD_COLOUR = '#f0dcae';

export interface Rgb {
    r: number;
    g: number;
    b: number;
}

/**
 * `#rrggbb` to bytes.
 *
 * Every colour in play is a six-digit literal — the biome table, and the three constants
 * above — so this handles that and says so rather than pulling in a parser for notations
 * nothing in the project uses. Anything unrecognised comes back black, which is the same as
 * unexplored and so fails quietly in the one direction that cannot mislead.
 */
export const toRgb = (hex: string): Rgb => {
    const value = /^#([0-9a-f]{6})$/i.exec(hex.trim());
    if (!value) return { r: 0, g: 0, b: 0 };

    const packed = parseInt(value[1], 16);
    return {
        r: (packed >> 16) & 0xff,
        g: (packed >> 8) & 0xff,
        b: packed & 0xff
    };
};

/** How many tiles a minimap shows. */
export interface TileSpan { width: number; height: number }

const IN_THE_CORNER: TileSpan = { width: MINIMAP_WIDTH, height: MINIMAP_HEIGHT };

/** The most of the country that is shown at once, in large: as many tiles as the source knows places in. */
export const LARGE_SPAN: TileSpan = { width: 301, height: 151 };

/** How many tiles to show in so much room, and how many screen pixels each: all of the corner's, and as much more of the country as fits beside them. */
export const spanToFill = (room: { width: number; height: number }): { span: TileSpan; scale: number } => {
    const scale = Math.max(1, Math.min(room.width / MINIMAP_WIDTH, room.height / MINIMAP_HEIGHT));
    /* Odd, so that the party has a tile of its own in the middle. */
    const odd = (tiles: number, least: number, most: number) => Math.max(least, Math.min(most, 2 * Math.floor((tiles - 1) / 2) + 1));
    return {
        scale,
        span: { width: odd(room.width / scale, MINIMAP_WIDTH, LARGE_SPAN.width), height: odd(room.height / scale, MINIMAP_HEIGHT, LARGE_SPAN.height) }
    };
};

/** The window of tiles a minimap centred here covers. */
export const windowAround = (centre: Position, span: TileSpan = IN_THE_CORNER) => ({
    minX: centre.x - (span.width - 1) / 2,
    minY: centre.y - (span.height - 1) / 2,
    maxX: centre.x + (span.width - 1) / 2,
    maxY: centre.y + (span.height - 1) / 2
});

/** Every chunk key a rectangle of tiles touches. What travelling marks as seen. */
export const chunksCovering = (bounds: {
    minX: number; minY: number; maxX: number; maxY: number;
}): string[] => {
    const first = chunkCoordFor({ x: bounds.minX, y: bounds.minY });
    const last = chunkCoordFor({ x: bounds.maxX, y: bounds.maxY });

    const keys: string[] = [];
    for (let cy = first.cy; cy <= last.cy; cy++) {
        for (let cx = first.cx; cx <= last.cx; cx++) keys.push(chunkKey(cx, cy));
    }
    return keys;
};

/** What the world looks like at one tile, for the one caller that needs to ask cheaply. */
export interface MiniMapSource {
    /** True when the chunk containing this tile has been seen. */
    explored: (position: Position) => boolean;
    /** Terrain. Only ever asked about explored tiles, so this never generates new ground. */
    biomeAt: (position: Position) => Biome;
    /** Settlements and ruins within the window, keyed by tile. */
    locations: WorldLocation[];
    /**
     * The kind of resource node on a tile that still has something in it, if any — for marking
     * the tracked ones (`trackedNodesIn`). Absent, nothing is marked.
     */
    nodeKindAt?: (position: Position) => string | null;
    /**
     * Whether a river runs through a tile, or a road, read off its overlays (`TerrainTile.river`,
     * `.road`). Only ever asked about explored tiles. Absent, none are drawn.
     */
    waterwaysAt?: (position: Position) => { river: boolean; road: boolean };
}

/**
 * Where the nodes of the tracked kinds are, in the window around the party.
 *
 * Only on explored ground, for the reason a town is only drawn there: the minimap is a record
 * of where the party has been, and marking iron in country nobody has seen would make it a
 * prospector's chart. Only nodes with something left, and never on a town or a dungeon.
 */
export const trackedNodesIn = (source: MiniMapSource, party: Position, kinds: Set<string>, span: TileSpan = IN_THE_CORNER): Position[] => {
    if (kinds.size === 0 || !source.nodeKindAt) return [];

    const bounds = windowAround(party, span);
    const occupied = new Set(source.locations.map(one => `${one.position.x},${one.position.y}`));
    const found: Position[] = [];

    for (let y = bounds.minY; y <= bounds.maxY; y++) {
        for (let x = bounds.minX; x <= bounds.maxX; x++) {
            const position = { x, y };
            if (occupied.has(`${x},${y}`) || !source.explored(position)) continue;
            const kind = source.nodeKindAt(position);
            if (kind && kinds.has(kind)) found.push(position);
        }
    }
    return found;
};

/**
 * The colour of one tile, in the order the rules override each other.
 *
 * Unexplored wins over everything, including a location — the minimap must never reveal a
 * town the party has not been near, or it stops being a record of where they have been and
 * becomes a cheat sheet. Rivers and roads follow the same rule. Then a road over a river (a
 * bridge), a river over the land, and the land.
 */
export const colourAt = (
    position: Position,
    source: MiniMapSource,
    party: Position,
    locationsByTile: Map<string, WorldLocation>
): string => {
    if (!source.explored(position)) return UNEXPLORED_COLOUR;
    if (position.x === party.x && position.y === party.y) return PARTY_COLOUR;

    const location = locationsByTile.get(`${position.x},${position.y}`);
    if (location) {
        if (location.kind === 'base') return BASE_COLOUR;
        return location.kind === 'city' ? TOWN_COLOUR : DUNGEON_COLOUR;
    }

    const ways = source.waterwaysAt?.(position);
    if (ways?.road) return ROAD_COLOUR;
    if (ways?.river) return RIVER_COLOUR;

    return BIOMES[source.biomeAt(position)].color;
};

/**
 * The whole minimap, as RGBA bytes ready for `ImageData`.
 *
 * Row-major and fully opaque, which is what `putImageData` wants. Returned rather than drawn
 * so the expensive part is a pure function the component can memoise on the party's tile.
 */
export const renderMiniMap = (source: MiniMapSource, party: Position, span: TileSpan = IN_THE_CORNER): Uint8ClampedArray => {
    const bounds = windowAround(party, span);
    const pixels = new Uint8ClampedArray(span.width * span.height * 4);

    const locationsByTile = new Map(
        source.locations.map(location =>
            [`${location.position.x},${location.position.y}`, location] as const)
    );

    for (let row = 0; row < span.height; row++) {
        for (let column = 0; column < span.width; column++) {
            const position = { x: bounds.minX + column, y: bounds.minY + row };
            const { r, g, b } = toRgb(colourAt(position, source, party, locationsByTile));

            const at = (row * span.width + column) * 4;
            pixels[at] = r;
            pixels[at + 1] = g;
            pixels[at + 2] = b;
            pixels[at + 3] = 255;
        }
    }

    return pixels;
};

/** How many tiles of the world a minimap covers. For the caption under it. */
export const MINIMAP_TILES = MINIMAP_WIDTH * MINIMAP_HEIGHT;

/** Chunk size, re-exported so callers need one import rather than two. */
export { CHUNK_SIZE };
