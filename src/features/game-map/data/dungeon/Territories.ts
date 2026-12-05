/**
 * Who holds which part of a floor.
 *
 * Step 3 of `docs/Dungeon-Generation-Plan.md`, implementing §6. A town has districts; a dungeon
 * has **territories**, and the difference is ownership — a district is a zoning label, a
 * territory belongs to somebody.
 *
 * This is the plan's largest structural change before the ledger, and it is worth the cost for
 * one reason: it is what makes a region of a map read as *a place somebody lives* rather than as
 * a region of the difficulty curve. Until now `DungeonPart` decided what a room was and
 * `spawnHostiles` decided independently what was in it, which is how a forge full of goblins
 * ended up next door to a barracks full of something unrelated. A territory decides both.
 *
 * ## Why Voronoi over a graph partition
 *
 * The plan asks for contiguous territories. Growing regions over the corridor graph would give
 * that, and it cannot run until the corridors exist — which is after the rooms are placed, which
 * is after the thing the territory is supposed to decide.
 *
 * So the partition is **spatial and comes first**: a handful of centres scattered over the
 * floor, and every point belongs to the nearest one. A Voronoi cell is contiguous by
 * construction, it can be asked about a position that has nothing on it yet, and it is a pure
 * function of the seed — so the room draw, the material pass and the spawn roster can all ask
 * the same question and get the same answer without any of them waiting on the others.
 *
 * ## The ceiling is somebody else's job
 *
 * A resident's roster does not know how deep it is. Nothing here filters by threat: the roster
 * is handed on whole and `Threat.pickByThreat` applies the ceiling *after* the resident has
 * chosen. That ordering is the plan's stated risk and the reason this file does not touch it.
 */

import { Position, CellType } from '../../../room-editor/types/Room';
import { Rng } from '../../../../shared/utils/Rng';
import { EnvironmentVector } from './Environment';
import { Resident, pickResident } from './Residents';
import { ConstructionLevel, asLevel } from '../elements/Materials';

export interface Territory {
    /** Stable within a floor, and used in the labelled rng streams that depend on it. */
    id: number;
    resident: Resident;
    construction: ConstructionLevel;
    /** The point everything nearer to this than to any other centre belongs to. */
    centre: Position;
}

/**
 * Roughly one territory per fourteen hundred cells of floor.
 *
 * A small floor is one creature's lair and should stay that way — carving a nine-room cave into
 * three fiefdoms makes each of them two rooms, which reads as noise rather than as ownership.
 * The largest floors the generator makes come out at four.
 */
export const territoryCount = (width: number, height: number): number =>
    Math.max(1, Math.min(4, Math.round((width * height) / 1400)));

/** How far apart two centres must be, so a territory is never a sliver. */
const SEPARATION = 14;

/**
 * Scatter the centres, then give each one a resident.
 *
 * Rejection sampling with a minimum separation, falling back to an unspaced point after enough
 * failures — a floor that cannot fit four well-separated centres gets four badly-separated ones
 * rather than three, because the count has already been used to decide everything else.
 */
export const territoriesFor = (options: {
    rng: Rng;
    width: number;
    height: number;
    environment: EnvironmentVector;
    depth: number;
}): Territory[] => {
    const { rng, width, height, environment, depth } = options;
    const wanted = territoryCount(width, height);

    const centres: Position[] = [];
    for (let attempt = 0; attempt < wanted * 40 && centres.length < wanted; attempt++) {
        const stream = rng.derive(`centre:${attempt}`);
        const at = {
            x: stream.int(4, Math.max(4, width - 5)),
            y: stream.int(4, Math.max(4, height - 5))
        };

        const crowded = centres.some(other =>
            Math.abs(other.x - at.x) + Math.abs(other.y - at.y) < SEPARATION);

        if (crowded && attempt < wanted * 30) continue;
        centres.push(at);
    }

    return centres.map((centre, id) => {
        /*
         * A stream per territory, so a floor that grows a fourth does not reshuffle the three
         * that were already there. The same discipline the environment vector uses.
         */
        const resident = pickResident(rng.derive(`resident:${id}`), environment, depth);
        return { id, resident, construction: asLevel(resident.construction), centre };
    });
};

/** Whose ground this is. Nearest centre wins, which is what makes a territory contiguous. */
export const territoryAt = (territories: Territory[], at: Position): Territory => {
    let best = territories[0];
    let bestDistance = Infinity;

    territories.forEach(territory => {
        const distance =
            (territory.centre.x - at.x) ** 2 + (territory.centre.y - at.y) ** 2;
        if (distance < bestDistance) {
            bestDistance = distance;
            best = territory;
        }
    });

    return best;
};

/**
 * What a border between two residents looks like (§6.2).
 *
 * Three of the framework's four categories, over two new cell types and one that already
 * existed. Cultural marking — totems, banners, paintings — folds into `warding`, because at one
 * cell it reads as "somebody put a mark here", which is the whole message either way.
 *
 * Whichever of the two neighbours marks more distinctively wins, so a border between goblins and
 * spiders is webbed rather than barricaded: the more specific statement is the more useful one.
 *
 * **Always walkable.** This is a warning, not a wall — the charter's rule against hard gates,
 * and a practical one besides, since a marker that blocked could seal the only route to half a
 * floor after the connectivity pass had already approved it.
 */
export const boundaryMark = (a: Resident, b: Resident): CellType => {
    const biological = new Set(['beasts', 'fungal']);
    const arcane = new Set(['cult', 'undead', 'aberrant']);

    if (biological.has(a.id) || biological.has(b.id)) return 'webbing';
    if (arcane.has(a.id) || arcane.has(b.id)) return 'warding';
    return 'rubble';
};

/** One clause for the floor description, when a floor is shared. */
export const describeTerritories = (territories: Territory[]): string => {
    if (territories.length < 2) return '';

    const names = [...new Set(territories.map(one => one.resident.name.toLowerCase()))];
    if (names.length < 2) return '';

    return `Not all of it is held by the same thing: ${names.slice(0, 3).join(', then ')}.`;
};
