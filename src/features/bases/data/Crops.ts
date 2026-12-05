/**
 * Crops — the plan's *Farming & animals*.
 *
 * A crop is sown on tilled ground as a field (`TileRecipes.ts`: a field of each crop, built over
 * tilled soil from its seed), and grows over days into a harvest (`utils/Farming.ts`). Each grows
 * only in its biomes, which is where it can be sown, and only in its seasons; snow lies on a field
 * in winter, except in the desert, and it waits for spring. What it yields is what the overland's
 * nodes already give in those biomes, by exact catalogue name.
 *
 * Numbers are placeholders for balancing.
 */

import { Biome } from '../../world/types/Biome';
import { Season } from '../../world/types/Weather';

export type CropId = 'grain' | 'vegetables' | 'herbs' | 'mushrooms' | 'berries' | 'vines' | 'desert_fruit';

export interface CropDef {
    id: CropId;
    name: string;
    /** The catalogue item that sows it (`public/assets/items.json`). */
    seed: string;
    /** Where it can be sown and grow. */
    biomes: Biome[];
    /** How fast it grows in each season, as a share of a day: absent is no growth at all. */
    seasons: Partial<Record<Season, number>>;
    /** Days of growth from sowing, or from the last harvest, to ripe. */
    growDays: number;
    /** Things a harvest brings in with one ordinary Farmhand (strength 1). */
    harvest: number;
    /** What each is, drawn by weight. */
    yields: Array<[string, number]>;
}

const { Grassland, Forest, Hills, Coast, Swamp, Tundra, Desert } = Biome;
const { Spring, Summer, Autumn, Winter } = Season;

/** Spring is fast, summer the peak, autumn the last of it, winter nothing. */
const FIELD_SEASONS = { [Spring]: 1.25, [Summer]: 1.25, [Autumn]: 1 };

export const CROPS: Record<CropId, CropDef> = {
    grain: {
        id: 'grain', name: 'Grain', seed: 'Seed Grain', biomes: [Grassland, Hills], seasons: FIELD_SEASONS,
        growDays: 12, harvest: 6, yields: [['Wheat Flour', 4], ['Oats', 2], ['Pearl Barley', 2], ['Rye Flour', 1]]
    },
    vegetables: {
        id: 'vegetables', name: 'Vegetables', seed: 'Vegetable Seeds', biomes: [Grassland, Forest, Hills, Coast], seasons: FIELD_SEASONS,
        growDays: 8, harvest: 4, yields: [['Potatoes', 3], ['Onions', 2], ['Carrots', 2], ['Cabbage', 2]]
    },
    herbs: {
        id: 'herbs', name: 'Herbs', seed: 'Herb Seeds', biomes: [Grassland, Forest, Hills, Swamp], seasons: FIELD_SEASONS,
        growDays: 6, harvest: 3, yields: [['Herbal Mixes', 3], ['Healing Moss', 2], ['Feverfew', 1]]
    },
    mushrooms: {
        /* Damp and dark: best in spring and autumn, slow in the heat. */
        id: 'mushrooms', name: 'Mushrooms', seed: 'Mushroom Spawn', biomes: [Forest, Swamp],
        seasons: { [Spring]: 1.25, [Summer]: 0.5, [Autumn]: 1.25 },
        growDays: 6, harvest: 3, yields: [['Mushrooms', 1]]
    },
    berries: {
        id: 'berries', name: 'Berries', seed: 'Berry Cuttings', biomes: [Forest, Hills, Tundra, Grassland],
        seasons: { [Spring]: 1, [Summer]: 1.25, [Autumn]: 1 },
        growDays: 10, harvest: 5, yields: [['Berries', 3], ['Wild Greens', 1]]
    },
    vines: {
        id: 'vines', name: 'Vines', seed: 'Vine Cuttings', biomes: [Grassland, Hills, Coast],
        seasons: { [Spring]: 1, [Summer]: 1.25, [Autumn]: 1.25 },
        growDays: 14, harvest: 6, yields: [['Grapes', 4], ['Figs', 1], ['Melons', 1]]
    },
    desert_fruit: {
        /* No snow in the desert: it grows the year round, slowest in the summer's heat. */
        id: 'desert_fruit', name: 'Desert fruit', seed: 'Desert Fruit Seeds', biomes: [Desert],
        seasons: { [Spring]: 1.25, [Summer]: 0.75, [Autumn]: 1.25, [Winter]: 1 },
        growDays: 12, harvest: 5, yields: [['Figs', 2], ['Pomegranates', 2], ['Melons', 1]]
    }
};

export const CROP_IDS = Object.keys(CROPS) as CropId[];

/** The field recipe for a crop (`TileRecipes.ts`). */
export const fieldRecipeId = (crop: CropId): string => `field_${crop}`;

/** The crop a field recipe grows, if it is one. */
export const cropOfRecipe = (recipe: string | undefined): CropDef | null => {
    const id = recipe?.startsWith('field_') ? recipe.slice('field_'.length) : null;
    return id && id in CROPS ? CROPS[id as CropId] : null;
};

/** Biomes snow lies on in winter: everywhere but the desert. */
export const snowsIn = (biome: Biome): boolean => biome !== Desert;

/** How fast a crop grows today, by season, where it is: nothing out of its seasons or under snow. */
export const seasonGrowth = (crop: CropDef, season: Season, biome: Biome): number => {
    if (season === Winter && snowsIn(biome) && crop.seasons[Winter] === undefined) return 0;
    return crop.seasons[season] ?? 0;
};
