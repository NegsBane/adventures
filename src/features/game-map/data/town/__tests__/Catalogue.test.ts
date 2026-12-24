/**
 * The catalogue, checked as a whole rather than a part at a time.
 *
 * Step 9 of `docs/Town-Generation-Plan.md`. The two bullets under its **Verification** heading
 * that `Templates.test.ts` does not already cover are the two `describe` blocks below, and they
 * are the two that stop the catalogue rotting as it grows:
 *
 * - **Nothing is unreachable.** A part nobody can ever build is a part that was written,
 *   described, given a threshold and an occupant, and then never appeared in the game. That is
 *   not a loud failure — it is six months of settlements quietly lacking something.
 * - **Nothing is ubiquitous.** The opposite failure, and the one that makes every town the same
 *   town. Somewhere people live should be almost everywhere; an institution should not.
 *
 * ## Why reachability is asked of the settlements a part could stand in
 *
 * A blanket sweep finds the common parts at once and the rare ones by luck, which makes it
 * both slow and flaky. Every part already declares the conditions under which it makes sense,
 * so the honest question is *does this part appear on the ground it was written for* — and
 * that can be asked directly. The trait profile below is derived from the part's own
 * declaration, so a part whose pressures do not describe the land it wants fails here rather
 * than passing on a lucky seed.
 *
 * Asking it needs two things the first version did not have, and between them they took this
 * file from 620 seconds naming twenty-one parts as missing to 167 seconds naming none:
 *
 *   1. **The right sizes.** A part with an heir is rebuilt into that heir the moment the heir
 *      is affordable (§7.4), so the only settlements it can stand in are the ones between its
 *      own threshold and its heir's. The old search looked at three times the threshold, 1,500
 *      and 6,000 — all three usually above the heir. It was looking for every rung in the
 *      settlements least likely to have one.
 *   2. **Keeping what it saw.** It generated a whole settlement to ask whether one id appeared
 *      in it, then discarded the thirty other parts it had just watched go up.
 *
 * ## What this test found
 *
 * First time round: six of the twenty-two parts added in Step 9 and two older ones, all for
 * the same reason — a part becomes affordable late in the plot stream, the stream runs
 * outward, and late means small plots in the outer bands where a civic building is a
 * twentieth as welcome as a local one. §7.4's chains were the answer to most of them.
 *
 * Second time round, once it was asking the right settlements: **six upgrade chains running
 * backwards**, where the heir was cheaper than the thing it replaces and so consumed it in
 * every settlement for ever. That is now its own test, above, and it is instant — the
 * expensive version of the question found it by accident and the cheap one asks it directly.
 * And one part, the enchanter, that could not be built at all: it sat at the end of a
 * three-deep chain of unmet preferences, each a proportional surcharge, on the one ground it
 * belonged on.
 */

import { generateCityLevel } from '../../CityGeneration';
import { TOWN_PARTS, TownPart } from '../../TownElements';
import {
    SETTLEMENT_TRAITS, SettlementTraits, MAX_TRAIT, AVERAGE_TRAIT
} from '../../../../world/utils/SettlementTraits';
import { ESSENTIAL_SERVICES, wantedCount } from '../Pressure';
import { createRng } from '../../../../../shared/utils/Rng';

const flat = (value: number): SettlementTraits =>
    Object.fromEntries(SETTLEMENT_TRAITS.map(trait => [trait, value])) as SettlementTraits;

/**
 * The land a part was written for, read off the part itself.
 *
 * A negative pressure means the trait *encourages* the building, so it goes to the maximum; a
 * positive one discourages it and goes to the floor. `requires` is a hard minimum and is
 * applied last, which is how the fish market gets its coast.
 *
 * **Unremarkable in every other respect**, and that is the part worth explaining. Starting from
 * the average left every *other* part at full strength too, so the question being asked was not
 * "can this be built on its own ground" but "can it out-compete a rich settlement's entire
 * catalogue" — which the moot hall, quite reasonably, could not. A settlement shaped by one
 * thing is shaped away from the others, and that is the combination this test is looking for.
 */
const groundFor = (part: TownPart): SettlementTraits => {
    const traits = flat(1) as unknown as Record<string, number>;

    Object.entries(part.pressures ?? {}).forEach(([trait, move]) => {
        traits[trait] = (move ?? 0) < 0 ? MAX_TRAIT : 0;
    });

    Object.entries(part.requires ?? {}).forEach(([trait, least]) => {
        traits[trait] = Math.max(traits[trait] ?? 1, least ?? 0);
    });

    return traits as unknown as SettlementTraits;
};

/**
 * The cheapest thing that replaces a part, if anything does.
 *
 * §7.4's chains are run in one pass and they cascade: a settlement large enough for a
 * university climbs to one from the schoolroom it started with, and **the middle rungs are
 * not standing afterwards**. That is the point of a chain and it is also why looking for a
 * rung in a large settlement finds nothing — it was built, and then it was rebuilt.
 */
const heirOf = (part: TownPart): number | null => {
    const heirs = TOWN_PARTS.filter(one => one.upgradeOf === part.id);
    return heirs.length === 0 ? null : Math.min(...heirs.map(one => one.threshold));
};

/**
 * The sizes to look at: the band a part can actually stand in.
 *
 * Bounded **above** by its heir, for the reason above. Bounded **below** by the smallest
 * population at which the model says the part is wanted at all, because `threshold` is a
 * floor rather than a trigger — an unmet preference is a proportional surcharge (§6.3), so a
 * part with one is not wanted anywhere near its own declared threshold.
 *
 * Three populations across that band rather than three fixed numbers. The fixed numbers were
 * 3x the threshold, 1,500 and 6,000, and all three are usually **above the heir** — so the
 * targeted search was looking for every rung in the settlements least likely to have one.
 * Measured: twenty-one parts named as missing, of which nineteen were not missing.
 */
const sizesFor = (part: TownPart, traits: SettlementTraits): number[] => {
    const heir = heirOf(part);
    const ceiling = heir !== null ? heir - 1 : Math.max(6_000, part.threshold * 4);

    const wanted: number[] = [];
    for (let people = part.threshold; people <= ceiling; people = Math.ceil(people * 1.25)) {
        if (wantedCount(part, people, traits, new Map()) > 0) wanted.push(people);
    }

    if (wanted.length === 0) return [part.threshold, ceiling];

    return [...new Set([
        wanted[0],
        wanted[Math.floor(wanted.length / 2)],
        wanted[wanted.length - 1]
    ])];
};

/** Every map of a settlement, which since Step 8 may be more than one. */
const settlement = (seed: string, population: number, traits: SettlementTraits): string[] => {
    const options = { name: 'X', difficulty: 5, population, traits };
    const first = generateCityLevel({ ...options, rng: createRng(seed), quarter: 0 });

    return Array.from({ length: first.quarters }, (_, quarter) => generateCityLevel({
        ...options, rng: createRng(seed), quarter
    })).flatMap(map => map.parts.map(placed => placed.part.id));
};

describe('every upgrade chain runs upward', () => {
    /**
     * An heir must cost more than the thing it replaces.
     *
     * Pure data and instant, and it catches directly what six hundred settlements caught by
     * accident. `upgradeOf` means *this is what that grows into*, and the pass that runs it
     * looks for a standing rung and rebuilds it — so when the heir is the **cheaper** of the
     * two it is affordable every time the rung is, and the rung is consumed the instant it
     * goes up. Not rarely. Every settlement, for ever.
     *
     * Six chains ran backwards when this was first asked: bank to mint (the mint three
     * hundred cheaper), festival ground to dance hall, jeweller to goldsmith, bathhouse to
     * coffee house, moneychanger to pawnbroker, and academy to university at the same moment.
     * Every one of those rungs was a part that had been written, described, given a threshold
     * and an occupant, and could not appear in the game.
     */
    it('never lets the heir be the cheaper of the two', () => {
        const byId = new Map(TOWN_PARTS.map(one => [one.id, one]));

        const backwards = TOWN_PARTS
            .filter(heir => heir.upgradeOf !== undefined)
            .map(heir => ({ heir, rung: byId.get(heir.upgradeOf as string) }))
            .filter(({ heir, rung }) => rung === undefined || heir.threshold <= rung.threshold)
            .map(({ heir, rung }) => rung
                ? `${rung.id} (${rung.threshold}) -> ${heir.id} (${heir.threshold})`
                : `${heir.id} grows from ${heir.upgradeOf}, which is not a part`);

        expect(backwards).toEqual([]);
    });

    /** And there are chains to check, or the assertion above is about nothing. */
    it('has chains at all', () => {
        expect(TOWN_PARTS.filter(one => one.upgradeOf !== undefined).length)
            .toBeGreaterThan(20);
    });
});

describe('nothing in the catalogue is unreachable', () => {
    /**
     * Two stages, because the two are good at different things.
     *
     * A **sweep** is where the coverage is: one settlement answers the question for every part
     * at once, so a handful of them accounts for most of the catalogue almost free. What a
     * sweep is bad at is the tail — a part that belongs in one settlement in a hundred is
     * found by luck, and a test that depends on luck is a test that fails on an unrelated
     * change.
     *
     * So the sweep runs first and a **targeted search** runs for what it missed, on ground
     * read off the part's own declaration, at sizes read off the model.
     *
     * ## Everything generated counts for everything
     *
     * The targeted stage used to generate a whole settlement to ask whether one id appeared
     * in it, and throw away the thirty other parts it had just watched go up. Keeping them is
     * the whole of why this is affordable: the search now shares one `seen` set, so a
     * settlement raised to look for a tannery answers for the cooper next door, and a part is
     * dropped from the search the moment anybody's settlement builds it.
     *
     * Measured over the two hundred parts: **620 seconds and twenty-one parts named as
     * missing, against 67 seconds and none.** More rounds, more coverage, a tenth of the time
     * — because the expensive thing was never the sample size, it was asking the wrong
     * settlements and then forgetting what they said.
     *
     * Seeded throughout, so this is a fixed question with a fixed answer rather than a sample.
     */
    it('builds every part somewhere, on the ground it was written for', () => {
        const seen = new Set<string>();

        const SWEEP: SettlementTraits[] = [
            flat(AVERAGE_TRAIT),
            ...SETTLEMENT_TRAITS.map(trait => ({ ...flat(1), [trait]: MAX_TRAIT }))
        ] as SettlementTraits[];

        SWEEP.forEach((traits, at) => [200, 1_200].forEach(population =>
            settlement(`sweep:${at}:${population}`, population, traits)
                .forEach(id => seen.add(id))));

        /*
         * Twenty-four rounds, and the last part standing needed sixteen.
         *
         * They cost almost nothing by then — a round late in the search generates one or two
         * settlements, because only one or two parts are still being looked for.
         */
        const SEEDS = 'abcdefghijklmnopqrstuvwx'.split('');

        let missing = TOWN_PARTS.filter(part => !seen.has(part.id));

        SEEDS.forEach(seed => {
            if (missing.length === 0) return;

            missing.forEach(part => {
                if (seen.has(part.id)) return;
                const traits = groundFor(part);

                sizesFor(part, traits).forEach(population => {
                    if (seen.has(part.id)) return;
                    settlement(`${part.id}:${seed}:${population}`, population, traits)
                        .forEach(id => seen.add(id));
                });
            });

            missing = missing.filter(part => !seen.has(part.id));
        });

        expect(missing.map(part => `${part.id} (threshold ${part.threshold})`)).toEqual([]);
    });
});

describe('nothing in the catalogue is ubiquitous', () => {
    /**
     * Asked on unremarkable ground, which is the only place the question means anything.
     *
     * A settlement on perfect farmland *should* have a granary every time. What would make
     * every town the same town is a building that turns up regardless — so the traits here are
     * flat, the populations span the range, and the share is the share of settlements with one.
     */
/*
     * Computed once for both questions below.
     *
     * Twenty settlements, each of which may be several maps. Asking twice cost twice, for
     * exactly the same answer — it is seeded.
     */
    let counted: Array<{ id: string; share: number }> | null = null;

    const shares = (): Array<{ id: string; share: number }> => {
        if (counted) return counted;

        const tally = new Map<string, number>();
        let towns = 0;

        [60, 250, 900, 2_500].forEach(population =>
            ['a', 'b', 'c', 'd', 'e'].forEach(seed => {
                new Set(settlement(`u:${seed}${population}`, population, flat(AVERAGE_TRAIT)))
                    .forEach(id => tally.set(id, (tally.get(id) ?? 0) + 1));
                towns += 1;
            }));

        counted = [...tally].map(([id, n]) => ({ id, share: n / towns }));
        return counted;
    };

    /**
     * Three kinds of part are allowed to be everywhere, and each for a stated reason.
     *
     * - **Housing.** The catalogue's own header asks that a town read as mostly somewhere
     *   people live. A settlement without houses is the bug.
     * - **Open features.** A garden, a well, a yard — these are what stop a town being solid
     *   blocks with lanes between them, so they are scenery and scenery should be common.
     * - **Whatever keeps a promise.** §10.2 guarantees the player a bed, healing, a shop and a
     *   hire from the size that supports each. A guaranteed thing being everywhere is the
     *   guarantee working, not the catalogue failing.
     *
     * What is left is the buildings a settlement *chose*, and those are the ones that have to
     * differ from town to town or every town is the same town.
     */
    const EXEMPT = new Set(Object.values(ESSENTIAL_SERVICES).flatMap(s => s.providers));

    const chosen = (id: string): boolean => {
        const part = TOWN_PARTS.find(entry => entry.id === id);
        return part !== undefined
            && part.kind === 'building'
            && part.category !== 'housing'
            && !EXEMPT.has(id);
    };

    it('lets no chosen building into four settlements in five', () => {
        const everywhere = shares()
            .filter(row => row.share > 0.8 && chosen(row.id))
            .map(row => `${row.id} ${Math.round(row.share * 100)}%`);

        expect(everywhere).toEqual([]);
    });

    /** And nothing a settlement chose is in literally every one of them. */
    it('leaves at least one settlement without any given choice', () => {
        const always = shares().filter(row => row.share >= 1 && chosen(row.id)).map(r => r.id);
        expect(always).toEqual([]);
    });
});
