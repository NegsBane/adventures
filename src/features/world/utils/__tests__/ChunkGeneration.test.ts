import { SETTLEMENT_TRAITS, MAX_TRAIT } from '../SettlementTraits';
import { WorldLocation } from '../../types/World';
import {
    CHUNK_SIZE,
    generateChunk,
    chunkCoordFor,
    chunkOrigin,
    tileAtWorld,
    elevationAt,
    travelCostAtWorld,
    isPassableAtWorld,
    findSpawnTile,
    findStart,
    START_FROM_TOWN,
    locationById,
    createWorld,
    callingHouseAt,
    callingHouseRegion,
    CALLING_HOUSE_ID,
    shoreAt,
    TerrainTile
} from '../ChunkGeneration';
import { createChunkManager, boundsAround } from '../ChunkManager';
import { valueNoise2D, fractalNoise2D, hashLattice } from '../WorldNoise';
import { Biome, BIOMES } from '../../types/Biome';

const SEED = 123456;

/** Fraction of a local square of tiles that is dry land. */
const landFraction = (worldSeed: number, ox: number, oy: number, size = 64): number => {
    let land = 0;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            if (tileAtWorld(ox + x, oy + y, worldSeed).biome !== Biome.Ocean) land++;
        }
    }
    return land / (size * size);
};

/**
 * Land fraction sampled sparsely over a very large area, so the figure spans several
 * continents and oceans rather than describing one region.
 */
const globalLandFraction = (worldSeed: number, ox = 0, oy = 0): number => {
    let land = 0;
    let total = 0;
    for (let y = -1024; y < 1024; y += 8) {
        for (let x = -1024; x < 1024; x += 8) {
            if (tileAtWorld(ox + x, oy + y, worldSeed).biome !== Biome.Ocean) land++;
            total++;
        }
    }
    return land / total;
};

describe('WorldNoise', () => {
    it('is deterministic for a coordinate and seed', () => {
        expect(valueNoise2D(3.5, -7.25, 99)).toBe(valueNoise2D(3.5, -7.25, 99));
        expect(fractalNoise2D(1000.5, -2000.5, 7)).toBe(fractalNoise2D(1000.5, -2000.5, 7));
    });

    it('stays in range, including far from the origin and in negative space', () => {
        [[0, 0], [1e5, -1e5], [-99999, 42], [123456.75, -654321.25]].forEach(([x, y]) => {
            const value = fractalNoise2D(x, y, SEED);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThan(1);
        });
    });

    it('is continuous — neighbouring samples are close', () => {
        for (let i = 0; i < 200; i++) {
            const x = i * 3.7;
            const a = fractalNoise2D(x, 0, SEED);
            const b = fractalNoise2D(x + 0.05, 0, SEED);
            expect(Math.abs(a - b)).toBeLessThan(0.1);
        }
    });

    it('varies across the lattice rather than returning a constant', () => {
        const samples = new Set(
            Array.from({ length: 50 }, (_, i) => hashLattice(i, i * 7, SEED).toFixed(6))
        );
        expect(samples.size).toBeGreaterThan(45);
    });

    it('gives different seeds different fields', () => {
        expect(fractalNoise2D(10, 10, 1)).not.toBe(fractalNoise2D(10, 10, 2));
    });
});

describe('chunk coordinates', () => {
    it('maps tiles to chunks, including negative space', () => {
        expect(chunkCoordFor({ x: 0, y: 0 })).toEqual({ cx: 0, cy: 0 });
        expect(chunkCoordFor({ x: CHUNK_SIZE - 1, y: 0 })).toEqual({ cx: 0, cy: 0 });
        expect(chunkCoordFor({ x: CHUNK_SIZE, y: 0 })).toEqual({ cx: 1, cy: 0 });
        // Floor division, not truncation — -1 belongs to chunk -1, not chunk 0.
        expect(chunkCoordFor({ x: -1, y: -1 })).toEqual({ cx: -1, cy: -1 });
        expect(chunkCoordFor({ x: -CHUNK_SIZE, y: 0 })).toEqual({ cx: -1, cy: 0 });
        expect(chunkCoordFor({ x: -CHUNK_SIZE - 1, y: 0 })).toEqual({ cx: -2, cy: 0 });
    });

    it('round-trips chunk origin and coordinate', () => {
        [[0, 0], [5, -3], [-12, 40], [1000, -1000]].forEach(([cx, cy]) => {
            expect(chunkCoordFor(chunkOrigin(cx, cy))).toEqual({ cx, cy });
        });
    });
});

describe('generateChunk', () => {
    it('produces a full chunk of tiles', () => {
        const chunk = generateChunk(SEED, 0, 0);
        expect(chunk.tiles).toHaveLength(CHUNK_SIZE);
        chunk.tiles.forEach(row => expect(row).toHaveLength(CHUNK_SIZE));
    });

    it('is pure — the same chunk regenerates identically', () => {
        const a = generateChunk(SEED, 7, -3);
        const b = generateChunk(SEED, 7, -3);
        expect(a.tiles.map(r => r.map(t => t.biome))).toEqual(b.tiles.map(r => r.map(t => t.biome)));
        expect(a.locations).toEqual(b.locations);
    });

    it('does not depend on generation order', () => {
        // Generating distant chunks first must not change what a chunk contains.
        generateChunk(SEED, 999, 999);
        generateChunk(SEED, -500, 250);
        const later = generateChunk(SEED, 0, 0);
        expect(later).toEqual(generateChunk(SEED, 0, 0));
    });

    it('tags every tile with its absolute world position', () => {
        const chunk = generateChunk(SEED, 3, -2);
        const origin = chunkOrigin(3, -2);
        expect(chunk.tiles[0][0].position).toEqual(origin);
        expect(chunk.tiles[CHUNK_SIZE - 1][CHUNK_SIZE - 1].position)
            .toEqual({ x: origin.x + CHUNK_SIZE - 1, y: origin.y + CHUNK_SIZE - 1 });
    });

    /**
     * The core guarantee of chunked generation: terrain is a pure function of absolute
     * coordinates, so tiles either side of a chunk border agree exactly. If this fails the
     * world shows visible seams.
     */
    it('is seamless across chunk borders', () => {
        const terrainOf = ({ river: _river, road: _road, ...terrain }: TerrainTile) => terrain;
        const left = generateChunk(SEED, 0, 0);
        const right = generateChunk(SEED, 1, 0);
        const below = generateChunk(SEED, 0, 1);

        for (let i = 0; i < CHUNK_SIZE; i++) {
            // Rightmost column of chunk 0 and leftmost of chunk 1 are adjacent tiles.
            const edgeTile = left.tiles[i][CHUNK_SIZE - 1];
            const nextTile = right.tiles[i][0];
            expect(nextTile.position.x).toBe(edgeTile.position.x + 1);
            /* The terrain is the point's own; rivers and roads lie over it (`Rivers.ts`, `Roads.ts`). */
            expect(terrainOf(nextTile)).toEqual(tileAtWorld(nextTile.position.x, nextTile.position.y, SEED));

            const bottomTile = left.tiles[CHUNK_SIZE - 1][i];
            const underTile = below.tiles[0][i];
            expect(underTile.position.y).toBe(bottomTile.position.y + 1);
            expect(terrainOf(underTile)).toEqual(tileAtWorld(underTile.position.x, underTile.position.y, SEED));
        }
    });

    /**
     * A seam would show as elevation jumping at the chunk boundary more than it does
     * anywhere else. Comparing the border step against typical interior steps tests exactly
     * that, rather than pinning a magic threshold that really measures how fast terrain
     * changes — which is a tuning choice, not a correctness property.
     */
    it('shows no elevation seam at a chunk border', () => {
        const interiorSteps: number[] = [];
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let x = 1; x < CHUNK_SIZE - 2; x++) {
                interiorSteps.push(Math.abs(elevationAt(x, y, SEED) - elevationAt(x + 1, y, SEED)));
            }
        }
        const worstInterior = Math.max(...interiorSteps);

        const borderX = CHUNK_SIZE - 1;
        for (let y = 0; y < CHUNK_SIZE; y++) {
            const step = Math.abs(elevationAt(borderX, y, SEED) - elevationAt(borderX + 1, y, SEED));
            // No worse than the roughest step inside a chunk: the border is not special.
            expect(step).toBeLessThanOrEqual(worstInterior);
        }
    });
});

describe('unbounded terrain', () => {
    it('generates terrain arbitrarily far from the origin', () => {
        [[1_000_000, 1_000_000], [-1_000_000, 500_000], [0, -2_000_000]].forEach(([x, y]) => {
            const tile = tileAtWorld(x, y, SEED);
            expect(BIOMES[tile.biome]).toBeDefined();
            expect(tile.elevation).toBeGreaterThanOrEqual(0);
            expect(tile.elevation).toBeLessThanOrEqual(1);
        });
    });

    /**
     * Replaces the finite generator's global percentile normalisation, which cannot work
     * chunk-wise. The remap constants must hold the land/sea balance steady at world scale,
     * for every seed and anywhere in the world.
     *
     * Sampled sparsely over a very large area: a small window can legitimately be entirely
     * ocean or entirely inland, so the balance is only meaningful across continents.
     */
    it('holds a usable land/sea balance at world scale, for every seed', () => {
        [1, 2, 99, 123456, 987654321].forEach(seed => {
            expect(globalLandFraction(seed)).toBeGreaterThan(0.20);
            expect(globalLandFraction(seed)).toBeLessThan(0.60);
        });
    });

    it('holds that balance far from the origin too', () => {
        [[0, 0], [200_000, 200_000], [-400_000, 150_000]].forEach(([ox, oy]) => {
            const fraction = globalLandFraction(SEED, ox, oy);
            expect(fraction).toBeGreaterThan(0.20);
            expect(fraction).toBeLessThan(0.60);
        });
    });

    /**
     * Local variation is the point of continents: a given window should sometimes be open
     * sea and sometimes solid land. A world with a uniform land fraction everywhere would
     * be noise, not geography.
     */
    it('varies locally — some regions are ocean, others are inland', () => {
        const windows = [[0, 0], [5000, 5000], [-8000, 3000], [100000, -100000], [2000, -6000]]
            .map(([ox, oy]) => landFraction(SEED, ox, oy));

        expect(Math.max(...windows) - Math.min(...windows)).toBeGreaterThan(0.2);
    });

    it('contains every biome somewhere in the world', () => {
        const seen = new Set<Biome>();
        for (let y = -1024; y < 1024; y += 16) {
            for (let x = -1024; x < 1024; x += 16) seen.add(tileAtWorld(x, y, SEED).biome);
        }
        expect(seen.size).toBe(Object.values(Biome).length);
    });

    it('produces varied biomes, not one terrain type', () => {
        const biomes = new Set<Biome>();
        for (let y = 0; y < 80; y += 2) {
            for (let x = 0; x < 80; x += 2) biomes.add(tileAtWorld(x, y, SEED).biome);
        }
        expect(biomes.size).toBeGreaterThan(3);
    });

    it('is coherent — neighbouring tiles usually share a biome', () => {
        let same = 0;
        let total = 0;
        for (let y = 0; y < 60; y++) {
            for (let x = 0; x < 60; x++) {
                total++;
                if (tileAtWorld(x, y, SEED).biome === tileAtWorld(x + 1, y, SEED).biome) same++;
            }
        }
        expect(same / total).toBeGreaterThan(0.7);
    });

    it('reports travel cost and passability from the biome', () => {
        const tile = tileAtWorld(10, 10, SEED);
        const biome = BIOMES[tile.biome];
        expect(travelCostAtWorld(10, 10, SEED)).toBe(biome.passable ? biome.travelCost : Infinity);
        expect(isPassableAtWorld(10, 10, SEED)).toBe(biome.passable);
    });
});

describe('locations', () => {
    it('places locations on passable land only', () => {
        for (let cy = -3; cy <= 3; cy++) {
            for (let cx = -3; cx <= 3; cx++) {
                generateChunk(SEED, cx, cy).locations.forEach(location => {
                    expect(isPassableAtWorld(location.position.x, location.position.y, SEED)).toBe(true);
                });
            }
        }
    });

    it('finds locations somewhere in a moderate area', () => {
        const found = [];
        for (let cy = -4; cy <= 4; cy++) {
            for (let cx = -4; cx <= 4; cx++) found.push(...generateChunk(SEED, cx, cy).locations);
        }
        expect(found.length).toBeGreaterThan(0);
        expect(found.some(l => l.kind === 'dungeon')).toBe(true);
    });

    it('gives locations stable ids tied to their position', () => {
        const first = generateChunk(SEED, 2, 2).locations;
        const second = generateChunk(SEED, 2, 2).locations;
        expect(first.map(l => l.id)).toEqual(second.map(l => l.id));
    });

    it('never reports a location outside the chunk that owns it', () => {
        for (let cy = -2; cy <= 2; cy++) {
            for (let cx = -2; cx <= 2; cx++) {
                generateChunk(SEED, cx, cy).locations.forEach(location => {
                    expect(chunkCoordFor(location.position)).toEqual({ cx, cy });
                });
            }
        }
    });

    /**
     * Settlement traits — Step 1 of `docs/Town-Generation-Plan.md`.
     *
     * Attached here rather than computed on entry because this is the only moment anything
     * knows the *surrounding* terrain, and a settlement's situation is most of its character.
     */
    describe('settlement traits', () => {
        const settlements = () => {
            const found: WorldLocation[] = [];
            for (let cy = -4; cy <= 4; cy++) {
                for (let cx = -4; cx <= 4; cx++) {
                    found.push(...generateChunk(SEED, cx, cy).locations
                        .filter(location => location.kind === 'city'));
                }
            }
            return found;
        };

        it('gives every settlement a full vector', () => {
            const found = settlements();
            expect(found.length).toBeGreaterThan(0);

            found.forEach(location => {
                SETTLEMENT_TRAITS.forEach(trait => {
                    expect(location.traits?.[trait]).toBeGreaterThanOrEqual(0);
                    expect(location.traits?.[trait]).toBeLessThanOrEqual(MAX_TRAIT);
                });
            });
        });

        /** ADR-005 again, this time through the chunk generator. */
        it('gives the same settlement the same traits on every visit', () => {
            const first = generateChunk(SEED, 2, 2).locations.map(l => l.traits);
            const second = generateChunk(SEED, 2, 2).locations.map(l => l.traits);

            expect(first).toEqual(second);
        });

        /**
         * Survives being written down and read back.
         *
         * The traits decide which buildings went up, so a saved game that dropped them would
         * rebuild a differently-minded town on the same ground — the same class of bug that
         * emptied every settlement when `RoomStorage` dropped `Room.element`.
         */
        it('survives a serialisation round trip', () => {
            const found = settlements();
            const restored: WorldLocation[] = JSON.parse(JSON.stringify(found));

            expect(restored.map(l => l.traits)).toEqual(found.map(l => l.traits));
        });

        it('reads the land it stands on', () => {
            const found = settlements().filter(l => l.biome !== undefined);
            expect(found.length).toBeGreaterThan(0);

            // Not every settlement, but the two extremes must not be the same place.
            const ore = found.filter(l => l.biome === 'mountains' || l.biome === 'hills');
            const grain = found.filter(l => l.biome === 'grassland');

            if (ore.length > 0 && grain.length > 0) {
                const mean = (list: WorldLocation[], trait: 'mineral' | 'fertile') =>
                    list.reduce((t, l) => t + (l.traits?.[trait] ?? 0), 0) / list.length;

                expect(mean(ore, 'mineral')).toBeGreaterThan(mean(grain, 'mineral'));
                expect(mean(grain, 'fertile')).toBeGreaterThan(mean(ore, 'fertile'));
            }
        });
    });
});

describe('findSpawnTile and createWorld', () => {
    it('finds a passable, non-ocean spawn', () => {
        [1, 2, 3, 99, 123456].forEach(seed => {
            const spawn = findSpawnTile(seed);
            const tile = tileAtWorld(spawn.x, spawn.y, seed);
            expect(BIOMES[tile.biome].passable).toBe(true);
            expect(tile.biome).not.toBe(Biome.Ocean);
        });
    });

    it('creates a world with no dimensions and a valid origin', () => {
        const world = createWorld({ seed: 'marches' });
        expect(world.seed).toBeGreaterThan(0);
        /* The one place known at the start is the town the party starts beside. */
        expect(world.discoveredLocationIds).toEqual([findStart(world.seed).townId]);
        expect(isPassableAtWorld(world.origin.x, world.origin.y, world.seed)).toBe(true);
        // The world deliberately has no width/height.
        expect('width' in world).toBe(false);
        expect('height' in world).toBe(false);
    });

    it('is reproducible from the same seed', () => {
        expect(createWorld({ seed: 'marches' }).origin)
            .toEqual(createWorld({ seed: 'marches' }).origin);
    });
});

describe('ChunkManager', () => {
    it('serves tiles and caches the chunks behind them', () => {
        const manager = createChunkManager(SEED);
        expect(manager.residentChunkCount()).toBe(0);

        manager.tileAt({ x: 5, y: 5 });
        expect(manager.residentChunkCount()).toBe(1);

        manager.tileAt({ x: 6, y: 5 });
        expect(manager.residentChunkCount()).toBe(1); // same chunk
    });

    it('reads tiles correctly in negative space', () => {
        const manager = createChunkManager(SEED);
        [[-1, -1], [-17, -33], [-100, 50]].forEach(([x, y]) => {
            expect(manager.tileAt({ x, y })).toEqual(tileAtWorld(x, y, SEED));
        });
    });

    it('agrees with direct generation everywhere', () => {
        const manager = createChunkManager(SEED);
        for (let i = 0; i < 40; i++) {
            const x = i * 37 - 500;
            const y = i * -23 + 250;
            expect(manager.tileAt({ x, y }).biome).toBe(tileAtWorld(x, y, SEED).biome);
        }
    });

    it('evicts old chunks to bound memory', () => {
        const manager = createChunkManager(SEED, { maxChunks: 8 });
        for (let i = 0; i < 40; i++) manager.getChunk(i, 0);
        expect(manager.residentChunkCount()).toBeLessThanOrEqual(8);
    });

    // Eviction must be lossless, which is what makes an unbounded world safe.
    it('regenerates an evicted chunk identically', () => {
        const manager = createChunkManager(SEED, { maxChunks: 4 });
        const before = manager.tileAt({ x: 2, y: 2 });

        for (let i = 0; i < 30; i++) manager.getChunk(100 + i, 100);

        expect(manager.tileAt({ x: 2, y: 2 })).toEqual(before);
    });

    it('ensures every chunk covering a viewport', () => {
        const manager = createChunkManager(SEED);
        const bounds = boundsAround({ x: 0, y: 0 }, 40, 24);
        manager.ensureBounds(bounds);

        for (let y = bounds.minY; y <= bounds.maxY; y += 4) {
            for (let x = bounds.minX; x <= bounds.maxX; x += 4) {
                expect(manager.tileAt({ x, y })).toBeDefined();
            }
        }
        expect(manager.residentChunkCount()).toBeGreaterThan(1);
    });

    it('finds locations within a viewport', () => {
        const manager = createChunkManager(SEED);
        const bounds = boundsAround({ x: 0, y: 0 }, 160, 160);
        const locations = manager.locationsInBounds(bounds);

        locations.forEach(location => {
            expect(location.position.x).toBeGreaterThanOrEqual(bounds.minX);
            expect(location.position.x).toBeLessThanOrEqual(bounds.maxX);
            expect(manager.locationAt(location.position)?.id).toBe(location.id);
        });
    });

    it('returns null where there is no location', () => {
        const manager = createChunkManager(SEED);
        const bounds = boundsAround({ x: 0, y: 0 }, 32, 32);
        const occupied = new Set(manager.locationsInBounds(bounds).map(l => `${l.position.x},${l.position.y}`));
        const free = occupied.has('3,3') ? { x: 4, y: 4 } : { x: 3, y: 3 };

        expect(manager.locationAt(free)).toBeNull();
    });

    it('clears without losing anything', () => {
        const manager = createChunkManager(SEED);
        const before = manager.tileAt({ x: 9, y: 9 });
        manager.clear();
        expect(manager.residentChunkCount()).toBe(0);
        expect(manager.tileAt({ x: 9, y: 9 })).toEqual(before);
    });
});

describe('boundsAround', () => {
    it('centres a viewport of the requested size', () => {
        const bounds = boundsAround({ x: 100, y: 50 }, 21, 11);
        expect(bounds.maxX - bounds.minX + 1).toBe(21);
        expect(bounds.maxY - bounds.minY + 1).toBe(11);
        expect(bounds.minX).toBeLessThanOrEqual(100);
        expect(bounds.maxX).toBeGreaterThanOrEqual(100);
    });

    it('works in negative space', () => {
        const bounds = boundsAround({ x: -500, y: -500 }, 10, 10);
        expect(bounds.minX).toBeLessThan(-500);
        expect(bounds.maxX).toBeGreaterThanOrEqual(-500);
    });
});

/**
 * Regression: the overworld showed nothing but mountains for a whole viewport.
 *
 * At the original noise settings 4% of land viewports were a single biome, and every one
 * of them was mountains — the ridge boost compounded already-high ground into plateaus
 * wider than the screen. These assert terrain actually varies where the player can see it.
 */
describe('viewport variety', () => {
    const VIEW_WIDTH = 35;
    const VIEW_HEIGHT = 21;

    /** Distinct biomes visible in a viewport centred on a position. */
    const biomesInView = (worldSeed: number, centre: { x: number; y: number }): Set<Biome> => {
        const seen = new Set<Biome>();
        const halfW = Math.floor(VIEW_WIDTH / 2);
        const halfH = Math.floor(VIEW_HEIGHT / 2);
        for (let y = -halfH; y <= halfH; y += 2) {
            for (let x = -halfW; x <= halfW; x += 2) {
                seen.add(tileAtWorld(centre.x + x, centre.y + y, worldSeed).biome);
            }
        }
        return seen;
    };

    /** Land positions sampled across several seeds. */
    const landSamples = (count: number) => {
        const samples: Array<{ seed: number; centre: { x: number; y: number } }> = [];
        const seeds = [1, 2, 99, 123456, 987654321];
        let n = 0;
        while (samples.length < count && n < 20000) {
            const seed = seeds[samples.length % seeds.length];
            const centre = { x: ((n * 137) % 4000) - 2000, y: ((n * 331) % 4000) - 2000 };
            n++;
            if (tileAtWorld(centre.x, centre.y, seed).biome !== Biome.Ocean) {
                samples.push({ seed, centre });
            }
        }
        return samples;
    };

    it('never shows a whole viewport of one land biome', () => {
        const offenders = landSamples(150).filter(({ seed, centre }) => {
            const seen = biomesInView(seed, centre);
            return seen.size === 1 && !seen.has(Biome.Ocean);
        });

        expect(offenders).toEqual([]);
    });

    it('shows several biomes on screen on average', () => {
        const samples = landSamples(150);
        const total = samples.reduce((sum, { seed, centre }) => sum + biomesInView(seed, centre).size, 0);

        expect(total / samples.length).toBeGreaterThan(3);
    });

    it('keeps terrain coherent rather than per-tile noise', () => {
        let same = 0;
        let total = 0;
        for (let y = 0; y < 60; y++) {
            for (let x = 0; x < 60; x++) {
                total++;
                if (tileAtWorld(x, y, SEED).biome === tileAtWorld(x + 1, y, SEED).biome) same++;
            }
        }
        expect(same / total).toBeGreaterThan(0.7);
    });
});

/**
 * The calling-house: the one place in an unbounded world there is only ever one of.
 *
 * Everything else out here is *a* town or *a* ruin, drawn from a table and named from two
 * hashes. This is the answer to the question the prologue asks — the white lamp, the bell
 * struck underwater, the voice that said *"There you are"* — and an answer that generated
 * four of itself per region would not be an answer.
 *
 * It exists from the first tick of a new world rather than being spawned when the Archive's
 * fourth chapter completes, which is the load-bearing decision here: the generator is pure
 * in `(seed, position)` and has no session to ask, and more importantly the vision's word is
 * **reveal**. A party that walks far enough in the right direction finds it having read
 * nothing at all.
 */
describe('the calling-house', () => {
    const worlds = Array.from({ length: 40 }, (_, i) => i + 1);

    it('exists in every world', () => {
        worlds.forEach(seed => expect(callingHouseAt(seed)).not.toBeNull());
    });

    it('is the same place every time it is asked', () => {
        worlds.slice(0, 8).forEach(seed => {
            expect(callingHouseAt(seed)).toEqual(callingHouseAt(seed));
        });
    });

    it('stands somewhere a party can actually walk to', () => {
        worlds.forEach(seed => {
            const house = callingHouseAt(seed)!;
            expect(isPassableAtWorld(house.position.x, house.position.y, seed)).toBe(true);
        });
    });

    /**
     * Far, and far in one particular direction.
     *
     * The direction is drawn from the seed; the *distance* is not, and that is deliberate.
     * A drawn distance would occasionally put it next door — which would make the fourth
     * chapter's payout worthless — and occasionally put it a thousand tiles out, which
     * would make it a number the player reads and ignores.
     */
    it('is a long way out, in every world', () => {
        worlds.forEach(seed => {
            const house = callingHouseAt(seed)!;
            const distance = Math.hypot(house.position.x, house.position.y);

            expect(distance).toBeGreaterThan(200);
            expect(distance).toBeLessThan(700);
        });
    });

    it('is not in the same place in two different worlds', () => {
        const places = new Set(worlds.map(seed => {
            const house = callingHouseAt(seed)!;
            return `${house.position.x},${house.position.y}`;
        }));

        expect(places.size).toBeGreaterThan(worlds.length / 2);
    });

    /**
     * On the shore, wherever the shore allows — which was found rather than chosen. The
     * first build searched outward for any passable tile and landed on coast in 28 of 60
     * worlds, because a region whose centre is sea is walked outward until it hits land.
     * The requisition in the fourth chapter asks for *one bell, struck below the
     * waterline*, so the accident was made into a preference.
     */
    it('usually stands on the coast, and never refuses to exist inland', () => {
        const coastal = worlds.filter(seed => callingHouseAt(seed)!.biome === 'coast');
        expect(coastal.length).toBeGreaterThan(worlds.length * 0.7);
    });

    /** And the generator puts it where the direct answer says it is. */
    it('is generated into the chunk that the shortcut points at', () => {
        const seed = 7;
        const house = callingHouseAt(seed)!;
        const { cx, cy } = chunkCoordFor(house.position);

        const found = generateChunk(seed, cx, cy).locations
            .find(location => location.id === CALLING_HOUSE_ID);

        expect(found).toEqual(house);
    });

    /**
     * And it never costs a region its town. The one region in the world that matters would
     * otherwise be the one region with nowhere to buy rope.
     */
    it('does not displace the settlement of the region it stands in', () => {
        const seed = 7;
        const { rx, ry } = callingHouseRegion(seed);

        const everything: WorldLocation[] = [];
        for (let cx = rx * 4; cx < rx * 4 + 4; cx++) {
            for (let cy = ry * 4; cy < ry * 4 + 4; cy++) {
                everything.push(...generateChunk(seed, cx, cy).locations);
            }
        }

        expect(everything.some(one => one.id === CALLING_HOUSE_ID)).toBe(true);
        expect(everything.some(one => one.kind === 'city')).toBe(true);
    });

    it('is a point of interest rather than a town or a ruin', () => {
        expect(callingHouseAt(3)!.kind).toBe('poi');
    });
});

/*
 * A new game starts beside a town it can walk to, on land worth walking.
 *
 * Reported: two new worlds in a row put the party on an island of a few tiles, and on the next
 * the nearest town with work was across the water and the nearest reachable one 43 steps away.
 */
describe('findStart', () => {
    const SEEDS = [863656314, 1009121897, 1, 2, 3, 99, 123456];

    it('starts a short walk from a town, over land that reaches it', () => {
        SEEDS.forEach(seed => {
            const { position, townId } = findStart(seed);
            expect(townId).not.toBeNull();

            const town = createWorld({ seed }).discoveredLocationIds[0];
            expect(town).toBe(townId);

            /* Walk back from the start: the town is START_FROM_TOWN steps away by land. */
            const key = (x: number, y: number) => `${x},${y}`;
            const seen = new Map([[key(position.x, position.y), 0]]);
            const queue = [position];
            let found: number | null = null;
            const townAt = generateTownPosition(seed, townId!);
            while (queue.length > 0 && found === null) {
                const at = queue.shift()!;
                const here = seen.get(key(at.x, at.y))!;
                if (at.x === townAt.x && at.y === townAt.y) { found = here; break; }
                if (here >= START_FROM_TOWN) continue;
                for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
                    const next = { x: at.x + dx, y: at.y + dy };
                    if (seen.has(key(next.x, next.y)) || !isPassableAtWorld(next.x, next.y, seed)) continue;
                    seen.set(key(next.x, next.y), here + 1);
                    queue.push(next);
                }
            }
            expect(found).toBe(START_FROM_TOWN);
        });
    });
});

/** Where a town stands, from its id — the same lookup the game uses. */
const generateTownPosition = (seed: number, id: string) => locationById(seed, id)!.position;

/** Which settlements stand on the water or beside it — what puts a boatwright in the streets. */
describe('a settlement and the shore', () => {
    const towns = Array.from({ length: 30 }, (_, cx) => Array.from({ length: 30 }, (_, cy) =>
        generateChunk(4242, cx - 15, cy - 15).locations.filter(place => place.kind === 'city')))
        .flat(2);
    const wet = (x: number, y: number) =>
        [Biome.Coast, Biome.Ocean].includes(tileAtWorld(x, y, 4242).biome);

    it('is on the coast where its own tile is water, and beside it where a neighbour is', () => {
        expect(towns.length).toBeGreaterThan(10);
        towns.forEach(place => {
            const { x, y } = place.position;
            const touching = [-1, 0, 1].some(dy => [-1, 0, 1].some(dx =>
                (dx !== 0 || dy !== 0) && wet(x + dx, y + dy)));
            const expected = wet(x, y) ? 'on' : touching ? 'beside' : undefined;
            expect(place.shore).toBe(expected);
            expect(shoreAt(place.position, 4242)).toBe(expected);
        });
    });

    it('finds some of each, so the rule is exercised', () => {
        expect(towns.some(place => place.shore === 'on' || place.shore === 'beside')).toBe(true);
        expect(towns.some(place => place.shore === undefined)).toBe(true);
    });
});
