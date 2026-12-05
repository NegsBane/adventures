/**
 * What kind of place a settlement is.
 *
 * Step 1 of `docs/Town-Generation-Plan.md`, and the four bullets under its **Verification**
 * heading are the four `describe` blocks below. The one that matters most is the third: a trait
 * vector nothing reads is a trait vector that does nothing, so the tests that prove it reaches
 * the generator are worth more than the ones that prove it is computed correctly.
 */

import {
    SETTLEMENT_TRAITS, AVERAGE_TRAIT, MAX_TRAIT, AVERAGE_TRAITS,
    deriveTraits, favourFor, dominantTraits
} from '../SettlementTraits';
import { Biome } from '../../types/Biome';
import { FactionId } from '../../../factions/types/Faction';
import { generateCityLevel } from '../../../game-map/data/CityGeneration';
import { createRng } from '../../../../shared/utils/Rng';

const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

/** How often a part appears across a spread of seeds, in a settlement of a given character. */
const partCount = (partId: string, source: Parameters<typeof deriveTraits>[0]) =>
    SEEDS.reduce((total, seed) => {
        const traits = deriveTraits({ ...source, seed: createRng(seed).seed });
        const town = generateCityLevel({
            rng: createRng(seed), name: 'x', difficulty: 10, sizeId: 'town',
            biome: source.biome, traits
        });
        return total + town.parts.filter(placed => placed.part.id === partId).length;
    }, 0);

describe('deriving a settlement trait vector', () => {
    it('gives every trait a value inside the scale', () => {
        const traits = deriveTraits({ seed: 1, biome: Biome.Hills });

        SETTLEMENT_TRAITS.forEach(trait => {
            expect(traits[trait]).toBeGreaterThanOrEqual(0);
            expect(traits[trait]).toBeLessThanOrEqual(MAX_TRAIT);
            expect(Number.isInteger(traits[trait])).toBe(true);
        });
    });

    /** ADR-005. The whole scheme rests on this. */
    it('is the same every time for the same seed', () => {
        const of = () => deriveTraits({
            seed: 12345, biome: Biome.Forest, position: { x: 40, y: -12 },
            factionId: FactionId.Consortium, surroundings: [Biome.Hills, Biome.Grassland]
        });

        expect(of()).toEqual(of());
    });

    it('gives two settlements on identical ground different characters', () => {
        const vectors = SEEDS.map(seed =>
            JSON.stringify(deriveTraits({ seed: createRng(seed).seed, biome: Biome.Grassland })));

        expect(new Set(vectors).size).toBeGreaterThan(1);
    });

    describe('reading the land', () => {
        it('puts ore under the mountains and none under the plains', () => {
            expect(deriveTraits({ seed: 1, biome: Biome.Mountains }).mineral)
                .toBeGreaterThan(deriveTraits({ seed: 1, biome: Biome.Grassland }).mineral);
        });

        it('puts grain on the plains and none on the mountains', () => {
            expect(deriveTraits({ seed: 1, biome: Biome.Grassland }).fertile)
                .toBeGreaterThan(deriveTraits({ seed: 1, biome: Biome.Mountains }).fertile);
        });

        it('finds the sea at the coast and not inland', () => {
            expect(deriveTraits({ seed: 1, biome: Biome.Coast }).sea)
                .toBeGreaterThan(deriveTraits({ seed: 1, biome: Biome.Hills }).sea);
        });

        /** The reason `surroundings` is a parameter at all. */
        it('gives a plains town in the lap of the mountains some ore', () => {
            const alone = deriveTraits({ seed: 7, biome: Biome.Grassland });
            const sheltered = deriveTraits({
                seed: 7, biome: Biome.Grassland,
                surroundings: [Biome.Mountains, Biome.Mountains, Biome.Hills]
            });

            expect(sheltered.mineral).toBeGreaterThan(alone.mineral);
        });

        it('never lets the neighbours overwhelm the ground underfoot', () => {
            const ringed = deriveTraits({
                seed: 3, biome: Biome.Desert,
                surroundings: Array(6).fill(Biome.Ocean)
            });

            expect(ringed.sea).toBeLessThan(MAX_TRAIT);
        });
    });

    describe('reading the holder', () => {
        it('makes a Covenant town a religious one', () => {
            expect(deriveTraits({ seed: 2, factionId: FactionId.Covenant }).religious)
                .toBeGreaterThan(deriveTraits({ seed: 2 }).religious);
        });

        it('makes a Consortium town a trading one', () => {
            expect(deriveTraits({ seed: 2, factionId: FactionId.Consortium }).trade)
                .toBeGreaterThan(deriveTraits({ seed: 2 }).trade);
        });

        it('makes a Crown town a garrisoned one', () => {
            expect(deriveTraits({ seed: 2, factionId: FactionId.Crown }).military)
                .toBeGreaterThan(deriveTraits({ seed: 2 }).military);
        });
    });

    describe('reading the distance', () => {
        /** The frontier is where the walls belong; `dangerAt` already knows where that is. */
        it('makes the frontier more dangerous than home', () => {
            const home = deriveTraits({ seed: 5, position: { x: 2, y: 2 } });
            const frontier = deriveTraits({ seed: 5, position: { x: 900, y: 400 } });

            expect(frontier.danger).toBeGreaterThan(home.danger);
        });
    });

    describe('the two the world does not imply', () => {
        /**
         * Rare on purpose.
         *
         * A town with a mage tower should be a town the player remembers, and it cannot be that
         * if one town in three has one. The same goes for anywhere worth visiting for its own
         * sake. So both sit below the midpoint far more often than above it.
         */
        it('keeps magic and tourism unusual', () => {
            const many = Array.from({ length: 200 }, (_, i) =>
                deriveTraits({ seed: i * 7919, biome: Biome.Grassland }));

            const notable = (trait: 'magical' | 'tourism') =>
                many.filter(traits => traits[trait] > AVERAGE_TRAIT).length / many.length;

            expect(notable('magical')).toBeLessThan(0.4);
            expect(notable('tourism')).toBeLessThan(0.4);
        });
    });
});

describe('what a place favours', () => {
    it('leaves a part alone when it declares nothing', () => {
        expect(favourFor(AVERAGE_TRAITS, undefined)).toBe(1);
    });

    it('leaves a part alone on average ground', () => {
        expect(favourFor(AVERAGE_TRAITS, { mineral: 3, trade: 0.4 })).toBeCloseTo(1);
    });

    it('reaches the declared multiplier at the top of the scale', () => {
        const traits = { ...AVERAGE_TRAITS, mineral: MAX_TRAIT };
        expect(favourFor(traits, { mineral: 2.6 })).toBeCloseTo(2.6);
    });

    /** A bias below 1 reads the other way round, with no second mechanism. */
    it('turns a dislike into a preference for the opposite', () => {
        const wet = favourFor({ ...AVERAGE_TRAITS, river: MAX_TRAIT }, { river: 0.5 });
        const dry = favourFor({ ...AVERAGE_TRAITS, river: 0 }, { river: 0.5 });

        expect(wet).toBeLessThan(1);
        expect(dry).toBeGreaterThan(1);
    });

    it('multiplies several traits together', () => {
        const traits = { ...AVERAGE_TRAITS, mineral: MAX_TRAIT, military: MAX_TRAIT };
        expect(favourFor(traits, { mineral: 2, military: 2 })).toBeCloseTo(4);
    });

    /** Nothing is impossible anywhere. A desert town *can* have a garden. */
    it('never returns zero', () => {
        const traits = { ...AVERAGE_TRAITS, fertile: MAX_TRAIT, river: MAX_TRAIT };
        expect(favourFor(traits, { fertile: 0.01, river: 0.01 })).toBeGreaterThan(0);
    });

    it('names what a settlement leads with', () => {
        const traits = { ...AVERAGE_TRAITS, trade: 5, road: 4, mineral: 0 };
        const leading = dominantTraits(traits);

        expect(leading[0]).toBe('trade');
        expect(leading).toContain('road');
        expect(leading).not.toContain('mineral');
    });
});

/**
 * The bullets that decide whether Step 1 did anything.
 *
 * Computing a vector correctly is worth nothing if the generator ignores it, so these go all
 * the way through `generateCityLevel` and count buildings.
 */
describe('traits reaching the generator', () => {
    it('builds more smithies where there is ore than where there is grain', () => {
        const mining = partCount('smithy', { seed: 0, biome: Biome.Mountains });
        const farming = partCount('smithy', { seed: 0, biome: Biome.Grassland });

        expect(mining).toBeGreaterThan(farming);
    });

    it('builds more granaries where there is grain than where there is ore', () => {
        const farming = partCount('granary', { seed: 0, biome: Biome.Grassland });
        const mining = partCount('granary', { seed: 0, biome: Biome.Mountains });

        expect(farming).toBeGreaterThan(mining);
    });

    it('raises a watchtower on the frontier more often than at home', () => {
        const frontier = partCount('watchtower',
            { seed: 0, biome: Biome.Grassland, position: { x: 900, y: 900 } });
        const home = partCount('watchtower',
            { seed: 0, biome: Biome.Grassland, position: { x: 1, y: 1 } });

        expect(frontier).toBeGreaterThan(home);
    });

    it('makes the same town every time for the same traits', () => {
        const traits = deriveTraits({ seed: 99, biome: Biome.Hills });
        const build = () => generateCityLevel({
            rng: createRng('fixed'), name: 'x', difficulty: 8, sizeId: 'town',
            biome: Biome.Hills, traits
        }).room.cells.map(row => row.map(cell => cell.type));

        expect(build()).toEqual(build());
    });

    it('makes a different town when only the traits differ', () => {
        const build = (biome: Biome) => generateCityLevel({
            rng: createRng('fixed'), name: 'x', difficulty: 8, sizeId: 'town',
            biome: Biome.Grassland, traits: deriveTraits({ seed: 4, biome })
        }).parts.map(placed => placed.part.id).join(',');

        expect(build(Biome.Mountains)).not.toEqual(build(Biome.Grassland));
    });

    /** A caller with nothing to go on still gets a town with character, not an averaged one. */
    it('derives its own traits when the caller supplies none', () => {
        const town = generateCityLevel({
            rng: createRng('none'), name: 'x', difficulty: 8, sizeId: 'town',
            biome: Biome.Mountains
        });

        expect(town.parts.length).toBeGreaterThan(0);
    });
});
