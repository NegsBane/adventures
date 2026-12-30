/**
 * Every terrain that has pictures, by cell type.
 *
 * To give another terrain pictures: draw its three variants in a file of its own beside
 * `Grass.ts` (see `Tile.ts` for the rules), then add it here. Nothing else changes: the map
 * looks a terrain up here, and draws its glyph as before when it is not here. A terrain whose
 * picture depends on its neighbours (the fence) is a `ConnectedTile`; see `Tile.ts`.
 */

import { CellType } from '../../../room-editor/types/Room';
import { TerrainTile } from './Tile';
import { FLOOR } from './Floor';
import { GRASS } from './Grass';
import { WALL } from './Wall';
import { PAVING } from './Paving';
import { MASONRY } from './Masonry';
import { ROCK } from './Rock';
import { RUBBLE } from './Rubble';
import { BENCH } from './Bench';
import { MACHINE } from './Machine';
import { GRAVE } from './Grave';
import { WATER } from './Water';
import {
    CRATE, SHELF, BARREL, TABLE, BED, HEARTH, COUNTER, ALTAR, STATUE, BOARD
} from './Furnishings';
import { TREE, HEDGE, FLOWER_BED, FENCE } from './Outdoors';
import { SAND_TILES, SNOW_TILES } from './Ground';
import { CAVE_FLOOR, MOSAIC_TILES, WARPED_STONE } from './DungeonMaterials';
import {
    LAVA_TILES, ICE_TILES, CRYSTAL_TILES, FUNGUS_TILES, ROOT_TILES
} from './DungeonFills';
import { WEBBING, WARDING } from './Markings';
import { TENT, CAMPFIRE, STORAGE_CHEST, BEDROLL_TILE } from './Camp';
import { DIRT, PLANKS, GRAVEL, COBBLES, TIMBER_WALL, IRON_WALL, LUMBER_RACK, ORE_BIN, GRANARY } from './Built';
import { WORKBENCH, SAWMILL, FORGE, KILN, LOOM, ALCHEMY_TABLE } from './Stations';
import {
    QUARRY, MINE, LUMBER_YARD, CLAY_PIT, SMELTER, TANNERY, GLASSWORKS, WELL, FISHING_PIER, GARDEN_PLOT
} from './Production';
import { WALL_TORCH, LANTERN_POST, BRAZIER, GLOW_CRYSTAL } from './Lights';
import { SUPPORT, PUMP, DRAIN, VENT_SHAFT } from './Safety';
import { WATCHTOWER, STONE_WATCHTOWER, GUARD_POST, SPIKE_PIT, SNARE, ALARM_BELL, RALLY_POINT } from './Defense';
import { LOCAL_WAYSTONE, BASE_WAYSTONE } from './Waystones';
import { DIRT_ROAD, CART_TRACK, RAIL, MINECART, WINCH, STABLE, CART_SHED, DOCK, BRIDGE, PIER } from './Transport';
import { STEPS, TIMBER_STEPS } from './Steps';
import { TILLED_SOIL, GRAIN_FIELD, VEGETABLE_FIELD, HERB_FIELD, MUSHROOM_BED, BERRY_BUSHES, VINE_ROWS, DESERT_ORCHARD, IRRIGATION_CHANNEL, COOP, BARN, GLASS_WALL, CRYSTAL_WALL } from './Farm';
import { BANNER, PENNANTS, TROPHY, ORNAMENTAL_TREE, POTTED_PLANT, RUG, TAPESTRY, CANDELABRUM, BOOKSHELF, WEAPON_RACK, SPICE_SHELF, GUILD_SIGN, FOUNTAIN, ORNAMENTAL_POND, LANTERN_STRING, CRYSTAL_LAMP, WREATH, MIDWINTER_LIGHTS, GARLAND, BUNTING } from './Decor';

export const TERRAIN_TILES: Partial<Record<CellType, TerrainTile>> = {
    floor: FLOOR,
    grass: GRASS,
    wall: WALL,
    path: PAVING,
    masonry: MASONRY,
    rock: ROCK,
    rubble: RUBBLE,
    bench: BENCH,
    machine: MACHINE,
    grave: GRAVE,
    water: WATER,
    crate: CRATE,
    shelf: SHELF,
    barrel: BARREL,
    table: TABLE,
    bed: BED,
    hearth: HEARTH,
    counter: COUNTER,
    altar: ALTAR,
    statue: STATUE,
    sign: BOARD,
    tree: TREE,
    hedge: HEDGE,
    flowers: FLOWER_BED,
    fence: FENCE,
    sand: SAND_TILES,
    snow: SNOW_TILES,
    silt: CAVE_FLOOR,
    mosaic: MOSAIC_TILES,
    warped: WARPED_STONE,
    lava: LAVA_TILES,
    ice: ICE_TILES,
    crystal: CRYSTAL_TILES,
    fungus: FUNGUS_TILES,
    roots: ROOT_TILES,
    webbing: WEBBING,
    warding: WARDING,
    tent: TENT,
    campfire: CAMPFIRE,
    chest: STORAGE_CHEST,
    bedroll: BEDROLL_TILE,
    /* What a party builds at a base, where nothing already drew it (`Built.ts`). */
    dirt: DIRT,
    planks: PLANKS,
    gravel: GRAVEL,
    cobbles: COBBLES,
    timber_wall: TIMBER_WALL,
    iron_wall: IRON_WALL,
    lumber_rack: LUMBER_RACK,
    ore_bin: ORE_BIN,
    granary: GRANARY,
    /* Crafting stations at a base (`Stations.ts`). */
    workbench: WORKBENCH,
    sawmill: SAWMILL,
    forge: FORGE,
    kiln: KILN,
    loom: LOOM,
    alchemy_table: ALCHEMY_TABLE,
    /* Production and utility tiles at a base (`Production.ts`). */
    quarry: QUARRY,
    mine: MINE,
    lumber_yard: LUMBER_YARD,
    clay_pit: CLAY_PIT,
    smelter: SMELTER,
    tannery: TANNERY,
    glassworks: GLASSWORKS,
    well: WELL,
    fishing_pier: FISHING_PIER,
    garden_plot: GARDEN_PLOT,
    /* Fixed lights at a base, and deep crystal (`Lights.ts`). */
    wall_torch: WALL_TORCH,
    lantern_post: LANTERN_POST,
    brazier: BRAZIER,
    glow_crystal: GLOW_CRYSTAL,
    /* What keeps a base's hazards from springing (`Safety.ts`). */
    support: SUPPORT,
    pump: PUMP,
    drain: DRAIN,
    vent_shaft: VENT_SHAFT,
    /* What holds a base against raiders (`Defense.ts`). */
    watchtower: WATCHTOWER,
    stone_watchtower: STONE_WATCHTOWER,
    guard_post: GUARD_POST,
    spike_pit: SPIKE_PIT,
    snare: SNARE,
    alarm_bell: ALARM_BELL,
    rally_point: RALLY_POINT,
    /* Waypoints at a base (`Waystones.ts`). */
    local_waystone: LOCAL_WAYSTONE,
    base_waystone: BASE_WAYSTONE,
    /* Roads, rails and where vehicles are kept (`Transport.ts`). */
    dirt_road: DIRT_ROAD,
    steps: STEPS,
    timber_steps: TIMBER_STEPS,
    cart_track: CART_TRACK,
    rail: RAIL,
    minecart: MINECART,
    winch: WINCH,
    stable: STABLE,
    cart_shed: CART_SHED,
    dock: DOCK,
    bridge: BRIDGE,
    pier: PIER,
    /* A base's farm (`Farm.ts`). */
    tilled_soil: TILLED_SOIL,
    grain_field: GRAIN_FIELD,
    vegetable_field: VEGETABLE_FIELD,
    herb_field: HERB_FIELD,
    mushroom_bed: MUSHROOM_BED,
    berry_bushes: BERRY_BUSHES,
    vine_rows: VINE_ROWS,
    desert_orchard: DESERT_ORCHARD,
    irrigation_channel: IRRIGATION_CHANNEL,
    coop: COOP,
    barn: BARN,
    glass_wall: GLASS_WALL,
    crystal_wall: CRYSTAL_WALL,
    /* A base's decor (`Decor.ts`). */
    banner: BANNER,
    pennants: PENNANTS,
    trophy: TROPHY,
    ornamental_tree: ORNAMENTAL_TREE,
    potted_plant: POTTED_PLANT,
    rug: RUG,
    tapestry: TAPESTRY,
    candelabrum: CANDELABRUM,
    bookshelf: BOOKSHELF,
    weapon_rack: WEAPON_RACK,
    spice_shelf: SPICE_SHELF,
    guild_sign: GUILD_SIGN,
    fountain: FOUNTAIN,
    ornamental_pond: ORNAMENTAL_POND,
    lantern_string: LANTERN_STRING,
    crystal_lamp: CRYSTAL_LAMP,
    wreath: WREATH,
    midwinter_lights: MIDWINTER_LIGHTS,
    garland: GARLAND,
    bunting: BUNTING
};

/**
 * The terrains that move, and how (step 10 of the plan).
 *
 * Kept beside the pictures rather than in the stylesheet, so whether a terrain moves is decided
 * where the terrain is. The motion itself is CSS (`.moves-*` in `Play.css`), an overlay above
 * the picture that never touches the picture: water has a slow sheen drifting across it, lava's
 * glow swells and fades, and a hearth's fire flickers. All three are still under
 * `prefers-reduced-motion`.
 */
export type TerrainMotion = 'drift' | 'pulse' | 'flicker';

export const TERRAIN_MOTION: Partial<Record<CellType, TerrainMotion>> = {
    water: 'drift',
    lava: 'pulse',
    hearth: 'flicker',
    /* A camp's fire flickers as a hearth's does. */
    campfire: 'flicker'
};
