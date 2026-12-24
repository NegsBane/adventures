/**
 * How dangerous the world is, by where you are standing.
 *
 * A party that walks out of its home valley should meet worse things than one that stays in
 * it. Difficulty came from local terrain alone before this — a dungeon's level was a
 * function of the elevation under it — so a lethal ruin could sit two tiles from the spawn
 * and a trivial one a continent away. Distance is the honest signal: going further is the
 * decision the player makes, so distance is what should cost.
 *
 * ## Measured from the origin, not from the party
 *
 * Measuring from the party would mean danger travelled with them and nowhere was ever safe
 * to come home to. Measured from the origin, the world has a shape: a mild heartland, and
 * frontier the further out you push.
 *
 * The reference point is (0, 0) rather than `world.origin`. A world's spawn tile is found by
 * spiralling outward from (0, 0) (`findSpawnTile`), so it always lands close by — and using
 * a constant keeps this a pure function of position, callable from chunk generation without
 * having to resolve a spawn tile for every chunk.
 *
 * ## Charter constraints
 *
 * - **Scales content, never gates.** Danger raises the level of what is generated. It never
 *   locks a region, and nothing checks the party's level before letting them walk in.
 * - **Legible.** The rule is "further out is harder", which a player learns by walking
 *   rather than by reading.
 */

import { Position } from '../../room-editor/types/Room';

/** Tiles of travel that add one step of danger. */
export const TILES_PER_DANGER_STEP = 96;

/** Nothing gets arbitrarily hard; past this the frontier is uniformly lethal. */
export const MAX_DANGER = 10;

/**
 * Danger level at a position, from 1 near the origin upward.
 *
 * Chebyshev distance, matching how the party actually travels — diagonal steps cover ground
 * as fast as straight ones, so danger should rise at the same rate in every direction
 * rather than forming a diamond.
 */
export const dangerAt = (position: Position): number => {
    const distance = Math.max(Math.abs(position.x), Math.abs(position.y));
    return Math.min(MAX_DANGER, 1 + Math.floor(distance / TILES_PER_DANGER_STEP));
};

/**
 * Difficulty for something generated at a position, blending distance with a local factor.
 *
 * The local part keeps two neighbouring places from being identical — a ruin high in the
 * mountains is worse than one in the meadow below it — while distance sets the band they
 * both sit in.
 *
 * **The local part moves a place at most one band** (`LOCAL_SWING`). It was unbounded, and the
 * one caller passes elevation × 3: a mountain dungeon thirteen tiles from the starting town
 * came out at 4, *"Grave"*, three bands above everything around it, while dungeons of 2 stood
 * fifty tiles further out. The charter's rule is "further out is harder", learnt by walking;
 * a local factor wider than a band breaks it where it matters most, at home.
 */
export const LOCAL_SWING = 1;

export const difficultyAt = (position: Position, localFactor = 0): number => {
    const local = Math.max(-LOCAL_SWING, Math.min(LOCAL_SWING, Math.round(localFactor)));
    return Math.max(1, dangerAt(position) + local);
};

/**
 * How likely a travel check is to actually become a fight.
 *
 * Crossing the travel threshold used to *be* the encounter, which made an ambush a
 * metronome: the party met something every dozen tiles of grassland and every third or
 * fourth step through mountains in bad weather, because slow terrain filled the meter
 * faster. Travel stopped being travel and became a corridor of fights.
 *
 * Separating "enough ground has been covered to roll" from "and the roll came up" fixes
 * that in the right place. It also gives distance a second job: the heartland is quiet and
 * the frontier is not, which is the same lesson `dangerAt` already teaches, felt rather
 * than read.
 *
 * Never 0 — a region with no risk at all would make the safe route the only route — and
 * never 1, so no stretch of ground is a guaranteed fight.
 */
export const MIN_ENCOUNTER_CHANCE = 0.3;
export const MAX_ENCOUNTER_CHANCE = 0.75;

/**
 * The lowest a mount can push it, however good the horses are.
 *
 * The note above forbids a chance of nought because *a region with no risk at all would make
 * the safe route the only route*, and buying a horse must not create that region by the back
 * door. A tenth is quiet — a party on horseback crosses the heartland almost unbothered —
 * and it is not silence.
 */
export const RIDDEN_FLOOR = 0.1;

/**
 * @param avoids How much of it the party rides past — see `Conveyance.avoidanceFor`.
 *
 * A mount's benefit lands **here** rather than on the travel clock, and that is the point
 * rather than an implementation detail. `pace` already halves the days a journey costs and
 * deliberately skips no tiles, so before this a horse bought the calendar and nothing else:
 * the encounter check runs on ground crossed, and the mounted party crossed exactly as much
 * ground and met exactly as many things. What a player expects from a horse is to see it
 * coming and be gone — which is a question about whether a check *becomes* a fight.
 */
/**
 * How much of the road's risk a night in camp carries.
 *
 * A fifth, expressed against the travelling curve rather than as its own pair of numbers,
 * so the one thing that must stay true stays true for free: **the frontier is worse than the
 * heartland wherever you are**, walking or stopped. Two independent tables would be two
 * places to tune the same fact, and they would eventually disagree about which way it ran.
 *
 * Small on purpose. Camping is the charter-safe recovery — free, always available, no bed
 * required — and a night that regularly ended in a fight would make it a worse inn rather
 * than a different one. It is a risk you accept, not a toll you pay.
 */
export const CAMP_SHARE = 0.2;

/**
 * The odds a night in the open is interrupted.
 *
 * Deliberately takes no `avoids`: a mount carries you *past* trouble and there is no past
 * when the party has stopped and lit a fire. Horses do not stand watch.
 */
export const campChance = (danger: number): number =>
    encounterChance(danger) * CAMP_SHARE;

export const encounterChance = (danger: number, avoids = 0): number => {
    const level = Math.max(1, Math.min(MAX_DANGER, danger));
    const span = (level - 1) / (MAX_DANGER - 1);
    const afoot = MIN_ENCOUNTER_CHANCE + span * (MAX_ENCOUNTER_CHANCE - MIN_ENCOUNTER_CHANCE);

    const ridden = afoot * (1 - Math.max(0, Math.min(1, avoids)));
    return Math.max(RIDDEN_FLOOR, ridden);
};

/**
 * Plain-language label, so the overworld can warn without a number.
 *
 * The charter asks that a decision never be made blind: "you are a long way from anywhere
 * friendly" is the sort of thing a player should be able to read off the screen.
 */
export const describeDanger = (level: number): string => {
    if (level <= 1) return 'settled country';
    if (level <= 3) return 'the borderlands';
    if (level <= 6) return 'wild country';
    return 'the far frontier';
};
