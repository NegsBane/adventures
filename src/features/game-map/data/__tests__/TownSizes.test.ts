/**
 * Population, and everything derived from it.
 *
 * Step 3 of `docs/Town-Generation-Plan.md`. The five bullets under its **Verification** heading
 * are the five `describe` blocks below.
 *
 * The share table in §2.2 of `Town-Generation.md` is a *design decision* — the mode is a
 * village, a camp is rare, a major city is rarer. It is asserted here rather than left as prose,
 * because a distribution nobody checks is a distribution that drifts the first time somebody
 * tunes a constant.
 */

import {
    TOWN_TIERS, RENDERABLE_TIERS, RENDERABLE_POPULATION, MAX_POPULATION, MAP_BUDGET,
    MAX_TOWN_WIDTH, MAX_TOWN_HEIGHT,
    tierFor, extentFor, areaFor, cellsPerResident, sizeFor, pickPopulation, pickTownSize
} from '../TownSizes';
import { quartersFor } from '../CityGeneration';
import { createRng } from '../../../../shared/utils/Rng';

const draw = (difficulty: number, count = 10_000) =>
    Array.from({ length: count }, (_, i) => pickPopulation(createRng(`p${i}`), difficulty));

describe('the tier table', () => {
    it('is a naming device with no dimensions on it', () => {
        TOWN_TIERS.forEach(tier => {
            expect(tier).not.toHaveProperty('width');
            expect(tier).not.toHaveProperty('height');
            expect(tier.name.length).toBeGreaterThan(3);
        });
    });

    it('runs from a camp to a major city without a gap', () => {
        expect(TOWN_TIERS).toHaveLength(11);
        TOWN_TIERS.slice(1).forEach((tier, index) => {
            expect(tier.from).toBeGreaterThan(TOWN_TIERS[index].from);
        });
    });

    /** The boundaries are where a name changes, so they are what is worth checking. */
    it('names a settlement by the band its population falls in', () => {
        TOWN_TIERS.forEach((tier, index) => {
            expect(tierFor(tier.from).id).toBe(tier.id);

            const next = TOWN_TIERS[index + 1];
            if (next) {
                expect(tierFor(next.from - 1).id).toBe(tier.id);
                expect(tierFor(next.from).id).toBe(next.id);
            }
        });
    });

    it('calls anything below the smallest band a camp', () => {
        expect(tierFor(0).id).toBe('camp');
        expect(tierFor(-5).id).toBe('camp');
    });

    /** A hamlet has no wall because nobody would build one. */
    it('walls the larger tiers and leaves the smaller ones open', () => {
        expect(TOWN_TIERS.find(tier => tier.id === 'hamlet')?.walled).toBe(false);
        expect(TOWN_TIERS.find(tier => tier.id === 'town')?.walled).toBe(true);

        const firstWalled = TOWN_TIERS.findIndex(tier => tier.walled);
        TOWN_TIERS.slice(firstWalled).forEach(tier => expect(tier.walled).toBe(true));
        TOWN_TIERS.slice(0, firstWalled).forEach(tier => {
            expect(tier.walled).toBe(false);
            expect(tier.gates).toBe(0);
        });
    });
});

describe('extent derived from population', () => {
    it('spreads a hamlet more thinly than a town', () => {
        expect(cellsPerResident(30)).toBeGreaterThan(cellsPerResident(1000));
    });

    it('grows with population, all the way up', () => {
        [10, 50, 200, 700, 1000].forEach((population, index, all) => {
            if (index === 0) return;
            expect(areaFor(population)).toBeGreaterThan(areaFor(all[index - 1]));
        });
    });

    /**
     * Calibrated against the maps the game already drew.
     *
     * A hundred people lands near the old hamlet's 55x41 and a thousand near the old
     * metropolis's 167x115, so this step changed how a size is *chosen* without changing what a
     * settlement looks like when you walk into one.
     */
    it('matches the sizes the game shipped before', () => {
        expect(areaFor(100)).toBeGreaterThan(2_200);
        expect(areaFor(100)).toBeLessThan(3_400);
        expect(areaFor(1000)).toBeGreaterThan(17_000);
        expect(areaFor(1000)).toBeLessThan(21_000);
    });

    it('gives every extent an odd width and height, so the centre is a cell', () => {
        [1, 7, 40, 300, 1000, 5000].forEach(population => {
            const { width, height } = extentFor(population);
            expect(width % 2).toBe(1);
            expect(height % 2).toBe(1);
        });
    });

    it('keeps settlements wider than they are tall', () => {
        [40, 300, 1000].forEach(population => {
            const { width, height } = extentFor(population);
            expect(width).toBeGreaterThan(height);
        });
    });

    /**
     * A floor under the smallest tiers.
     *
     * Five people at forty cells each is thirteen by nine, and the outline is inset two cells
     * from that — nothing fits, and a camp drew as an empty clearing.
     */
    it('never draws a settlement too small to put anything in', () => {
        expect(areaFor(1)).toBeGreaterThanOrEqual(300);
        expect(extentFor(1).width).toBeGreaterThanOrEqual(19);
    });
});

describe('the render cap', () => {
    it('never exceeds the budget, at any population', () => {
        [1, 100, 1000, RENDERABLE_POPULATION, 50_000].forEach(population => {
            const { width, height } = extentFor(Math.min(population, RENDERABLE_POPULATION));
            expect(width * height).toBeLessThanOrEqual(MAP_BUDGET * 1.05);
            expect(width).toBeLessThanOrEqual(MAX_TOWN_WIDTH);
            expect(height).toBeLessThanOrEqual(MAX_TOWN_HEIGHT);
        });
    });

    it('is the largest population that still fits', () => {
        expect(areaFor(RENDERABLE_POPULATION)).toBeLessThanOrEqual(MAP_BUDGET);
        expect(areaFor(RENDERABLE_POPULATION + 1)).toBeGreaterThan(MAP_BUDGET);
    });

    it('lists the tiers that can be drawn today', () => {
        expect(RENDERABLE_TIERS.length).toBeGreaterThan(5);
        expect(RENDERABLE_TIERS.length).toBeLessThan(TOWN_TIERS.length);
        RENDERABLE_TIERS.forEach(tier =>
            expect(tier.from).toBeLessThanOrEqual(RENDERABLE_POPULATION));
    });

    /** Recorded honestly: a forced City keeps a city's population and a drawable map. */
    it('keeps a forced large tier honest about its population', () => {
        const city = sizeFor(10_000);

        expect(city.id).toBe('city');
        expect(city.population).toBe(10_000);
        expect(city.width * city.height).toBeLessThanOrEqual(MAP_BUDGET * 1.05);
    });

    /**
     * The cap that is left, now that Step 8 has lifted the other one.
     *
     * `RENDERABLE_POPULATION` used to bound the *draw*, because anything larger had nowhere
     * to be drawn. It now bounds only what fits on a single map; the draw runs to the top of
     * the distribution and a settlement past one map becomes several quarters.
     */
    it('draws settlements past what one map can hold', () => {
        const populations = draw(1, 4000);

        expect(populations.every(population => population <= MAX_POPULATION)).toBe(true);
        expect(populations.some(population => population > RENDERABLE_POPULATION)).toBe(true);
    });

    it('gives a settlement one map until it will not fit on one', () => {
        expect(quartersFor(RENDERABLE_POPULATION)).toBe(1);
        expect(quartersFor(RENDERABLE_POPULATION * 4)).toBeGreaterThan(1);
    });
});

describe('the shape of the distribution', () => {
    /**
     * The share table from `Town-Generation.md` §2.2, allowing for the render cap.
     *
     * Every figure in the framework, now that Step 8 has lifted the cap that used to fold the
     * whole upper tail into Town. A city is half a percent of settlements and a major city a
     * fifth of one, which is what makes finding either mean something.
     */
    it('matches the design table within a few percent', () => {
        const populations = draw(1);
        const share = (id: string) =>
            (populations.filter(p => tierFor(p).id === id).length / populations.length) * 100;

        const close = (actual: number, expected: number, slack = 3) => {
            expect(actual).toBeGreaterThan(expected - slack);
            expect(actual).toBeLessThan(expected + slack);
        };

        close(share('camp'), 1.9);
        close(share('homestead'), 9.4);
        close(share('hamlet'), 14.8);
        close(share('village'), 25.4);
        close(share('large_village'), 16.5);
        close(share('small_town'), 17.0);
        close(share('town'), 7.9);
        close(share('large_town'), 4.2);
        close(share('small_city'), 2.2);
        close(share('city'), 0.5, 1);
        close(share('major_city'), 0.2, 1);
    });

    it('makes a village the commonest thing in the world', () => {
        const populations = draw(1);
        const counts = TOWN_TIERS.map(tier => ({
            id: tier.id,
            n: populations.filter(p => tierFor(p).id === tier.id).length
        }));
        const commonest = counts.reduce((best, entry) => (entry.n > best.n ? entry : best));

        expect(commonest.id).toBe('village');
    });

    /**
     * The frontier gets camps and holdfasts; the great towns are in the settled middle.
     *
     * A mean rather than a threshold count, because the claim is about the whole distribution
     * shifting rather than about any one tier disappearing — nothing is ruled out anywhere.
     */
    it('makes settlements smaller the further out they are', () => {
        const mean = (difficulty: number) => {
            const populations = draw(difficulty, 2000);
            return populations.reduce((a, b) => a + b, 0) / populations.length;
        };

        expect(mean(1)).toBeGreaterThan(mean(5));
        expect(mean(5)).toBeGreaterThan(mean(10));
    });

    it('still allows a surprising town on the frontier', () => {
        expect(draw(10, 3000).some(population => population >= 300)).toBe(true);
    });

    it('is reproducible from a seed', () => {
        expect(pickPopulation(createRng('here'), 3)).toBe(pickPopulation(createRng('here'), 3));
        expect(pickTownSize(createRng('here'), 3)).toEqual(pickTownSize(createRng('here'), 3));
    });
});
