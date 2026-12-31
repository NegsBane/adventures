/**
 * How dangerous a base's ground is, by where in the base you are.
 *
 * ## Where it starts
 *
 * At the overland's danger on the base's founding tile (`world/utils/Danger.dangerAt`), so a
 * frontier base is harder than a heartland one from its first den. Worked out from the base's
 * position, so it needs no saving — the same as the overland's own.
 *
 * ## How it rises
 *
 * With two things, the same way the overland's does with distance: how far out from the
 * origin chunk the ground is, and how deep the layer is. Far chunks and deep layers hold
 * tougher dens. Never past the overland's ceiling, `MAX_DANGER`, and never below the start.
 *
 * The numbers are placeholders for balancing. Dens read it (`data/Dens.ts`): how likely one is,
 * which kind, and how strong what lives in it is. Raids will read it in Phase 3.
 */

import { Position } from '../../room-editor/types/Room';
import { dangerAt, MAX_DANGER } from '../../world/utils/Danger';
import { monsterLevelAt, startOf } from '../../world/utils/MonsterLevels';
import { Base } from '../types/Base';
import { chunkOf } from './BaseTiles';

/** Chunks out from the origin chunk, eight ways, that add one step of danger. */
export const CHUNKS_PER_DANGER_STEP = 2;

/** Steps of danger each layer down adds. */
export const DANGER_PER_LAYER = 2;

/** A base's starting danger: the overland's, at its founding tile. */
export const baseStartingDanger = (base: Pick<Base, 'position'>): number =>
    Math.max(1, dangerAt(base.position));

/**
 * The level of the monsters on the land a base stands on (`world/utils/MonsterLevels.ts`): what comes for it is of
 * that level. Where the dens of a base are goes by `baseStartingDanger`, and stays as it was found.
 */
export const landLevelOver = (base: Pick<Base, 'position' | 'worldSeed'>): number =>
    base.worldSeed === undefined ? baseStartingDanger(base) : monsterLevelAt(base.position, startOf(base.worldSeed));

/** How many levels what lives there is above the danger its den was placed by. */
export const fartherOut = (base: Pick<Base, 'position' | 'worldSeed'>): number =>
    Math.max(0, landLevelOver(base) - baseStartingDanger(base));

/** The highest level whose finds are all in the catalogue: past it, bonuses are made up as they are found (`Tiers.withPlus`). */
export const LISTED_LOOT = 10;

/** How many chunks out from the origin chunk a tile is, eight ways. */
export const chunksFromOrigin = (position: Position): number => {
    const { cx, cy } = chunkOf(position);
    return Math.max(Math.abs(cx), Math.abs(cy));
};

/** The danger at one tile of one layer of a base. */
export const baseDangerAt = (base: Pick<Base, 'position'>, depth: number, position: Position): number =>
    Math.min(MAX_DANGER,
        baseStartingDanger(base)
        + Math.floor(chunksFromOrigin(position) / CHUNKS_PER_DANGER_STEP)
        + Math.max(0, depth) * DANGER_PER_LAYER);
