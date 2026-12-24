/**
 * How big a settlement is — and what that makes it called.
 *
 * Step 3 of `docs/Town-Generation-Plan.md`, and the inversion at the heart of the refactor:
 *
 * > **Population is the number. Everything else is derived from it.**
 *
 * Before this, a town picked one of five tiers and each tier carried a fixed `width` and
 * `height`. Two towns of the same tier were the same size, exactly, every time — and there were
 * only five sizes in the world. The eleven tiers below carry no dimensions at all. They are a
 * *naming device*: a band of population with a word attached, so the player is told they have
 * walked into a Large Village rather than a Small Town.
 *
 * A settlement at 1,499 people and one at 1,501 differ by a label and nothing else. That is
 * intentional, and it is what makes "Large Town" a range rather than a size.
 *
 * ## Why a bell curve on the logarithm
 *
 * Each tier is roughly twice the last, so the natural scale is logarithmic. A normal
 * distribution on `log10(population)` therefore puts the mode where most settlements should be —
 * a village — and makes both ends genuinely rare rather than merely less common. A camp is about
 * one settlement in fifty and a major city about one in five hundred, which is what makes
 * finding one mean something.
 *
 * ## The cap, and why it is temporary
 *
 * A map is a `RoomCell[][]`, and a fifteen-thousand-person city works out at 180,000 cells. That
 * is not a map, it is a memory problem with paving on it — and a player crossing it on foot
 * spends minutes walking past nothing. Step 8 of the plan splits large settlements into district
 * maps joined at their gates.
 *
 * Until then the *draw* is clamped to `RENDERABLE_POPULATION`, so the distribution's upper tail
 * exists on paper and is not rendered. The clamp is on the population drawn, not on the extent
 * derived from it, so lifting it in Step 8 is a one-line change and nothing downstream has
 * learned to expect a bounded map.
 */

import { Rng } from '../../../shared/utils/Rng';

/** A band of population, and the word for it. Carries no dimensions — see the header. */
export interface TownTier {
    id: string;
    /** Shown on arrival, so the player knows what they have walked into. */
    name: string;
    /** The smallest population that earns this name. */
    from: number;
    /** Masonry and gates, or open ground you can leave from any side. */
    walled: boolean;
    /** How many extra ways in, beyond the main gate. Walled tiers only. */
    gates: number;
}

/**
 * The eleven.
 *
 * Walls arrive at Town and not before, for the reason they arrived at the old third tier: a
 * hamlet has no wall because nobody would build one, and you walk in off the fields from
 * whatever direction you were travelling.
 */
export const TOWN_TIERS: TownTier[] = [
    { id: 'camp', name: 'Camp', from: 1, walled: false, gates: 0 },
    { id: 'homestead', name: 'Homestead', from: 5, walled: false, gates: 0 },
    { id: 'hamlet', name: 'Hamlet', from: 20, walled: false, gates: 0 },
    { id: 'village', name: 'Village', from: 50, walled: false, gates: 0 },
    { id: 'large_village', name: 'Large Village', from: 150, walled: false, gates: 0 },
    { id: 'small_town', name: 'Small Town', from: 300, walled: false, gates: 0 },
    { id: 'town', name: 'Town', from: 750, walled: true, gates: 1 },
    { id: 'large_town', name: 'Large Town', from: 1_500, walled: true, gates: 2 },
    { id: 'small_city', name: 'Small City', from: 3_000, walled: true, gates: 2 },
    { id: 'city', name: 'City', from: 7_500, walled: true, gates: 3 },
    { id: 'major_city', name: 'Major City', from: 15_000, walled: true, gates: 3 }
];

/** What a settlement is called, at a given population. */
export const tierFor = (population: number): TownTier =>
    [...TOWN_TIERS].reverse().find(tier => population >= tier.from) ?? TOWN_TIERS[0];

/* ---- Extent -------------------------------------------------------------- */

/**
 * The largest map the game renders as one grid.
 *
 * About 160 × 125, which is roughly what a metropolis was before this step and renders
 * comfortably. Step 8 makes this a *per-district* budget rather than a per-settlement one.
 */
export const MAP_BUDGET = 20_000;

/**
 * Ground per resident, which falls as a settlement grows.
 *
 * A hamlet sprawls across gardens, pens and waste ground; a city core does not. The curve is
 * calibrated against the maps the game already rendered rather than invented — a hundred people
 * comes out at about the old hamlet's size and a thousand at about the old metropolis's, so this
 * step changes how sizes are *chosen* without changing what they look like.
 */
export const cellsPerResident = (population: number): number =>
    Math.max(12, Math.min(40, 46 - 9 * Math.log10(Math.max(1, population))));

/**
 * The least ground a settlement can occupy.
 *
 * Five people at forty cells each works out at two hundred, which draws as thirteen by nine —
 * and the town outline is an ellipse inset two cells from that, leaving about twenty-eight
 * usable cells. Nothing fits: the smallest plot plus the clearance around it is five by five,
 * and a camp came out as an empty clearing.
 *
 * Three hundred is where the smallest tier can hold two or three structures, which is what a
 * camp *is*. Below some size a settlement stops being a place and becomes a map with nothing on
 * it, and the curve alone does not know that.
 */
const MINIMUM_AREA = 300;

/** How much ground a settlement of a given population covers, in cells. */
export const areaFor = (population: number): number =>
    Math.max(MINIMUM_AREA, Math.round(population * cellsPerResident(population)));

/**
 * Towns are wider than they are tall.
 *
 * Every tier the game shipped before was between 1.34 and 1.45 — partly because a landscape map
 * suits a landscape screen, partly because settlements really do spread along their road.
 */
const ASPECT = 1.4;

/** Odd, so the centre is a cell rather than a crack between four. */
const odd = (value: number): number => {
    const whole = Math.max(9, Math.round(value));
    return whole % 2 === 0 ? whole + 1 : whole;
};

/** How wide and how tall, for a given population. */
export const extentFor = (population: number): { width: number; height: number } => {
    const area = areaFor(population);
    const width = odd(Math.sqrt(area * ASPECT));
    return { width, height: odd(area / width) };
};

/**
 * The largest population that fits on a **single** map.
 *
 * Derived by walking the curve rather than asserted beside it, so the two cannot drift: this is
 * the largest settlement whose `areaFor` still fits inside `MAP_BUDGET`.
 *
 * Until Step 8 this was also the largest settlement in the world, because anything bigger had
 * nowhere to go. It is now what it says: past this a settlement is drawn as several quarters
 * (`CityGeneration.quartersOf`) and the population itself is no longer capped.
 */
export const RENDERABLE_POPULATION = ((): number => {
    let best = 1;
    for (let population = 1; population <= 40_000; population += 1) {
        if (areaFor(population) > MAP_BUDGET) break;
        best = population;
    }
    return best;
})();

/** The tiers that can actually be drawn today. Everything above waits for Step 8. */
export const RENDERABLE_TIERS: TownTier[] =
    TOWN_TIERS.filter(tier => tier.from <= RENDERABLE_POPULATION);

/* ---- A settlement's size, as the generator wants it ----------------------- */

/**
 * A tier, a population, and the extent that follows from it.
 *
 * The generator asks for `width` and `height` in a dozen places, so they are resolved once here
 * rather than recomputed at every call site.
 */
export interface TownSize extends TownTier {
    population: number;
    width: number;
    height: number;
}

/**
 * Everything about a settlement of a given size.
 *
 * `population` is recorded as asked for; the *extent* is capped at what can be rendered. A
 * caller that forces a City gets a city's name and a city's population on a map the game can
 * actually draw, which is an honest half-measure rather than a silent lie in either direction.
 */
export const sizeFor = (population: number): TownSize => {
    const people = Math.max(1, Math.round(population));
    return {
        ...tierFor(people),
        population: people,
        ...extentFor(Math.min(people, RENDERABLE_POPULATION))
    };
};

/** A representative settlement of each tier, for callers that name a tier rather than a number. */
export const TOWN_SIZES: TownSize[] = TOWN_TIERS.map((tier, index) => {
    const next = TOWN_TIERS[index + 1];
    // The middle of the band on a log scale, which is where most of the band's settlements are.
    const top = next ? next.from : tier.from * 2;
    return sizeFor(Math.round(Math.sqrt(tier.from * top)));
});

export const TOWN_SIZES_BY_ID = new Map(TOWN_SIZES.map(size => [size.id, size]));

/**
 * How far past its target a measured canvas may land.
 *
 * As of Step 6 of the town plan the extent is not chosen, it is *measured* around the sites the
 * plot stream produced — and a spiral of plot centres plus the width of the outermost plot plus
 * the jitter comes out a little larger than the ellipse the population called for. Consistently
 * around a tenth to a fifth, so a quarter is the honest ceiling — and a shade more than that,
 * because Step 8 tiles a large settlement into maps and a tile has to leave room for a building
 * that straddles its edge.
 *
 * `areaFor` and `MAP_BUDGET` therefore describe the *built* area, which is what they always
 * meant; this is the rectangle drawn around it.
 */
export const CANVAS_HEADROOM = 1.3;

/** The largest a settlement can be drawn. Anything sizing a buffer needs this, not an average. */
export const MAX_TOWN_WIDTH =
    Math.ceil(extentFor(RENDERABLE_POPULATION).width * CANVAS_HEADROOM);
export const MAX_TOWN_HEIGHT =
    Math.ceil(extentFor(RENDERABLE_POPULATION).height * CANVAS_HEADROOM);

/* ---- Drawing a population ------------------------------------------------ */

/**
 * The largest settlement the world contains.
 *
 * The clamp on the tail of the distribution, and no longer a clamp on what can be *drawn* — Step
 * 8 splits anything past one map into quarters. Twenty-one thousand people is the top of the
 * Major City band, which is about one settlement in five hundred.
 */
export const MAX_POPULATION = 40_000;

/** Where the bell sits, on a base-ten logarithm. 10^2.15 ≈ 141 people. */
const LOG_MEAN = 2.15;
const LOG_SPREAD = 0.7;

/** How far the frontier pulls the mean down. At the far end, a mean of about forty people. */
const REMOTENESS_PULL = 0.055;

/**
 * One normal draw, by Box–Muller.
 *
 * Written out rather than approximated by summing uniforms: the tails are the whole point here,
 * and a sum of three uniforms has none worth speaking of. `1 - next()` because `next` can return
 * exactly zero and `log(0)` is not a settlement size.
 */
const normal = (rng: Rng): number =>
    Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());

/**
 * How many people live here.
 *
 * Distance from home pulls the mean downward. A city needs a hinterland that feeds it and roads
 * that reach it, and neither is true out on the frontier — so the far country gets camps and
 * holdfasts, and the great cities are in the settled middle. That also makes walking outward
 * feel like leaving somewhere rather than merely travelling.
 *
 * Nothing is ruled out anywhere: the pull moves the mean, it does not truncate the distribution,
 * so a surprising city on the frontier remains possible. The charter's rule against gating
 * applies to geography too.
 */
export const pickPopulation = (rng: Rng, difficulty = 1): number => {
    const remoteness = Math.max(0, Math.min(1, (difficulty - 1) / 9));
    const mean = LOG_MEAN - remoteness * REMOTENESS_PULL * 10;

    const drawn = Math.round(10 ** (mean + normal(rng) * LOG_SPREAD));
    return Math.max(1, Math.min(MAX_POPULATION, drawn));
};

/**
 * Pick a settlement size outright.
 *
 * Kept as a name because the generator and its tests read better for it, but it is now a
 * population draw with `sizeFor` on the end rather than a weighted choice between five things.
 */
export const pickTownSize = (rng: Rng, difficulty = 1): TownSize =>
    sizeFor(pickPopulation(rng, difficulty));
