/**
 * The kinds of thing on the overland map that can be harvested.
 *
 * ## Four skills, one per kind of work
 *
 * - **Mining** (Strength) — rock: copper, iron, silver, stone, clay.
 * - **Farming** (Knowledge) — what has been kept or sown: cattle, sheep, hens, pigs, bees,
 *   grain, an old garden gone to seed.
 * - **Gathering** (Intuition) — what grows or runs wild: fruit and nut trees, berries,
 *   herbs, mushrooms, fish, game, and the deadfall lying on the ground.
 * - **Woodcutting** (Strength) — felling standing timber: the Timber Stand. The same skill
 *   clears trees and brush at a base (`bases/data/TileKinds.ts`).
 *
 * ## Where they turn up
 *
 * Each kind names the biomes it belongs in, and the lists follow what `Biome.ts` already says
 * a biome produces — ore and stone in the hills and mountains, livestock and grain on the
 * grassland, timber, game and herbs in the forest, fish and salt on the coast. Nothing is
 * placed on the open ocean, which the party cannot stand on.
 *
 * ## What they give
 *
 * `yields` are drawn by weight, one per successful harvest, and named by item name — the
 * same hook recipes use, so a renamed item shows up in the test that checks every name here
 * is real. Most of what comes out is an ingredient the kitchen already uses; the rest is a
 * material for the crafting still to come.
 */

import { Biome } from '../../world/types/Biome';

export type GatherSkill = 'mining' | 'farming' | 'gathering' | 'woodcutting';

export interface NodeKind {
    id: string;
    name: string;
    skill: GatherSkill;
    /** What doing it is called, for the button: *Mine*, *Tend*, *Forage*. */
    verb: string;
    biomes: Biome[];
    /** How often it is chosen, among the kinds a tile's biome allows. */
    commonness: number;
    /** In the small numbers difficulties are written in: 13 to tend a wound. */
    difficulty: number;
    yields: Array<{ item: string; weight: number }>;
}

const { Coast, Grassland, Forest, Hills, Mountains, Desert, Swamp, Tundra } = Biome;

export const NODE_KINDS: NodeKind[] = [
    // === MINING ===
    {
        id: 'copper_deposit', name: 'Copper Deposit', skill: 'mining', verb: 'Mine',
        biomes: [Hills, Mountains, Desert], commonness: 3, difficulty: 9,
        yields: [
            { item: 'Copper Ore', weight: 6 }, { item: 'Tin Ore', weight: 3 },
            { item: 'Stone', weight: 3 }, { item: 'Rough Gems', weight: 1 }
        ]
    },
    {
        id: 'iron_deposit', name: 'Iron Deposit', skill: 'mining', verb: 'Mine',
        biomes: [Hills, Mountains, Tundra], commonness: 3, difficulty: 11,
        yields: [
            { item: 'Iron Ore', weight: 6 }, { item: 'Coal', weight: 3 },
            { item: 'Stone', weight: 3 }, { item: 'Rough Gems', weight: 1 }
        ]
    },
    {
        id: 'silver_vein', name: 'Silver Vein', skill: 'mining', verb: 'Mine',
        biomes: [Mountains, Tundra], commonness: 1, difficulty: 13,
        yields: [
            { item: 'Silver Ore', weight: 5 }, { item: 'Stone', weight: 2 },
            { item: 'Rough Gems', weight: 2 }
        ]
    },
    {
        id: 'stone_outcrop', name: 'Stone Outcrop', skill: 'mining', verb: 'Quarry',
        biomes: [Hills, Mountains, Desert, Grassland, Tundra], commonness: 2, difficulty: 7,
        yields: [
            { item: 'Stone', weight: 6 }, { item: 'Coal', weight: 1 }, { item: 'Rough Gems', weight: 1 }
        ]
    },
    {
        id: 'clay_bank', name: 'Clay Bank', skill: 'mining', verb: 'Dig',
        biomes: [Swamp, Coast, Grassland], commonness: 2, difficulty: 7,
        yields: [{ item: 'Clay', weight: 6 }, { item: 'Stone', weight: 1 }]
    },

    // === FARMING ===
    {
        id: 'cattle', name: 'Cattle', skill: 'farming', verb: 'Tend',
        biomes: [Grassland, Hills], commonness: 3, difficulty: 9,
        yields: [
            { item: 'Milk', weight: 5 }, { item: 'Beef', weight: 3 }, { item: 'Raw Hide', weight: 2 }
        ]
    },
    {
        id: 'sheep', name: 'Sheep', skill: 'farming', verb: 'Tend',
        biomes: [Hills, Grassland, Tundra], commonness: 3, difficulty: 8,
        yields: [
            /* No milk: the cattle are the dairy. */
            { item: 'Wool', weight: 5 }, { item: 'Mutton', weight: 3 }, { item: 'Raw Hide', weight: 1 }
        ]
    },
    {
        id: 'hens', name: 'Hens', skill: 'farming', verb: 'Tend',
        biomes: [Grassland, Forest], commonness: 2, difficulty: 7,
        yields: [
            { item: 'Farm-fresh Eggs', weight: 5 }, { item: 'Chicken', weight: 3 }, { item: 'Feathers', weight: 3 }
        ]
    },
    {
        id: 'pigs', name: 'Pigs', skill: 'farming', verb: 'Tend',
        biomes: [Forest, Grassland, Swamp], commonness: 2, difficulty: 9,
        yields: [
            { item: 'Pork Belly', weight: 4 }, { item: 'Lard', weight: 2 }, { item: 'Raw Hide', weight: 1 }
        ]
    },
    {
        id: 'beehive', name: 'Wild Bees', skill: 'farming', verb: 'Smoke out',
        biomes: [Forest, Grassland, Hills], commonness: 1, difficulty: 11,
        yields: [{ item: 'Honey', weight: 6 }, { item: 'Herbal Mixes', weight: 1 }]
    },
    {
        id: 'grain_field', name: 'Grain Field', skill: 'farming', verb: 'Reap',
        biomes: [Grassland, Hills], commonness: 3, difficulty: 7,
        yields: [
            { item: 'Wheat Flour', weight: 3 }, { item: 'Oats', weight: 3 }, { item: 'Pearl Barley', weight: 3 },
            { item: 'Rye Flour', weight: 2 }, { item: 'Millet', weight: 1 }, { item: 'Spelt', weight: 1 },
            { item: 'Buckwheat', weight: 1 }, { item: 'Rice', weight: 1 }
        ]
    },
    {
        id: 'garden', name: 'Overgrown Garden', skill: 'farming', verb: 'Dig over',
        biomes: [Grassland, Forest, Hills, Coast], commonness: 2, difficulty: 8,
        yields: [
            { item: 'Onions', weight: 3 }, { item: 'Garlic', weight: 2 }, { item: 'Leeks', weight: 2 },
            { item: 'Carrots', weight: 2 }, { item: 'Turnips', weight: 2 }, { item: 'Parsnips', weight: 1 },
            { item: 'Cabbage', weight: 2 }, { item: 'Kale', weight: 1 }, { item: 'Spinach', weight: 1 },
            { item: 'Potatoes', weight: 3 }, { item: 'Beets', weight: 1 }, { item: 'Peas', weight: 1 },
            { item: 'Beans', weight: 1 }, { item: 'Lentils', weight: 1 }, { item: 'Radishes', weight: 1 }
        ]
    },

    // === GATHERING ===
    {
        id: 'fruit_tree', name: 'Fruit Tree', skill: 'gathering', verb: 'Pick from',
        biomes: [Forest, Grassland, Hills], commonness: 3, difficulty: 7,
        yields: [
            { item: 'Apples', weight: 3 }, { item: 'Pears', weight: 2 }, { item: 'Plums', weight: 2 },
            { item: 'Cherries', weight: 2 }, { item: 'Timber', weight: 2 }
        ]
    },
    {
        id: 'nut_tree', name: 'Nut Tree', skill: 'gathering', verb: 'Gather from',
        biomes: [Forest, Hills], commonness: 2, difficulty: 7,
        yields: [
            { item: 'Nuts', weight: 3 }, { item: 'Walnuts', weight: 2 }, { item: 'Hazelnuts', weight: 2 },
            { item: 'Chestnuts', weight: 2 }, { item: 'Timber', weight: 2 }
        ]
    },
    /* Standing trees, felled for timber: the forest's own source, rather than a by-product. */
    {
        id: 'timber_stand', name: 'Timber Stand', skill: 'woodcutting', verb: 'Fell',
        biomes: [Forest], commonness: 3, difficulty: 8,
        yields: [{ item: 'Timber', weight: 8 }, { item: 'Mushrooms', weight: 1 }, { item: 'Feathers', weight: 1 }]
    },
    {
        id: 'deadfall', name: 'Deadfall', skill: 'gathering', verb: 'Cut up',
        biomes: [Forest, Tundra, Swamp, Mountains], commonness: 2, difficulty: 8,
        yields: [{ item: 'Timber', weight: 6 }, { item: 'Mushrooms', weight: 2 }, { item: 'Healing Moss', weight: 1 }]
    },
    {
        id: 'berry_thicket', name: 'Berry Thicket', skill: 'gathering', verb: 'Pick from',
        biomes: [Forest, Hills, Tundra, Grassland], commonness: 2, difficulty: 7,
        yields: [
            { item: 'Berries', weight: 4 }, { item: 'Foraged Berries', weight: 4 }, { item: 'Wild Greens', weight: 1 }
        ]
    },
    {
        id: 'herb_patch', name: 'Herb Patch', skill: 'gathering', verb: 'Forage',
        biomes: [Grassland, Forest, Hills, Swamp], commonness: 2, difficulty: 10,
        yields: [
            { item: 'Herbal Mixes', weight: 4 }, { item: 'Healing Moss', weight: 3 }, { item: 'Feverfew', weight: 3 },
            { item: 'Wild Greens', weight: 2 }, { item: 'Horseradish Root', weight: 1 },
            { item: 'Nightshade', weight: 1 }
        ]
    },
    {
        id: 'mushroom_ring', name: 'Mushroom Ring', skill: 'gathering', verb: 'Forage',
        biomes: [Forest, Swamp], commonness: 2, difficulty: 9,
        yields: [{ item: 'Mushrooms', weight: 6 }, { item: 'Healing Moss', weight: 1 }, { item: 'Nightshade', weight: 1 }]
    },
    {
        id: 'fishing_spot', name: 'Fishing Spot', skill: 'gathering', verb: 'Fish',
        biomes: [Coast, Swamp], commonness: 3, difficulty: 10,
        yields: [
            { item: 'River Fish', weight: 5 }, { item: 'Mussels', weight: 2 },
            { item: 'Clams', weight: 2 }, { item: 'Oysters', weight: 1 }
        ]
    },
    {
        id: 'game_trail', name: 'Game Trail', skill: 'gathering', verb: 'Hunt along',
        biomes: [Forest, Hills, Tundra, Grassland], commonness: 2, difficulty: 12,
        yields: [
            { item: 'Venison', weight: 3 }, { item: 'Rabbit', weight: 3 }, { item: 'Pheasant', weight: 2 },
            { item: 'Partridge', weight: 1 }, { item: 'Quail', weight: 1 }, { item: 'Boar', weight: 1 },
            { item: 'Raw Hide', weight: 3 }, { item: 'Feathers', weight: 2 }
        ]
    },
    {
        id: 'wild_vines', name: 'Wild Vines', skill: 'gathering', verb: 'Pick from',
        biomes: [Grassland, Hills, Coast], commonness: 1, difficulty: 8,
        yields: [{ item: 'Grapes', weight: 5 }, { item: 'Figs', weight: 1 }, { item: 'Melons', weight: 1 }]
    },
    {
        id: 'oasis', name: 'Oasis', skill: 'gathering', verb: 'Gather at',
        biomes: [Desert], commonness: 3, difficulty: 8,
        yields: [
            { item: 'Fresh Water', weight: 4 }, { item: 'Figs', weight: 3 },
            { item: 'Pomegranates', weight: 3 }, { item: 'Melons', weight: 2 }
        ]
    },
    /* Black pitch welling up through the bog, skimmed off for caulking a hull. */
    {
        id: 'tar_seep', name: 'Tar Seep', skill: 'gathering', verb: 'Skim',
        biomes: [Swamp], commonness: 2, difficulty: 9,
        yields: [{ item: 'Tar', weight: 6 }, { item: 'Clay', weight: 1 }]
    },
    {
        id: 'salt_pan', name: 'Salt Pan', skill: 'gathering', verb: 'Rake',
        biomes: [Desert, Coast], commonness: 2, difficulty: 7,
        yields: [{ item: 'Salt', weight: 6 }, { item: 'Stone', weight: 1 }]
    }
];

export const nodeKindById = (id: string): NodeKind | undefined =>
    NODE_KINDS.find(kind => kind.id === id);
