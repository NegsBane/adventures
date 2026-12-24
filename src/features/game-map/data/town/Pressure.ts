/**
 * Why a building exists.
 *
 * Step 5 of `docs/Town-Generation-Plan.md`, and the heart of the framework:
 *
 * > **Buildings are unlocked by need, not by town size.**
 *
 * ## What this replaces
 *
 * A weighted lottery. Every part carried a `weight` — `house` at 26, `inn` at 5 — and the
 * generator drew from it. That produced a *plausible assortment* of buildings and never a
 * *reason* for any of them: a village of forty people could roll three warehouses, and a
 * thousand-person town could roll none.
 *
 * Now a part declares the **population at which it first becomes plausible**, and the land moves
 * that number. A village beside a road grows an inn at eighty people; an isolated farming village
 * does not get one until three hundred. A mining settlement has a smithy at thirty, because the
 * mine creates the demand.
 *
 * ## The three numbers
 *
 * - **`threshold`** — the population at which this part first makes sense, on average ground.
 * - **`pressures`** — population units per trait point, *relative to an unremarkable 2*. An inn's
 *   `road: -25` means a settlement on a great road needs seventy-five fewer people before an inn
 *   is worth building, and one on no road at all needs fifty more. One number, read from both
 *   ends, which is why the framework's separate "remote settlement penalty" is not needed here.
 * - **`quantity`** — one per so many residents, up to a ceiling. This is what stops a village
 *   with eleven taverns without anybody having to special-case taverns.
 *
 * ## Relief, and why it matters more than it looks
 *
 * Placing a building **relieves the pressure that caused it**. The first smithy takes the
 * settlement's tool demand with it, and a second does not appear until there are enough people to
 * want two. That single rule is what turns a list of thresholds into a *settlement*: without it
 * every part past its threshold would compete on equal terms at every plot and a town would come
 * out as whatever won the most coin flips.
 *
 * ## Weighted, not greedy
 *
 * The framework says the highest pressures get buildings first. Taken literally that makes every
 * settlement of a given population and trait vector *identical*, which trades one kind of
 * mechanical output for another. So pressure is a **weight**, not a ranking: the most-needed
 * building is much the likeliest and not the certainty. Two towns of eight hundred people on the
 * same ground come out recognisably similar and not the same place.
 *
 * ## Nothing is ever impossible
 *
 * A part below its threshold keeps a small residual pressure rather than zero, so a surprise
 * remains possible everywhere — the charter's rule against gating, applied to geography. The one
 * exception is `requires`, which is for physical impossibility only: a fish market needs the sea.
 * That list is meant to stay very short.
 */

import {
    SettlementTrait, SettlementTraits, AVERAGE_TRAIT
} from '../../../world/utils/SettlementTraits';

/** Population units per point of a trait, relative to an unremarkable 2. Negative encourages. */
export type PressureMap = Partial<Record<SettlementTrait, number>>;

/**
 * One per `per` residents, never more than `max` — **per map**.
 *
 * The ceiling is what stops a village of eleven taverns, and it was written against a town. A city
 * is several maps (Step 8), and reading `max` as a whole-settlement figure left one with three
 * hundred sites and a hundred and sixty things it was willing to want: half of a city was empty
 * ground. A ceiling that does not scale with the place is a ceiling that becomes the only thing
 * deciding what a large settlement contains.
 */
export interface Quantity {
    per: number;
    max: number;
}

/** Everything the pressure model needs to know about a part. */
export interface Demanded {
    id: string;
    threshold: number;
    pressures?: PressureMap;
    /** Parts this one would rather already existed. Soft — see `PREREQUISITE_SURCHARGE`. */
    prefers?: string[];
    /** Minimum trait values without which this part cannot exist at all. Keep this list short. */
    requires?: PressureMap;
    quantity?: Quantity;
    unique?: boolean;
}

/**
 * What an unmet preference costs, as a fraction of the part's own threshold.
 *
 * Proportional rather than flat, because "you want a market first" should delay a guildhall in a
 * town by a lot and a stall in a hamlet by a little. Soft, per §6.3 of the framework: a
 * settlement with no market can still grow a guildhall, it simply has to be much larger first,
 * which is what the real world does.
 */
export const PREREQUISITE_SURCHARGE = 0.6;

/** What a part below its threshold keeps, so that nothing is ever flatly impossible. */
export const RESIDUAL_PRESSURE = 0.02;

/** The most that being far past a threshold may multiply a part's pressure. See `pressureFor`. */
export const URGENCY_CAP = 3;

/**
 * How much less a settlement wants the next one of something than it wanted the last.
 *
 * Need is not linear in count. A town of a thousand wants sixty houses and one town hall, and
 * taking the shortfall at face value says it wants a house sixty times as badly — so the town
 * hall, the temple and the market square lost every draw and towns of a thousand people came out
 * with none of them. A settlement missing its town hall is *more* wrong than a settlement one
 * house short, not sixty times less.
 *
 * Seven tenths is enough to give the landmarks a real chance without making a town read as all
 * institutions: forty houses outweigh a first town hall thirteen to one rather than forty to one.
 */
export const DIMINISHING = 0.7;

/** The population from which a settlement owes the player anything at all. §10.2. */
export const GUARANTEE_FROM = 50;

/**
 * How many maps a settlement of this size takes, for scaling the per-map ceilings.
 *
 * Duplicated from `CityGeneration.quartersFor` rather than imported, because the pressure model
 * must not depend on the geometry that renders it — and this is one line of arithmetic. The two
 * are held together by a test.
 */
export const mapsFor = (population: number): number =>
    Math.max(1, Math.ceil((population * 12) / 20_000));

/**
 * What the player must be able to do in a settlement, and who provides it.
 *
 * Deliberately **outside** the pressure model rather than expressed as a very low threshold.
 * That separation is the whole point: if the guarantee were a tuned threshold, there would be a
 * standing temptation to tune it further whenever a town came out without an inn, and the
 * pressure model would quietly become a lottery again with extra steps.
 *
 * Stated as a promise about the *player* instead — you can find a bed, healing, something to buy
 * and somebody to hire — and kept by an explicit pass that runs after selection and puts back
 * whatever is missing.
 *
 * ## Each service is owed from the size that can actually support it
 *
 * The first draft asked every settlement above village for all four, and villages could not
 * pay. A village is five to eight buildings; an inn, a chapel, a market row *and* a
 * guildhall leaves no room for anybody to live in it — and the framework's own growth story
 * (§5) puts a guild at Small Town, not in a hamlet with delusions. Forcing one in was
 * producing villages that were four institutions and a house.
 *
 * So the promise scales: somewhere to sleep, somewhere to be healed and somewhere to buy
 * something from the first village, and somebody to hire once there is a town to hire them
 * in. Below those sizes the promise is kept at world level instead — §10.2 — which is not
 * this generator's job.
 */
export interface Service {
    /** The smallest population that owes the player this. */
    from: number;
    /** Any one of these keeps the promise. */
    providers: string[];
}

export const ESSENTIAL_SERVICES: Record<string, Service> = {
    /*
     * The guesthouse joined this list in Step 9, and the reason is worth keeping.
     *
     * With the inn as the only thing that could keep the promise, the guarantee put one in
     * every settlement over fifty people in the world — the *same* inn, everywhere, which is
     * the sameness the whole framework exists to get rid of. A second provider does not make
     * a bed less certain; it makes the building the bed is in a choice the settlement made.
     *
     * The inn stays first, so a settlement that can afford one still builds one.
     */
    bed: { from: 50, providers: ['inn', 'guesthouse'] },
    healing: { from: 50, providers: ['chapel', 'temple', 'shrine'] },
    shop: { from: 50, providers: ['market', 'market_square', 'stall'] },
    hire: { from: 300, providers: ['guildhall'] }

    /*
     * ---- What is deliberately NOT on this list ---------------------------------
     *
     * *Somewhere to deal in arms*, and *somewhere to deal in hardware*. Both were written,
     * measured and taken out again, and the measurement is worth keeping because the idea is
     * an obvious one and somebody will have it again.
     *
     * The problem they were meant to solve was real. Walking forty generated settlements:
     * **21 of 40 had nobody who would buy or sell a weapon**, and **40 of 40 had nowhere to
     * buy lockpicks** — `Intrusion Tools` had no outlet anywhere in the world.
     *
     * But the cause was not the pressure model failing to build a smithy. It was that a
     * building stamped from a **borrowed drawing** wore the drawing author's trade rather
     * than its own, so a cutler had a mason behind the counter (see `CityGeneration.stamp`).
     * Fixing that took the same forty towns to **3 of 40** and **0 of 40** with no promises
     * at all, and lifted the trades present in a settlement from 24.9 to 47.6.
     *
     * Adding the promises on top bought 3→2 and 0→0, and cost a generation invariant: every
     * entry on this list reserves a plot shape up front (`CityGeneration.serviceShapes`), so
     * two more entries starved the stream and towns began coming out with **no lodging at
     * all**. A promise that takes the inn away to guarantee a cutler is a bad trade.
     *
     * The rule this leaves: this list is for things a party is *stranded* without. A village
     * with no armourer is a village, and the next town has one.
     */
};

/** Whether the land permits this part at all. The rare hard rule; see the header. */
export const meetsRequirements = (part: Demanded, traits: SettlementTraits): boolean =>
    Object.entries(part.requires ?? {}).every(
        ([trait, minimum]) => (traits[trait as SettlementTrait] ?? 0) >= (minimum ?? 0)
    );

/**
 * The population at which this part becomes plausible *here*.
 *
 * Never below one: a part whose traits are all in its favour should appear in the smallest
 * settlement that has room for it, not before there is anybody to use it.
 */
export const effectiveThreshold = (
    part: Demanded,
    traits: SettlementTraits,
    built: ReadonlyMap<string, number> = new Map()
): number => {
    const fromTraits = Object.entries(part.pressures ?? {}).reduce(
        (total, [trait, perPoint]) =>
            total + (perPoint ?? 0) * ((traits[trait as SettlementTrait] ?? AVERAGE_TRAIT) - AVERAGE_TRAIT),
        0
    );

    const unmet = (part.prefers ?? []).filter(id => (built.get(id) ?? 0) === 0).length;
    const surcharge = part.threshold * PREREQUISITE_SURCHARGE * unmet;

    return Math.max(1, part.threshold + fromTraits + surcharge);
};

/**
 * How many of this part a settlement of this size wants, at most.
 *
 * The land moves the *count* as well as the first appearance, and it has to. Thresholds alone
 * decide when the first one shows up and stop mattering entirely once a settlement is well
 * past them — a town of a thousand is past a watchtower's threshold whether it sits on a quiet
 * road or the edge of the world, so a frontier town and a heartland town wanted exactly two
 * watchtowers each and the whole trait vector may as well not have existed.
 *
 * So `per` is scaled by the same ratio the traits moved the threshold by. Halve the threshold
 * and you halve the number of residents each one serves, which doubles how many the settlement
 * wants. One number in the catalogue, two consequences, and they never disagree.
 *
 * The floor on the ratio is there because the arithmetic is a division: a part with enough
 * favourable traits can push its effective threshold down to one, and one resident per
 * watchtower is not a town, it is a wall.
 */
const MOST_TRAITS_MAY_CROWD = 0.25;

export const wantedCount = (
    part: Demanded,
    population: number,
    traits: SettlementTraits,
    built: ReadonlyMap<string, number> = new Map()
): number => {
    if (!meetsRequirements(part, traits)) return 0;

    const threshold = effectiveThreshold(part, traits, built);
    if (population < threshold) return 0;

    if (part.unique) return 1;
    if (!part.quantity) return 1;

    const crowding = Math.max(MOST_TRAITS_MAY_CROWD, threshold / Math.max(1, part.threshold));
    const per = Math.max(1, part.quantity.per * crowding);

    return Math.max(1, Math.min(part.quantity.max * mapsFor(population), Math.floor(population / per)));
};

/**
 * How badly this settlement wants another one of these, right now.
 *
 * Zero only where the land forbids it outright or the ceiling has been reached. Everywhere else
 * it is the **shortfall** — how many are wanted against how many are built — nudged by how far
 * past its threshold the settlement is.
 *
 * The shortfall is what makes this self-balancing, and it is worth saying why. A town of a
 * thousand wants sixty houses and three inns, so houses are the likelier draw *until sixteen of
 * them are standing*, at which point the remaining shortfall has fallen and something else wins.
 * The final mix therefore comes out roughly proportional to what the settlement wanted, without
 * anybody writing down a target mix.
 *
 * **Urgency is capped, and that cap is load-bearing.** The first attempt scaled by an uncapped
 * , which is ratio arithmetic against a denominator that goes down to 1:
 * a house with a threshold of one scored a thousand times a smithy with a threshold of thirty,
 * and a town of a thousand people came out as thirty houses and nothing else. Three is enough
 * to say "this settlement is well past needing one of these" and not enough to say anything
 * about how small the threshold was.
 */
export const pressureFor = (
    part: Demanded,
    population: number,
    traits: SettlementTraits,
    built: ReadonlyMap<string, number>
): number => {
    if (!meetsRequirements(part, traits)) return 0;

    const already = built.get(part.id) ?? 0;
    if (part.unique && already > 0) return 0;
    if (part.quantity && already >= part.quantity.max * mapsFor(population)) return 0;

    const shortfall = wantedCount(part, population, traits, built) - already;
    if (shortfall <= 0) return RESIDUAL_PRESSURE;

    const threshold = effectiveThreshold(part, traits, built);
    const urgency = Math.max(1, Math.min(URGENCY_CAP, population / threshold));

    return shortfall ** DIMINISHING * urgency;
};

/** Which services a settlement of this size owes the player. */
export const servicesOwed = (population: number): string[] =>
    Object.entries(ESSENTIAL_SERVICES)
        .filter(([, service]) => population >= service.from)
        .map(([name]) => name);

/** Which of the services it owes this settlement has not got. */
export const missingServices = (
    built: ReadonlyMap<string, number>,
    population: number
): string[] =>
    servicesOwed(population).filter(name =>
        ESSENTIAL_SERVICES[name].providers.every(id => (built.get(id) ?? 0) === 0));

/** Every part that keeps some promise, for anything that must not surrender the last one. */
export const ALL_PROVIDERS: string[] =
    Object.values(ESSENTIAL_SERVICES).flatMap(service => service.providers);
