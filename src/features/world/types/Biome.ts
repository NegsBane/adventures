/**
 * Biomes — the terrain vocabulary of the overworld.
 *
 * ## Why this is first-class
 *
 * `biome?: string` already existed on `Room` and `WorldLocation` as a loose, untyped field
 * that nothing read. That was not enough, because three separate planned systems all key
 * off biome:
 *
 * - **Trade & ecology** — the vision's "a mountain town has cheap ore but expensive grain"
 *   requires knowing what a region *produces*. `resources` and `scarcities` below are that.
 * - **Weather & seasons** — "seasons could change move speed, visibility, and even the types
 *   of random encounters (Frozen Undead only in winter)". Seasonal behaviour is per-biome:
 *   a swamp and a tundra do not experience winter the same way.
 * - **Random encounters while travelling** — encounter tables are drawn from `encounterTags`,
 *   so wolves appear in forests and not on the open sea.
 *
 * Defining it as an enum with a data registry means those three systems share one source of
 * truth instead of each inventing their own terrain strings.
 *
 * ## Charter note
 *
 * `travelCost` varies terrain speed but is deliberately bounded and never impassable except
 * for deep water. Making a region unenterable would be a spec-check wall; making it slow is
 * a real decision the player can weigh.
 */

export enum Biome {
    Ocean = 'ocean',
    Coast = 'coast',
    Grassland = 'grassland',
    Forest = 'forest',
    Hills = 'hills',
    Mountains = 'mountains',
    Desert = 'desert',
    Swamp = 'swamp',
    Tundra = 'tundra'
}

export interface BiomeDefinition {
    id: Biome;
    name: string;
    description: string;
    /** Overworld glyph. */
    symbol: string;
    color: string;
    /** Movement points to cross one tile. Higher is slower. */
    travelCost: number;
    /** Can the party enter at all? Only deep ocean is false. */
    passable: boolean;
    /** How far the party can see from here, in tiles. Feeds fog-of-war later. */
    visibility: number;
    /** Tags the encounter tables draw from (Slice 3) and seasons modify (§7.3). */
    encounterTags: string[];
    /** Plentiful here, so cheap here (trade & ecology, §7.3/Slice 6). */
    resources: string[];
    /** Scarce here, so expensive here. */
    scarcities: string[];
    /** Which location kinds generate here. */
    settlementWeight: number;
    dungeonWeight: number;
}

export const BIOMES: Record<Biome, BiomeDefinition> = {
    [Biome.Ocean]: {
        id: Biome.Ocean,
        name: 'Ocean',
        description: 'Open water. Impassable without a ship.',
        symbol: '≈',
        color: '#1e3a5f',
        travelCost: 1,
        passable: false,
        visibility: 6,
        encounterTags: ['aquatic'],
        resources: ['fish', 'salt'],
        scarcities: ['grain', 'ore', 'timber'],
        settlementWeight: 0,
        dungeonWeight: 0
    },
    [Biome.Coast]: {
        id: Biome.Coast,
        name: 'Coast',
        description: 'Shingle and salt marsh where the land gives way.',
        symbol: '~',
        color: '#4a7ba7',
        travelCost: 1,
        passable: true,
        visibility: 5,
        encounterTags: ['aquatic', 'humanoid'],
        resources: ['fish', 'salt'],
        scarcities: ['ore'],
        settlementWeight: 5,
        dungeonWeight: 1
    },
    [Biome.Grassland]: {
        id: Biome.Grassland,
        name: 'Grassland',
        description: 'Open country, easy going and easily watched.',
        symbol: '"',
        color: '#7c9c4a',
        travelCost: 1,
        passable: true,
        visibility: 6,
        encounterTags: ['beast', 'humanoid'],
        resources: ['grain', 'livestock'],
        scarcities: ['ore', 'timber'],
        settlementWeight: 6,
        dungeonWeight: 1
    },
    [Biome.Forest]: {
        id: Biome.Forest,
        name: 'Forest',
        description: 'Close-grown timber. You do not see far.',
        symbol: '♠',
        color: '#2d5a35',
        travelCost: 2,
        passable: true,
        visibility: 2,
        encounterTags: ['beast', 'fey', 'bandit'],
        resources: ['timber', 'game', 'herbs'],
        scarcities: ['grain', 'ore'],
        settlementWeight: 3,
        dungeonWeight: 3
    },
    [Biome.Hills]: {
        id: Biome.Hills,
        name: 'Hills',
        description: 'Rolling, stony ground.',
        symbol: '∩',
        color: '#8a7a4e',
        travelCost: 2,
        passable: true,
        visibility: 4,
        encounterTags: ['beast', 'humanoid', 'giant'],
        resources: ['ore', 'stone', 'livestock'],
        scarcities: ['grain'],
        settlementWeight: 4,
        dungeonWeight: 4
    },
    [Biome.Mountains]: {
        id: Biome.Mountains,
        name: 'Mountains',
        description: 'Hard country. Slow going, and old things live under it.',
        symbol: '▲',
        color: '#6b6b6b',
        travelCost: 3,
        passable: true,
        visibility: 7,
        encounterTags: ['giant', 'draconic', 'undead'],
        resources: ['ore', 'gems', 'stone'],
        scarcities: ['grain', 'timber', 'livestock'],
        settlementWeight: 1,
        dungeonWeight: 6
    },
    [Biome.Desert]: {
        id: Biome.Desert,
        name: 'Desert',
        description: 'Sand and stone under a hard sun.',
        symbol: '·',
        color: '#c2a35d',
        travelCost: 2,
        passable: true,
        visibility: 7,
        encounterTags: ['beast', 'undead', 'elemental'],
        resources: ['salt', 'gems'],
        scarcities: ['grain', 'timber', 'water'],
        settlementWeight: 2,
        dungeonWeight: 3
    },
    [Biome.Swamp]: {
        id: Biome.Swamp,
        name: 'Swamp',
        description: 'Standing water and rot. Every step is work.',
        symbol: '≋',
        color: '#4a5d3a',
        travelCost: 3,
        passable: true,
        visibility: 2,
        encounterTags: ['undead', 'beast', 'aberration'],
        resources: ['herbs', 'peat'],
        scarcities: ['grain', 'ore', 'stone'],
        settlementWeight: 1,
        dungeonWeight: 4
    },
    [Biome.Tundra]: {
        id: Biome.Tundra,
        name: 'Tundra',
        description: 'Frozen ground that never fully thaws.',
        symbol: '∙',
        color: '#b8c4cc',
        travelCost: 2,
        passable: true,
        visibility: 6,
        encounterTags: ['beast', 'undead', 'giant'],
        resources: ['furs', 'game'],
        scarcities: ['grain', 'timber', 'herbs'],
        settlementWeight: 1,
        dungeonWeight: 3
    }
};

export const ALL_BIOMES: BiomeDefinition[] = Object.values(BIOMES);

export const getBiome = (biome: Biome): BiomeDefinition => BIOMES[biome];

/** Parse the loose `biome?: string` already on Room and WorldLocation. */
export const parseBiome = (value: string | undefined): Biome | null => {
    if (!value) return null;
    const normalised = value.toLowerCase().trim();
    return ALL_BIOMES.find(biome => biome.id === normalised)?.id ?? null;
};

/**
 * Classify a tile from elevation and moisture, both in [0, 1].
 *
 * A compact Whittaker-style lookup: elevation decides the broad band, moisture decides
 * which biome within it. Pure, so terrain generation stays fully reproducible (ADR-005).
 */
export const classifyBiome = (elevation: number, moisture: number, temperature = 0.5): Biome => {
    if (elevation < 0.30) return Biome.Ocean;
    if (elevation < 0.36) return Biome.Coast;

    if (elevation > 0.82) return Biome.Mountains;
    if (elevation > 0.68) return Biome.Hills;

    // Cold overrides the temperate bands entirely.
    if (temperature < 0.25) return Biome.Tundra;

    if (moisture < 0.28) return Biome.Desert;
    if (moisture > 0.72) return elevation < 0.45 ? Biome.Swamp : Biome.Forest;
    if (moisture > 0.50) return Biome.Forest;
    return Biome.Grassland;
};
