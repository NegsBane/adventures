/**
 * Decor — the plan's *Decor & customization*: tiles built like any other that make a base look
 * like the party's own, give comfort to the room they stand in (`utils/Comfort.ts`) and prestige
 * to the base (`utils/Prestige.ts`), and some a small bonus to a role in the same building.
 *
 * | Category | Examples | What it does |
 * | --- | --- | --- |
 * | Banners | The party's banner, a faction's, pennants | Prestige; a faction's banner warms that faction a little (*Trade & factions*) |
 * | Monuments | A statue, a trophy | Prestige; a trophy is set up from a raid won or a guardian's den cleared |
 * | Plants | A flower bed, an ornamental tree, a potted plant | Comfort, outdoors too |
 * | Furnishings | A rug, a tapestry, a candelabrum, a bookshelf | Comfort in a room |
 * | Water | A fountain, an ornamental pond | Comfort and prestige over an area |
 * | Lighting | Lantern strings, a crystal lamp | Comfort, and light (`Light.BURNING`) |
 * | Seasonal | A harvest wreath, midwinter lights | Morale in its season |
 *
 * Decor goes on cleared or built ground only, never blocking anything, and comes down for a full
 * refund (`TileRecipe.decor`). Some is unlocked: by base level, by a faction's standing, or by
 * what the base has won (`decorRefusal`). Traders' decor comes with *Visitors*. Numbers are
 * placeholders.
 */

import { CellType } from '../../room-editor/types/Room';
import { Season } from '../../world/types/Weather';
import { FactionId } from '../../factions/types/Faction';
import { RoleId } from './Roles';

export type DecorCategory = 'banners' | 'monuments' | 'plants' | 'furnishings' | 'water' | 'lighting' | 'seasonal';

export const DECOR_CATEGORY_NAMES: Record<DecorCategory, string> = {
    banners: 'Banners', monuments: 'Monuments', plants: 'Plants', furnishings: 'Furnishings', water: 'Water', lighting: 'Lighting', seasonal: 'Seasonal'
};

export interface DecorDef {
    /** The tile recipe id (`TileRecipes.ts`). */
    id: string;
    name: string;
    category: DecorCategory;
    /** Comfort it gives the room it stands in, or the ground round it outdoors. */
    comfort: number;
    /** Prestige it gives the base. */
    prestige: number;
    /** A small bonus to a role working in the same building, as a share of its score. */
    role?: { id: RoleId; bonus: number };
    /** Morale to every stationed member in its season. */
    season?: Season;
    /** Drawn in the party's colours (`Party.crest`). */
    crest?: boolean;
    /** A faction's: standing with it rises a little, and it wants a standing to be set up. */
    faction?: FactionId;
    /** The base level it wants (`utils/Prestige.ts`). */
    level?: number;
    /** Set up from what the base has won: a raid, or a guardian's den cleared. */
    trophy?: boolean;
    /** Its recipe is bought from a specialist merchant (`utils/Visitors.ts`), once, for the party. */
    fromTrader?: boolean;
}

export const DECOR: DecorDef[] = [
    /* ---- Banners ---- */
    { id: 'party_banner', name: 'Party banner', category: 'banners', comfort: 1, prestige: 3, crest: true },
    { id: 'pennants', name: 'Pennants', category: 'banners', comfort: 1, prestige: 1, crest: true },
    { id: 'crown_banner', name: 'Banner of the Crown', category: 'banners', comfort: 0, prestige: 3, faction: FactionId.Crown },
    { id: 'covenant_banner', name: 'Banner of the Covenant', category: 'banners', comfort: 0, prestige: 3, faction: FactionId.Covenant },
    { id: 'consortium_banner', name: 'Banner of the Consortium', category: 'banners', comfort: 0, prestige: 3, faction: FactionId.Consortium },
    { id: 'freeholders_banner', name: 'Banner of the Freeholders', category: 'banners', comfort: 0, prestige: 3, faction: FactionId.Freeholders },
    /* ---- Monuments ---- */
    { id: 'hero_statue', name: 'Hero statue', category: 'monuments', comfort: 1, prestige: 6, level: 3 },
    { id: 'trophy', name: 'Trophy', category: 'monuments', comfort: 1, prestige: 8, trophy: true },
    /* ---- Plants ---- */
    { id: 'flower_bed', name: 'Flower bed', category: 'plants', comfort: 2, prestige: 1 },
    { id: 'ornamental_tree', name: 'Ornamental tree', category: 'plants', comfort: 2, prestige: 2 },
    { id: 'potted_plant', name: 'Potted plant', category: 'plants', comfort: 1, prestige: 0 },
    /* ---- Furnishings ---- */
    { id: 'rug', name: 'Rug', category: 'furnishings', comfort: 2, prestige: 1 },
    { id: 'tapestry', name: 'Tapestry', category: 'furnishings', comfort: 2, prestige: 2, crest: true, fromTrader: true },
    { id: 'candelabrum', name: 'Candelabrum', category: 'furnishings', comfort: 2, prestige: 1, fromTrader: true },
    { id: 'bookshelf', name: 'Bookshelf', category: 'furnishings', comfort: 2, prestige: 1, role: { id: 'quartermaster', bonus: 0.1 } },
    { id: 'weapon_rack', name: 'Weapon rack', category: 'furnishings', comfort: 1, prestige: 1, role: { id: 'militia', bonus: 0.1 } },
    { id: 'spice_shelf', name: 'Spice shelf', category: 'furnishings', comfort: 1, prestige: 1, role: { id: 'cook', bonus: 0.1 } },
    { id: 'guild_sign', name: 'Guild sign', category: 'furnishings', comfort: 1, prestige: 1, role: { id: 'artisan', bonus: 0.1 } },
    /* ---- Water ---- */
    { id: 'fountain', name: 'Fountain', category: 'water', comfort: 3, prestige: 5, level: 2 },
    { id: 'ornamental_pond', name: 'Ornamental pond', category: 'water', comfort: 2, prestige: 3 },
    /* ---- Lighting ---- */
    { id: 'lantern_string', name: 'Lantern string', category: 'lighting', comfort: 2, prestige: 1, fromTrader: true },
    { id: 'crystal_lamp', name: 'Crystal lamp', category: 'lighting', comfort: 3, prestige: 3, level: 3 },
    /* ---- Seasonal ---- */
    { id: 'harvest_wreath', name: 'Harvest wreath', category: 'seasonal', comfort: 1, prestige: 1, season: Season.Autumn },
    { id: 'midwinter_lights', name: 'Midwinter lights', category: 'seasonal', comfort: 1, prestige: 1, season: Season.Winter },
    { id: 'spring_garland', name: 'Spring garland', category: 'seasonal', comfort: 1, prestige: 1, season: Season.Spring },
    { id: 'summer_bunting', name: 'Summer bunting', category: 'seasonal', comfort: 1, prestige: 1, season: Season.Summer }
];

const BY_ID = new Map(DECOR.map(one => [one.id, one]));

export const decorDef = (recipe: string | undefined): DecorDef | undefined => (recipe ? BY_ID.get(recipe) : undefined);

/** How each decor tile is drawn (`room-editor/types/Room.ts`, `terrain/Decor.ts`). */
export const DECOR_CELLS: Record<string, CellType> = {
    party_banner: 'banner', pennants: 'pennants',
    crown_banner: 'banner', covenant_banner: 'banner', consortium_banner: 'banner', freeholders_banner: 'banner',
    hero_statue: 'statue', trophy: 'trophy',
    flower_bed: 'flowers', ornamental_tree: 'ornamental_tree', potted_plant: 'potted_plant',
    rug: 'rug', tapestry: 'tapestry', candelabrum: 'candelabrum', bookshelf: 'bookshelf',
    weapon_rack: 'weapon_rack', spice_shelf: 'spice_shelf', guild_sign: 'guild_sign',
    fountain: 'fountain', ornamental_pond: 'ornamental_pond',
    lantern_string: 'lantern_string', crystal_lamp: 'crystal_lamp',
    harvest_wreath: 'wreath', midwinter_lights: 'midwinter_lights', spring_garland: 'garland', summer_bunting: 'bunting'
};

/** The standing with a faction its banner wants: not a stranger's. */
export const BANNER_STANDING = 1;
/** What a faction's banner does for the standing with it, once, when it is set up. */
export const BANNER_WARMTH = 1;
