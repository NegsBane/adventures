/**
 * How big a dungeon is, and how far down it goes.
 *
 * Step 5 of `docs/Dungeon-Generation-Plan.md`, implementing §2. The mirror of `TownSizes.ts`,
 * and deliberately built the same way — a log-normal draw, a tier table that is a *naming
 * device* with no content attached, and an extent derived from the count rather than chosen
 * beside it.
 *
 * ## Room count is a result
 *
 * §2.1: what is drawn is how long a place has been occupied, and its size is whatever the ledger
 * leaves. In practice both are drawn — the rooms from §2.2's curve, the eras from age — and the
 * ledger fills the rooms it is given. The distinction that matters is the one the framework
 * insists on: **there is no per-tier room list.** A tier is a word for a number, and twenty
 * natural caves and *five caves, five tunnels, four chambers, two shrines, two crypts, a river
 * and a fortress* are both tier 4.
 *
 * ## Depth is derived, not drawn
 *
 * `depth = ceil(rooms / roomsPerFloor)`, and `roomsPerFloor` comes from the origin: a mine shaft
 * or a fissure is narrow and deep, an underground city or a sewer is broad and shallow. That is
 * what makes a hundred-floor shaft require a thousand rooms **and** the narrowest profile — a
 * coincidence of both tails, and the reason the world should have one of them rather than a
 * dozen.
 *
 * ## The clamp, and why it is on floors rather than on scale
 *
 * Step 6 lifts the depth ceiling to a hundred. Until then a dungeon may be *drawn* at nine
 * hundred rooms and twenty floors and only the first few are generated — exactly as the town
 * plan clamped rendered extent rather than the population draw. Clamping the draw instead would
 * make lifting the ceiling change the distribution, and every dungeon in every existing world
 * would become a different dungeon.
 */

import { Rng } from '../../../../shared/utils/Rng';
import { Origin } from './Origin';
import { EnvironmentVector, AVERAGE_ENVIRONMENT } from './Environment';

/** §2.1's table. A word for a number, and nothing else hangs off it. */
export interface DungeonTier {
    id: string;
    name: string;
    /** The smallest room count that earns this name. */
    from: number;
}

export const DUNGEON_TIERS: DungeonTier[] = [
    { id: 'lair', name: 'Lair', from: 1 },
    { id: 'den', name: 'Small den', from: 2 },
    { id: 'caves', name: 'Cave complex', from: 5 },
    { id: 'small', name: 'Small dungeon', from: 10 },
    { id: 'complex', name: 'Complex dungeon', from: 20 },
    { id: 'large', name: 'Large dungeon', from: 40 },
    { id: 'major', name: 'Major dungeon', from: 80 },
    { id: 'vast', name: 'Vast dungeon', from: 150 },
    { id: 'underworld', name: 'Underworld', from: 300 }
];

export const tierFor = (rooms: number): DungeonTier =>
    [...DUNGEON_TIERS].reverse().find(tier => rooms >= tier.from) ?? DUNGEON_TIERS[0];

/* ---- The draw ------------------------------------------------------------ */

export const MAX_ROOMS = 1_000;

/**
 * §2.2, verbatim: `log10(rooms) ~ Normal(1.45, 0.62)`.
 *
 * Which puts the median near thirty, a thousand-room underworld at roughly one in a hundred and
 * fifty, and a single-room lair at about one in a hundred. Both ends are outliers, and both ends
 * exist — that is the whole point of drawing rather than picking from a table.
 */
const LOG_MEAN = 1.45;
const LOG_SPREAD = 0.62;

/**
 * How much the far country deepens a place. The inverse of the town rule.
 *
 * Settlements get *smaller* on the frontier because a city needs a hinterland and roads. The
 * deep places get *bigger*, because nobody dug a hundred floors under the starting town and
 * lived to tell the next village about it.
 */
const REMOTENESS_PUSH = 0.045;

/** One normal draw, by Box–Muller. The same one `TownSizes` uses. */
const normal = (rng: Rng): number =>
    Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());

export const pickRooms = (rng: Rng, difficulty = 1): number => {
    const remoteness = Math.max(0, Math.min(1, (difficulty - 1) / 14));
    const mean = LOG_MEAN + remoteness * REMOTENESS_PUSH * 10;

    const drawn = Math.round(10 ** (mean + normal(rng) * LOG_SPREAD));
    return Math.max(1, Math.min(MAX_ROOMS, drawn));
};

/* ---- Depth --------------------------------------------------------------- */

export const MIN_ROOMS_PER_FLOOR = 8;
export const MAX_ROOMS_PER_FLOOR = 50;

/**
 * How wide a floor of this place is.
 *
 * The origin decides most of it — that is what `Origin.roomsPerFloor` is for — and the
 * environment nudges it. Water and roots spread sideways because both follow a level; lava and
 * crystal follow a seam downward. Small numbers on purpose: the origin should still be
 * recognisable in the result.
 */
export const roomsPerFloor = (origin: Origin, environment?: EnvironmentVector): number => {
    /*
     * Held to roughly a fifth of the range, so the origin is still recognisable in the
     * answer. At the strength this was first written the environment could move a floor by
     * nine rooms — more than the whole gap between a mine and a tomb — and a fissure under
     * wet ground came out broader than an underground city, which is not a nudge.
     */
    const lean = environment
        ? (environment.water - AVERAGE_ENVIRONMENT) * 0.9
        + (environment.roots - AVERAGE_ENVIRONMENT) * 0.9
        - (environment.lava - AVERAGE_ENVIRONMENT) * 0.7
        - (environment.crystal - AVERAGE_ENVIRONMENT) * 0.7
        : 0;

    return Math.max(
        MIN_ROOMS_PER_FLOOR,
        Math.min(MAX_ROOMS_PER_FLOOR, Math.round(origin.roomsPerFloor + lean))
    );
};

/** §2.2's ceiling. Step 6 is what makes it reachable. */
export const MAX_DEPTH = 100;

export const depthFor = (rooms: number, perFloor: number): number =>
    Math.max(1, Math.min(MAX_DEPTH, Math.ceil(rooms / Math.max(1, perFloor))));

/* ---- Extent -------------------------------------------------------------- */

/**
 * The budget a single floor is drawn within, shared with the town generator.
 *
 * Twenty thousand cells is what `TownSizes` settled on as the largest grid that renders
 * comfortably, and a dungeon floor has no reason to differ — the same screen draws both.
 */
export const MAP_BUDGET = 20_000;

/**
 * Cells per room, falling as a floor grows.
 *
 * A three-room floor needs generous rock around each chamber or it reads as three boxes in a
 * line; a forty-room floor packed at the same rate would be nine times the budget. The curve is
 * the same shape as the town's `cellsPerResident` and for the same reason: density is not
 * constant with size in anything real.
 */
export const cellsPerRoom = (rooms: number): number =>
    Math.max(190, Math.min(620, 700 - 150 * Math.log10(Math.max(1, rooms))));

const odd = (value: number): number => {
    const whole = Math.max(3, Math.round(value));
    return whole % 2 === 0 ? whole + 1 : whole;
};

/** Wider than tall, matching the screen it is drawn on. */
const ASPECT = 1.7;

/**
 * How large a floor holding this many rooms has to be.
 *
 * Capped at the budget rather than allowed to exceed it: a floor that wanted more room than one
 * map can hold gets a denser floor, not an unrenderable one. Step 6 is where a floor that big
 * would instead become two.
 */
export const extentFor = (roomsOnFloor: number): { width: number; height: number } => {
    const area = Math.min(MAP_BUDGET, Math.max(1_400, roomsOnFloor * cellsPerRoom(roomsOnFloor)));
    const width = odd(Math.sqrt(area * ASPECT));

    return { width, height: odd(area / width) };
};

/* ---- Age ----------------------------------------------------------------- */

export const MAX_ERAS = 8;

/**
 * How many occupations this place has seen.
 *
 * §2.1 calls age the primary axis, and it is *independent* of size — which is the whole reason
 * the framework insists on it. A five-room dungeon a thousand years old is a sealed temple with
 * five enormous chambers; a fifty-room dungeon twenty years old is a goblin warren. Drawing age
 * from room count would collapse those two into one dungeon.
 *
 * Distance pushes it up, as it pushes rooms up, but through a separate draw — so the far country
 * holds old *small* places as well as old large ones.
 */
export const pickEras = (rng: Rng, difficulty = 1): number => {
    const remoteness = Math.max(0, Math.min(1, (difficulty - 1) / 14));
    const drawn = 1 + Math.floor(Math.abs(normal(rng)) * (1.4 + remoteness * 2.2));

    return Math.max(1, Math.min(MAX_ERAS, drawn));
};

/** One clause for the description, and the word a travel card wants. */
export const describeScale = (rooms: number, floors: number): string =>
    `${tierFor(rooms).name} · ${floors} ${floors === 1 ? 'floor' : 'floors'}`;
