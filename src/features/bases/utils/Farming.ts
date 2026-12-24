/**
 * Farming — the plan's *Farming & animals*, its crops.
 *
 * ## Tilling and sowing
 *
 * Cleared ground is tilled with a hoe (the *Tilled soil* recipe, `tool: 'hoe'`), and a field
 * of a crop is sown over the tilled soil from one of its seeds (`TileRecipes.ts`). A crop is
 * sown only in its biomes (`sowingRefusal`).
 *
 * ## Growing
 *
 * A field grows a day at a time (`growField`), by its crop's rate for the season
 * (`Crops.seasonGrowth`): nothing out of its seasons, nothing under winter's snow, and faster
 * with water near (`WATERED_GROWTH`, `isWatered`: a well, an irrigation channel, a river,
 * open water or a pond within `WATER_REACH`). Water helps; it is never needed. Its growth is
 * kept on the field (`ProducerState.growth`): the crop record.
 *
 * ## The harvest
 *
 * When it has grown its days it is ripe. Its Farmhands bring the harvest in, more with
 * stronger hands and a road to the store (`Haulage.ts`); the field is sown again from its own
 * seed and grows on. With nobody working it, the harvest waits in the field for the party to
 * gather by hand (`Production.gatherAt`), and the field grows no more until it is.
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { Biome, BIOMES } from '../../world/types/Biome';
import { Season, seasonForDay } from '../../world/types/Weather';
import { Base } from '../types/Base';
import { CropDef, seasonGrowth, snowsIn } from '../data/Crops';
import { tileRecipe } from '../data/TileRecipes';
import { cropOfRecipe } from '../data/Crops';
import { generatedTileAt } from '../data/BaseMap';
import { isCleared, layerOf, storedTile } from './BaseTiles';
import { landAt } from './Overland';
import { GREENHOUSE_NAMES, GreenhouseTier, detectGreenhouses, greenhouseAt, mayGrow, shelteredRate } from './Greenhouses';

/** Growth with water near, as a share of the day's. */
export const WATERED_GROWTH = 1.25;
/** How far water reaches a field, in tiles every way. */
export const WATER_REACH = 3;

/** The biome a tile of a base is: the land it lies in on the surface, the base's own below. */
export const biomeAt = (base: Base, depth: number, position: Position): Biome =>
    depth === 0 ? landAt(base, position).biome : base.biome;

/**
 * Why a field of a crop cannot be sown here, or `null`: in the crop's biomes, or under glass that
 * takes a crop from away (`Greenhouses.mayGrow`): a heated greenhouse one other land's, a
 * conservatory any.
 */
export const sowingRefusal = (base: Base, depth: number, position: Position, recipe: string): string | null => {
    const crop = cropOfRecipe(recipe);
    if (!crop) return null;
    const biome = biomeAt(base, depth, position);
    if (crop.biomes.includes(biome)) return null;
    const greenhouse = greenhouseAt(detectGreenhouses(base, depth), position);
    if (mayGrow({ base, depth, position, crop, biome, greenhouse })) return null;
    const names = crop.biomes.map(one => BIOMES[one].name.toLowerCase());
    const listed = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    if (greenhouse?.tier === 'heated') {
        return `${crop.name} grows only in ${listed}: a heated greenhouse takes the crops of one other land, and this one's are another's.`;
    }
    return `${crop.name} grows only in ${listed}, not ${BIOMES[biome].name.toLowerCase()}${greenhouse ? `: not even in a ${GREENHOUSE_NAMES[greenhouse.tier]}` : ''}.`;
};

const WATERING_BUILT = new Set(['well', 'irrigation_channel']);

/** Whether water lies near a field: a well, an irrigation channel, or water never cleared. */
export const isWatered = (base: Base, depth: number, position: Position): boolean => {
    const layer = layerOf(base, depth);
    if (!layer) return false;
    for (let dy = -WATER_REACH; dy <= WATER_REACH; dy++) {
        for (let dx = -WATER_REACH; dx <= WATER_REACH; dx++) {
            if (dx === 0 && dy === 0) continue;
            const at = { x: position.x + dx, y: position.y + dy };
            const stored = storedTile(layer, at);
            if (stored?.state === 'built' && WATERING_BUILT.has(stored.recipe ?? '')) return true;
            if (!isCleared(layer, at) && generatedTileAt(base, depth, at).cell === 'water') return true;
        }
    }
    return false;
};

export interface FieldGrowth {
    /** Days grown toward ripe, carried on. */
    growth: number;
    /** Harvests ripened over the days. */
    harvests: number;
    /** What it is doing at the end, for the overview. */
    note: string;
}

/**
 * A field over the days from `from` (for `days`): what it grew, and how many harvests ripened.
 * `waiting` is a harvest already ripe in the field with nobody to bring it in: it grows no more.
 */
export const growField = (options: {
    crop: CropDef; biome: Biome; watered: boolean; growth: number; from: number; days: number; waiting: boolean; worked: boolean;
    /** Under glass, of a tier (`Greenhouses.ts`): no snow, and growing out of season. */
    shelter?: GreenhouseTier | null;
    /** Underground with no placed light to reach it: nothing grows. */
    dark?: boolean;
    /** A crop from another land with no glass to let it (`Greenhouses.mayGrow`): nothing grows. */
    away?: boolean;
}): FieldGrowth => {
    const { crop, biome, watered, from, days, worked, shelter = null, dark = false, away = false } = options;
    if (dark || away) {
        return {
            growth: options.growth, harvests: 0,
            note: dark ? 'Too dark to grow: put a light within reach of it.' : 'Out of its own land: it grows only under the glass that let it be sown.'
        };
    }
    let growth = options.growth;
    let harvests = 0;
    let waiting = options.waiting;
    let lastRate = 0;
    for (let day = from; day < from + days; day++) {
        if (waiting) break;
        lastRate = shelteredRate(seasonGrowth(crop, seasonForDay(day), biome), shelter) * (watered ? WATERED_GROWTH : 1);
        growth += lastRate;
        if (growth >= crop.growDays) {
            growth -= crop.growDays;
            harvests += 1;
            /* With nobody to bring it in, the harvest waits in the field, and it grows no more. */
            if (!worked) {
                waiting = true;
                growth = 0;
            }
        }
    }
    const season = seasonForDay(from + days - 1);
    const note = waiting
        ? 'Ripe, and waiting to be gathered: nobody works it.'
        : lastRate <= 0
            ? (season === Season.Winter && snowsIn(biome) && crop.seasons[Season.Winter] === undefined
                ? 'Snow lies on it: fallow until spring.'
                : 'Out of season: it waits.')
            : `Growing: ${Math.floor(growth)} of ${crop.growDays} days${watered ? ', watered' : ''}${shelter ? `, in a ${GREENHOUSE_NAMES[shelter]}` : ''}.`;
    return { growth, harvests, note };
};

/** Whether a stored tile is a field, and of what. */
export const fieldCrop = (base: Base, depth: number, position: Position): CropDef | null => {
    const layer = layerOf(base, depth);
    const tile = layer ? storedTile(layer, position) : undefined;
    return tile?.state === 'built' && tileRecipe(tile.recipe ?? '') ? cropOfRecipe(tile.recipe) : null;
};
