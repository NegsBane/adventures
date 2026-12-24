/**
 * A base, as the overland sees it: a location of kind `base`.
 *
 * Towns and dungeons come from the seed; a base comes from the party's own record. Showing it
 * as a `WorldLocation` is what lets everything the overland already does with a place — the
 * marker, its label, the Enter button, the interact key, the minimap and fast travel — work
 * for a base without a second path through each of them.
 *
 * Worked out from the record whenever it is asked for, never stored, so the record stays the
 * one source of truth.
 */

import { Position } from '../../room-editor/types/Room';
import { BaseJoins, WorldLocation } from '../../world/types/World';
import { ViewportBounds } from '../../world/utils/ChunkManager';
import { baseStartingDanger } from './BaseDanger';
import { BIOMES } from '../../world/types/Biome';
import { Base } from '../types/Base';
import { covers, tilesOf } from './Overland';

/** Whether a location is one of the party's bases rather than a seeded place. */
export const isBaseLocation = (location: { kind: string } | null | undefined): boolean =>
    location?.kind === 'base';

/** How built up a base's marker is drawn, by how many overland tiles it covers: 1 to 4. */
export const markerStage = (base: Base): number => {
    const tiles = tilesOf(base).length;
    if (tiles >= 9) return 4;
    if (tiles >= 4) return 3;
    if (tiles >= 2) return 2;
    return 1;
};

/** Which of the eight tiles round one of a base's tiles are the base's too, so its marker meets theirs. */
export const baseJoinsAt = (base: Base, at: Position): BaseJoins => {
    const own = (dx: number, dy: number) => covers(base, { x: at.x + dx, y: at.y + dy });
    return {
        n: own(0, -1), e: own(1, 0), s: own(0, 1), w: own(-1, 0),
        ne: own(1, -1), se: own(1, 1), sw: own(-1, 1), nw: own(-1, -1)
    };
};

/**
 * The base as a location, on one of its tiles — its founding tile unless another is asked for.
 *
 * Its difficulty is the overland's danger at its founding tile, which is where a base's starting
 * danger comes from (see the plan's *Danger*). It is always discovered: the party made it.
 */
export const baseLocation = (base: Base, at: Position = base.position): WorldLocation => ({
    id: base.id,
    name: base.name,
    kind: 'base',
    position: { x: at.x, y: at.y },
    seed: base.seed,
    difficulty: baseStartingDanger(base),
    discovered: true,
    biome: base.biome,
    description: `Your own ground in the ${BIOMES[base.biome].name.toLowerCase()}.`,
    baseTile: { keep: at.x === base.position.x && at.y === base.position.y, stage: markerStage(base), joins: baseJoinsAt(base, at) }
});

/** The base covering this tile — its founding tile or one it has absorbed — if any. */
export const baseLocationAt = (bases: Base[], position: Position): WorldLocation | null => {
    const base = bases.find(one => covers(one, position));
    return base ? baseLocation(base, position) : null;
};

/** Every tile of every base in the bounds, as locations. */
export const baseLocationsIn = (bases: Base[], bounds: ViewportBounds): WorldLocation[] =>
    bases.flatMap(base => tilesOf(base)
        .filter(at => at.x >= bounds.minX && at.x <= bounds.maxX && at.y >= bounds.minY && at.y <= bounds.maxY)
        .map(at => baseLocation(base, at)));
