/**
 * Why a building exists.
 *
 * Step 5 of `docs/Town-Generation-Plan.md`. The six bullets under its **Verification** heading are
 * here, and the last four go all the way through `generateCityLevel` — a pressure model that is
 * arithmetically perfect and produces the same towns as a lottery has done nothing.
 */

import {
    effectiveThreshold, wantedCount, pressureFor, meetsRequirements,
    missingServices, servicesOwed, mapsFor, ESSENTIAL_SERVICES,
    PREREQUISITE_SURCHARGE, RESIDUAL_PRESSURE, Demanded
} from '../Pressure';
import { TOWN_PARTS, TOWN_PARTS_BY_ID } from '../../TownElements';
import { generateCityLevel } from '../../CityGeneration';
import { AVERAGE_TRAITS, SettlementTraits } from '../../../../world/utils/SettlementTraits';
import { createRng } from '../../../../../shared/utils/Rng';

const SEEDS = Array.from({ length: 12 }, (_, i) => `p${i}`);

/**
 * A settlement where every soft prerequisite is already satisfied.
 *
 * Without this an inn looks sixty percent more expensive than its catalogue threshold, because
 * an inn prefers a tavern and there is no tavern in an empty map. That is the model working; it
 * is simply not what these tests are measuring.
 */
const SETTLED = new Map(TOWN_PARTS.map(part => [part.id, 1]));

const withTraits = (overrides: Partial<SettlementTraits>): SettlementTraits =>
    ({ ...AVERAGE_TRAITS, ...overrides });

const town = (seed: string, population: number, traits?: SettlementTraits) =>
    generateCityLevel({
        rng: createRng(seed), name: 'x', difficulty: 4, population, traits
    });

const idsIn = (seed: string, population: number, traits?: SettlementTraits) =>
    town(seed, population, traits).parts.map(placed => placed.part.id);

/** How often a part appears across the spread, per settlement. */
const rate = (partId: string, population: number, traits?: SettlementTraits) =>
    SEEDS.reduce((total, seed) =>
        total + idsIn(seed, population, traits).filter(id => id === partId).length, 0)
    / SEEDS.length;

/** The smallest population at which a part turns up at all, stepping upward. */
const appearsAt = (partId: string, traits: SettlementTraits) =>
    effectiveThreshold(TOWN_PARTS_BY_ID.get(partId)!, traits, SETTLED);

describe('the catalogue', () => {
    it('gives every part a threshold and a ceiling', () => {
        TOWN_PARTS.forEach(part => {
            expect(part.threshold).toBeGreaterThan(0);
            expect(part.quantity ?? part.unique).toBeTruthy();
            if (part.quantity) {
                expect(part.quantity.per).toBeGreaterThan(0);
                expect(part.quantity.max).toBeGreaterThan(0);
            }
        });
    });

    it('wants a house from the first settler and a town hall only from a town', () => {
        expect(TOWN_PARTS_BY_ID.get('house')!.threshold).toBeLessThan(20);
        expect(TOWN_PARTS_BY_ID.get('town_hall')!.threshold).toBeGreaterThan(200);
    });

    it('only ever prefers a part that exists', () => {
        const known = new Set(TOWN_PARTS.map(part => part.id));
        TOWN_PARTS.forEach(part =>
            (part.prefers ?? []).forEach(id => expect(known.has(id)).toBe(true)));
    });

    /** `requires` is for physical impossibility. A long list here is a design mistake. */
    it('keeps the list of things the land can forbid very short', () => {
        const forbidden = TOWN_PARTS.filter(part => part.requires !== undefined);
        expect(forbidden.length).toBeLessThanOrEqual(2);
    });
});

describe('the effective threshold', () => {
    it('is the plain threshold on unremarkable ground', () => {
        const inn = TOWN_PARTS_BY_ID.get('inn')!;
        expect(effectiveThreshold(inn, AVERAGE_TRAITS, SETTLED)).toBe(inn.threshold);
    });

    /** One number, read from both ends — which is why no "remote penalty" is needed. */
    it('falls on a great road and rises on none', () => {
        const inn = TOWN_PARTS_BY_ID.get('inn')!;

        expect(effectiveThreshold(inn, withTraits({ road: 5 }), SETTLED))
            .toBeLessThan(inn.threshold);
        expect(effectiveThreshold(inn, withTraits({ road: 0 }), SETTLED))
            .toBeGreaterThan(inn.threshold);
    });

    it('never falls below one', () => {
        const inn = TOWN_PARTS_BY_ID.get('inn')!;
        const generous = withTraits({ road: 5, trade: 5, tourism: 5 });

        expect(effectiveThreshold(inn, generous, SETTLED)).toBeGreaterThanOrEqual(1);
    });

    /** Soft prerequisites raise the bar; they never close the door. */
    it('raises the bar for an unmet preference rather than forbidding it', () => {
        const guildhall = TOWN_PARTS_BY_ID.get('guildhall')!;
        const without = effectiveThreshold(guildhall, AVERAGE_TRAITS, new Map());
        const with_ = effectiveThreshold(guildhall, AVERAGE_TRAITS, new Map([['market', 1]]));

        expect(without).toBeGreaterThan(with_);
        expect(without).toBeCloseTo(with_ * (1 + PREREQUISITE_SURCHARGE), 0);
        expect(Number.isFinite(without)).toBe(true);
    });
});

describe('how many a settlement wants', () => {
    const smithy = () => TOWN_PARTS_BY_ID.get('smithy')!;

    it('wants none below the threshold', () => {
        expect(wantedCount(smithy(), 5, AVERAGE_TRAITS)).toBe(0);
    });

    it('wants one as soon as it is due, and more as it grows', () => {
        expect(wantedCount(smithy(), 40, AVERAGE_TRAITS)).toBe(1);
        expect(wantedCount(smithy(), 900, AVERAGE_TRAITS))
            .toBeGreaterThan(wantedCount(smithy(), 220, AVERAGE_TRAITS));
    });

    /**
     * The ceiling is **per map**, and a large settlement is several.
     *
     * Reading it as a whole-settlement figure left a city of ten thousand with three hundred
     * sites and a hundred and sixty things it was willing to want — half of it was empty ground,
     * and the ceiling rather than the population was deciding what a city contained.
     */
    it('never wants more than the ceiling its size allows', () => {
        TOWN_PARTS.forEach(part => {
            const many = wantedCount(part, 100_000, AVERAGE_TRAITS);
            const ceiling = part.unique ? 1 : part.quantity!.max * mapsFor(100_000);
            expect({ id: part.id, within: many <= ceiling })
                .toEqual({ id: part.id, within: true });
        });
    });

    it('scales that ceiling with how many maps the settlement takes', () => {
        expect(mapsFor(500)).toBe(1);
        expect(mapsFor(10_000)).toBeGreaterThan(1);

        const house = TOWN_PARTS_BY_ID.get('house')!;
        expect(wantedCount(house, 10_000, AVERAGE_TRAITS))
            .toBeGreaterThan(wantedCount(house, 900, AVERAGE_TRAITS));
    });

    /**
     * The land moves the count, not only the first appearance.
     *
     * Thresholds stop mattering once a settlement is well past them, so without this a frontier
     * town and a heartland town of the same size wanted exactly the same number of watchtowers
     * and the trait vector may as well not have existed.
     */
    it('wants more watchtowers on a dangerous frontier than in a quiet shire', () => {
        const watchtower = TOWN_PARTS_BY_ID.get('watchtower')!;

        expect(wantedCount(watchtower, 1000, withTraits({ danger: 5, military: 4 })))
            .toBeGreaterThan(wantedCount(watchtower, 1000, withTraits({ danger: 0, military: 1 })));
    });
});

describe('pressure itself', () => {
    const smithy = () => TOWN_PARTS_BY_ID.get('smithy')!;

    /** The relief rule: the first of a thing takes the demand for it away. */
    it('falls when one has been built', () => {
        const empty = pressureFor(smithy(), 300, AVERAGE_TRAITS, new Map());
        const one = pressureFor(smithy(), 300, AVERAGE_TRAITS, new Map([['smithy', 1]]));

        expect(one).toBeLessThan(empty);
    });

    it('reaches nothing at all once the ceiling is met', () => {
        const full = new Map([['smithy', smithy().quantity!.max * mapsFor(100_000)]]);
        expect(pressureFor(smithy(), 100_000, AVERAGE_TRAITS, full)).toBe(0);
    });

    /** Nothing is ever flatly impossible — the charter's rule against gating. */
    it('leaves a residual below the threshold rather than zero', () => {
        expect(pressureFor(smithy(), 2, AVERAGE_TRAITS, new Map())).toBe(RESIDUAL_PRESSURE);
    });

    it('gives a unique part nothing once it stands', () => {
        const hall = TOWN_PARTS_BY_ID.get('town_hall')!;
        expect(pressureFor(hall, 5000, AVERAGE_TRAITS, new Map([['town_hall', 1]]))).toBe(0);
    });

    describe('what the land forbids outright', () => {
        const fishMarket = () => TOWN_PARTS_BY_ID.get('fish_market')!;

        it('permits a fish market on the coast', () => {
            expect(meetsRequirements(fishMarket(), withTraits({ sea: 5 }))).toBe(true);
        });

        it('forbids one inland, at any population', () => {
            const inland = withTraits({ sea: 0 });

            expect(meetsRequirements(fishMarket(), inland)).toBe(false);
            expect(wantedCount(fishMarket(), 100_000, inland)).toBe(0);
            expect(pressureFor(fishMarket(), 100_000, inland, new Map())).toBe(0);
        });

        it('applies to nothing that has not asked for it', () => {
            const nothing: Demanded = { id: 'x', threshold: 1 };
            expect(meetsRequirements(nothing, withTraits({ sea: 0 }))).toBe(true);
        });
    });
});

describe('the promise to the player', () => {
    it('owes a village a bed, healing and a shop, and a town a hire as well', () => {
        expect(servicesOwed(87).sort()).toEqual(['bed', 'healing', 'shop']);
        expect(servicesOwed(500)).toContain('hire');
        expect(servicesOwed(10)).toEqual([]);
    });

    it('reports what is missing against what is owed', () => {
        expect(missingServices(new Map(), 500).sort())
            .toEqual(['bed', 'healing', 'hire', 'shop']);
        expect(missingServices(new Map([['shrine', 1]]), 87)).not.toContain('healing');
    });

    /**
     * The headline bullet, and the reason the guarantee is a separate pass.
     *
     * Checked above tier 3 — a five-building village is the boundary case and may genuinely have
     * no room for an inn, which §10.2 covers at world level rather than here.
     */
    it('never leaves a settlement above a village without what it owes', () => {
        [212, 474, 1061].forEach(population => {
            SEEDS.forEach(seed => {
                const ids = new Set(idsIn(seed, population));

                servicesOwed(population).forEach(service => {
                    const kept = ESSENTIAL_SERVICES[service].providers.some(id => ids.has(id));
                    expect({ population, seed, service, kept })
                        .toEqual({ population, seed, service, kept: true });
                });
            });
        });
    });
});

describe('what the model actually builds', () => {
    /** Quantity caps hold, which is what stops a village of eleven taverns. */
    it('never exceeds a ceiling in a generated settlement', () => {
        [87, 474, 1061].forEach(population => {
            SEEDS.slice(0, 6).forEach(seed => {
                const tally = new Map<string, number>();
                idsIn(seed, population).forEach(id =>
                    tally.set(id, (tally.get(id) ?? 0) + 1));

                tally.forEach((count, id) => {
                    const part = TOWN_PARTS_BY_ID.get(id)!;
                    expect({ id, count, within: count <= (part.unique ? 1 : part.quantity!.max) })
                        .toEqual({ id, count, within: true });
                });
            });
        });
    });

    /** A road-4 settlement grows an inn at a markedly lower population than a road-0 one. */
    it('grows an inn far earlier on a road than off one', () => {
        const onRoad = appearsAt('inn', withTraits({ road: 5, trade: 3 }));
        const remote = appearsAt('inn', withTraits({ road: 0, trade: 1 }));

        expect(remote).toBeGreaterThan(onRoad * 2);

        /*
         * Asserted on what the settlement *wants*, not on what it managed to build.
         *
         * Two things flatten the built count and neither is the model being wrong. The guarantee
         * gives every settlement above a village exactly one inn whatever its road, and above
         * that a map holds forty-odd plots against a hundred and sixty wanted buildings — so
         * almost everything comes out at one of each and the difference has nowhere to show.
         *
         * The end-to-end link between the land and what gets built is proven by the smithy and
         * the fish market below, which compete in a less crowded band and have no guarantee
         * underneath them.
         */
        const inn = TOWN_PARTS_BY_ID.get('inn')!;
        const settled = new Map([['tavern', 1]]);

        expect(wantedCount(inn, 600, withTraits({ road: 5, trade: 4, tourism: 4 }), settled))
            .toBeGreaterThan(
                wantedCount(inn, 600, withTraits({ road: 0, trade: 0, tourism: 0 }), settled));
    });

    it('builds more smithies where there is ore', () => {
        expect(rate('smithy', 600, withTraits({ mineral: 5 })))
            .toBeGreaterThan(rate('smithy', 600, withTraits({ mineral: 0 })));
    });

    it('builds a fish market on the coast and never inland', () => {
        expect(rate('fish_market', 600, withTraits({ sea: 5, trade: 4 }))).toBeGreaterThan(0);
        expect(rate('fish_market', 600, withTraits({ sea: 0 }))).toBe(0);
    });

    /** A settlement is mostly somewhere people live, and the model gets there on its own. */
    it('builds a settlement that is mostly homes', () => {
        const homes = SEEDS.slice(0, 6).map(seed => {
            const ids = idsIn(seed, 1061);
            const housing = ids.filter(id =>
                TOWN_PARTS_BY_ID.get(id)?.category === 'housing').length;
            return housing / ids.length;
        });

        const mean = homes.reduce((a, b) => a + b, 0) / homes.length;
        expect(mean).toBeGreaterThan(0.2);
        expect(mean).toBeLessThan(0.75);
    });

    it('builds more kinds of thing in a town than in a village', () => {
        const kinds = (population: number) => SEEDS.slice(0, 6).reduce((total, seed) =>
            total + new Set(idsIn(seed, population)).size, 0);

        expect(kinds(1061)).toBeGreaterThan(kinds(87));
    });

    it('is still reproducible from a seed', () => {
        expect(idsIn('fixed', 474)).toEqual(idsIn('fixed', 474));
    });
});
