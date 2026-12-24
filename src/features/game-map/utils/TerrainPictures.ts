/**
 * Which of a terrain's three pictures a cell gets.
 *
 * The pictures and their proportions are in `data/terrain/` (start at `Tile.ts`). This file
 * answers one question for the renderer: *for this cell of this map, which one?*
 *
 * ## Fixed per cell, not per draw
 *
 * The choice is a hash of the map's id and the cell's position, never a random draw. A
 * random pick would reshuffle the meadow on every render: the party takes a step and the
 * flowers move. Hashed, a cell shows the same picture every time it is drawn and after a
 * reload, and two maps with the same layout still look different from each other.
 *
 * ## As a background, not an element
 *
 * Handed back as a CSS `url()` for the cell's `--terrain` property, which the cell's
 * stylesheet puts under its own background layers. The ground is the bottom of the cell. A
 * token, a marker, a ring or a glow drawn in a cell goes on top of it without anything here
 * having to know about them.
 */

import { Position, CellType } from '../../room-editor/types/Room';
import { hashSeed } from '../../../shared/utils/Rng';
import { SNOW_TILES } from '../data/terrain/Ground';
import { ICE_TILES } from '../data/terrain/DungeonFills';
import { SNOW_TREE, SNOW_HEDGE, AUTUMN_TREE, AUTUMN_HEDGE, AUTUMN_GRASS, SPRING_GRASS, SPRING_FLOWERS } from '../data/terrain/Seasons';
import {
    ConnectedTile, Sides, TileVariants, TILE_SHARES, isConnected
} from '../data/terrain/Tile';
import { TERRAIN_MOTION, TerrainMotion, TERRAIN_TILES } from '../data/terrain';
import { BIOME_TILES } from '../data/terrain/Biomes';
import { Biome } from '../../world/types/Biome';

/** Which variant a roll in [0, 1) lands on, by `TILE_SHARES`. */
export const variantFor = (roll: number): keyof TileVariants => {
    let reached = 0;
    for (const { variant, share } of TILE_SHARES) {
        reached += share;
        if (roll < reached) return variant;
    }
    return TILE_SHARES[TILE_SHARES.length - 1].variant;
};

/** A stable roll in [0, 1) for one cell of one map. */
export const rollAt = (mapId: string, at: Position): number =>
    hashSeed(`terrain:${mapId}:${at.x},${at.y}`) / 0x1_0000_0000;

/*
 * Each picture as a CSS url, built once. Encoded rather than base64 so it stays small and
 * readable in the inspector.
 */
const asUrl = new Map<string, string>();
const urlFor = (svg: string): string => {
    let url = asUrl.get(svg);
    if (!url) {
        url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
        asUrl.set(svg, url);
    }
    return url;
};

/** What terrain is at a position, for a tile that joins its neighbours. */
export type TypeAt = (at: Position) => CellType | undefined;

/** A connected tile's pictures for one set of sides, drawn once and kept. */
const drawn = new Map<string, TileVariants>();
const connectedFor = (type: CellType, tile: ConnectedTile, sides: Sides): TileVariants => {
    const key = `${type}:${+sides.north}${+sides.east}${+sides.south}${+sides.west}`;
    let variants = drawn.get(key);
    if (!variants) {
        variants = tile.draw(sides);
        drawn.set(key, variants);
    }
    return variants;
};

/**
 * The picture for a terrain cell as a CSS `url()`, or `null` when that terrain has none yet
 * (it then keeps its glyph).
 *
 * `typeAt` says what is next door, which only a connected tile (a fence) asks. Without it a
 * connected tile is drawn joining nothing, which is a fence post standing alone: wrong for a
 * run of fence, but never a rail into thin air.
 */
/*
 * The party's colours (`Party.crest`), laid over its banners, pennants and tapestries: the
 * pictures are drawn in a plain red and cream (`terrain/Decor.ts`), and those two are swapped
 * for the crest's. Set once by the game as the party loads, and kept here so that every cell
 * drawn, on any map, asks nothing of the party.
 */
const CREST_CELLS: ReadonlySet<CellType> = new Set<CellType>(['banner', 'pennants', 'tapestry']);
const CREST_RED = '#A83A2A';
const CREST_CREAM = '#F2E6C8';
let crest: { colour: string; secondary: string } | null = null;
const crested = new Map<string, TileVariants>();
export const setCrest = (next: { colour: string; secondary: string } | null | undefined): void => {
    crest = next ?? null;
    crested.clear();
};
const inCrest = (type: CellType, tile: TileVariants): TileVariants => {
    if (!crest || !CREST_CELLS.has(type)) return tile;
    const known = crested.get(type);
    if (known) return known;
    const dye = (svg: string) => svg.split(CREST_RED).join(crest!.colour).split(CREST_CREAM).join(crest!.secondary);
    const dyed = { common: dye(tile.common), uncommon: dye(tile.uncommon), rare: dye(tile.rare) };
    crested.set(type, dyed);
    return dyed;
};

/*
 * The season's look on a base's surface (the base plan's *Day/night & season effects*): what
 * grass, trees, hedges, flowers and water are drawn as, by the season and the land. The tile's
 * type and what stands on it are unchanged: frozen water is a picture of water. Set by the game
 * as the party stands on a base's surface, and cleared off it (`setSeasonLook`); underground,
 * towns and dungeons draw as ever. Tundra lies under snow in every season but summer, and the
 * desert never changes.
 */
export type SeasonLook = { season: 'spring' | 'summer' | 'autumn' | 'winter'; biome: string };
let seasonLook: SeasonLook | null = null;
export const setSeasonLook = (next: SeasonLook | null): void => { seasonLook = next; };
const WINTER_LOOK: Partial<Record<CellType, TileVariants>> = {
    grass: SNOW_TILES, flowers: SNOW_TILES, tree: SNOW_TREE, hedge: SNOW_HEDGE, water: ICE_TILES
};
const AUTUMN_LOOK: Partial<Record<CellType, TileVariants>> = { tree: AUTUMN_TREE, hedge: AUTUMN_HEDGE, grass: AUTUMN_GRASS };
const SPRING_LOOK: Partial<Record<CellType, TileVariants>> = { grass: SPRING_GRASS, flowers: SPRING_FLOWERS };
/** Which season's look applies now: winter, autumn, spring, or none (summer, the desert, off a base). */
const lookNow = (): 'winter' | 'autumn' | 'spring' | null => {
    if (!seasonLook) return null;
    const { season, biome } = seasonLook;
    if (biome === 'desert') return null;
    if (season === 'winter' || (biome === 'tundra' && season !== 'summer')) return 'winter';
    return season === 'autumn' || season === 'spring' ? season : null;
};

/** Whether the ground out there lies under snow now. */
export const isWintry = (): boolean => lookNow() === 'winter';

const inSeason = (type: CellType, tile: TileVariants): TileVariants => {
    const now = lookNow();
    const look = now === 'winter' ? WINTER_LOOK : now === 'autumn' ? AUTUMN_LOOK : now === 'spring' ? SPRING_LOOK : undefined;
    return look?.[type] ?? tile;
};

/**
 * The minimap's colour for a cell in the season's look, where it has one (`LocalMap.colourAt`):
 * the base map under snow had a green minimap (the Phase 4 playtest).
 */
const SEASON_COLOURS: Record<'winter' | 'autumn' | 'spring', Partial<Record<CellType, string>>> = {
    winter: { grass: '#E8ECF0', flowers: '#E8ECF0', tree: '#B8C4CC', hedge: '#9DB0A8', water: '#BFDCEB' },
    autumn: { grass: '#8A7A3E', tree: '#C8702A', hedge: '#B8502A' },
    spring: { grass: '#6FA852', flowers: '#F2B8C8' }
};
export const seasonColourFor = (type: CellType): string | null => {
    const now = lookNow();
    return now ? SEASON_COLOURS[now][type] ?? null : null;
};

export const terrainPictureAt = (
    type: CellType,
    mapId: string,
    at: Position,
    typeAt?: TypeAt
): string | null => {
    const plain = TERRAIN_TILES[type];
    if (!plain) return null;
    const tile = inSeason(type, inCrest(type, plain as TileVariants));

    const variant = variantFor(rollAt(mapId, at));
    if (!isConnected(tile)) return urlFor(tile[variant]);

    const joins = (dx: number, dy: number): boolean => {
        const there = typeAt?.({ x: at.x + dx, y: at.y + dy });
        return there !== undefined && (there === type || tile.joinsTo.includes(there));
    };

    const sides = { north: joins(0, -1), east: joins(1, 0), south: joins(0, 1), west: joins(-1, 0) };
    return urlFor(connectedFor(type, tile, sides)[variant]);
};

/**
 * How a terrain moves, if it does, and where in the movement this cell starts (0 to 1).
 *
 * A drift's phase follows the cell's position, so water's sheen travels across a lake as a slow
 * diagonal wave rather than every cell glinting on its own. A pulse's or a flicker's is the
 * cell's own roll, so a lava field does not swell as one sheet and two hearths do not flicker in
 * step. Either way it is fixed for the cell, so it does not jump from one render to the next.
 */
export const terrainMotionAt = (
    type: CellType,
    mapId: string,
    at: Position
): { motion: TerrainMotion; phase: number } | null => {
    const motion = TERRAIN_MOTION[type];
    if (!motion) return null;
    const phase = motion === 'drift'
        ? (((at.x + at.y) * 0.09) % 1 + 1) % 1
        : rollAt(`motion:${mapId}`, at);
    return { motion, phase: Math.round(phase * 1000) / 1000 };
};

/**
 * The picture for an overworld tile's biome, as a CSS `url()` (`data/terrain/Biomes.ts`).
 *
 * The same shares and the same hash as a map cell, keyed by the world's seed and the tile's
 * world position. So a hill keeps its standing stone as the view scrolls over it, and two
 * worlds do not put their stones in the same places.
 */
export const biomePictureAt = (biome: Biome, worldSeed: number, at: Position): string | null => {
    const tiles = BIOME_TILES[biome];
    if (!tiles) return null;
    return urlFor(tiles[variantFor(rollAt(`world:${worldSeed}`, at))]);
};

/*
 * Rivers and roads on the overland (`world/utils/Rivers.ts`, `Roads.ts`): drawn over the
 * biome's picture, from the middle of the tile out to each side its river or road runs to, so
 * neighbouring tiles join up. By the tile's mask, so one picture serves every tile alike.
 */
const OVERLAY_DIRECTIONS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const spokes = (mask: number): string =>
    OVERLAY_DIRECTIONS.filter((_, index) => mask & (1 << index))
        .map(([dx, dy]) => `M15 15 L${15 + dx * 15} ${15 + dy * 15}`).join(' ');
const overlay = (body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30" preserveAspectRatio="none">${body}</svg>`;

/** A river through a tile: a band of water, a lighter run down its middle. */
export const riverPicture = (mask: number): string => {
    const path = spokes(mask) || 'M13 15 L17 15';
    return urlFor(overlay(`<path d="${path}" stroke="#2f6a9a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
        + `<path d="${path}" stroke="#5b9bd0" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
        + `<path d="${path}" stroke="#9cc7ea" stroke-width="1" stroke-dasharray="2 4" fill="none" opacity="0.8"/>`));
};

/** A road through a tile: a worn track with a darker edge; planks where it bridges a river. */
export const roadPicture = (mask: number, bridge = false): string => {
    const path = spokes(mask) || 'M13 15 L17 15';
    return urlFor(overlay(`<path d="${path}" stroke="#6b5234" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
        + `<path d="${path}" stroke="${bridge ? '#a8784a' : '#c2a06c'}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
        + (bridge ? `<path d="${path}" stroke="#6b4626" stroke-width="3.2" stroke-dasharray="0.6 1.6" fill="none"/>` : '')));
};
