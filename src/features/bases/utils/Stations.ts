/**
 * Crafting stations at a base: which stand where, and whether one is near enough to build at.
 *
 * A station is a tile (or two, for the sawmill and the forge) built from a station recipe
 * (`data/TileRecipes.ts`). A tile recipe that names a station is built only within
 * `STATION_REACH` tiles of one, or in the same building as one (`Buildings.ts`), and only at a
 * station of at least the tier its materials need (`stationTierFor`).
 *
 * These are for building tiles only. The Crafting tab never asks for a station.
 *
 * **A master station** (tier 3, a Stronghold's: `MASTER_TIER`) gates nothing. With one of a kind
 * anywhere on the base, every choice built at that kind of station goes `MASTER_SPEED` times as
 * fast (`masterSpeed`), and each adds prestige (`Prestige.ts`).
 */

import { capital, withArticle } from '../../../shared/utils/Words';
import { Position } from '../../room-editor/types/Room';
import { Base } from '../types/Base';
import { MaterialChoice, StationId, isStation, materialChoice, stationTierFor, tileRecipe } from '../data/TileRecipes';
import { layerOf, layersOf, parseKey, tileKey } from './BaseTiles';
import { Building, buildingAt, detectBuildings } from './Buildings';

/** A master station's tier, and the level that builds one: a Stronghold. */
export const MASTER_TIER = 3;
export const MASTER_LEVEL = 5;
/** How much faster work goes at a kind of station the base has a master one of. */
export const MASTER_SPEED = 1.5;

/** Every master station on the base, on every layer. */
export const masterStations = (base: Base): PlacedStation[] =>
    layersOf(base).flatMap(layer => stationsOf(base, layer.depth)).filter(one => one.tier >= MASTER_TIER);

/** What work on a choice is multiplied by: `MASTER_SPEED` where the base has a master station of its kind. */
export const masterSpeed = (base: Base, choice: MaterialChoice): number =>
    choice.station && masterStations(base).some(one => one.id === choice.station) ? MASTER_SPEED : 1;

/** How far, in tiles any way, a builder can be from the station a tile needs. */
export const STATION_REACH = 12;

export interface PlacedStation {
    id: StationId;
    tier: number;
    /** Where it was placed: its first tile. */
    anchor: Position;
    tiles: Position[];
}

/** Every station built on a layer of a base. */
export const stationsOf = (base: Base, depth = 0): PlacedStation[] => {
    const layer = layerOf(base, depth);
    if (!layer) return [];
    const byAnchor = new Map<string, PlacedStation>();
    Object.entries(layer.chunks).forEach(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        Object.entries(chunk.tiles ?? {}).forEach(([at, tile]) => {
            if (tile.state !== 'built' || !tile.recipe) return;
            const recipe = tileRecipe(tile.recipe);
            if (!recipe || !isStation(recipe)) return;
            const local = parseKey(at);
            const position = { x: cx * 16 + local.x, y: cy * 16 + local.y };
            const anchorKey = tile.anchor ?? tileKey(position);
            const found = byAnchor.get(anchorKey);
            if (found) {
                found.tiles.push(position);
                return;
            }
            const choice = tile.variant ? materialChoice(recipe, tile.variant) : undefined;
            byAnchor.set(anchorKey, {
                id: recipe.id as StationId,
                tier: choice?.stationTier ?? 1,
                anchor: parseKey(anchorKey),
                tiles: [position]
            });
        });
    });
    return [...byAnchor.values()];
};

const STATION_NAMES: Record<StationId, string> = {
    workbench: 'a workbench', sawmill: 'a sawmill', forge: 'a forge', kiln: 'a kiln', loom: 'a loom',
    alchemy_table: 'an alchemy table'
};

/**
 * Why a choice cannot be built here for want of its station, or `null` if a station of the right
 * kind and tier stands near enough, or in the same building.
 */
export const stationShortfall = (
    base: Base,
    depth: number,
    position: Position,
    choice: MaterialChoice,
    buildings: Building[] = detectBuildings(base, depth)
): string | null => {
    if (!choice.station) return null;
    const tier = stationTierFor(choice);
    const inside = buildingAt(buildings, position);
    const fits = stationsOf(base, depth)
        .filter(one => one.id === choice.station && one.tier >= tier)
        .some(one => one.tiles.some(at =>
            Math.max(Math.abs(at.x - position.x), Math.abs(at.y - position.y)) <= STATION_REACH
            || (inside !== null && inside.interior.some(tile => tile.x === at.x && tile.y === at.y))));
    if (fits) return null;
    const which = tier > 1 ? `a masterwork ${STATION_NAMES[choice.station].replace(/^an? /, '')}` : STATION_NAMES[choice.station];
    return `${capital(withArticle(choice.name.toLowerCase()))} is built at ${which}, within ${STATION_REACH} tiles or in the same building.`;
};
