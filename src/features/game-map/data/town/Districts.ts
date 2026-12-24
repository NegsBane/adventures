/**
 * Where in a town a kind of building belongs.
 *
 * Step 2 of `docs/Town-Generation-Plan.md`. Traits (Step 1) decided *what* a settlement builds;
 * this decides *where in it* each thing goes.
 *
 * ## The complaint this answers
 *
 * Plots were scattered by uniform rejection sampling and then handed a part at random, so a
 * tannery could sit between the chapel and the town hall and the market could be three separate
 * stalls at three corners of the map. Every building was equally likely to be anywhere, which is
 * the one thing real settlements are not.
 *
 * Towns cluster because the reasons buildings exist are shared. Tanners want to be downwind of
 * everybody and near the water. Innkeepers want the road. The market wants to be where the
 * market has always been. Nobody plans this and it happens anyway, which is exactly the kind of
 * structure a generator should be producing rather than a player having to imagine.
 *
 * ## How it works
 *
 * Every site the plot stream produces carries a **ring** — how far out it sits — and the ring
 * decides which quarter it is in. The part chosen for that site is then weighted toward the
 * quarter's category.
 *
 * A district used to be a *centre* that plots were scattered around. That worked while plots
 * were sampled against a known map and broke in Step 6: the number of centres came from the
 * number of plots, so a village growing into a town acquired more quarters, every plot was
 * re-tagged, and buildings already standing came out as different buildings. A ring belongs to
 * the site, so it cannot change under one.
 *
 * No part is ever forbidden from any quarter. A district is a tendency, not a zoning law.
 *
 * ## The ring table is the design statement
 *
 * `RING_BANDS` is which quarters each ring holds, from the middle outward. The market in the
 * middle, the hall beside it, the smiths and the tanneries out where the noise and the smell
 * are somebody else's problem, the watchtower on the wall. That single table is most of what
 * makes a generated town read as a place that grew.
 *
 * Housing is deliberately absent. People live everywhere, and a town whose houses were confined
 * to a residential quarter would read as a modern suburb rather than a medieval town.
 */

import { TownCategory } from '../TownElements';

export interface District {
    category: TownCategory;
    /** The middle of what was actually built in it. Reported, not used to decide anything. */
    centre: { x: number; y: number };
}

/** Everything that can anchor a district. Housing cannot; it fills the gaps between them. */
export const DISTRICT_CATEGORIES: TownCategory[] = [
    'trade', 'civic', 'hospitality', 'spiritual', 'crafting', 'food', 'transport',
    'defense', 'green'
];

/**
 * Which quarters a ring of the settlement holds.
 *
 * The same ordering as `RING` above, grouped: what the town is *for* at the heart, what
 * serves it just outside that, and what it would rather not smell at the edge.
 *
 * ## Why a ring rather than the nearest centre
 *
 * Step 2 placed a handful of district centres and tagged each plot with the nearest. That
 * was fine while plots were scattered against a known map, and it broke monotonicity in
 * Step 6: the number of centres came from the number of plots, so a village growing into a
 * town acquired more quarters, every plot was re-tagged, and buildings that were already
 * standing came out as different buildings.
 *
 * A ring is a property of a *site*, derived from its index in the stream and nothing else.
 * A building four rings out is four rings out whatever the settlement later becomes, so the
 * quarter it stands in never changes under it — and the character is the same one the ring
 * table always described.
 */
const RING_BANDS: TownCategory[][] = [
    ['trade', 'civic'],
    ['civic', 'hospitality', 'trade'],
    ['hospitality', 'spiritual', 'green'],
    ['spiritual', 'green', 'crafting'],
    ['crafting', 'food', 'transport'],
    ['food', 'transport', 'defense']
];

/**
 * The quarter a site belongs to.
 *
 * Both arguments come from the plot stream and neither depends on how large the settlement
 * is, which is the whole point: this must give the same answer for the same building
 * whether the place is a village or the town it grows into.
 */
export const categoryForSite = (ring: number, index: number): TownCategory => {
    const band = RING_BANDS[Math.min(ring, RING_BANDS.length - 1)];
    return band[index % band.length];
};

/** Below this many buildings a settlement has no quarters, because it is not big enough to. */
export const SMALLEST_WITH_DISTRICTS = 6;

/**
 * How much likelier a part is on a plot in a given district.
 *
 * These numbers have to be read against the catalogue weights they multiply, which is where the
 * first attempt went wrong. A house carries a weight of 26 and a granary 5, so a mere 3.5x on
 * the granary still lost to the house in its own food quarter and nothing clustered. Six is what
 * it takes to actually turn the draw over.
 *
 * The other two numbers matter as much. Housing keeps three quarters of its weight anywhere,
 * because people live over the shop and beside the chapel; everything else keeps three tenths.
 * A district that excluded outsiders would produce nine tidy zones and a town nobody believes.
 *
 * Never zero, for the reason nothing in this generator is ever zero: a surprise is fine, an
 * impossibility is a rule the player has to learn from the outside.
 */
export const districtFavour = (
    district: TownCategory | null,
    category: TownCategory | undefined
): number => {
    if (district === null || category === undefined) return 1;
    if (category === district) return 6;
    if (category === 'housing') return 0.75;
    return 0.3;
};
