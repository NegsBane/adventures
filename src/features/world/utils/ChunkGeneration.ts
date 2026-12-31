/**
 * Chunked, unbounded world generation.
 *
 * The world has no size. Terrain is a pure function of absolute tile coordinates, so any
 * region can be generated on demand and discarded again; the practical limit is memory for
 * the chunks currently held, not the extent of the world.
 *
 * ## What changed from the finite generator
 *
 * - **No edge falloff.** There is no map border to ring with ocean. Continents emerge from
 *   a low-frequency noise layer instead.
 * - **No global normalisation.** The previous generator computed a waterline from a
 *   percentile over every tile, which is impossible here and would produce visible seams
 *   between chunks generated at different times. Land fraction now comes from tuned
 *   absolute thresholds, which are position-independent by construction.
 * - **Locations are placed per region, not per map.** A fixed count over a finite map does
 *   not generalise; instead each region of the world deterministically decides its own
 *   contents, which keeps placement stable no matter what order chunks are visited in.
 */

import { Position } from '../../room-editor/types/Room';
import { Biome, BIOMES, classifyBiome } from '../types/Biome';
import { World, WorldLocation, LocationKind, Shore } from '../types/World';
import { fractalNoise2D, ridgedNoise2D, hashLattice } from './WorldNoise';
import { deriveSeed, createRng } from '../../../shared/utils/Rng';
import { difficultyAt, dangerAt, MAX_DANGER } from './Danger';
import { deriveTraits } from './SettlementTraits';
import { pickPopulation } from '../../game-map/data/TownSizes';
import { settlementName, islandName, dungeonName } from './PlaceNames';
import { riverMasksOfChunk } from './Rivers';
import { roadMasksOfChunk } from './Roads';
import { WATERWAYS_VERSION } from './RiverTowns';

/** Tiles per chunk edge. 16 keeps per-chunk work small and eviction granular. */
export const CHUNK_SIZE = 16;

/**
 * Chunks per region edge. A region is the unit of location placement, which is what
 * guarantees settlements are spaced out without needing global knowledge.
 */
export const REGION_CHUNKS = 4;
export const REGION_TILES = CHUNK_SIZE * REGION_CHUNKS; // 64 tiles

export interface TerrainTile {
    position: Position;
    biome: Biome;
    elevation: number;
    moisture: number;
    temperature: number;
    /**
     * A river's directions here (`Rivers.ts`), bits by `Rivers.DIRECTIONS`: absent for none.
     * An overlay: the biome is unchanged. Set on a chunk's tiles, not by `tileAtWorld`.
     */
    river?: number;
    /** A road's directions here (`Roads.ts`), the same way. */
    road?: number;
}

export interface WorldChunk {
    cx: number;
    cy: number;
    /** Row-major, `CHUNK_SIZE` × `CHUNK_SIZE`, indexed `[localY][localX]`. */
    tiles: TerrainTile[][];
    /** Locations whose tile falls inside this chunk. */
    locations: WorldLocation[];
}

// ---------------------------------------------------------------------------
// Coordinate helpers
// ---------------------------------------------------------------------------

/** Floor division that behaves correctly for negative coordinates. */
const floorDiv = (value: number, divisor: number): number => Math.floor(value / divisor);

export const chunkCoordFor = (position: Position): { cx: number; cy: number } => ({
    cx: floorDiv(position.x, CHUNK_SIZE),
    cy: floorDiv(position.y, CHUNK_SIZE)
});

export const chunkKey = (cx: number, cy: number): string => `${cx},${cy}`;

export const chunkOrigin = (cx: number, cy: number): Position => ({
    x: cx * CHUNK_SIZE,
    y: cy * CHUNK_SIZE
});

// ---------------------------------------------------------------------------
// Terrain sampling
// ---------------------------------------------------------------------------

/** Ocean below this elevation — must match `classifyBiome`. */
export const SEA_LEVEL = 0.30;

/**
 * Raw noise is remapped as `SEA_LEVEL + (raw - REFERENCE) * CONTRAST`.
 *
 * Averaging fractal octaves concentrates the output tightly around 0.5 — measured span is
 * roughly 0.35–0.68, with the median near 0.54. Against absolute biome thresholds that
 * narrow band classifies as one biome everywhere, so a simple additive bias cannot work:
 * it shifts the whole band without spreading it.
 *
 * REFERENCE is the measured median, so it is the raw value that becomes the waterline —
 * that sets the land fraction. CONTRAST stretches the band wide enough to reach the hill
 * and mountain thresholds at the top and deep ocean at the bottom.
 *
 * This is the position-independent replacement for the finite generator's percentile
 * normalisation, which needed every tile at once and so could not work chunk-wise.
 */
const ELEVATION_REFERENCE = 0.545;
const ELEVATION_CONTRAST = 4.5;

/**
 * Weight of the low-frequency continental layer against local detail.
 *
 * Tuned by measurement, not taste. At 0.6 with a 320-tile continental wavelength, elevation
 * changed so slowly that **4% of land viewports showed a single biome — every one of them
 * mountains**, because the ridge boost compounds already-high ground into broad plateaus.
 * Giving local detail the larger share breaks those plateaus into ranges and raises the
 * average biomes on screen from 3.6 to 4.7, with no single-biome land viewports in a
 * 300-sample sweep.
 */
const CONTINENT_WEIGHT = 0.35;

/**
 * Noise wavelengths in tiles.
 *
 * These must stay small relative to the ~35x21 viewport or the player walks through
 * featureless terrain: a wavelength larger than the screen cannot vary within it.
 * Continents are still far larger than a screen, so landmasses stay coherent.
 */
const CONTINENT_SCALE = 240;
const ELEVATION_SCALE = 18;
const MOISTURE_SCALE = 30;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * Per-world derived seeds, memoised.
 *
 * `deriveSeed` hashes a string, and terrain sampling needs five of them for *every tile*.
 * They are constant for a world, so computing them once removes five string hashes per
 * tile — the dominant cost when generating chunks in bulk.
 */
interface WorldSeeds {
    continent: number;
    elevation: number;
    ridge: number;
    moisture: number;
    climate: number;
}

const seedCache = new Map<number, WorldSeeds>();

const seedsFor = (worldSeed: number): WorldSeeds => {
    const cached = seedCache.get(worldSeed);
    if (cached) return cached;

    const seeds: WorldSeeds = {
        continent: deriveSeed(worldSeed, 'continent'),
        elevation: deriveSeed(worldSeed, 'elevation'),
        ridge: deriveSeed(worldSeed, 'ridge'),
        moisture: deriveSeed(worldSeed, 'moisture'),
        climate: deriveSeed(worldSeed, 'climate')
    };
    seedCache.set(worldSeed, seeds);
    return seeds;
};

/**
 * Elevation at an absolute tile coordinate.
 *
 * Two layers: a very low-frequency continental shape that decides where landmasses and
 * oceans are at all, and higher-frequency detail that gives coastlines and relief. Ridged
 * noise is folded in at altitude so mountains form ranges rather than isolated lumps.
 */
export const elevationAt = (x: number, y: number, worldSeed: number): number => {
    const seeds = seedsFor(worldSeed);
    const continent = fractalNoise2D(x, y, seeds.continent, {
        octaves: 3,
        scale: CONTINENT_SCALE
    });
    const detail = fractalNoise2D(x, y, seeds.elevation, {
        octaves: 4,
        scale: ELEVATION_SCALE
    });

    const raw = continent * CONTINENT_WEIGHT + detail * (1 - CONTINENT_WEIGHT);
    let elevation = SEA_LEVEL + (raw - ELEVATION_REFERENCE) * ELEVATION_CONTRAST;

    // Mountain ranges only where the land is already high.
    if (elevation > 0.55) {
        const ridge = ridgedNoise2D(x, y, seeds.ridge, {
            octaves: 3,
            scale: 96
        });
        elevation += ridge * 0.22 * (elevation - 0.55);
    }

    return clamp01(elevation);
};

export const moistureAt = (x: number, y: number, worldSeed: number): number =>
    fractalNoise2D(x, y, seedsFor(worldSeed).moisture, { octaves: 3, scale: MOISTURE_SCALE });

/**
 * Temperature at an absolute tile coordinate.
 *
 * There is no map edge to anchor latitude to, so latitude is a very low-frequency band
 * running north–south across the world, cooled by altitude. Bands repeat over a huge
 * wavelength, giving polar and tropical regions without the world having a "top".
 */
export const temperatureAt = (x: number, y: number, worldSeed: number, elevation: number): number => {
    const LATITUDE_WAVELENGTH = 2048;
    const latitude = Math.cos((y / LATITUDE_WAVELENGTH) * Math.PI * 2);
    // Local variation so climate bands are not perfectly straight lines.
    const jitter = fractalNoise2D(x, y, seedsFor(worldSeed).climate, { octaves: 2, scale: 256 });

    return clamp01(0.5 + latitude * 0.42 + (jitter - 0.5) * 0.16 - elevation * 0.3);
};

/** Full terrain sample for one absolute tile. Pure, and defined everywhere. */
export const tileAtWorld = (x: number, y: number, worldSeed: number): TerrainTile => {
    const elevation = elevationAt(x, y, worldSeed);
    const moisture = moistureAt(x, y, worldSeed);
    const temperature = temperatureAt(x, y, worldSeed, elevation);

    return {
        position: { x, y },
        biome: classifyBiome(elevation, moisture, temperature),
        elevation,
        moisture,
        temperature
    };
};

export const travelCostAtWorld = (x: number, y: number, worldSeed: number): number => {
    const biome = BIOMES[tileAtWorld(x, y, worldSeed).biome];
    return biome.passable ? biome.travelCost : Infinity;
};

export const isPassableAtWorld = (x: number, y: number, worldSeed: number): boolean =>
    Number.isFinite(travelCostAtWorld(x, y, worldSeed));

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

/*
 * Names are assembled rather than chosen from a list — see `PlaceNames.ts`.
 *
 * Sixteen settlement names against a world with no edges meant every seventeenth town was
 * a repeat, and two Bleakmoors a week apart read as the seams showing rather than as
 * coincidence. Stems against endings gives over fifteen hundred, from two short lists.
 */

/**
 * Whether a settlement at this tile stands on the coast, beside it, or inland.
 *
 * Its own tile and the eight touching it, and nothing further: *beside the coast* means the
 * water is at the edge of town, the way a player looking at the overworld would say it.
 */
export const shoreAt = (position: Position, worldSeed: number): Shore | undefined => {
    const wet = (x: number, y: number) => {
        const biome = tileAtWorld(x, y, worldSeed).biome;
        return biome === Biome.Coast || biome === Biome.Ocean;
    };
    if (wet(position.x, position.y)) return 'on';

    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if ((dx !== 0 || dy !== 0) && wet(position.x + dx, position.y + dy)) return 'beside';
        }
    }
    return undefined;
};

/** How far a boatwright's hull is carried to the water it was built for. */
export const SLIP_REACH = 10;

/** Whether the open sea is within that of a tile. */
export const seaWithinReach = (position: Position, worldSeed: number, reach = SLIP_REACH): boolean => {
    for (let y = position.y - reach; y <= position.y + reach; y++) {
        for (let x = position.x - reach; x <= position.x + reach; x++) {
            if (tileAtWorld(x, y, worldSeed).biome === Biome.Ocean) return true;
        }
    }
    return false;
};

/**
 * How far out a tile has to be before the settlement on it counts as an island.
 *
 * Sampled at a stride rather than adjacently for the same reason `surroundings` is:
 * the tile next door is nearly always the same biome and would say nothing. Three tiles
 * in each direction is far enough that a harbour built out over the water off a
 * headland does not qualify — which is the intent. A quay is a part of a coastal town;
 * this is a town you can only arrive at under sail.
 */
const ISLAND_CLEARANCE = 3;

/**
 * The most people an island settlement is allowed to hold.
 *
 * A large village. Not a balance number — a geographical one: an island has a hard
 * limit on ground and on the fields that feed it, and a city of ten thousand on a rock
 * in open water would be the sort of thing a player is right to disbelieve.
 */
const ISLAND_CEILING = 220;

/**
 * A settlement out at sea, for a region the ordinary search found nothing in.
 *
 * The tile it stands on is **ocean**, and that is the whole mechanism. Ocean is
 * impassable (`BIOMES[Ocean].passable === false`), so there is no walking to one of
 * these: the only thing in the game that crosses impassable water is a boat, and the
 * overworld already knows it. Nothing here has to say "boat" — see `useOverworld`.
 *
 * Kept small on purpose. An island is a place with a hard limit on how much ground
 * there is, so the population draw is capped at what a large village can hold however
 * settled the surrounding sea happens to be; the trait vector it derives is `sea: 5`,
 * which is what makes it come out as quays, net lofts and a fishery rather than as a
 * grain town that happens to be wet.
 */
const islandForRegion = (
    rx: number,
    ry: number,
    regionSeed: number,
    worldSeed: number
): WorldLocation | null => {
    for (let attempt = 0; attempt < 8; attempt++) {
        const ox = Math.floor(hashLattice(rx + attempt * 23, ry, regionSeed) * REGION_TILES);
        const oy = Math.floor(hashLattice(rx, ry + attempt * 41, regionSeed) * REGION_TILES);
        const x = rx * REGION_TILES + ox;
        const y = ry * REGION_TILES + oy;

        if (tileAtWorld(x, y, worldSeed).biome !== Biome.Ocean) continue;

        /* Open water on every side, or it is a wharf rather than an island. */
        const offshore = [
            { dx: -ISLAND_CLEARANCE, dy: 0 }, { dx: ISLAND_CLEARANCE, dy: 0 },
            { dx: 0, dy: -ISLAND_CLEARANCE }, { dx: 0, dy: ISLAND_CLEARANCE }
        ].every(step =>
            tileAtWorld(x + step.dx, y + step.dy, worldSeed).biome === Biome.Ocean);
        if (!offshore) continue;

        /* Rarer than a town on land: most of the sea is empty, and should read as empty. */
        if (hashLattice(x, y, deriveSeed(regionSeed, 'island')) > 0.45) continue;

        const seed = deriveSeed(regionSeed, `island:${x},${y}`);

        return {
            id: `loc_city_${rx}_${ry}`,
            name: islandName(
                hashLattice(rx, ry, deriveSeed(regionSeed, 'name:stem')),
                hashLattice(rx, ry, deriveSeed(regionSeed, 'name:ending'))
            ),
            kind: 'city',
            position: { x, y },
            seed,
            difficulty: 1,
            discovered: false,
            biome: Biome.Ocean,
            /*
             * Its own tile six times over, which is the honest description: what is
             * around an island is the sea. `deriveTraits` weights neighbours at a third,
             * so this lands on `sea: 5` and a floor of nearly everything else.
             */
            traits: deriveTraits({
                seed,
                biome: Biome.Ocean,
                position: { x, y },
                surroundings: Array(6).fill(Biome.Ocean)
            }),
            population: Math.min(
                ISLAND_CEILING,
                pickPopulation(createRng(deriveSeed(seed, 'population')), dangerAt({ x, y }))
            ),
            shore: 'on'
        };
    }

    return null;
};

/**
 * ---- The calling-house ------------------------------------------------------
 *
 * One place in the whole world, and the only thing in it that is not a category.
 *
 * Everywhere else on the overworld is *a* town or *a* ruin — drawn from a table, named from
 * two hashes, one of an unbounded number of equivalent places. This is the opposite, and it
 * has to be, because it is the answer to the question the prologue asked: a white signal
 * lamp, a bell struck underwater, a voice that said *"There you are."* An answer that
 * generated four of itself per region would not be an answer.
 *
 * ## Why it exists before the party can find it
 *
 * The obvious build is to spawn it when the Archive's fourth chapter completes. That is
 * wrong twice over. The generator is pure in `(seed, position)` and has no session to ask,
 * so it would need one threaded through everything — and, worse, it would make the story
 * *create* the place rather than **reveal** it, which is precisely the word the vision
 * uses: *"reveal the location of the next major story boss on the overworld."*
 *
 * So the calling-house is always there, from the first tick of a new world. A party that
 * wanders far enough in the right direction finds it with no chapters read at all, which is
 * the charter's *multiple solutions* and *a creative player should be able to figure it out
 * by paying attention* taken literally. What the Archive buys is being **told where**, which
 * turns a continent-sized search into a journey.
 */
export const CALLING_HOUSE_ID = 'loc_poi_calling_house';

/**
 * How far out it stands, in regions.
 *
 * Far enough that stumbling on it is luck rather than routine — six regions is roughly four
 * hundred tiles — and near enough that being told where it is turns it into a trip a party
 * can actually make rather than a number they read and ignore.
 */
const CALLING_HOUSE_REGIONS = 6;

/**
 * Which region holds it, from the seed alone.
 *
 * Direction is drawn; distance is not. A drawn distance would occasionally put it next door
 * and occasionally put it a thousand tiles away, and the one thing this place must be in
 * every world is *a long way, in one particular direction*.
 */
export const callingHouseRegion = (worldSeed: number): { rx: number; ry: number } => {
    const angle = hashLattice(0, 0, deriveSeed(worldSeed, 'calling-house')) * Math.PI * 2;

    return {
        rx: Math.round(Math.cos(angle) * CALLING_HOUSE_REGIONS),
        ry: Math.round(Math.sin(angle) * CALLING_HOUSE_REGIONS)
    };
};

/**
 * The calling-house itself, if this is the region that holds it.
 *
 * Placed on the first tile the land will take, searched outward from the region's centre —
 * the same shape as the settlement search above, and for the same reason: the seed picks a
 * region, the terrain picks the tile, and a place that landed in the sea would be a place
 * nobody could walk to.
 */
const callingHouseForRegion = (
    rx: number,
    ry: number,
    worldSeed: number
): WorldLocation | null => {
    const home = callingHouseRegion(worldSeed);
    if (home.rx !== rx || home.ry !== ry) return null;

    const seed = deriveSeed(worldSeed, 'calling-house:site');
    const centre = {
        x: rx * REGION_TILES + Math.floor(REGION_TILES / 2),
        y: ry * REGION_TILES + Math.floor(REGION_TILES / 2)
    };

    /*
     * Coast first, and that preference was found rather than chosen.
     *
     * The first build searched outward for any passable tile and landed on `coast` in 28 of
     * 60 worlds — because a region whose centre is water is walked outward until it hits
     * land, and the first land you meet coming out of the sea is the shore. An artefact of
     * the search order, in other words, and one that happened to be exactly right: the
     * requisition in `next_shift_3` asks for *one bell, struck below the waterline*.
     *
     * A thing that looks deliberate and is not will eventually be tidied away by somebody
     * who cannot see why it matters, so it is deliberate now. Inland is still allowed —
     * some regions have no coast at all, and a story site that could not be generated is
     * worse than one that is a walk from the sea.
     */
    const search = (wanted: 'coast' | 'any'): WorldLocation | null => {
    for (let ring = 0; ring < REGION_TILES / 2; ring++) {
        for (const step of [
            { dx: ring, dy: 0 }, { dx: -ring, dy: 0 },
            { dx: 0, dy: ring }, { dx: 0, dy: -ring },
            { dx: ring, dy: ring }, { dx: -ring, dy: -ring }
        ]) {
            const x = centre.x + step.dx;
            const y = centre.y + step.dy;
            const tile = tileAtWorld(x, y, worldSeed);
            if (!BIOMES[tile.biome].passable) continue;
            if (wanted === 'coast' && tile.biome !== Biome.Coast) continue;

            return {
                id: CALLING_HOUSE_ID,
                name: 'The Calling House',
                kind: 'poi',
                position: { x, y },
                seed,
                /*
                 * The hardest thing in the world, and deliberately not scaled by distance
                 * like everything else. Wherever the seed puts it, it is the end of the
                 * story and should read as the end of the story.
                 */
                difficulty: MAX_DANGER,
                discovered: false,
                biome: tile.biome,
                description:
                    'A low building with no windows and a great many chimneys, and one of '
                    + 'them is not a chimney. Somebody here lights a lamp on a schedule.'
            };
        }
    }

        return null;
    };

    return search('coast') ?? search('any');
};

/**
 * The calling-house for a world, without having to find the chunk it is in.
 *
 * The same pure function the generator uses, asked directly — so telling the player where
 * to go costs one call rather than a scan of sixteen chunks four hundred tiles away, and
 * cannot disagree with what they find when they get there.
 */
export const callingHouseAt = (worldSeed: number): WorldLocation | null => {
    const { rx, ry } = callingHouseRegion(worldSeed);
    return callingHouseForRegion(rx, ry, worldSeed);
};

/**
 * Locations belonging to a region of the world.
 *
 * Each region independently decides its own contents from its own derived seed, so a
 * region generates identically whether the party arrives from the north or the south, and
 * no global bookkeeping is needed. One settlement per region gives a minimum spacing of
 * roughly a region's width; dungeons are placed per chunk and are therefore commoner.
 */
export const locationsForRegion = (rx: number, ry: number, worldSeed: number): WorldLocation[] => {
    const regionSeed = deriveSeed(worldSeed, `region:${rx},${ry}`);
    const locations: WorldLocation[] = [];

    // Try a handful of candidate tiles; take the first that the biome supports.
    for (let attempt = 0; attempt < 12; attempt++) {
        const ox = Math.floor(hashLattice(rx, ry + attempt * 31, regionSeed) * REGION_TILES);
        const oy = Math.floor(hashLattice(rx + attempt * 17, ry, regionSeed) * REGION_TILES);
        const x = rx * REGION_TILES + ox;
        const y = ry * REGION_TILES + oy;

        const tile = tileAtWorld(x, y, worldSeed);
        const weight = BIOMES[tile.biome].settlementWeight;
        if (weight <= 0) continue;

        // Higher-weight biomes are likelier to actually host the settlement.
        if (hashLattice(x, y, deriveSeed(regionSeed, 'settle')) * 6 > weight) continue;

        /*
         * Two independent draws, because one would correlate the halves: neighbouring
         * regions would share a stem and march through the endings in order, which looks
         * more deliberate — and so worse — than an outright repeat.
         */
        const name = settlementName(
            hashLattice(rx, ry, deriveSeed(regionSeed, 'name:stem')),
            hashLattice(rx, ry, deriveSeed(regionSeed, 'name:ending'))
        );
        const seed = deriveSeed(regionSeed, `city:${x},${y}`);

        /*
         * What stands around it, not only what it stands on.
         *
         * A grassland town in the lap of the mountains should have ore, and the only place
         * that can know so is here — `tileAtWorld` is pure and cheap, and this is the one
         * moment the generator has the neighbourhood in hand. Sampled at a stride rather
         * than adjacently, because the tile next door is nearly always the same biome and
         * would tell us nothing.
         */
        const surroundings = [
            { dx: -6, dy: 0 }, { dx: 6, dy: 0 }, { dx: 0, dy: -6 }, { dx: 0, dy: 6 },
            { dx: -4, dy: -4 }, { dx: 4, dy: 4 }
        ].map(step => tileAtWorld(x + step.dx, y + step.dy, worldSeed).biome);

        locations.push({
            id: `loc_city_${rx}_${ry}`,
            name,
            kind: 'city',
            position: { x, y },
            seed,
            difficulty: 1,
            discovered: false,
            biome: tile.biome,
            traits: deriveTraits({
                seed, biome: tile.biome, position: { x, y }, surroundings
            }),
            /*
             * Drawn here, once, rather than at every arrival.
             *
             * Distance from home pulls the draw downward, so the settled middle holds the
             * towns and the far country holds camps — and `dangerAt` is already the game's
             * measure of how far out somewhere is, so the world agrees with itself.
             */
            population: pickPopulation(
                createRng(deriveSeed(seed, 'population')), dangerAt({ x, y })
            ),
            ...(() => {
                const shore = shoreAt({ x, y }, worldSeed);
                return shore ? { shore } : {};
            })()
        });
        break;
    }

    /*
     * And if the region produced nothing, it may be a region with nowhere to stand.
     *
     * Ocean carries `settlementWeight: 0`, so a region that is all water ran twelve
     * candidate tiles and rejected every one. That is the right answer for a weight —
     * nobody founds a town on open water by accident — and the wrong answer for a map,
     * because it leaves the whole sea empty and gives a party that bought a boat
     * nothing out there to find.
     *
     * So the island pass is **explicit rather than a weight**: only reached when the
     * ordinary search has already failed, and only placed on a tile that is genuinely
     * offshore. The weight table is untouched, which matters — a weight above zero
     * would put fishing villages in the middle of the ocean at the same rate it puts
     * them on the coast, and those are not the same claim.
     */
    if (locations.length === 0) {
        const island = islandForRegion(rx, ry, regionSeed, worldSeed);
        if (island) locations.push(island);
    }

    /*
     * And the one place there is only ever one of.
     *
     * Appended rather than competing for the region's single settlement slot, because a
     * calling-house that displaced a town would make the one region in the world that
     * matters also the one region with nowhere to buy rope.
     */
    const calling = callingHouseForRegion(rx, ry, worldSeed);
    if (calling) locations.push(calling);

    return locations;
};

/** A dungeon for this chunk, if its terrain supports one. */
const dungeonForChunk = (cx: number, cy: number, worldSeed: number): WorldLocation | null => {
    const chunkSeed = deriveSeed(worldSeed, `chunk:${cx},${cy}`);
    if (hashLattice(cx, cy, deriveSeed(chunkSeed, 'has-dungeon')) > 0.28) return null;

    for (let attempt = 0; attempt < 8; attempt++) {
        const lx = Math.floor(hashLattice(cx + attempt * 13, cy, chunkSeed) * CHUNK_SIZE);
        const ly = Math.floor(hashLattice(cx, cy + attempt * 29, chunkSeed) * CHUNK_SIZE);
        const x = cx * CHUNK_SIZE + lx;
        const y = cy * CHUNK_SIZE + ly;

        const tile = tileAtWorld(x, y, worldSeed);
        const weight = BIOMES[tile.biome].dungeonWeight;
        if (weight <= 0) continue;
        if (hashLattice(x, y, deriveSeed(chunkSeed, 'place')) * 6 > weight) continue;

        return {
            id: `loc_dungeon_${cx}_${cy}`,
            name: dungeonName(
                hashLattice(cx, cy, deriveSeed(chunkSeed, 'name:quality')),
                hashLattice(cx, cy, deriveSeed(chunkSeed, 'name:place'))
            ),
            kind: 'dungeon' as LocationKind,
            position: { x, y },
            seed: deriveSeed(chunkSeed, `dungeon:${x},${y}`),
            // Distance from the origin sets the band; elevation varies it locally, so a
            // ruin high in the mountains is worse than one in the meadow below it.
            difficulty: difficultyAt({ x, y }, tile.elevation * 3),
            discovered: false,
            biome: tile.biome
        };
    }

    return null;
};

// ---------------------------------------------------------------------------
// Chunk generation
// ---------------------------------------------------------------------------

/**
 * Generate one chunk. Pure: the same world seed and coordinates always give the same chunk,
 * regardless of what has been generated before or since.
 */
export const generateChunk = (worldSeed: number, cx: number, cy: number): WorldChunk => {
    const origin = chunkOrigin(cx, cy);

    /* And the rivers and roads over them, which need their neighbours' chunks (`Rivers.ts`, `Roads.ts`). */
    const rivers = riverMasksOfChunk(worldSeed, cx, cy);
    const roads = roadMasksOfChunk(worldSeed, cx, cy);
    const tiles: TerrainTile[][] = [];
    for (let localY = 0; localY < CHUNK_SIZE; localY++) {
        const row: TerrainTile[] = [];
        for (let localX = 0; localX < CHUNK_SIZE; localX++) {
            const tile = tileAtWorld(origin.x + localX, origin.y + localY, worldSeed);
            const key = `${tile.position.x},${tile.position.y}`;
            const river = rivers.get(key);
            const road = roads.get(key);
            row.push(river || road ? { ...tile, ...(river ? { river } : {}), ...(road ? { road } : {}) } : tile);
        }
        tiles.push(row);
    }

    const locations: WorldLocation[] = [];

    // A region's settlement may land in any of its chunks, so ask the owning region and
    // keep it only if it falls inside this chunk.
    const rx = floorDiv(origin.x, REGION_TILES);
    const ry = floorDiv(origin.y, REGION_TILES);
    locationsForRegion(rx, ry, worldSeed).forEach(location => {
        const owner = chunkCoordFor(location.position);
        if (owner.cx === cx && owner.cy === cy) locations.push(location);
    });

    const dungeon = dungeonForChunk(cx, cy, worldSeed);
    if (dungeon) locations.push(dungeon);

    return { cx, cy, tiles, locations };
};

// ---------------------------------------------------------------------------
// World creation
// ---------------------------------------------------------------------------

/** How far from the first town a new game starts: close enough to see it, far enough to walk. */
export const START_FROM_TOWN = 5;

/**
 * How much land must be walkable from the first town for it to count — about a 20-tile square.
 * An island ringed by deep water has a town on it and nowhere to go.
 */
const START_MIN_LAND = 400;

/** How far the search for the first town reaches: two regions each way, about 160 tiles. */
const START_REGIONS = 2;

/**
 * Where a new game starts, and the town beside it.
 *
 * It used to be the nearest land to (0, 0), which said nothing about what was around it.
 * Reported twice: two new worlds in a row put the party on an island of a few tiles, ringed by
 * water nobody can cross; and on the next, a playtest found no town with work for 43 steps of
 * mountain — the nearest town was across the water, and walking north and east for 22 tiles
 * turned up nothing at all. The starting square has two townspeople and no work.
 *
 * So the search starts from the **towns**: the nearest one to the origin with enough land
 * around it to be worth starting on, and a tile `START_FROM_TOWN` steps from it that a walk
 * actually reaches. The party arrives in sight of somewhere that has work, on ground that
 * connects to it — and the town is recorded as known (`createWorld`), so it is on the map and
 * the Travel card from the first moment. Falls back to the old nearest land if no town in reach
 * qualifies, so a world is always made.
 */
export const findStart = (worldSeed: number): { position: Position; townId: string | null } => {
    const towns: WorldLocation[] = [];
    for (let rx = -START_REGIONS; rx <= START_REGIONS; rx++) {
        for (let ry = -START_REGIONS; ry <= START_REGIONS; ry++) {
            locationsForRegion(rx, ry, worldSeed)
                .filter(place => place.kind === 'city')
                .forEach(place => towns.push(place));
        }
    }
    const fromOrigin = (at: Position) => Math.max(Math.abs(at.x), Math.abs(at.y));
    towns.sort((a, b) => fromOrigin(a.position) - fromOrigin(b.position) || a.id.localeCompare(b.id));

    /*
     * The quiet country first. Danger is measured from (0, 0), not from the start, so a start
     * a band out would put a new character in the second band's fights.
     */
    const quiet = towns.filter(town => dangerAt(town.position) === 1);
    const ordered = [...quiet, ...towns.filter(town => !quiet.includes(town))];

    for (const town of ordered) {
        /* Breadth first from the town, over what can be walked, a short way out. */
        const key = (x: number, y: number) => `${x},${y}`;
        const steps = new Map<string, number>([[key(town.position.x, town.position.y), 0]]);
        const queue: Position[] = [town.position];
        const ring: Position[] = [];
        const reach = Math.ceil(Math.sqrt(START_MIN_LAND)) * 2;

        while (queue.length > 0 && steps.size < START_MIN_LAND * 4) {
            const at = queue.shift()!;
            const here = steps.get(key(at.x, at.y))!;
            if (here === START_FROM_TOWN) ring.push(at);
            if (here >= reach) continue;
            for (let dx = -1; dx <= 1; dx++) {
                for (let dy = -1; dy <= 1; dy++) {
                    const next = { x: at.x + dx, y: at.y + dy };
                    if ((dx === 0 && dy === 0) || steps.has(key(next.x, next.y))) continue;
                    if (!isPassableAtWorld(next.x, next.y, worldSeed)) continue;
                    steps.set(key(next.x, next.y), here + 1);
                    queue.push(next);
                }
            }
        }

        if (steps.size < START_MIN_LAND || ring.length === 0) continue;

        /* And the tile itself in the quiet band, where it can be: a town at 94 tiles out has
           tiles round it at 98, one band further. */
        const calm = ring.filter(at => dangerAt(at) === 1);
        const pool = (calm.length > 0 ? calm : ring).sort((a, b) => a.y - b.y || a.x - b.x);
        const pick = pool[deriveSeed(worldSeed, 'start') % pool.length];
        return { position: pick, townId: town.id };
    }

    return { position: findNearestLand(worldSeed), townId: null };
};

/** Where a new game starts — see `findStart`. */
export const findSpawnTile = (worldSeed: number): Position => findStart(worldSeed).position;

/**
 * Find a habitable tile near the world origin — the fallback when no town qualifies.
 *
 * Spirals outward from (0,0) rather than assuming it is land — in an unbounded world the
 * origin is an arbitrary point and may well be ocean.
 */
const findNearestLand = (worldSeed: number, maxRadius = 256): Position => {
    /**
     * Land test using elevation alone.
     *
     * `classifyBiome` returns Ocean exactly when elevation is below sea level, and every
     * other biome is passable — so this is equivalent to a full classification while
     * evaluating one noise field instead of three.
     */
    const isLand = (x: number, y: number): boolean =>
        elevationAt(x, y, worldSeed) >= SEA_LEVEL;

    if (isLand(0, 0)) return { x: 0, y: 0 };

    /**
     * Walk the perimeter of each ring directly — iterating the full square and skipping the
     * interior is O(radius³), which measured at 11s for a seed whose nearest land is ~160
     * tiles out.
     *
     * The first pass strides in steps of `COARSE`: landmasses are far larger than a few
     * tiles, so a coarse scan finds the right neighbourhood quickly, and a second pass then
     * walks outward from the origin along that bearing for the true nearest tile.
     */
    const COARSE = 4;

    for (let radius = COARSE; radius <= maxRadius; radius += COARSE) {
        for (let dx = -radius; dx <= radius; dx += COARSE) {
            if (isLand(dx, -radius)) return refineSpawn(dx, -radius, isLand);
            if (isLand(dx, radius)) return refineSpawn(dx, radius, isLand);
        }
        for (let dy = -radius + COARSE; dy <= radius - COARSE; dy += COARSE) {
            if (isLand(-radius, dy)) return refineSpawn(-radius, dy, isLand);
            if (isLand(radius, dy)) return refineSpawn(radius, dy, isLand);
        }
    }

    // Unreachable for any real seed, but never return open water silently.
    return { x: 0, y: 0 };
};

/**
 * Given a known land tile, step back toward the origin to find the closest land on that
 * line — so a coarse hit does not leave the party further out to sea than necessary.
 */
const refineSpawn = (
    x: number,
    y: number,
    isLand: (x: number, y: number) => boolean
): Position => {
    let best = { x, y };
    const steps = Math.max(Math.abs(x), Math.abs(y));

    for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        const candidate = {
            x: Math.round(x * (1 - t)),
            y: Math.round(y * (1 - t))
        };
        if (isLand(candidate.x, candidate.y)) best = candidate;
    }

    return best;
};

/** Create a new unbounded world from a seed. */
export const createWorld = (options: { seed: number | string; name?: string }): World => {
    const worldSeed = typeof options.seed === 'number'
        ? options.seed >>> 0
        : deriveSeed(0, String(options.seed));
    const now = new Date();
    const start = findStart(worldSeed);

    return {
        id: `world_${worldSeed}`,
        name: options.name ?? 'The Marches',
        seed: worldSeed,
        origin: start.position,
        /* The town the party starts beside is known from the first moment — see `findStart`. */
        discoveredLocationIds: start.townId ? [start.townId] : [],
        /* River towns, and traits from real rivers and roads (`RiverTowns.ts`). */
        waterways: WATERWAYS_VERSION,
        createdAt: now,
        updatedAt: now
    };
};

/**
 * Regenerate a location from its id alone.
 *
 * Locations are a pure function of position and seed (ADR-010), so nothing about them is
 * stored — which leaves a gap the moment something needs to name a location it is not
 * standing next to. Fast travel is exactly that case: the world records *which* locations
 * were discovered, as ids, but a list of ids is not a destination list.
 *
 * The ids carry the region or chunk coordinates that produced them, so the generator can
 * simply be re-run for that cell. That keeps discovery cheap to store and avoids a second
 * source of truth for a location's name, difficulty or position.
 *
 * Returns null for an unparseable id, or one whose cell no longer yields a location —
 * possible if a save is opened against a different world seed.
 */
export const locationById = (worldSeed: number, id: string): WorldLocation | null => {
    // `loc_city_<rx>_<ry>` / `loc_dungeon_<cx>_<cy>`, with possibly negative coordinates.
    const match = /^loc_(city|dungeon)_(-?\d+)_(-?\d+)$/.exec(id);
    if (!match) return null;

    const [, kind, rawA, rawB] = match;
    const a = Number(rawA);
    const b = Number(rawB);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

    const found = kind === 'city'
        ? locationsForRegion(a, b, worldSeed).find(location => location.id === id) ?? null
        : dungeonForChunk(a, b, worldSeed);

    // Guard against an id that parses but belongs to a different world.
    return found && found.id === id ? found : null;
};
