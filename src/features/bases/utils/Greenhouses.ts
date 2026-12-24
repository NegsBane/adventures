/**
 * Greenhouses — the plan's *Greenhouses*.
 *
 * A greenhouse is a building (`Buildings.detectBuildings`: walls and a door round open ground)
 * with glass in its walls (`glass_wall`, or `crystal_wall`) and tilled ground or fields inside.
 * Its fields are fields like any other, tended by the base's Farmhands, under glass: no snow
 * lies on them, and they grow when the land outside does not. What it is made of is its tier
 * (`tierOf`):
 *
 * | Tier | Made of | Growing |
 * | --- | --- | --- |
 * | Cold frame | A timber frame and glass, 3 by 3 at most inside | Out of season, at half pace |
 * | Greenhouse | Stone, brick or iron and glass | All year, at no less than the ordinary pace |
 * | Heated greenhouse | A greenhouse with a brazier inside (no fuel) | All year at full pace; crops of one other biome too |
 * | Conservatory | A greenhouse whose glass is all crystal glass | All year at full pace; crops of any biome |
 *
 * Underground there is no sun: a field there grows only where a placed light reaches it
 * (`Production.fixedLightAt`), under glass or not (`Farming.ts`).
 *
 * Pure.
 */

import { CellType, Position } from '../../room-editor/types/Room';
import { Biome } from '../../world/types/Biome';
import { Base } from '../types/Base';
import { CropDef, cropOfRecipe } from '../data/Crops';
import { Building, detectBuildings, WALL_CELLS } from './Buildings';
import { layerOf, storedTile } from './BaseTiles';
import { KEEP, levelOf } from './Prestige';

export type GreenhouseTier = 'cold_frame' | 'greenhouse' | 'heated' | 'conservatory';

export const GREENHOUSE_NAMES: Record<GreenhouseTier, string> = {
    cold_frame: 'cold frame', greenhouse: 'greenhouse', heated: 'heated greenhouse', conservatory: 'conservatory'
};

/** The most ground a cold frame covers. */
export const COLD_FRAME_MOST = 9;
/** A cold frame's pace out of season, as a share of the day's. */
export const COLD_FRAME_PACE = 0.5;
/** A heated greenhouse's and a conservatory's pace, the year round. */
export const FULL_PACE = 1.25;

const GLASS: CellType[] = ['glass_wall', 'crystal_wall'];
const TIMBER: CellType[] = ['timber_wall'];
const FARMED = new Set(['tilled_soil']);

export interface Greenhouse {
    building: Building;
    tier: GreenhouseTier;
}

const STEPS: Position[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

/** The walls round a building's inside: what stands just outside it, but its doors. */
const wallsOf = (base: Base, depth: number, building: Building): CellType[] => {
    const layer = layerOf(base, depth);
    if (!layer) return [];
    const inside = new Set(building.interior.map(at => `${at.x},${at.y}`));
    const seen = new Set<string>();
    const walls: CellType[] = [];
    building.interior.forEach(at => STEPS.forEach(step => {
        const next = { x: at.x + step.x, y: at.y + step.y };
        const key = `${next.x},${next.y}`;
        if (inside.has(key) || seen.has(key)) return;
        seen.add(key);
        const tile = storedTile(layer, next);
        if (tile?.state === 'built' && WALL_CELLS.includes(tile.built as CellType)) walls.push(tile.built as CellType);
    }));
    return walls;
};

/**
 * What a building is, under glass, if it is a greenhouse at all (see the header). A conservatory
 * wants a Keep (`Prestige.KEEP`): below it, crystal glass is a greenhouse's glass.
 */
export const tierOf = (base: Base, depth: number, building: Building, options: { ungated?: boolean } = {}): GreenhouseTier | null => {
    const layer = layerOf(base, depth);
    if (!layer) return null;
    const walls = wallsOf(base, depth, building);
    const glass = walls.filter(cell => GLASS.includes(cell));
    if (glass.length === 0) return null;
    const tiles = building.interior.map(at => storedTile(layer, at));
    const farmed = tiles.some(tile => tile?.state === 'built' && (FARMED.has(tile.recipe ?? '') || cropOfRecipe(tile.recipe) !== null));
    if (!farmed) return null;
    if (walls.some(cell => TIMBER.includes(cell))) return building.interior.length <= COLD_FRAME_MOST ? 'cold_frame' : null;
    if (glass.every(cell => cell === 'crystal_wall') && (options.ungated || levelOf(base).level >= KEEP)) return 'conservatory';
    if (tiles.some(tile => tile?.state === 'built' && tile.recipe === 'brazier')) return 'heated';
    return 'greenhouse';
};

/** Every greenhouse on a layer of a base. */
export const detectGreenhouses = (base: Base, depth = 0, options: { ungated?: boolean } = {}): Greenhouse[] =>
    detectBuildings(base, depth).flatMap(building => {
        const tier = tierOf(base, depth, building, options);
        return tier ? [{ building, tier }] : [];
    });

/** The greenhouse a tile is inside, if any. */
export const greenhouseAt = (greenhouses: Greenhouse[], at: Position): Greenhouse | null =>
    greenhouses.find(one => one.building.interior.some(tile => tile.x === at.x && tile.y === at.y)) ?? null;

/**
 * Whether a crop may grow on this tile: in its own land, or under glass that lets it.
 * A heated greenhouse takes crops of one other land: every crop from away in it has to share
 * a biome. A conservatory takes any.
 */
export const mayGrow = (options: {
    base: Base; depth: number; position: Position; crop: CropDef; biome: Biome; greenhouse: Greenhouse | null;
}): boolean => {
    const { base, depth, position, crop, biome, greenhouse } = options;
    if (crop.biomes.includes(biome)) return true;
    if (!greenhouse) return false;
    if (greenhouse.tier === 'conservatory') return true;
    if (greenhouse.tier !== 'heated') return false;
    const layer = layerOf(base, depth);
    const others = greenhouse.building.interior
        .filter(at => at.x !== position.x || at.y !== position.y)
        .map(at => cropOfRecipe(layer ? storedTile(layer, at)?.recipe : undefined))
        .filter((one): one is CropDef => one !== null && !one.biomes.includes(biome));
    return crop.biomes.some(land => others.every(other => other.biomes.includes(land)));
};

/** How a crop's day goes under glass of a tier, from what it would be outside. */
export const shelteredRate = (outside: number, tier: GreenhouseTier | null): number => {
    if (!tier) return outside;
    if (tier === 'cold_frame') return outside > 0 ? outside : COLD_FRAME_PACE;
    if (tier === 'greenhouse') return Math.max(outside, 1);
    return FULL_PACE;
};
