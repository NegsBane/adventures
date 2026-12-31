/**
 * Tile recipes: what can be built on a base's cleared ground, and what it takes.
 *
 * ## Beside the Crafting tab, not in it
 *
 * The Crafting tab makes an item in one instant roll, anywhere, from carried tools. Construction
 * builds a *tile*, at a base, from catalogue materials, over time — a different system, kept apart
 * so the Crafting tab does not change (see the plan's *Crafting & construction*). The Crafting tab
 * never asks for a station, and a forge tile is not the catalogue's Anvil.
 *
 * ## One recipe, a slot for the material
 *
 * A recipe is defined once per tile, with a **material slot**: the materials it can be made
 * from, each with its own look, its own cost and the skill that builds it fastest. A plank floor
 * and a flagstone floor are one recipe with two choices in its slot, and adding a variant is a
 * line here rather than new logic. Every choice consumes catalogue materials directly, by exact
 * name, so no new item is needed for any variant.
 *
 * ## Foundations
 *
 * Some tiles need something under them: a stone, brick or iron-banded wall stands on a gravel,
 * flagstone or cobbled floor. A tile that needs one is built *over* that floor, and the floor
 * comes back if the tile is taken down. Most others need none and can stand on any laid floor as
 * well (`standsOnFloor`), which stays under them the same way.
 *
 * ## Stations
 *
 * A **station** is a tile too — some of them two tiles wide — and most choices name the station
 * they are built at (`MaterialChoice.station`): the builder has to be near one, or in the same
 * building as one (`utils/Stations.ts`). The chain is the plan's: the **workbench** for rough wood
 * and stone, the **sawmill** for timber walls and plank floors, the **forge** for iron, the
 * **kiln** for brick and glass, the **loom** for cloth, and the **alchemy table** for the magic
 * tiles still to come. The workbench needs no station, so there is always a way to begin.
 *
 * A station built from finer materials is a higher tier, and the tier a choice needs comes from
 * its materials' tier (`data/Materials.ts`): Rough to Forged at a tier-1 station, Fine and Rare at
 * a tier-2 one.
 */

import { CellType } from '../../room-editor/types/Room';
import { WorkSize } from '../utils/Work';
import { materialTier } from './Materials';
import type { ClearingTool } from './TileKinds';
import { CROPS, CROP_IDS, CropId, fieldRecipeId } from './Crops';
import { DECOR, DECOR_CELLS } from './Decor';

/** The plan's constructible tile categories. */
export type TileCategory =
    | 'floors' | 'roads' | 'walls' | 'doors' | 'fences' | 'furniture' | 'stations' | 'utility' | 'production' | 'defense' | 'decoration';

export const TILE_CATEGORY_NAMES: Record<TileCategory, string> = {
    floors: 'Floors',
    roads: 'Roads',
    walls: 'Walls',
    doors: 'Doors & gates',
    fences: 'Fences',
    furniture: 'Furniture & storage',
    stations: 'Crafting stations',
    utility: 'Utility',
    production: 'Production',
    defense: 'Defense',
    decoration: 'Decoration'
};

/** The skills building uses, by what is being worked: wood, stone and clay, or iron. */
export type BuildSkill = 'crafting' | 'mining' | 'smithing' | 'farming';

/** The crafting stations, by the recipe that builds each. */
export type StationId = 'workbench' | 'sawmill' | 'forge' | 'kiln' | 'loom' | 'alchemy_table';

/** One choice for a recipe's material slot: what it is made of, and how it looks. */
export interface MaterialChoice {
    id: string;
    name: string;
    /** The cell the finished tile is drawn as. Whether it can be walked on comes from the cell. */
    cell: CellType;
    /** Catalogue materials used up, by exact name. Empty for tamped earth. */
    consumes: Array<{ item: string; count: number }>;
    /** The skill that speeds the work. No roll: skill changes the speed only. */
    skill: BuildSkill;
    /** The floors it has to be built over, by cell. Absent, it goes on bare cleared ground. */
    foundation?: CellType[];
    /** The station it is built at. Absent, it needs none. */
    station?: StationId;
    /** For a station: the tier this choice of material makes it. */
    stationTier?: number;
}

export interface TileRecipe {
    id: string;
    name: string;
    category: TileCategory;
    /** How long it takes, in work. */
    work: WorkSize;
    /** The material slot: every material this tile can be made from. */
    materials: MaterialChoice[];
    /** Decor refunds in full when taken down; everything else refunds a part (`Construction.ts`). */
    decor?: boolean;
    /** How many tiles it covers, east from where it is placed. Absent, one. */
    width?: number;
    /**
     * Ground it has to go on (`Construction.buildRefusal`): `ore`, where an ore vein was cleared;
     * `water`, beside open water. A mine and a fishing pier (`Producers.ts`). `rise`: at the foot of
     * a ledge, which it climbs (`utils/Levels.ts`).
     */
    ground?: 'ore' | 'water' | 'river' | 'sea' | 'rise';
    /**
     * A way down to the next layer (`Layers.ts`): digging it takes a pickaxe that gets better
     * with depth, and finishing it opens the layer below.
     */
    digs?: 'stairs' | 'shaft';
    /** A tool the work takes, held by the party or in the store: a hoe to till (`Construction.digRefusal`). */
    tool?: ClearingTool;
}

const choice = (
    id: string, name: string, cell: CellType, consumes: Array<[string, number]>, skill: BuildSkill,
    extra: Partial<Pick<MaterialChoice, 'foundation' | 'station' | 'stationTier'>> = {}
): MaterialChoice => ({
    id, name, cell, skill,
    consumes: consumes.map(([item, count]) => ({ item, count })),
    ...extra
});

/** The floors a heavy wall can stand on. */
const STONE_FOOTING: CellType[] = ['gravel', 'path', 'cobbles'];

const IRON = 'Iron ingots / Bars';

/** What each decor tile is made of, by its id: one choice, or several materials. */
const DECOR_MATERIALS: Record<string, Array<[string, string, Array<[string, number]>, BuildSkill, StationId?]>> = {
    party_banner: [['wool', 'Woollen banner', [['Wool', 3], ['Timber', 1]], 'crafting', 'loom'], ['silk', 'Silk banner', [['Wool', 2], ['Silver Ingot', 1], ['Timber', 1]], 'crafting', 'loom']],
    pennants: [['wool', 'Pennants', [['Wool', 2], ['Rope', 1]], 'crafting']],
    crown_banner: [['wool', 'Banner of the Crown', [['Wool', 3], ['Timber', 1]], 'crafting', 'loom']],
    covenant_banner: [['wool', 'Banner of the Covenant', [['Wool', 3], ['Timber', 1]], 'crafting', 'loom']],
    consortium_banner: [['wool', 'Banner of the Consortium', [['Wool', 3], ['Timber', 1]], 'crafting', 'loom']],
    freeholders_banner: [['wool', 'Banner of the Freeholders', [['Wool', 3], ['Timber', 1]], 'crafting', 'loom']],
    hero_statue: [['stone', 'Stone statue', [['Stone', 8]], 'mining', 'workbench'], ['silver', 'Silvered statue', [['Stone', 6], ['Silver Ingot', 2]], 'mining', 'workbench']],
    trophy: [['stone', 'Trophy', [['Stone', 4], ['Timber', 2]], 'mining', 'workbench']],
    flower_bed: [['dug', 'Flower bed', [['Wild Greens', 2]], 'farming']],
    ornamental_tree: [['dug', 'Ornamental tree', [['Timber', 1], ['Wild Greens', 2]], 'farming']],
    potted_plant: [['clay', 'Potted plant', [['Clay', 1], ['Wild Greens', 1]], 'crafting']],
    rug: [['wool', 'Woollen rug', [['Wool', 3]], 'crafting', 'loom'], ['hide', 'Hide rug', [['Raw Hide', 2]], 'crafting']],
    tapestry: [['wool', 'Tapestry', [['Wool', 4]], 'crafting', 'loom']],
    candelabrum: [['iron', 'Iron candelabrum', [[IRON, 1], ['Coal', 1]], 'smithing', 'forge'], ['copper', 'Copper candelabrum', [['Copper Ingot', 1], ['Coal', 1]], 'smithing', 'forge']],
    bookshelf: [['wood', 'Bookshelf', [['Timber', 3]], 'crafting', 'sawmill']],
    weapon_rack: [['wood', 'Weapon rack', [['Timber', 2], [IRON, 1]], 'crafting', 'workbench']],
    spice_shelf: [['wood', 'Spice shelf', [['Timber', 2], ['Clay', 1]], 'crafting', 'workbench']],
    guild_sign: [['wood', 'Guild sign', [['Timber', 2]], 'crafting', 'workbench']],
    fountain: [['stone', 'Stone fountain', [['Stone', 8], ['Glass', 1]], 'mining', 'workbench'], ['mosaic', 'Mosaic fountain', [['Stone', 6], ['Glass', 3]], 'mining', 'kiln']],
    ornamental_pond: [['dug', 'Ornamental pond', [['Stone', 4], ['Clay', 2]], 'mining']],
    lantern_string: [['glass', 'Lantern string', [['Glass', 2], ['Rope', 1]], 'crafting']],
    crystal_lamp: [['crystal', 'Crystal lamp', [['Rough Gems', 1], ['Copper Ingot', 1]], 'smithing', 'forge']],
    harvest_wreath: [['straw', 'Harvest wreath', [['Wild Greens', 2]], 'crafting']],
    midwinter_lights: [['glass', 'Midwinter lights', [['Glass', 1], ['Timber', 1]], 'crafting']],
    spring_garland: [['flowers', 'Spring garland', [['Wild Greens', 2]], 'crafting']],
    summer_bunting: [['wool', 'Summer bunting', [['Wool', 1], ['Rope', 1]], 'crafting']]
};

/** The decor recipes, from their data. */
const DECOR_RECIPES: TileRecipe[] = DECOR.map(def => ({
    id: def.id, name: def.name, category: 'decoration', work: 'short', decor: true,
    materials: (DECOR_MATERIALS[def.id] ?? [['plain', def.name, [['Timber', 1]], 'crafting']]).map(([id, name, consumes, skill, station]) =>
        choice(id, name, DECOR_CELLS[def.id], consumes, skill, station ? { station } : {}))
}));

/** How each crop's field is drawn. */
const FIELD_CELLS: Record<CropId, CellType> = {
    grain: 'grain_field', vegetables: 'vegetable_field', herbs: 'herb_field', mushrooms: 'mushroom_bed',
    berries: 'berry_bushes', vines: 'vine_rows', desert_fruit: 'desert_orchard'
};

/** Under a cart track: a road, of any kind. */
const ROAD_FOOTING: CellType[] = ['dirt_road', 'dirt', 'gravel', 'cobbles'];
const NAILS = 'Nails / Rivets';
const STEEL = 'Steel Ingot';

/** What a master station (tier 3) adds to a masterwork one: gems and silver (`utils/Stations.ts`). */
export const MASTER_EXTRA: Array<[string, number]> = [['Silver Ingot', 1], ['Rough Gems', 1]];

/** The same material asked for once, not "1 Silver Ingot" twice. */
const merged = (list: Array<[string, number]>): Array<[string, number]> => {
    const counts = new Map<string, number>();
    list.forEach(([item, count]) => counts.set(item, (counts.get(item) ?? 0) + count));
    return [...counts];
};

/**
 * A station, in a plain choice (tier 1), a fine one (tier 2), and a master one (tier 3) that only
 * a Stronghold builds (`Construction.buildRefusal`), at the station it is built at.
 */
const station = (
    id: StationId, name: string, width: number,
    plain: Array<[string, number]>, fine: Array<[string, number]>, skill: BuildSkill, at?: StationId
): TileRecipe => ({
    id, name, category: 'stations', work: 'medium', width,
    materials: [
        choice('plain', name, id, plain, skill, { stationTier: 1, ...(at ? { station: at } : {}) }),
        choice('fine', `Masterwork ${name.toLowerCase()}`, id, fine, skill, { stationTier: 2, ...(at ? { station: at } : {}) }),
        choice('master', `Master ${name.toLowerCase()}`, id, merged([...fine, ...MASTER_EXTRA]), skill, { stationTier: 3, ...(at ? { station: at } : {}) })
    ]
});

export const TILE_RECIPES: TileRecipe[] = [
    /* ---- Crafting stations ---- */
    station('workbench', 'Workbench', 1, [['Timber', 4]], [['Timber', 4], [STEEL, 1]], 'crafting'),
    /* No iron in a plain one: a timber wall is a new base's cheapest, and it has no iron to give (the Phase 1 playtest). */
    station('sawmill', 'Sawmill', 2, [['Timber', 6], ['Stone', 2]], [['Timber', 6], [STEEL, 2]], 'crafting', 'workbench'),
    station('forge', 'Forge', 2, [['Stone', 6], [IRON, 2]], [['Stone', 6], [STEEL, 2]], 'smithing', 'workbench'),
    station('kiln', 'Kiln', 1, [['Stone', 4], ['Clay', 4]], [['Stone', 4], ['Clay', 4], [STEEL, 1]], 'mining', 'workbench'),
    station('loom', 'Loom', 1, [['Timber', 4], ['Wool', 2]], [['Timber', 4], ['Wool', 2], [STEEL, 1]], 'crafting', 'workbench'),
    station('alchemy_table', 'Alchemy table', 1, [['Timber', 3], ['Glass', 2]], [['Timber', 3], ['Glass', 2], ['Silver Ingot', 1]], 'crafting', 'kiln'),

    /* ---- Floors and roads ---- */
    {
        id: 'floor', name: 'Floor', category: 'floors', work: 'short',
        materials: [
            choice('dirt', 'Dirt floor', 'dirt', [], 'crafting'),
            choice('plank', 'Plank floor', 'planks', [['Timber', 2]], 'crafting', { station: 'sawmill' }),
            choice('flagstone', 'Flagstone floor', 'path', [['Stone', 2]], 'mining', { station: 'workbench' }),
            choice('mosaic', 'Mosaic floor', 'mosaic', [['Stone', 2], ['Glass', 1]], 'mining', { station: 'kiln' })
        ]
    },
    {
        id: 'road', name: 'Road', category: 'roads', work: 'short',
        materials: [
            choice('dirt', 'Dirt road', 'dirt_road', [], 'crafting'),
            choice('gravel', 'Gravel road', 'gravel', [['Stone', 1]], 'mining'),
            choice('cobblestone', 'Cobblestone road', 'cobbles', [['Stone', 3]], 'mining', { station: 'workbench' })
        ]
    },
    /*
     * A road costs less than a cell to step along, better roads less, and hauls a production
     * tile's goods to a store (`utils/Haulage.ts`). A cart track is laid over a road and wants a
     * cart hauling at the base (`utils/Vehicles.ts`); a rail wants a minecart on it, and a winch
     * over a mine shaft lifts what the rails bring to it.
     */
    /*
     * Up a ledge, where the ground breaks off (`data/BaseRelief.ts`): it turns to what there is to
     * climb and is as high as that. Of timber it wants no station, so that nobody is ever kept from
     * the ground above for want of a workbench.
     */
    {
        id: 'stairs', name: 'Stairs', category: 'roads', work: 'medium', ground: 'rise',
        materials: [
            choice('timber', 'Timber stairs', 'timber_steps', [['Timber', 3]], 'crafting'),
            choice('stone', 'Stone stairs', 'steps', [['Stone', 5]], 'mining', { station: 'workbench' })
        ]
    },
    /* Built out over a river's water, which nothing clears (`utils/Overland.riverAtBase`): the way across. */
    {
        id: 'bridge', name: 'Bridge', category: 'roads', work: 'medium', ground: 'river',
        materials: [
            choice('timber', 'Timber bridge', 'bridge', [['Timber', 4]], 'crafting', { station: 'workbench' }),
            choice('stone', 'Stone bridge', 'bridge', [['Stone', 6]], 'mining', { station: 'workbench' })
        ]
    },
    {
        id: 'cart_track', name: 'Cart track', category: 'roads', work: 'short',
        materials: [choice('timber', 'Cart track', 'cart_track', [['Timber', 2]], 'crafting', { foundation: ROAD_FOOTING, station: 'workbench' })]
    },
    {
        id: 'rail', name: 'Minecart rail', category: 'roads', work: 'medium',
        materials: [choice('iron', 'Minecart rail', 'rail', [['Timber', 1], [IRON, 1]], 'smithing', { station: 'forge' })]
    },
    {
        id: 'minecart', name: 'Minecart', category: 'roads', work: 'medium',
        materials: [choice('iron', 'Minecart', 'minecart', [['Timber', 2], [IRON, 2]], 'smithing', { foundation: ['rail'], station: 'forge' })]
    },

    /* ---- Walls ---- */
    {
        id: 'wall', name: 'Wall', category: 'walls', work: 'medium',
        materials: [
            choice('timber', 'Timber wall', 'timber_wall', [['Timber', 3]], 'crafting', { station: 'sawmill' }),
            choice('stone', 'Stone wall', 'masonry', [['Stone', 4]], 'mining', { foundation: STONE_FOOTING, station: 'workbench' }),
            choice('brick', 'Brick wall', 'wall', [['Clay', 3], ['Coal', 1]], 'mining', { foundation: STONE_FOOTING, station: 'kiln' }),
            choice('iron_banded', 'Iron-banded wall', 'iron_wall', [['Timber', 3], [IRON, 2]], 'smithing', { foundation: STONE_FOOTING, station: 'forge' }),
            /* Glass, for a greenhouse (`utils/Greenhouses.ts`); crystal glass, a rare make, for a conservatory. */
            choice('glass', 'Glass wall', 'glass_wall', [['Glass', 2], ['Timber', 1]], 'crafting', { station: 'kiln' }),
            choice('crystal_glass', 'Crystal glass wall', 'crystal_wall', [['Glass', 3], ['Silver Ingot', 1], ['Rough Gems', 1]], 'crafting', { station: 'kiln' })
        ]
    },

    /* ---- Doors and gates ---- */
    {
        id: 'door', name: 'Door', category: 'doors', work: 'medium',
        materials: [
            choice('wood', 'Wooden door', 'door', [['Timber', 2]], 'crafting', { station: 'workbench' }),
            choice('reinforced', 'Reinforced door', 'reinforced_door', [['Timber', 2], [NAILS, 2]], 'crafting', { station: 'forge' }),
            choice('iron', 'Iron door', 'iron_door', [[IRON, 3]], 'smithing', { station: 'forge' })
        ]
    },
    {
        id: 'gate', name: 'Gate', category: 'doors', work: 'medium',
        materials: [choice('iron', 'Iron gate', 'gate', [[IRON, 4]], 'smithing', { station: 'forge' })]
    },

    /* ---- Fences ---- */
    {
        id: 'fence', name: 'Fence', category: 'fences', work: 'short',
        materials: [choice('wood', 'Fence', 'fence', [['Timber', 1]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'fence_gate', name: 'Fence gate', category: 'fences', work: 'short',
        materials: [choice('wood', 'Fence gate', 'fence_gate', [['Timber', 2]], 'crafting', { station: 'workbench' })]
    },

    /* ---- Furniture and storage ---- */
    {
        id: 'bed', name: 'Bed', category: 'furniture', work: 'medium',
        materials: [choice('wood', 'Bed', 'bed', [['Timber', 3], ['Wool', 2]], 'crafting', { station: 'loom' })]
    },
    {
        id: 'table', name: 'Table', category: 'furniture', work: 'short',
        materials: [choice('wood', 'Table', 'table', [['Timber', 3]], 'crafting', { station: 'workbench' })]
    },
    {
        /* A kitchen's fire: a kitchen is a building with a hearth and a table (`Buildings.ts`). */
        id: 'hearth', name: 'Hearth', category: 'furniture', work: 'medium',
        materials: [choice('stone', 'Hearth', 'hearth', [['Stone', 4]], 'mining', { station: 'workbench' })]
    },
    {
        id: 'bench', name: 'Bench', category: 'furniture', work: 'short',
        materials: [choice('wood', 'Bench', 'bench', [['Timber', 2]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'shelf', name: 'Shelf', category: 'furniture', work: 'short',
        materials: [choice('wood', 'Shelf', 'shelf', [['Timber', 2]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'chest', name: 'Chest', category: 'furniture', work: 'short',
        materials: [choice('wood', 'Chest', 'chest', [['Timber', 4], [NAILS, 1]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'stockpile', name: 'Crate / stockpile', category: 'furniture', work: 'short',
        materials: [choice('wood', 'Stockpile crate', 'crate', [['Timber', 2]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'lumber_rack', name: 'Lumber rack', category: 'furniture', work: 'medium',
        materials: [choice('wood', 'Lumber rack', 'lumber_rack', [['Timber', 6]], 'crafting', { station: 'sawmill' })]
    },
    {
        id: 'ore_bin', name: 'Ore bin', category: 'furniture', work: 'medium',
        materials: [choice('wood', 'Ore bin', 'ore_bin', [['Timber', 3], ['Stone', 3]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'granary', name: 'Granary / cellar', category: 'furniture', work: 'long',
        materials: [choice('wood', 'Granary', 'granary', [['Timber', 4], ['Stone', 4]], 'crafting', { station: 'workbench' })]
    },

    /* ---- Production (`Producers.ts`): worked by a role, they make goods every day ---- */
    {
        id: 'quarry', name: 'Quarry', category: 'production', work: 'medium',
        materials: [choice('stone', 'Quarry', 'quarry', [['Timber', 4], ['Stone', 4]], 'mining', { station: 'workbench' })]
    },
    {
        id: 'mine', name: 'Mine', category: 'production', work: 'long', ground: 'ore',
        materials: [choice('timbered', 'Mine', 'mine', [['Timber', 8], ['Stone', 4]], 'mining', { station: 'workbench' })]
    },
    {
        id: 'lumber_yard', name: 'Lumber yard', category: 'production', work: 'medium',
        materials: [choice('wood', 'Lumber yard', 'lumber_yard', [['Timber', 6]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'clay_pit', name: 'Clay pit', category: 'production', work: 'short',
        materials: [choice('dug', 'Clay pit', 'clay_pit', [['Timber', 2], ['Stone', 2]], 'mining', { station: 'workbench' })]
    },
    {
        id: 'smelter', name: 'Smelter', category: 'production', work: 'long',
        materials: [choice('brick', 'Smelter', 'smelter', [['Stone', 8], ['Clay', 4]], 'mining', { station: 'kiln' })]
    },
    /* Kegs (`Producers.ts`): Farmhands brew crops into Ale, Mead and Cider; and a tavern wants one (`Buildings.ts`). */
    {
        id: 'keg', name: 'Kegs', category: 'production', work: 'medium',
        materials: [choice('wood', 'Kegs', 'barrel', [['Timber', 3], ['Iron ingots / Bars', 1]], 'crafting', { station: 'workbench' })]
    },
    /* A tavern's bar (`Buildings.ts`). */
    {
        id: 'bar_counter', name: 'Bar counter', category: 'furniture', work: 'short',
        materials: [choice('wood', 'Bar counter', 'counter', [['Timber', 3]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'tannery', name: 'Tannery', category: 'production', work: 'medium',
        materials: [choice('wood', 'Tannery', 'tannery', [['Timber', 4], ['Stone', 2]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'glassworks', name: 'Glassworks', category: 'production', work: 'long',
        materials: [choice('brick', 'Glassworks', 'glassworks', [['Stone', 6], ['Clay', 4]], 'mining', { station: 'kiln' })]
    },

    /* ---- Utility (`Producers.ts`): water, fish and greens, worked by Farmhands ---- */
    {
        id: 'well', name: 'Well', category: 'utility', work: 'medium',
        materials: [choice('stone', 'Well', 'well', [['Stone', 6], ['Timber', 2]], 'mining', { station: 'workbench' })]
    },
    {
        id: 'fishing_pier', name: 'Fishing pier', category: 'utility', work: 'medium', ground: 'water',
        materials: [choice('wood', 'Fishing pier', 'fishing_pier', [['Timber', 6]], 'crafting', { station: 'workbench' })]
    },
    /*
     * ---- The farm (`data/Crops.ts`, `utils/Farming.ts`, `utils/Animals.ts`) ----
     *
     * Cleared ground is tilled with a hoe, and a field of a crop is sown over the tilled soil
     * from its seed, where the crop grows. An irrigation channel, dug with a shovel, waters the
     * fields near it. A coop keeps hens; a barn, inside a pen, keeps cattle.
     */
    {
        id: 'tilled_soil', name: 'Tilled soil', category: 'production', work: 'short', tool: 'hoe',
        materials: [choice('hoe', 'Tilled soil', 'tilled_soil', [], 'farming')]
    },
    ...CROP_IDS.map((crop): TileRecipe => ({
        id: fieldRecipeId(crop), name: `${CROPS[crop].name} field`, category: 'production', work: 'short',
        materials: [choice('sown', `${CROPS[crop].name} field`, FIELD_CELLS[crop], [[CROPS[crop].seed, 1]], 'farming', { foundation: ['tilled_soil'] })]
    })),
    {
        id: 'irrigation_channel', name: 'Irrigation channel', category: 'utility', work: 'short', tool: 'shovel',
        materials: [choice('dug', 'Irrigation channel', 'irrigation_channel', [], 'mining')]
    },
    /* A Trader's post (`utils/Visitors.ts`): draws travelling traders, and gets better prices from them. */
    {
        id: 'market_stall', name: 'Market stall', category: 'utility', work: 'medium',
        materials: [choice('wood', 'Market stall', 'counter', [['Timber', 4], ['Wool', 1]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'coop', name: 'Coop', category: 'production', work: 'medium',
        materials: [choice('wood', 'Coop', 'coop', [['Timber', 4]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'barn', name: 'Barn', category: 'production', work: 'long',
        materials: [choice('wood', 'Barn', 'barn', [['Timber', 10], ['Stone', 4]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'garden_plot', name: 'Garden plot', category: 'utility', work: 'short',
        materials: [choice('dug', 'Garden plot', 'garden_plot', [['Timber', 1]], 'crafting')]
    },

    /* ---- Ways down (`Layers.ts`): finishing one opens the layer below ---- */
    {
        id: 'stairway', name: 'Stairway', category: 'utility', work: 'long', digs: 'stairs',
        materials: [choice('stone', 'Stairway', 'stairs_down', [['Stone', 8], ['Timber', 4]], 'mining')]
    },
    {
        id: 'mine_shaft', name: 'Mine shaft', category: 'utility', work: 'long', digs: 'shaft',
        materials: [choice('timbered', 'Mine shaft', 'hatch_down', [['Timber', 8]], 'mining')]
    },

    /* ---- Fixed lights (`game-map/utils/Light.ts`): no fuel, ever ---- */
    {
        id: 'wall_torch', name: 'Wall torch', category: 'utility', work: 'short',
        materials: [choice('wood', 'Wall torch', 'wall_torch', [['Timber', 1], ['Coal', 1]], 'crafting')]
    },
    {
        id: 'lantern_post', name: 'Lantern post', category: 'utility', work: 'medium',
        materials: [choice('wood', 'Lantern post', 'lantern_post', [['Timber', 2], ['Glass', 1]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'brazier', name: 'Brazier', category: 'utility', work: 'medium',
        materials: [choice('iron', 'Brazier', 'brazier', [[IRON, 2], ['Coal', 1]], 'smithing', { station: 'workbench' })]
    },
    /* ---- Against hazards (`utils/Hazards.ts`) ---- */
    /*
     * ---- Defense (`utils/Defenders.ts`, `utils/Traps.ts`) ----
     *
     * A watchtower and a guard post are posts: a Watch works the tower, Militia the posts, and
     * Militia start a raid at them. Traps catch raiders on the march and re-arm after the raid.
     * With an alarm bell built, everyone else gathers at the rally point when a raid comes.
     */
    {
        id: 'watchtower', name: 'Watchtower', category: 'defense', work: 'long',
        materials: [
            choice('timber', 'Timber watchtower', 'watchtower', [['Timber', 8], ['Stone', 2]], 'crafting', { station: 'workbench' }),
            choice('stone', 'Stone watchtower', 'stone_watchtower', [['Stone', 10], ['Timber', 2]], 'mining', { station: 'workbench' })
        ]
    },
    {
        id: 'guard_post', name: 'Guard post', category: 'defense', work: 'medium',
        materials: [choice('wood', 'Guard post', 'guard_post', [['Timber', 4]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'spike_pit', name: 'Spike pit', category: 'defense', work: 'medium',
        materials: [
            choice('wood', 'Spike pit', 'spike_pit', [['Timber', 3]], 'crafting'),
            choice('iron', 'Iron spike pit', 'spike_pit', [['Timber', 1], [IRON, 1]], 'smithing', { station: 'forge' })
        ]
    },
    {
        id: 'snare', name: 'Snare', category: 'defense', work: 'short',
        materials: [choice('rope', 'Snare', 'snare', [['Rope', 1], ['Timber', 1]], 'crafting')]
    },
    {
        id: 'alarm_bell', name: 'Alarm bell', category: 'defense', work: 'medium',
        materials: [choice('copper', 'Alarm bell', 'alarm_bell', [['Copper Ingot', 2], ['Timber', 2]], 'smithing', { station: 'workbench' })]
    },
    {
        id: 'rally_point', name: 'Rally point', category: 'defense', work: 'short',
        materials: [choice('banner', 'Rally point', 'rally_point', [['Wool', 2], ['Timber', 1]], 'crafting')]
    },
    /*
     * ---- Waypoints (`utils/Waypoints.ts`) ----
     *
     * A local waypoint joins every other in the same base, across its layers, for an action. A
     * base waypoint joins every other base with one, for a day at any distance, and is where
     * Couriers work (`utils/Couriers.ts`). Neither is a portal: portals stay as they are.
     */
    /*
     * ---- Lifts and vehicles (`utils/Haulage.ts`, `utils/Vehicles.ts`) ----
     *
     * A winch beside a mine shaft lifts what the rails bring between the layers. A stable keeps
     * a mount given to the base, a cart shed a cart, and a dock a boat: one each.
     */
    {
        id: 'winch', name: 'Winch', category: 'utility', work: 'medium',
        materials: [choice('wood', 'Winch', 'winch', [['Timber', 4], ['Rope', 1], [IRON, 1]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'stable', name: 'Stable', category: 'utility', work: 'medium',
        materials: [choice('wood', 'Stable', 'stable', [['Timber', 8]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'cart_shed', name: 'Cart shed', category: 'utility', work: 'medium',
        materials: [choice('wood', 'Cart shed', 'cart_shed', [['Timber', 6]], 'crafting', { station: 'workbench' })]
    },
    /* Built out over the sea's open water past a shore (`utils/Overland.ts`): a port for shipping (`utils/Shipping.ts`). */
    {
        id: 'pier', name: 'Pier', category: 'utility', work: 'medium', ground: 'sea',
        materials: [choice('wood', 'Pier', 'pier', [['Timber', 6], ['Rope', 1]], 'crafting', { station: 'workbench' })]
    },
    {
        id: 'dock', name: 'Dock', category: 'utility', work: 'medium', ground: 'water',
        materials: [choice('wood', 'Dock', 'dock', [['Timber', 8], ['Rope', 1]], 'crafting', { station: 'workbench' })]
    },
    /*
     * ---- Decor (`data/Decor.ts`, `utils/Comfort.ts`) ----
     *
     * Built like any tile, over cleared or built ground, and taken down for a full refund
     * (`decor`). Banners, pennants and a tapestry are in the party's colours. Some is unlocked
     * (`Construction.decorRefusal`).
     */
    ...DECOR_RECIPES,
    {
        id: 'local_waypoint', name: 'Local waypoint', category: 'utility', work: 'medium',
        materials: [choice('stone', 'Local waypoint', 'local_waystone', [['Stone', 4], ['Glass', 1]], 'mining', { station: 'workbench' })]
    },
    {
        id: 'base_waypoint', name: 'Base waypoint', category: 'utility', work: 'long',
        materials: [choice('stone', 'Base waypoint', 'base_waystone', [['Stone', 10], ['Silver Ingot', 2], ['Rough Gems', 1]], 'mining', { station: 'workbench' })]
    },
    {
        id: 'support', name: 'Support', category: 'utility', work: 'short',
        materials: [
            choice('timber', 'Timber support', 'support', [['Timber', 3]], 'crafting'),
            choice('stone', 'Stone support', 'support', [['Stone', 4]], 'mining')
        ]
    },
    {
        id: 'pump', name: 'Pump', category: 'utility', work: 'medium',
        materials: [choice('iron', 'Pump', 'pump', [['Timber', 3], [IRON, 1]], 'smithing', { station: 'workbench' })]
    },
    {
        id: 'drainage_channel', name: 'Drainage channel', category: 'utility', work: 'short',
        materials: [choice('stone', 'Drainage channel', 'drain', [['Stone', 2]], 'mining')]
    },
    {
        id: 'ventilation_shaft', name: 'Ventilation shaft', category: 'utility', work: 'long',
        materials: [choice('timbered', 'Ventilation shaft', 'vent_shaft', [['Timber', 4], ['Stone', 2]], 'mining')]
    },
    {
        id: 'glowing_crystal', name: 'Glowing crystal', category: 'utility', work: 'medium',
        materials: [choice('gem', 'Glowing crystal', 'glow_crystal', [['Rough Gems', 2], ['Stone', 1]], 'mining', { station: 'workbench' })]
    }
];

const BY_ID = new Map(TILE_RECIPES.map(recipe => [recipe.id, recipe]));

export const tileRecipe = (id: string): TileRecipe | undefined => BY_ID.get(id);

export const materialChoice = (recipe: TileRecipe, id: string): MaterialChoice | undefined =>
    recipe.materials.find(one => one.id === id);

/** The station tier a choice needs: tier 1 for Rough to Forged materials, tier 2 for Fine and Rare. */
export const stationTierFor = (choice: MaterialChoice): number =>
    choice.consumes.reduce((most, one) => Math.max(most, materialTier(one.item) >= 4 ? 2 : 1), 1);

/**
 * Floors and roads: laid on the ground. What is built over one keeps it under itself
 * (`BaseTile.under`), and laying another kind over one replaces it (`Construction.buildRefusal`).
 */
export const isLaid = (recipe: TileRecipe | undefined): boolean => recipe?.id === 'floor' || recipe?.id === 'road';

/** What is dug into the ground or grows out of it: it wants the bare earth, and no floor goes under it. */
const IN_THE_GROUND = new Set([
    'quarry', 'clay_pit', 'tilled_soil', 'garden_plot', 'irrigation_channel', 'drainage_channel', 'spike_pit', 'ventilation_shaft',
    'flower_bed', 'ornamental_tree', 'ornamental_pond', ...CROP_IDS.map(fieldRecipeId)
]);

/** Whether a recipe is built on a laid floor as well as on bare ground: furniture, stations, walls and most else. */
export const standsOnFloor = (recipe: TileRecipe): boolean =>
    recipe.category !== 'floors' && recipe.category !== 'roads' && !recipe.ground && !IN_THE_GROUND.has(recipe.id);

/** Whether a recipe builds a station. */
export const isStation = (recipe: TileRecipe): boolean => recipe.category === 'stations';
