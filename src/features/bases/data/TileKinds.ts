/**
 * What a base's uncleared ground is made of: the kinds of tile, and each biome's table of them.
 *
 * ## Kinds
 *
 * A **tile kind** is a thing standing on the ground that clearing removes: brush, a boulder, an
 * ore vein, a bog. Each says how it is drawn (`cell`, a cell type the map already has a picture
 * for) and how much **work** clearing it takes (`Work.ts`). What tool it needs, what it yields
 * and how likely a den is behind it come with the *Clearing* section.
 *
 * Several kinds share a picture for now — tall grass and shrubs are both hedge — because base
 * tiles have no pictures of their own yet. The kind is what clearing asks about, so the
 * pictures can be drawn later without the ground changing.
 *
 * ## Tables
 *
 * Each land biome has a weighted table for its surface, from the plan's *Biome-driven
 * generation*: its common tiles, and a few rare ones. Ocean has none, since nobody can found a
 * base on it. Every picture is one that blocks and is not the biome's own cleared ground, so
 * what still needs clearing never looks like open ground.
 *
 * ## Versions
 *
 * Generator version 1 drew from a first, smaller table (`V1_SURFACE`). It is kept exactly, so
 * the chunks it made keep their ground; new chunks are made by version 2.
 */

import { CellType } from '../../room-editor/types/Room';
import { Biome } from '../../world/types/Biome';
import { WorkSize } from '../utils/Work';
import { GatherSkill } from '../../gathering/data/Nodes';

/** The tools clearing asks for. Which items count as each, and at what tier, is *Tools and skills*. */
export type ClearingTool = 'axe' | 'pickaxe' | 'shovel' | 'crowbar' | 'sickle' | 'hoe';

/** How likely a monster den is to be behind a tile. */
export type DenChance = 'none' | 'low' | 'medium' | 'high';

/** The chance of a den behind a tile, per tile cleared. Placeholders for balancing. */
export const DEN_CHANCE: Record<DenChance, number> = { none: 0, low: 0.02, medium: 0.06, high: 0.15 };

export interface TileKind {
    id: string;
    name: string;
    /** How it is drawn. */
    cell: CellType;
    /**
     * What stands there in the live world, by the stage's own word for it, where the flat map's
     * picture would look like ground with nothing on it, or like something else (`LOOKS`).
     */
    look?: string;
    /** How long clearing it takes. */
    work: WorkSize;
    /** The skill that clears it, rolled when the clear finishes, and that speeds the work. */
    skill: GatherSkill;
    /** The tool clearing needs, or `null` for none — the way in for a party with no tools. */
    tool: ClearingTool | null;
    /** The least tier of that tool that will do. 0 when no tool is needed. */
    tier: number;
    /** What the skill roll is against, in the small numbers difficulties are written in. */
    difficulty: number;
    /** What clearing gives, by item name and weight — drawn once per share of the yield. */
    yields: Array<{ item: string; weight: number }>;
    /** How likely a den is to be behind it. Dens themselves come with the *Dens* section. */
    den: DenChance;
    /**
     * Ground that can never be cleared — open water, a town's wall, a rock face — says why
     * here. Absent, it can be cleared.
     */
    closed?: string;
    /**
     * Open ground (version 7): walked on and seen across before it is cleared, so the party can
     * walk out and look over the land (`BaseMap.seenTiles`). Still cleared, in one quick action,
     * before anything is built on it. The Phase 1 playtest found every tile past the camp had to
     * be dug or chopped through.
     */
    open?: boolean;
}

interface Clearing {
    skill: GatherSkill;
    tool?: ClearingTool;
    tier?: number;
    difficulty: number;
    yields: Array<[string, number]>;
    den: DenChance;
    open?: boolean;
}

const kind = (id: string, name: string, cell: CellType, work: WorkSize, how: Clearing): TileKind => ({
    id, name, cell, work,
    skill: how.skill,
    tool: how.tool ?? null,
    tier: how.tool ? how.tier ?? 1 : 0,
    difficulty: how.difficulty,
    yields: how.yields.map(([item, weight]) => ({ item, weight })),
    den: how.den,
    ...(how.open ? { open: true } : {}),
    ...(LOOKS[id] ? { look: LOOKS[id] } : {})
});

/*
 * What still has to be cleared must look like something that is in the way. The flat map marks it
 * with a frame; seen from where one stands, a glade of plain grass was an empty tile, and so was
 * packed earth in a cave (found in play, 2026-12-30). Words of the stage: `native/README.md`.
 *
 * - Open land has tall dense grass on it, dry and pale on sand and snow. One walks through it.
 * - Brush, shrubs and scrub are bushes grown into each other, a cactus is one, and reeds and a salt marsh stand as thick as a wall.
 * - The wind's work is a drift: a dune on sand, a bank of snow on snow. Tar lies in a black pool.
 * - Ore shows its veins, a log is a log, a well a well, a clay bank is dug clay, and a cave has a mouth.
 * - Earth underground is a wall of it, like the stone beside it: nothing is seen through it.
 */
const LOOKS: Record<string, string> = {
    tall_grass: 'meadow', meadow: 'meadow', glade: 'meadow', heath: 'meadow', snowfield: 'meadow', mudflat: 'meadow', beach: 'meadow', scree: 'meadow',
    flat_sand: 'meadow',
    brush: 'shrubs', shrubs: 'shrubs', scrub: 'shrubs', cactus: 'cactus', reeds: 'reeds', salt_marsh: 'reeds',
    sand_dune: 'drift', snowdrift: 'drift', tar_seep: 'tar_pool',
    pine: 'pine', rotting_log: 'node_wood', driftwood: 'node_wood',
    ore_vein: 'node_ore', exposed_ore: 'node_ore', rich_ore: 'node_ore',
    clay_bank: 'clay_pit', bog: 'roots', old_well: 'well',
    cave_mouth: 'mine', tide_cave: 'mine', ice_cave: 'mine',
    packed_earth: 'rock', set_piece_floor: 'rubble'
};

const W = 'woodcutting' as const;
const M = 'mining' as const;
const G = 'gathering' as const;

/*
 * The plan's example tiles (brush, tree, ancient tree, boulder, ore vein, bog, cave wall,
 * ruins) are as the plan gives them; the rest follow the same pattern. Peat, from a bog, is a
 * trade load rather than an item, so it waits for base storage; ruins' chance of loot waits
 * for the *Dens* section's events.
 */
export const TILE_KINDS: TileKind[] = [
    /* Plants */
    kind('brush', 'Brush', 'hedge', 'short', { skill: W, difficulty: 7, yields: [['Timber', 2], ['Wild Greens', 1]], den: 'low' }),
    kind('tall_grass', 'Tall grass', 'flowers', 'short', { skill: G, difficulty: 7, yields: [['Wild Greens', 3], ['Herbal Mixes', 1]], den: 'low' }),
    /* Open ground (`TileKind.open`): walked and seen across; one quick clear, no tool, little in it. */
    kind('meadow', 'Meadow', 'grass', 'short', { skill: G, difficulty: 3, yields: [['Wild Greens', 1]], den: 'none', open: true }),
    kind('glade', 'Glade', 'grass', 'short', { skill: G, difficulty: 3, yields: [['Wild Greens', 1]], den: 'none', open: true }),
    kind('heath', 'Heath', 'grass', 'short', { skill: G, difficulty: 3, yields: [['Wild Greens', 1]], den: 'none', open: true }),
    kind('scree', 'Scree', 'rubble', 'short', { skill: M, difficulty: 3, yields: [['Stone', 1]], den: 'none', open: true }),
    kind('flat_sand', 'Flat sand', 'sand', 'short', { skill: G, difficulty: 3, yields: [['Stone', 1]], den: 'none', open: true }),
    kind('snowfield', 'Snowfield', 'snow', 'short', { skill: G, difficulty: 3, yields: [['Stone', 1]], den: 'none', open: true }),
    kind('mudflat', 'Mudflat', 'silt', 'short', { skill: G, difficulty: 3, yields: [['Clay', 1]], den: 'none', open: true }),
    kind('beach', 'Beach', 'sand', 'short', { skill: G, difficulty: 3, yields: [['Salt (for curing meat)', 1]], den: 'none', open: true }),
    kind('shrubs', 'Shrubs', 'hedge', 'short', { skill: W, difficulty: 7, yields: [['Timber', 1], ['Berries', 2]], den: 'low' }),
    kind('scrub', 'Scrub', 'hedge', 'short', { skill: W, difficulty: 7, yields: [['Timber', 2], ['Wild Greens', 1]], den: 'low' }),
    kind('reeds', 'Reeds', 'hedge', 'short', { skill: G, difficulty: 7, yields: [['Wild Greens', 2], ['Feathers', 1]], den: 'low' }),
    kind('cactus', 'Cactus', 'hedge', 'short', { skill: W, tool: 'axe', difficulty: 8, yields: [['Fresh Water', 1], ['Timber', 1]], den: 'low' }),
    kind('tree', 'Tree', 'tree', 'medium', { skill: W, tool: 'axe', difficulty: 9, yields: [['Timber', 6], ['Mushrooms', 1], ['Feathers', 1]], den: 'low' }),
    kind('pine', 'Pine', 'tree', 'medium', { skill: W, tool: 'axe', difficulty: 9, yields: [['Timber', 6], ['Feathers', 1]], den: 'low' }),
    kind('ancient_tree', 'Ancient tree', 'tree', 'long', { skill: W, tool: 'axe', tier: 3, difficulty: 13, yields: [['Timber', 6], ['Healing Moss', 2]], den: 'medium' }),
    kind('fairy_ring', 'Fairy ring', 'fungus', 'medium', { skill: G, difficulty: 10, yields: [['Mushrooms', 4], ['Healing Moss', 1]], den: 'medium' }),
    kind('rotting_log', 'Rotting log', 'roots', 'medium', { skill: W, tool: 'axe', difficulty: 8, yields: [['Timber', 2], ['Mushrooms', 2]], den: 'low' }),
    kind('salt_marsh', 'Salt marsh', 'roots', 'medium', { skill: G, tool: 'shovel', difficulty: 9, yields: [['Salt', 2], ['Wild Greens', 1], ['Clay', 1]], den: 'low' }),
    kind('driftwood', 'Driftwood', 'fence', 'short', { skill: W, difficulty: 7, yields: [['Timber', 3]], den: 'low' }),
    /* Stone */
    kind('small_rocks', 'Small rocks', 'rubble', 'short', { skill: M, difficulty: 7, yields: [['Stone', 1]], den: 'low' }),
    kind('shingle', 'Shingle', 'rubble', 'short', { skill: M, difficulty: 7, yields: [['Stone', 2]], den: 'low' }),
    kind('sand_dune', 'Sand dune', 'rubble', 'medium', { skill: M, difficulty: 8, yields: [['Stone', 1]], den: 'low' }),
    kind('snowdrift', 'Snowdrift', 'rubble', 'short', { skill: M, difficulty: 7, yields: [['Fresh Water', 1]], den: 'low' }),
    kind('boulder', 'Boulder', 'rock', 'medium', { skill: M, tool: 'pickaxe', difficulty: 9, yields: [['Stone', 1]], den: 'low' }),
    kind('rock_outcrop', 'Rock outcrop', 'rock', 'long', { skill: M, tool: 'pickaxe', difficulty: 10, yields: [['Stone', 4], ['Coal', 1]], den: 'low' }),
    kind('sandstone', 'Sandstone', 'rock', 'medium', { skill: M, tool: 'pickaxe', difficulty: 9, yields: [['Stone', 1]], den: 'low' }),
    kind('cave_wall', 'Cave wall', 'rock', 'medium', { skill: M, tool: 'pickaxe', difficulty: 9, yields: [['Stone', 8], ['Iron Ore', 1], ['Copper Ore', 1]], den: 'medium' }),
    kind('ore_vein', 'Ore vein', 'crystal', 'long', { skill: M, tool: 'pickaxe', tier: 2, difficulty: 12, yields: [['Iron Ore', 3], ['Copper Ore', 3], ['Stone', 2], ['Coal', 2]], den: 'medium' }),
    kind('exposed_ore', 'Exposed ore', 'crystal', 'medium', { skill: M, tool: 'pickaxe', difficulty: 11, yields: [['Iron Ore', 2], ['Copper Ore', 2], ['Silver Ore', 1], ['Stone', 1]], den: 'medium' }),
    kind('cave_mouth', 'Cave mouth', 'warped', 'long', { skill: M, tool: 'pickaxe', tier: 2, difficulty: 12, yields: [['Stone', 3], ['Rough Gems', 1]], den: 'high' }),
    kind('tide_cave', 'Tide cave', 'warped', 'long', { skill: M, tool: 'pickaxe', tier: 2, difficulty: 12, yields: [['Stone', 3], ['Salt', 1]], den: 'high' }),
    kind('ice_cave', 'Ice cave', 'warped', 'long', { skill: M, tool: 'pickaxe', tier: 2, difficulty: 12, yields: [['Stone', 2], ['Fresh Water', 2]], den: 'high' }),
    /*
     * Underground (`undergroundTable`): earth and cave wall near the top, harder stone and richer
     * ore further down, and deep down gems, lava, glowing crystal and the ruins of somebody else.
     * Each band asks for a better pickaxe than the last.
     */
    kind('packed_earth', 'Packed earth', 'silt', 'short', { skill: M, tool: 'shovel', difficulty: 8, yields: [['Clay', 2], ['Stone', 1]], den: 'low' }),
    kind('hard_stone', 'Hard stone', 'rock', 'long', { skill: M, tool: 'pickaxe', tier: 2, difficulty: 12, yields: [['Stone', 6], ['Iron Ore', 1], ['Coal', 1]], den: 'medium' }),
    kind('deep_rock', 'Deep rock', 'rock', 'long', { skill: M, tool: 'pickaxe', tier: 3, difficulty: 14, yields: [['Stone', 6], ['Silver Ore', 1], ['Coal', 1]], den: 'medium' }),
    kind('rich_ore', 'Rich ore', 'crystal', 'long', { skill: M, tool: 'pickaxe', tier: 2, difficulty: 13, yields: [['Iron Ore', 4], ['Silver Ore', 2], ['Copper Ore', 2], ['Coal', 2]], den: 'medium' }),
    kind('gem_vein', 'Gem vein', 'crystal', 'long', { skill: M, tool: 'pickaxe', tier: 3, difficulty: 15, yields: [['Rough Gems', 3], ['Silver Ore', 1], ['Stone', 1]], den: 'high' }),
    kind('glowing_crystal', 'Glowing crystal', 'glow_crystal', 'medium', { skill: M, tool: 'pickaxe', tier: 2, difficulty: 12, yields: [['Rough Gems', 1], ['Stone', 1]], den: 'medium' }),
    kind('underground_water', 'Underground water', 'water', 'medium', { skill: M, tool: 'shovel', difficulty: 10, yields: [['Fresh Water', 2], ['Clay', 1]], den: 'medium' }),
    kind('cave_fungus', 'Cave fungus', 'fungus', 'medium', { skill: G, difficulty: 9, yields: [['Mushrooms', 3], ['Healing Moss', 1]], den: 'medium' }),
    kind('deep_roots', 'Deep roots', 'roots', 'medium', { skill: W, tool: 'axe', difficulty: 9, yields: [['Timber', 2], ['Mushrooms', 1]], den: 'low' }),
    kind('ancient_ruins', 'Ancient ruins', 'masonry', 'long', { skill: G, tool: 'crowbar', difficulty: 14, yields: [['Stone', 3], ['Rough Gems', 1], ['Nails / Rivets', 2]], den: 'high' }),
    { ...kind('lava', 'Lava', 'lava', 'long', { skill: M, difficulty: 99, yields: [['Stone', 1]], den: 'none' }),
        closed: 'Lava. Nothing clears it: dig round.' },
    /*
     * What a hazard leaves (`utils/Hazards.ts`): a cave-in's rubble, which needs no tool;
     * floodwater, which drains in a few days; fresh lava, which cools into rock that needs none.
     */
    kind('cave_rubble', 'Cave-in rubble', 'rubble', 'short', { skill: M, difficulty: 7, yields: [['Stone', 2]], den: 'none' }),
    kind('cooled_lava', 'Cooled lava', 'rubble', 'short', { skill: M, difficulty: 8, yields: [['Stone', 2]], den: 'none' }),
    { ...kind('floodwater', 'Floodwater', 'water', 'long', { skill: M, difficulty: 99, yields: [['Fresh Water', 1]], den: 'none' }),
        closed: 'Floodwater. It drains away in a few days, or a pump nearby takes it.' },
    { ...kind('lava_flow', 'Fresh lava', 'lava', 'long', { skill: M, difficulty: 99, yields: [['Stone', 1]], den: 'none' }),
        closed: 'Fresh lava. It cools into rock in a few days.' },
    /* Earth and water */
    kind('clay_bank', 'Clay bank', 'silt', 'medium', { skill: M, tool: 'shovel', difficulty: 9, yields: [['Clay', 4], ['Stone', 1]], den: 'low' }),
    kind('bog', 'Bog', 'silt', 'medium', { skill: M, tool: 'shovel', difficulty: 10, yields: [['Clay', 3], ['Tar', 1]], den: 'medium' }),
    kind('tar_seep', 'Tar seep', 'warped', 'medium', { skill: M, tool: 'shovel', difficulty: 10, yields: [['Tar', 4], ['Clay', 1]], den: 'medium' }),
    kind('murky_water', 'Murky water', 'water', 'medium', { skill: M, tool: 'shovel', difficulty: 10, yields: [['Clay', 2], ['Wild Greens', 1]], den: 'medium' }),
    kind('oasis', 'Oasis', 'water', 'long', { skill: G, tool: 'shovel', difficulty: 11, yields: [['Fresh Water', 3], ['Healing Moss', 1]], den: 'medium' }),
    kind('ice', 'Ice', 'ice', 'medium', { skill: M, tool: 'pickaxe', difficulty: 9, yields: [['Fresh Water', 2], ['Stone', 1]], den: 'low' }),
    /* What somebody left */
    kind('ruins', 'Ruins', 'masonry', 'long', { skill: G, tool: 'crowbar', difficulty: 12, yields: [['Stone', 3], ['Nails / Rivets', 2]], den: 'high' }),
    kind('old_well', 'Old well', 'masonry', 'long', { skill: G, tool: 'crowbar', difficulty: 11, yields: [['Stone', 3], ['Fresh Water', 1]], den: 'medium' }),
    kind('burial_mound', 'Burial mound', 'grave', 'long', { skill: G, tool: 'shovel', difficulty: 12, yields: [['Stone', 2], ['Rough Gems', 1]], den: 'high' }),
    kind('buried_tomb', 'Buried tomb', 'grave', 'long', { skill: G, tool: 'crowbar', difficulty: 13, yields: [['Stone', 3], ['Rough Gems', 1]], den: 'high' }),
    kind('witch_shrine', 'Witch shrine', 'altar', 'long', { skill: G, tool: 'crowbar', difficulty: 12, yields: [['Stone', 2], ['Herbal Mixes', 2], ['Nightshade', 1]], den: 'high' }),
    kind('wreck', 'Wreck', 'crate', 'long', { skill: G, tool: 'crowbar', difficulty: 11, yields: [['Timber', 4], ['Nails / Rivets', 2]], den: 'medium' }),
    kind('frozen_cache', 'Frozen corpse cache', 'crate', 'long', { skill: G, tool: 'crowbar', difficulty: 11, yields: [['Raw Hide', 2], ['Feathers', 1]], den: 'medium' }),
    /* A set piece's own cells: its walls, its floor and its water (`SetPieces.ts`). */
    kind('set_piece_wall', 'Old stonework', 'masonry', 'long', { skill: G, tool: 'crowbar', difficulty: 11, yields: [['Stone', 3], ['Nails / Rivets', 1]], den: 'medium' }),
    kind('set_piece_floor', 'Overgrown floor', 'floor', 'short', { skill: G, difficulty: 7, yields: [['Stone', 1], ['Wild Greens', 1]], den: 'low' }),
    kind('spring', 'Spring', 'water', 'long', { skill: G, tool: 'shovel', difficulty: 9, yields: [['Fresh Water', 3]], den: 'low' }),
    /*
     * The edges of a base's land, past its founding tile (`utils/Overland.ts`): what is there
     * cannot be cleared. Open water takes a pier; the rest is somebody else's.
     */
    { ...kind('open_water', 'Open water', 'water', 'long', { skill: M, difficulty: 99, yields: [['Fresh Water', 1]], den: 'none' }),
        closed: 'Open water: the land ends here. A pier can be built out over it once a base can build one.' },
    { ...kind('river_water', 'River', 'water', 'long', { skill: M, difficulty: 99, yields: [['Fresh Water', 1]], den: 'none' }),
        closed: 'A river: it runs on, and nothing clears it. A bridge crosses it.' },
    { ...kind('town_wall', 'Town wall', 'wall', 'long', { skill: M, difficulty: 99, yields: [['Stone', 1]], den: 'none' }),
        closed: 'A town’s wall: the land beyond is the town’s, and stays so.' },
    { ...kind('rock_face', 'Rock face', 'rock', 'long', { skill: M, difficulty: 99, yields: [['Stone', 1]], den: 'none' }),
        closed: 'A sheer rock face over a dungeon. There is no clearing a way through it.' }
];

const BY_ID = new Map(TILE_KINDS.map(one => [one.id, one]));

export const tileKind = (id: string): TileKind | undefined => BY_ID.get(id);

/** A weighted table: kind ids and how often each is drawn. */
export type TileTable = Array<[string, number]>;

/**
 * Each biome's surface, by weight. The common tiles carry the weight; the rare ones, listed
 * last, are about one tile in a hundred each.
 */
/**
 * Each land's open ground (`TileKind.open`), from version 7: about a fifth of its common ground
 * turned open by a roll of its own (`BaseMap.generateBaseChunk`), so the rest lies exactly where
 * it did, and a base has somewhere to look out over.
 */
export const OPEN_KIND: Record<Biome, string | null> = {
    [Biome.Ocean]: null, [Biome.Coast]: 'beach', [Biome.Grassland]: 'meadow', [Biome.Forest]: 'glade', [Biome.Hills]: 'heath',
    [Biome.Mountains]: 'scree', [Biome.Swamp]: 'mudflat', [Biome.Desert]: 'flat_sand', [Biome.Tundra]: 'snowfield'
};
/** The share of a land's common ground that is open. */
export const OPEN_SHARE = 0.22;
/** The least weight in its table a kind needs to be turned open: never a rare one (ruins, a well). */
export const OPEN_FROM_WEIGHT = 5;

export const SURFACE_TABLES: Record<Biome, TileTable> = {
    [Biome.Ocean]: [['murky_water', 1]],
    [Biome.Coast]: [
        ['shingle', 30], ['salt_marsh', 25], ['driftwood', 20], ['clay_bank', 20],
        ['wreck', 1], ['tide_cave', 1]
    ],
    [Biome.Grassland]: [
        ['tall_grass', 45], ['shrubs', 30], ['small_rocks', 20],
        ['burial_mound', 1], ['old_well', 1]
    ],
    [Biome.Forest]: [
        ['tree', 55], ['brush', 25], ['boulder', 15],
        ['ancient_tree', 1], ['fairy_ring', 1], ['ruins', 1]
    ],
    [Biome.Hills]: [
        ['boulder', 35], ['rock_outcrop', 30], ['scrub', 30],
        ['exposed_ore', 1], ['burial_mound', 1]
    ],
    [Biome.Mountains]: [
        ['boulder', 40], ['rock_outcrop', 40], ['ore_vein', 15], ['scrub', 10],
        ['exposed_ore', 1], ['cave_mouth', 1]
    ],
    [Biome.Swamp]: [
        ['reeds', 30], ['bog', 25], ['rotting_log', 20], ['murky_water', 25],
        ['witch_shrine', 1], ['tar_seep', 1]
    ],
    [Biome.Desert]: [
        ['sand_dune', 45], ['cactus', 20], ['sandstone', 30],
        ['oasis', 1], ['buried_tomb', 1]
    ],
    [Biome.Tundra]: [
        ['snowdrift', 40], ['pine', 30], ['ice', 25],
        ['frozen_cache', 1], ['ice_cave', 1]
    ]
};

/** Generator versions up to 4's underground: rock, with an ore vein now and then. Kept exactly. */
export const UNDERGROUND_TABLE: TileTable = [['cave_wall', 9], ['ore_vein', 1]];

/**
 * Underground, by depth band. Varies less by biome than the surface, but still flavoured by it
 * (`UNDERGROUND_FLAVOUR`): swamp undergrounds are wetter, desert ones hold sandstone and tombs.
 *
 * - **Layer 1:** cave wall and packed earth, some ore. A pickaxe of tier 1 does most of it.
 * - **Layer 2:** hard stone (tier 2), rich ore, underground water, now and then glowing crystal.
 * - **Layer 3 and down:** deep rock (tier 3), gem veins, lava, glowing crystal, ancient ruins.
 */
export const UNDERGROUND_BANDS: TileTable[] = [
    [['cave_wall', 50], ['packed_earth', 25], ['ore_vein', 8], ['cave_fungus', 2]],
    [['hard_stone', 50], ['cave_wall', 15], ['rich_ore', 12], ['underground_water', 8], ['glowing_crystal', 3]],
    [['deep_rock', 50], ['hard_stone', 15], ['rich_ore', 8], ['gem_vein', 6], ['lava', 6], ['glowing_crystal', 5], ['ancient_ruins', 2]]
];

/** What each biome adds to every band underground, by weight. */
export const UNDERGROUND_FLAVOUR: Record<Biome, TileTable> = {
    [Biome.Ocean]: [['underground_water', 15]],
    [Biome.Coast]: [['underground_water', 8], ['tide_cave', 2], ['clay_bank', 5]],
    [Biome.Grassland]: [['packed_earth', 10], ['burial_mound', 2]],
    [Biome.Forest]: [['deep_roots', 10], ['cave_fungus', 5]],
    [Biome.Hills]: [['exposed_ore', 6], ['rock_outcrop', 6]],
    [Biome.Mountains]: [['ore_vein', 8], ['exposed_ore', 4]],
    [Biome.Swamp]: [['underground_water', 10], ['bog', 6], ['cave_fungus', 4]],
    [Biome.Desert]: [['sandstone', 12], ['buried_tomb', 2]],
    [Biome.Tundra]: [['ice', 10], ['ice_cave', 2]]
};

/** The underground table for a biome at a depth (1 and down). */
export const undergroundTable = (biome: Biome, depth: number): TileTable =>
    [...UNDERGROUND_BANDS[Math.min(UNDERGROUND_BANDS.length, Math.max(1, depth)) - 1], ...(UNDERGROUND_FLAVOUR[biome] ?? [])];

/**
 * Generator version 1's surface tables, kept exactly — same kinds' pictures, same order, same
 * weights — so every chunk it made draws the same ground it always did.
 */
export const V1_SURFACE: Record<Biome, TileTable> = {
    [Biome.Ocean]: [['murky_water', 1]],
    [Biome.Coast]: [['boulder', 4], ['brush', 2], ['murky_water', 1]],
    [Biome.Grassland]: [['brush', 6], ['boulder', 1], ['tree', 1]],
    [Biome.Forest]: [['tree', 7], ['brush', 2], ['boulder', 1]],
    [Biome.Hills]: [['boulder', 5], ['brush', 3], ['tree', 1]],
    [Biome.Mountains]: [['boulder', 8], ['brush', 1]],
    [Biome.Swamp]: [['murky_water', 4], ['rotting_log', 3], ['tree', 2]],
    [Biome.Desert]: [['boulder', 5], ['brush', 1]],
    [Biome.Tundra]: [['tree', 3], ['ice', 3], ['boulder', 2]]
};

/** Draw one kind from a table, given a roll in [0, 1). */
export const pickKind = (table: TileTable, roll: number): string => {
    const total = table.reduce((sum, [, weight]) => sum + weight, 0);
    let left = roll * total;
    for (const [id, weight] of table) {
        left -= weight;
        if (left < 0) return id;
    }
    return table[table.length - 1][0];
};
