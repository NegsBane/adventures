/**
 * What a base's production and utility tiles make — the plan's *Passive production*
 * (`bases/utils/Production.ts` for the rules).
 *
 * Each is a tile, built like any other (`TileRecipes.ts`), and worked by the role it names: the
 * Mining team at the quarry, the mine and the clay pit, the Lumber crew at the lumber yard, the
 * Artisans at the workshops, the Farmhands at the well, the fishing pier and the garden plot.
 *
 * Numbers are placeholders for balancing.
 */

import { Biome } from '../../world/types/Biome';
import { Season } from '../../world/types/Weather';
import { CROPS, CROP_IDS, CropId, fieldRecipeId } from './Crops';

export type ProducerId =
    | 'quarry' | 'mine' | 'lumber_yard' | 'clay_pit'
    | 'smelter' | 'tannery' | 'glassworks' | 'keg'
    | 'well' | 'fishing_pier' | 'garden_plot'
    | `field_${CropId}`;

/** The roles that work producers (`data/Roles.ts`). */
export type ProducerRole = 'miner' | 'lumberjack' | 'artisan' | 'farmhand';

export interface ProducerDef {
    id: ProducerId;
    name: string;
    role: ProducerRole;
    /** The biomes it is at home in; anywhere else it makes half (`UNFIT_RATE`). Absent: anywhere. */
    fits?: Biome[];
    /** Units a day with one ordinary worker (strength 1). For a workshop, things made a day. */
    perDay: number;
    /** What each unit is, drawn by weight. Absent for a workshop, which makes by its recipes. */
    makes?: Array<[string, number]>;
    /** Trade loads it makes a day besides, at strength 1: a clay pit's Peat. */
    loads?: Array<[string, number]>;
    /**
     * Finer things a skilled crew turns up now and then, by weight: the *quality* of what it makes.
     * The chance a unit is one of these grows with the crew's strength (`FINE_PER_POINT`).
     */
    fine?: Array<[string, number]>;
    /** A workshop: the crafting recipes it works through, in order (`crafting/data/Smithy.ts`). */
    refines?: string[];
    /** A mine's deposit: how much its vein holds, and how many days it takes to give one back. */
    deposit?: { size: number; refillDays: number };
    /** How the seasons change it: a share of the rate. Absent seasons are 1. */
    seasons?: Partial<Record<Season, number>>;
    /**
     * Left alone, it slowly builds up a little for the party to gather by hand, staffed or not
     * (`Production.gatherAt`): this many days for each, up to `STOCK_CAP`. A workshop has none.
     */
    regrowDays?: number;
    /** A field: the crop it grows, which ripens over days into a harvest (`utils/Farming.ts`). */
    crop?: CropId;
}

const IRON = 'Iron ingots / Bars';

/** A field of each crop: its harvest's yields; grown and harvested by `utils/Farming.ts`. */
const FIELDS = Object.fromEntries(CROP_IDS.map(crop => [fieldRecipeId(crop), {
    id: fieldRecipeId(crop) as ProducerId, name: `${CROPS[crop].name} field`, role: 'farmhand' as const,
    perDay: CROPS[crop].harvest / CROPS[crop].growDays, makes: CROPS[crop].yields,
    regrowDays: CROPS[crop].growDays, crop
}])) as Record<`field_${CropId}`, ProducerDef>;

/**
 * What Kegs brew, in order, from the store (`utils/Production.nextRefining`). The base's own
 * brewing, kept apart from the smithy's refining so it never shows in the Crafting tab.
 */
export const BREWING: Array<{ name: string; consumes: Array<{ item: string; count: number }> }> = [
    { name: 'Ale', consumes: [{ item: 'Pearl Barley', count: 2 }, { item: 'Fresh Water', count: 1 }] },
    { name: 'Mead', consumes: [{ item: 'Honey', count: 1 }, { item: 'Fresh Water', count: 1 }] },
    { name: 'Cider', consumes: [{ item: 'Apples', count: 2 }, { item: 'Fresh Water', count: 1 }] }
];

export const PRODUCERS: Record<ProducerId, ProducerDef> = {
    ...FIELDS,
    quarry: {
        id: 'quarry', name: 'Quarry', role: 'miner', fits: [Biome.Hills, Biome.Mountains], perDay: 3,
        makes: [['Stone', 1]], fine: [['Rough Gems', 1]], regrowDays: 3
    },
    mine: {
        id: 'mine', name: 'Mine', role: 'miner', fits: [Biome.Hills, Biome.Mountains], perDay: 2,
        makes: [['Iron Ore', 4], ['Copper Ore', 3], ['Coal', 3], ['Stone', 2]],
        fine: [['Silver Ore', 3], ['Rough Gems', 1]],
        deposit: { size: 60, refillDays: 5 }, regrowDays: 4
    },
    lumber_yard: {
        id: 'lumber_yard', name: 'Lumber yard', role: 'lumberjack', fits: [Biome.Forest], perDay: 3,
        makes: [['Timber', 1]], seasons: { [Season.Winter]: 0.5 }, regrowDays: 3
    },
    clay_pit: {
        id: 'clay_pit', name: 'Clay pit', role: 'miner', fits: [Biome.Swamp, Biome.Coast], perDay: 2,
        makes: [['Clay', 4], ['Tar', 1]], loads: [['peat', 0.2]], seasons: { [Season.Winter]: 0.5 }, regrowDays: 4
    },
    smelter: {
        id: 'smelter', name: 'Smelter', role: 'artisan', perDay: 2,
        /* Ore into ingots only: steel and bronze are made from ingots, and would eat what it makes. */
        refines: [IRON, 'Copper Ingot', 'Silver Ingot']
    },
    tannery: { id: 'tannery', name: 'Tannery', role: 'artisan', perDay: 2, refines: ['Leather'] },
    glassworks: { id: 'glassworks', name: 'Glassworks', role: 'artisan', perDay: 2, refines: ['Glass'] },
    /* Crops into drink (`BREWING`): another use for a farm. Farmhands' work, as the fields are. */
    keg: { id: 'keg', name: 'Kegs', role: 'farmhand', perDay: 2, refines: ['Ale', 'Mead', 'Cider'] },
    well: {
        id: 'well', name: 'Well', role: 'farmhand', perDay: 3, makes: [['Fresh Water', 1]], regrowDays: 1
    },
    fishing_pier: {
        id: 'fishing_pier', name: 'Fishing pier', role: 'farmhand', perDay: 2,
        makes: [['River Fish', 1]], seasons: { [Season.Winter]: 0.5 }, regrowDays: 2
    },
    garden_plot: {
        id: 'garden_plot', name: 'Garden plot', role: 'farmhand', perDay: 2,
        makes: [['Wild Greens', 3], ['Herbal Mixes', 2], ['Carrots', 2], ['Onions', 2], ['Cabbage', 1]],
        fine: [['Healing Moss', 2], ['Feverfew', 1]],
        seasons: { [Season.Winter]: 0, [Season.Spring]: 1, [Season.Summer]: 1.25, [Season.Autumn]: 1 }, regrowDays: 3
    }
};

export const PRODUCER_IDS = Object.keys(PRODUCERS) as ProducerId[];

export const isProducerId = (id: string | undefined): id is ProducerId => !!id && id in PRODUCERS;
