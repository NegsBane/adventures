/**
 * Where a settlement's buildings go, in the order it built them.
 *
 * Step 6 of `docs/Town-Generation-Plan.md`, and the mechanism that makes "generated once, at its
 * end state" and "has a history in its layout" the same thing rather than a compromise between
 * them.
 *
 * ## One ordered stream
 *
 * From the seed alone, an **infinite ordered list of sites** spiralling outward from the nucleus.
 * Site *i* depends only on the seed and on sites 0…*i−1* — it is rejected if it crowds an earlier
 * one and never for any other reason. In particular it does **not** depend on how big the
 * settlement turns out to be.
 *
 * Population decides only where you stop reading.
 *
 * ## Why that one restriction buys everything
 *
 * Because nothing about a site depends on the final population, taking more of the stream gives
 * the same settlement with more around it:
 *
 * > `stream(seed, n₁)` is a **prefix** of `stream(seed, n₂)` for every n₁ < n₂.
 *
 * That is §7.3 of the framework — settlements grow, they do not regenerate — and it is the reason
 * the game never has to persist a town's layout. The same seed at a larger population *is* the
 * grown town.
 *
 * It also produces the history for free. Sites come out nearest-first, so the oldest buildings are
 * nearest the nucleus; and because the pressure model is asked what the settlement needs *given
 * the first i−1 sites*, the elder's house appears at site twelve because that is when governance
 * pressure crossed its threshold. The order **is** the history. No years are simulated.
 *
 * ## The spiral
 *
 * A sunflower, or Vogel, spiral: `radius ∝ √k` at the golden angle. Equal-area by construction, so
 * the density does not thin out further from the middle the way `angle ∝ k` at constant step does,
 * and every ring is filled before the next is started — which is exactly "built outward from the
 * middle" stated as arithmetic.
 *
 * A perfect sunflower is instantly recognisable, so each site is jittered. The jitter is derived
 * from the seed **and the index alone**, never from a running stream, because a running stream
 * would make site twelve depend on how many sites were asked for.
 */

import { deriveSeed, createRng } from '../../../../shared/utils/Rng';
import { areaFor, MAX_POPULATION } from '../TownSizes';

export interface PlotSite {
    /** Nucleus-relative. The nucleus is (0, 0) and never moves, whatever the town becomes. */
    x: number;
    y: number;
    width: number;
    height: number;
    /** How far out this sits, in whole rings. Zero is the nucleus. Step 7 reads this. */
    ring: number;
    /** Position in the stream. Site 0 is the first thing ever built here. */
    index: number;
}

export interface PlotPool {
    widths: number[];
    heights: number[];
}

/**
 * How big a site is, by how far out it sits.
 *
 * Keyed on the **ring** rather than on the settlement, and that is not a detail. Plot sizes
 * used to be drawn from a pool chosen by population — small plots for a hamlet, large ones
 * for a town — which meant every site in the settlement changed size the moment it grew past
 * a tier boundary. A village becoming a town rebuilt every building it had, larger.
 *
 * A ring is a property of the site, so this cannot happen: the fourth building out is the
 * fourth building out whatever the place becomes.
 *
 * Large in the middle and smaller outward, which is also simply what towns are. The market,
 * the hall and the inn are central and take room; the houses on the lanes behind them do not.
 */
export const poolForRing = (ring: number): PlotPool => {
    if (ring === 0) return { widths: [9, 12, 13, 18], heights: [6, 8, 10] };
    if (ring <= 2) return { widths: [6, 9, 12, 13], heights: [5, 6, 8] };
    return { widths: [5, 6, 9, 12], heights: [5, 6, 8] };
};

/** A size something needs, for a caller that has to have room for one. */
export interface PlotShape {
    width: number;
    height: number;
}

/** The golden angle, which is what makes a sunflower a sunflower rather than a set of spokes. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Ground per building, streets and yards included.
 *
 * Measured off the generator this replaces, which came out between two hundred and sixty and
 * four hundred cells per building depending on the tier. Held **constant** here, rather than
 * fitted as the power law those numbers actually describe, because `SPACING` below has to be a
 * constant: a spiral whose spacing depended on population would move site twelve when the town
 * grew, and the prefix guarantee is worth more than fifteen percent of density.
 */
export const CELLS_PER_PLOT = 300;

/**
 * How far the spiral stops short of the boundary.
 *
 * The spiral places plot *centres*, and a plot reaches half its width past its centre — so a
 * spiral drawn out to the full radius produces a map a plot-width wider than the one the
 * population called for. Pulling the centres in by a tenth is what makes the measured extent
 * land on `TownSizes.extentFor` rather than a fifth past it.
 */
const CENTRE_INSET = 0.91;

/**
 * How far apart sites are, before rejection.
 *
 * A Vogel spiral covers `π · spacing²` cells per point, so this is the spacing that produces the
 * density above — which is the whole of how a town keeps the size and the feel it had before the
 * mechanism underneath it changed.
 *
 * `SPREAD_PAYBACK` is what `DENSITY_FALL` costs. Pushing the outer rings apart makes the whole
 * settlement larger for the same number of buildings, so the spacing comes down to pay for it and
 * a town ends up the size its population called for either way. Measured against the tiers rather
 * than derived, because the exponent moves the answer differently at three buildings and fifty.
 */
const SPREAD_PAYBACK = 0.72;

export const SPACING =
    Math.sqrt(CELLS_PER_PLOT / Math.PI) * CENTRE_INSET * SPREAD_PAYBACK;

/** Towns spread along their road. Same 1.4 as `TownSizes.extentFor`, as a pair of factors. */
export const STRETCH_X = Math.sqrt(1.4);
export const STRETCH_Y = 1 / Math.sqrt(1.4);

/**
 * How quickly the spiral moves outward.
 *
 * A plain Vogel spiral uses `√k`, which is equal-area: every site gets the same ground and the
 * settlement is uniformly dense from the square to the fields. Real ones are not. The old middle
 * is packed and the newer edge is loose, and that contrast is most of what makes a town look like
 * somewhere that *grew* rather than somewhere that was laid out.
 *
 * Anything above a half spreads the outer rings: area per site goes as `k^(2e−1)`, so 0.58 gives
 * the outermost ring of a town about half again the ground of the innermost. Enough to read at a
 * glance, not so much that the edge becomes a field with houses in it.
 */
const DENSITY_FALL = 0.58;

/** Where a point sits on the spiral, undoing the stretch. Used to find the ring roads. */
export const spiralRadius = (dx: number, dy: number): number =>
    Math.hypot(dx / STRETCH_X, dy / STRETCH_Y);

/** How far a site may wander from its place in the spiral, as a fraction of the spacing. */
const JITTER = 0.42;

/** Sites to consider per site wanted, before giving up. Rejection is rare; this is generous. */
const ATTEMPTS_PER_SITE = 8;

/** How many rings out a radius falls. Only used to label a site — see `PlotSite.ring`. */
export const RING_WIDTH = SPACING * 2.2;

/**
 * How much open ground a ring keeps between its buildings.
 *
 * Narrow lanes in the old middle, proper streets further out — the other half of what `DENSITY_FALL`
 * is doing, and the half a player actually walks down. Taken as the wider of the two rings a pair
 * of sites belongs to, so a lane never runs up against a street and change width halfway along.
 */
export const streetFor = (ring: number, narrowest: number): number =>
    narrowest + Math.min(3, Math.floor(ring / 2));

const crowds = (a: PlotSite, b: PlotSite, narrowest: number): boolean => {
    const gap = Math.max(streetFor(a.ring, narrowest), streetFor(b.ring, narrowest));

    return a.x - gap < b.x + b.width &&
        a.x + a.width + gap > b.x &&
        a.y - gap < b.y + b.height &&
        a.y + a.height + gap > b.y;
};

/**
 * One site, from the seed and its index and nothing else.
 *
 * The whole monotonicity guarantee rests on this signature. A site derived from a *running*
 * random stream would depend on how many sites had been drawn before it, and drawing more would
 * change the ones already drawn.
 */
const siteAt = (seed: number, index: number, claim?: PlotShape): PlotSite => {
    const rng = createRng(deriveSeed(seed, `site:${index}`));

    const radius = SPACING * index ** DENSITY_FALL;
    const angle = index * GOLDEN_ANGLE + rng.float(-0.25, 0.25);
    const wander = SPACING * JITTER;
    const ring = Math.floor(radius / RING_WIDTH);
    const pool = poolForRing(ring);

    const width = claim?.width ?? rng.pick(pool.widths);
    const height = claim?.height ?? rng.pick(pool.heights);

    return {
        x: Math.round(radius * Math.cos(angle) * STRETCH_X + rng.float(-wander, wander)) -
            Math.floor(width / 2),
        y: Math.round(radius * Math.sin(angle) * STRETCH_Y + rng.float(-wander, wander)) -
            Math.floor(height / 2),
        width,
        height,
        ring,
        index
    };
};

/**
 * The first `count` sites a settlement builds on, nearest the nucleus first.
 *
 * `gap` is the open ground kept between sites — the streets. Rejection is the *only* reason a
 * candidate is dropped: there is no boundary test, because a boundary would have to come from the
 * settlement's extent, the extent comes from its population, and then site twelve would depend on
 * how many people live there. The outline is measured from the result instead (`bounds`).
 */
export const streamPlots = (
    seed: number,
    count: number,
    gap: number,
    reserved: PlotShape[] = []
): PlotSite[] => {
    const accepted: PlotSite[] = [];
    const ceiling = Math.max(16, count * ATTEMPTS_PER_SITE);
    let claimed = 0;

    for (let index = 0; index < ceiling && accepted.length < count; index++) {
        /*
         * Reservations are handed to the next site that is *accepted*, not to a fixed index.
         *
         * The first attempt gave them to sites one to four and they almost never survived: the
         * spiral's second radius is `SPACING` and a plot is wider than that, so the sites nearest
         * the nucleus are nearly always rejected for crowding it. Four reservations went out and
         * four were thrown away, and a settlement of thirteen buildings had nowhere to put an inn.
         *
         * Consuming them on acceptance keeps the guarantee — the first four buildings after the
         * nucleus are shaped to hold the services — and keeps monotonicity, because acceptance
         * depends only on the seed and on the sites already accepted. It does not depend on how
         * many sites were asked for.
         */
        const claim = index > 0 && claimed < reserved.length ? reserved[claimed] : undefined;

        const site = siteAt(seed, index, claim);
        if (accepted.some(other => crowds(site, other, gap))) continue;

        accepted.push(site);
        if (claim) claimed++;
    }

    return accepted;
};

/** The ground a set of sites covers, in nucleus-relative coordinates. */
export const bounds = (sites: PlotSite[], margin: number) => {
    if (sites.length === 0) {
        return { left: -margin, top: -margin, right: margin, bottom: margin };
    }

    return {
        left: Math.min(...sites.map(site => site.x)) - margin,
        top: Math.min(...sites.map(site => site.y)) - margin,
        right: Math.max(...sites.map(site => site.x + site.width)) + margin,
        bottom: Math.max(...sites.map(site => site.y + site.height)) + margin
    };
};

/* ---- How many buildings a population wants, and the other way round ---- */

/**
 * Buildings fill the inscribed ellipse, not the whole rectangle.
 *
 * The sites come out in a disc and the map is the box around it, so the built area is `π/4` of
 * the finished extent. Deriving the count from `areaFor` this way is what keeps the measured map
 * and `TownSizes.extentFor` describing the same settlement.
 */
const ELLIPSE_FILL = Math.PI / 4;

/** How many buildings a settlement of this size wants ground for. */
export const plotsFor = (population: number): number =>
    Math.max(1, Math.round((areaFor(population) * ELLIPSE_FILL) / CELLS_PER_PLOT));

/**
 * The population a settlement had when it built its nth building.
 *
 * The inverse of `plotsFor`, and the reason the pressure model can be asked an honest question at
 * every site: *what did this settlement need when it was this big?* Asking it about the final
 * population instead would let site twelve know how large the town eventually became, which is
 * both wrong about history and fatal to monotonicity.
 *
 * Tabulated rather than solved, because `areaFor` has a floor and a clamp in it and is not worth
 * inverting in closed form. Built once, over the *whole* population range.
 *
 * It used to stop at what fits on a single map, which was true until Step 8 and then quietly
 * wrong: every site past the thousandth in a city was told the settlement had been a thousand
 * people when it was built, so the pressure model answered as though it were furnishing a town.
 * A city came out with a town's worth of buildings and half its ground empty.
 */
const POPULATION_BY_PLOTS: number[] = ((): number[] => {
    const table: number[] = [];
    for (let population = 1; population <= MAX_POPULATION; population++) {
        const plots = plotsFor(population);
        while (table.length <= plots) table.push(population);
    }
    return table;
})();

export const populationAt = (nth: number): number =>
    POPULATION_BY_PLOTS[Math.max(1, Math.min(POPULATION_BY_PLOTS.length - 1, nth))]
    ?? MAX_POPULATION;
