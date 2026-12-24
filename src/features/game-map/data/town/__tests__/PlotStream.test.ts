/**
 * The plot stream, and the guarantee it exists for.
 *
 * Step 6 of `docs/Town-Generation-Plan.md`. The headline bullet is **monotonicity** — a larger
 * settlement contains the smaller one rather than replacing it — and it is the kind of property
 * that is easy to break and completely invisible when broken, because both settlements look
 * perfectly reasonable on their own.
 *
 * So it is tested over many seeds and many population pairs, and it is treated as build-breaking.
 */

import {
    streamPlots, bounds, plotsFor, populationAt, poolForRing, CELLS_PER_PLOT
} from '../PlotStream';
import { generateCityLevel } from '../../CityGeneration';
import { ESSENTIAL_SERVICES } from '../Pressure';
import { TOWN_PARTS_BY_ID } from '../../TownElements';
import { RENDERABLE_POPULATION, areaFor } from '../../TownSizes';
import { createRng } from '../../../../../shared/utils/Rng';

const GAP = 2;

const SEEDS = Array.from({ length: 60 }, (_, i) => createRng(`stream${i}`).seed);

const key = (site: { x: number; y: number; width: number; height: number }) =>
    `${site.x},${site.y},${site.width}x${site.height}`;

describe('the stream itself', () => {
    it('gives back what was asked for, when there is room', () => {
        expect(streamPlots(SEEDS[0], 20, GAP)).toHaveLength(20);
    });

    it('is the same stream every time', () => {
        expect(streamPlots(SEEDS[1], 25, GAP))
            .toEqual(streamPlots(SEEDS[1], 25, GAP));
    });

    it('is a different stream for a different seed', () => {
        expect(streamPlots(SEEDS[1], 25, GAP))
            .not.toEqual(streamPlots(SEEDS[2], 25, GAP));
    });

    it('never lets two sites crowd each other', () => {
        SEEDS.slice(0, 10).forEach(seed => {
            const sites = streamPlots(seed, 40, GAP);

            sites.forEach((a, i) => sites.slice(i + 1).forEach(b => {
                const apart =
                    a.x - GAP >= b.x + b.width || a.x + a.width + GAP <= b.x ||
                    a.y - GAP >= b.y + b.height || a.y + a.height + GAP <= b.y;
                expect({ a: key(a), b: key(b), apart }).toEqual({ a: key(a), b: key(b), apart: true });
            }));
        });
    });

    /** Nearest-first, which is what makes the oldest buildings the innermost ones. */
    it('works outward from the nucleus', () => {
        const sites = streamPlots(SEEDS[3], 40, GAP);
        const reach = (i: number) => Math.hypot(sites[i].x, sites[i].y);

        const early = reach(1) + reach(2) + reach(3);
        const late = reach(37) + reach(38) + reach(39);

        expect(late).toBeGreaterThan(early * 2);
    });

    it('starts at the nucleus itself', () => {
        const first = streamPlots(SEEDS[4], 10, GAP)[0];

        expect(Math.abs(first.x)).toBeLessThanOrEqual(first.width);
        expect(Math.abs(first.y)).toBeLessThanOrEqual(first.height);
        expect(first.index).toBe(0);
    });

    it('labels each site with how far out it is', () => {
        const sites = streamPlots(SEEDS[5], 40, GAP);

        expect(sites[0].ring).toBe(0);
        expect(Math.max(...sites.map(site => site.ring))).toBeGreaterThan(0);
    });

    /**
     * Plot size is a property of the ring, not of the settlement.
     *
     * The pool used to be chosen by population — small plots for a hamlet, large for a town —
     * which resized every building in the place the moment it grew past a tier boundary.
     */
    it('gives the middle of town the room and the lanes behind it less', () => {
        const middle = poolForRing(0);
        const edge = poolForRing(5);

        expect(Math.max(...middle.widths)).toBeGreaterThan(Math.max(...edge.widths));
        expect(Math.min(...middle.heights)).toBeGreaterThanOrEqual(Math.min(...edge.heights));
    });

    it('sizes a site from its ring alone', () => {
        const sites = streamPlots(SEEDS[6], 40, GAP);

        sites.slice(1).forEach(site => {
            const pool = poolForRing(site.ring);
            expect(pool.widths).toContain(site.width);
            expect(pool.heights).toContain(site.height);
        });
    });
});

/**
 * The guarantee.
 *
 * §7.3 of the framework, §10.3 of its guarantees, and the reason the game never has to persist a
 * town's layout: the same seed at a larger population *is* the grown town.
 */
describe('monotonic growth', () => {
    it('never moves a site that was already there', () => {
        SEEDS.forEach(seed => {
            [[3, 9], [9, 25], [25, 60], [4, 60], [1, 40]].forEach(([fewer, more]) => {
                const small = streamPlots(seed, fewer, GAP);
                const large = streamPlots(seed, more, GAP);

                expect({ seed, fewer, sites: large.slice(0, small.length).map(key) })
                    .toEqual({ seed, fewer, sites: small.map(key) });
            });
        });
    });

    it('holds for every pair of sizes on a single seed', () => {
        const full = streamPlots(SEEDS[7], 50, GAP);

        for (let take = 1; take <= 50; take++) {
            expect(streamPlots(SEEDS[7], take, GAP)).toEqual(full.slice(0, take));
        }
    });

    /** Reservations are consumed on acceptance, so they must not break the prefix either. */
    it('holds when the first few sites are reserved shapes', () => {
        const reserved = [{ width: 9, height: 8 }, { width: 9, height: 8 }];

        SEEDS.slice(0, 20).forEach(seed => {
            const small = streamPlots(seed, 6, GAP, reserved);
            const large = streamPlots(seed, 30, GAP, reserved);

            expect(large.slice(0, small.length).map(key)).toEqual(small.map(key));
        });
    });

    /**
     * And all the way through the generator: the ground a settlement is built on never moves.
     *
     * Measured **from the nucleus**, which is the only frame in which the claim can be true. The
     * grid is fitted round the sites, so its top-left corner moves outward as a settlement grows
     * — every absolute coordinate shifts, and nothing has actually moved. The nucleus is the
     * thing that stays put, which is why  reports where it landed.
     */
    it('never moves or resizes a plot the settlement already had', () => {
        const laidOut = (seed: string, population: number) => {
            const town = generateCityLevel({ rng: createRng(seed), name: 'x', difficulty: 4, population });
            return town.plots.map(plot => ({
                x: plot.x - town.nucleus.x,
                y: plot.y - town.nucleus.y,
                width: plot.width,
                height: plot.height
            }));
        };

        ['m0', 'm1', 'm2', 'm3', 'm4', 'm5'].forEach(seed => {
            [[40, 120], [120, 400], [400, 900]].forEach(([fewer, more]) => {
                const small = laidOut(seed, fewer);
                const large = laidOut(seed, more);

                expect({ seed, fewer, kept: large.slice(0, small.length) })
                    .toEqual({ seed, fewer, kept: small });
            });
        });
    });

    /**
     * And what stands on it changes only where the promise made it change.
     *
     * The guarantee (§10.2) is an explicit **exception** to monotonicity, and the attempt to
     * remove the exception is what proved it has to be one. The guarantee converts the most
     * expendable building in town; ordering that by how much the settlement still wants each one
     * made it depend on population outright, and ordering it by age — the newest building, which
     * is a property of the stream — only moves the problem, because which building is newest
     * depends on how many there are.
     *
     * So the exception is stated and bounded instead: **the ground never moves, and at most one
     * standing building per essential service is converted to keep the promise.** Four buildings
     * out of a town, for a reason the player can see, against a settlement that grows into one it
     * cannot use.
     */
    it('converts at most one standing building per promise it has to keep', () => {
        const built = (seed: string, population: number) =>
            generateCityLevel({ rng: createRng(seed), name: 'x', difficulty: 4, population })
                .parts.filter(placed => !placed.nucleus).map(placed => placed.part.id);

        ['m0', 'm1', 'm2', 'm3', 'm4', 'm5'].forEach(seed => {
            [[40, 120], [120, 400], [400, 900]].forEach(([fewer, more]) => {
                const small = built(seed, fewer);
                const large = built(seed, more).slice(0, small.length);

                /*
                 * A declared upgrade is not a change; it is what growth looks like.
                 *
                 * §7.4 — a settlement that outgrows its chapel rebuilds on the same ground,
                 * so that plot holds a temple and the chapel has moved to the newer plot the
                 * temple would otherwise have taken. Both ends of that swap are accounted
                 * for here, and neither is counted against the guarantee.
                 */
                /*
                 * Followed all the way down, because a chain can be longer than one rung.
                 *
                 * The catalogue build-out gave the framework's ladders their missing middles —
                 * a tutor's room becomes a school becomes a library — so a plot measured at
                 * four hundred people and again at nine hundred can be two promotions along
                 * rather than one. That is still growth, and counting it as an arbitrary
                 * change was the accounting being narrower than the rule it enforces.
                 */
                const grewInto = (from: string, to: string): boolean => {
                    const seen = new Set<string>();
                    let at: string | undefined = to;

                    while (at && !seen.has(at)) {
                        seen.add(at);
                        at = TOWN_PARTS_BY_ID.get(at)?.upgradeOf;
                        if (at === from) return true;
                    }

                    return false;
                };

                /**
                 * The building at the bottom of whatever ladder this part is on.
                 *
                 * Two parts that grew from the same root are the *same plot growing*, even
                 * though neither grew into the other: a moot hall becomes a town hall in one
                 * settlement and a courthouse in another, and which of them a given plot ends
                 * up holding depends on how large the place got. That is still §7.4's rebuild
                 * on old ground, and counting it as an arbitrary change was the accounting
                 * being narrower than the rule — the build-out took the catalogue from nine
                 * chains to thirty-eight and several of them now share a first rung.
                 */
                const rootOf = (id: string): string => {
                    const seen = new Set<string>();
                    let at = id;

                    while (!seen.has(at)) {
                        seen.add(at);
                        const next = TOWN_PARTS_BY_ID.get(at)?.upgradeOf;
                        if (next === undefined) return at;
                        at = next;
                    }

                    return at;
                };

                const isGrowth = (before: string, after: string) =>
                    grewInto(before, after) || grewInto(after, before)
                    || rootOf(before) === rootOf(after);

                const changed = small
                    .filter((id, i) => id !== large[i] && !isGrowth(id, large[i]))
                    .length;
                const allowed = Object.keys(ESSENTIAL_SERVICES).length;

                expect({ seed, fewer, more, changed, within: changed <= allowed })
                    .toEqual({ seed, fewer, more, changed, within: true });
            });
        });
    });
});

describe('how many buildings a population wants', () => {
    it('never goes down as the population goes up', () => {
        let previous = 0;
        for (let population = 1; population <= RENDERABLE_POPULATION; population += 7) {
            const plots = plotsFor(population);
            expect(plots).toBeGreaterThanOrEqual(previous);
            previous = plots;
        }
    });

    it('holds the density the generator had before the stream replaced it', () => {
        [100, 400, 1000].forEach(population => {
            const perPlot = areaFor(population) / plotsFor(population);
            expect(perPlot).toBeGreaterThan(CELLS_PER_PLOT * 0.7);
            expect(perPlot).toBeLessThan(CELLS_PER_PLOT * 1.7);
        });
    });

    /**
     * The spiral and the density have to agree, or the measured map drifts from its target.
     *
     * Asserted over a whole settlement rather than on `SPACING` alone, because the spiral no
     * longer covers equal area per site — Step 7 spreads the outer rings, so the ground a site
     * gets depends on how far out it is and only the average is meaningful.
     */
    it('covers about the ground per building that it claims to', () => {
        const perSite = (count: number) => {
            const sites = streamPlots(SEEDS[11], count, GAP);
            const reach = Math.max(...sites.map(site => Math.hypot(site.x, site.y)));
            return (Math.PI * reach ** 2) / count;
        };

        [12, 30, 50].forEach(count => {
            expect(perSite(count)).toBeGreaterThan(CELLS_PER_PLOT * 0.5);
            expect(perSite(count)).toBeLessThan(CELLS_PER_PLOT * 2);
        });
    });

    /**
     * And the middle is denser than the edge, which is the point of Step 7.
     *
     * Measured as ground per building in the inner half against the outer half: a settlement laid
     * out at constant density scores the same on both, and one that grew scores less inside.
     */
    it('packs the old middle and loosens the newer edge', () => {
        const sites = streamPlots(SEEDS[12], 48, GAP);
        const reach = (site: typeof sites[0]) => Math.hypot(site.x, site.y);
        const half = Math.max(...sites.map(reach)) / 2;

        const inner = sites.filter(site => reach(site) <= half).length;
        const outer = sites.length - inner;

        const innerGround = (Math.PI * half ** 2) / inner;
        const outerGround = (Math.PI * (Math.max(...sites.map(reach)) ** 2 - half ** 2)) / outer;

        expect(outerGround).toBeGreaterThan(innerGround);
    });

    describe('and the other way round', () => {
        it('answers with the population that wanted that many', () => {
            [1, 4, 12, 30].forEach(nth => {
                expect(plotsFor(populationAt(nth))).toBeGreaterThanOrEqual(nth);
            });
        });

        it('never goes down as the count goes up', () => {
            let previous = 0;
            for (let nth = 1; nth < 60; nth++) {
                const population = populationAt(nth);
                expect(population).toBeGreaterThanOrEqual(previous);
                previous = population;
            }
        });

        it('is a small settlement for a small count and a large one for a large count', () => {
            expect(populationAt(1)).toBeLessThan(50);
            expect(populationAt(45)).toBeGreaterThan(700);
        });
    });
});

describe('measuring the ground a settlement covers', () => {
    it('encloses every site, with the margin asked for', () => {
        const sites = streamPlots(SEEDS[9], 30, GAP);
        const box = bounds(sites, 3);

        sites.forEach(site => {
            expect(site.x - 3).toBeGreaterThanOrEqual(box.left);
            expect(site.y - 3).toBeGreaterThanOrEqual(box.top);
            expect(site.x + site.width + 3).toBeLessThanOrEqual(box.right);
            expect(site.y + site.height + 3).toBeLessThanOrEqual(box.bottom);
        });
    });

    it('gives an empty settlement a margin rather than nothing', () => {
        expect(bounds([], 4)).toEqual({ left: -4, top: -4, right: 4, bottom: 4 });
    });
});
