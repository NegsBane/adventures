/**
 * River towns — the base plan's *Overland rivers, roads & river towns*.
 *
 * A settlement **on** a river (its own tile carries one) or **beside** it (one of the eight
 * round it does) is a river town (`riversideOf`). Its `river` trait comes from the real river,
 * and its `road` trait from the real roads (`waterwayTraits`), where they were read off its
 * biome before. A river town keeps a boatwright as a coastal town does
 * (`CityGeneration.keepsBoatwright`), and its high `river` trait draws the town parts that
 * favour a river: the River Dock, the Bridge, the Fulling Mill.
 *
 * ## Existing worlds keep their towns
 *
 * A town's map is rebuilt from its traits, so changing them in a world already played would
 * rebuild its towns differently. Only a world made since (`World.waterways`) has river towns
 * and traits from real rivers and roads (`withWaterways`); an older one is left exactly as it
 * was. No location moves in either: rivers and roads change no terrain.
 */

import { Position } from '../../room-editor/types/Room';
import { World, WorldLocation } from '../types/World';
import { SettlementTraits } from './SettlementTraits';
import { riverAt } from './Rivers';
import { roadAt } from './Roads';

/** The `World.waterways` a world made with river towns carries. */
export const WATERWAYS_VERSION = 1;

/** On a river, beside one, or neither. */
export type Riverside = 'on' | 'beside';

const along = (position: Position, worldSeed: number, at: (where: Position, seed: number) => number): Riverside | undefined => {
    if (at(position, worldSeed)) return 'on';
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if ((dx !== 0 || dy !== 0) && at({ x: position.x + dx, y: position.y + dy }, worldSeed)) return 'beside';
        }
    }
    return undefined;
};

/** Whether a place stands on a river, beside one, or neither. */
export const riversideOf = (position: Position, worldSeed: number): Riverside | undefined => along(position, worldSeed, riverAt);

/** Whether a place stands on a road, beside one, or neither. */
export const roadsideOf = (position: Position, worldSeed: number): Riverside | undefined => along(position, worldSeed, roadAt);

/** The trait a real river or road gives: on it 5, beside it 4; without one, a track or a stream at most. */
const fromReal = (side: Riverside | undefined, before: number): number =>
    side === 'on' ? 5 : side === 'beside' ? 4 : Math.min(before, 1);

/** A settlement's traits with `river` and `road` taken from the real rivers and roads. */
export const waterwayTraits = (traits: SettlementTraits, river: Riverside | undefined, road: Riverside | undefined): SettlementTraits =>
    ({ ...traits, river: fromReal(river, traits.river), road: fromReal(road, traits.road) });

/**
 * A settlement as a world with river towns has it: whether it is a river town, and its traits
 * from the real rivers and roads. Anything else, or any older world, as it was.
 */
export const withWaterways = <T extends WorldLocation>(location: T, world: Pick<World, 'seed' | 'waterways'>): T => {
    if ((world.waterways ?? 0) < WATERWAYS_VERSION || location.kind !== 'city' || !location.traits) return location;
    const river = riversideOf(location.position, world.seed);
    const road = roadsideOf(location.position, world.seed);
    return { ...location, traits: waterwayTraits(location.traits, river, road), ...(river ? { river } : {}) };
};
