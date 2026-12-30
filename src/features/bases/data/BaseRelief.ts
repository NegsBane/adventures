/**
 * How high a base's ground lies before anybody touches it, from the base's seed alone.
 *
 * Gentle land: it rolls, a level up or down over a few tiles (half a meter each,
 * `game-map/utils/Relief.ts`), so that one walks over nearly all of it. Here and there it breaks off
 * in a bank of rock two levels high, which one goes around, or climbs by stairs (the *Stairs*
 * recipe). The ground of the camp is level, and what is cleared from the first day around it nearly
 * so: a new base has room to build at once.
 *
 * Pure and endless, like the rest of a base's ground (`BaseMap.ts`).
 */

import { Biome } from '../../world/types/Biome';
import { fractalNoise2D } from '../../world/utils/WorldNoise';
import { deriveSeed } from '../../../shared/utils/Rng';
import { startingLayout } from '../utils/BaseTiles';
import { Position } from '../../room-editor/types/Room';

/** The `Base.relief` a base founded now carries. One without it was founded on level ground, and stays so. */
export const BASE_RELIEF = 1;

/** How much the land rises and falls, in levels either way, and how much of it is banks of rock. */
const LAND: Record<Biome, { roll: number; banks: number }> = {
    [Biome.Ocean]: { roll: 1, banks: 0 },
    [Biome.Coast]: { roll: 2, banks: 0.04 },
    [Biome.Grassland]: { roll: 3.5, banks: 0.1 },
    [Biome.Forest]: { roll: 4, banks: 0.14 },
    [Biome.Hills]: { roll: 6, banks: 0.26 },
    [Biome.Mountains]: { roll: 7, banks: 0.34 },
    [Biome.Desert]: { roll: 4, banks: 0.08 },
    [Biome.Swamp]: { roll: 1.5, banks: 0 },
    [Biome.Tundra]: { roll: 4, banks: 0.12 }
};

/** The highest ledge the land has by itself. Two levels are a meter: whoever has no stairs yet can still jump up. */
export const HIGHEST_LEDGE = 2;
/** How high a bank of rock is. */
const BANK = HIGHEST_LEDGE;
/** From the campfire: this far the ground is level, and this far it only begins to rise. */
const LEVEL_WITHIN = 5;
const GENTLE_WITHIN = 15;

/** Noise from -1 to 1. Fractal noise keeps to the middle of its range, so it is stretched. */
const waves = (at: Position, seed: number, scale: number): number =>
    Math.max(-1, Math.min(1, (fractalNoise2D(at.x, at.y, seed, { octaves: 2, scale }) - 0.5) * 3));

/**
 * The level of one tile. `toWater`: how many steps off the nearest open water is, as far as anybody
 * looked: along a shore and a river the ground comes down to it.
 */
export const wildLevel = (options: { seed: number; biome: Biome; at: Position; toWater: number }): number => {
    const { seed, biome, at, toWater } = options;
    const { roll, banks } = LAND[biome] ?? LAND[Biome.Grassland];
    const fire = startingLayout().campfire;
    const off = Math.hypot(at.x - fire.x, at.y - fire.y);
    if (off <= LEVEL_WITHIN || toWater === 0) return 0;

    /* (Less near the camp, so that it lies in a hollow or on a flat hill, and not on a slope.) */
    const near = Math.min(1, (off - LEVEL_WITHIN) / (GENTLE_WITHIN - LEVEL_WITHIN));
    const middle = waves(fire, deriveSeed(seed, 'relief:roll'), 22);
    const rolls = (waves(at, deriveSeed(seed, 'relief:roll'), 22) - middle * (1 - near)) * roll * (0.25 + 0.75 * near);
    const bank = off > GENTLE_WITHIN - 3 && fractalNoise2D(at.x, at.y, deriveSeed(seed, 'relief:banks'), { octaves: 2, scale: 13 }) > 0.72 - banks ? BANK : 0;
    const level = Math.round(Math.max(-(off - LEVEL_WITHIN), Math.min(off - LEVEL_WITHIN, rolls))) + bank;
    /* Down to the water, a level a step. */
    return toWater < Infinity ? Math.max(1 - toWater, Math.min(toWater - 1, level)) : level;
};
