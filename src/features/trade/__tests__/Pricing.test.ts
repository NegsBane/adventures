import {
    ABUNDANCE_DISCOUNT,
    SCARCITY_MARKUP,
    MIN_MULTIPLIER,
    MAX_MULTIPLIER,
    SELL_SPREAD,
    toCopper,
    fromCopper,
    biomeMultiplier,
    standingMultiplier,
    priceMultiplier,
    priceFor,
    sellPriceFor,
    describeMarket,
    LEARNING_TAG
} from '../utils/Pricing';
import { Biome, BIOMES } from '../../world/types/Biome';
import { FactionId, FACTION_ORDER, STANDING_MAX, STANDING_MIN } from '../../factions/types/Faction';
import { Price } from '../../items/types/Item';

const BASE: Price = { gold: 1, silver: 0, copper: 0 };
const NEUTRAL = { biome: Biome.Forest, faction: FactionId.Covenant };

describe('coin arithmetic', () => {
    it('round-trips through copper', () => {
        [{ gold: 0, silver: 0, copper: 7 }, { gold: 3, silver: 4, copper: 5 }, BASE]
            .forEach(price => expect(fromCopper(toCopper(price))).toEqual(price));
    });

    it('normalises loose copper into larger coins', () => {
        expect(fromCopper(345)).toEqual({ gold: 3, silver: 4, copper: 5 });
    });

    it('never produces negative coin', () => {
        expect(fromCopper(-50)).toEqual({ gold: 0, silver: 0, copper: 0 });
    });
});

describe('biomeMultiplier', () => {
    it('discounts what the land produces', () => {
        const resource = BIOMES[Biome.Forest].resources[0];
        expect(biomeMultiplier(Biome.Forest, resource)).toBe(ABUNDANCE_DISCOUNT);
    });

    it('marks up what the land lacks', () => {
        const scarcity = BIOMES[Biome.Forest].scarcities[0];
        expect(biomeMultiplier(Biome.Forest, scarcity)).toBe(SCARCITY_MARKUP);
    });

    it('has no opinion about anything else', () => {
        expect(biomeMultiplier(Biome.Forest, 'moon-cheese')).toBe(1);
    });

    /** The vision's own example: timber cheap in a forest, grain dear. */
    it('sells timber cheaply in a forest and pays well for grain', () => {
        expect(biomeMultiplier(Biome.Forest, 'timber')).toBeLessThan(1);
        expect(biomeMultiplier(Biome.Forest, 'grain')).toBeGreaterThan(1);
    });
});

describe('standingMultiplier', () => {
    it('is neutral at neutral standing', () => {
        expect(standingMultiplier(0)).toBe(1);
    });

    it('rewards good standing with a lower price', () => {
        expect(standingMultiplier(STANDING_MAX)).toBeLessThan(1);
    });

    it('charges a disliked party more', () => {
        expect(standingMultiplier(STANDING_MIN)).toBeGreaterThan(1);
    });

    /** Reputation should be felt at the margin, not become the way to make money. */
    it('moves the price by no more than 15%', () => {
        [STANDING_MIN, -10, 0, 10, STANDING_MAX].forEach(standing => {
            expect(Math.abs(standingMultiplier(standing) - 1)).toBeLessThanOrEqual(0.15001);
        });
    });
});

describe('priceMultiplier', () => {
    it('stays within its bounds for every combination', () => {
        Object.values(Biome).forEach(biome => {
            FACTION_ORDER.forEach(faction => {
                [STANDING_MIN, 0, STANDING_MAX].forEach(standing => {
                    ['timber', 'grain', 'ore', 'nonsense'].forEach(tag => {
                        const multiplier = priceMultiplier(tag, {
                            biome, faction, standings: { [faction]: standing }
                        });
                        expect(multiplier).toBeGreaterThanOrEqual(MIN_MULTIPLIER);
                        expect(multiplier).toBeLessThanOrEqual(MAX_MULTIPLIER);
                    });
                });
            });
        });
    });

    it('lets who holds the ground move the price', () => {
        const consortium = priceMultiplier('grain', { ...NEUTRAL, faction: FactionId.Consortium });
        const crown = priceMultiplier('grain', { ...NEUTRAL, faction: FactionId.Crown });
        expect(consortium).toBeLessThan(crown);
    });
});

describe('priceFor', () => {
    it('is cheaper where a good is plentiful', () => {
        const resource = BIOMES[Biome.Forest].resources[0];
        expect(toCopper(priceFor(BASE, resource, NEUTRAL))).toBeLessThan(toCopper(BASE));
    });

    it('is dearer where a good is scarce', () => {
        const scarcity = BIOMES[Biome.Forest].scarcities[0];
        expect(toCopper(priceFor(BASE, scarcity, NEUTRAL))).toBeGreaterThan(toCopper(BASE));
    });

    /** A free good would make arbitrage infinite. */
    it('never costs nothing', () => {
        const free: Price = { gold: 0, silver: 0, copper: 0 };
        expect(toCopper(priceFor(free, 'timber', NEUTRAL))).toBeGreaterThanOrEqual(1);
    });

    /** This is what makes carrying goods somewhere worth doing. */
    it('creates a spread a caravan can profit from', () => {
        const buyInForest = toCopper(priceFor(BASE, 'timber', { biome: Biome.Forest, faction: FactionId.Covenant }));
        const sellInDesert = toCopper(sellPriceFor(BASE, 'timber', { biome: Biome.Desert, faction: FactionId.Covenant }));

        // Timber is a forest resource and a desert scarcity, so the trip pays.
        expect(sellInDesert).toBeGreaterThan(buyInForest);
    });
});

describe('sellPriceFor', () => {
    it('pays less than it charges, so trade is not a free loop', () => {
        const buy = toCopper(priceFor(BASE, 'grain', NEUTRAL));
        const sell = toCopper(sellPriceFor(BASE, 'grain', NEUTRAL));
        expect(sell).toBeLessThan(buy);
        expect(sell / buy).toBeCloseTo(SELL_SPREAD, 1);
    });
});

describe('describeMarket', () => {
    it('says plainly why a price is what it is', () => {
        expect(describeMarket('timber', { biome: Biome.Forest, faction: FactionId.Crown }))
            .toMatch(/plentiful/);
        expect(describeMarket('grain', { biome: Biome.Forest, faction: FactionId.Crown }))
            .toMatch(/hard to come by/);
        expect(describeMarket('nonsense', { biome: Biome.Forest, faction: FactionId.Crown }))
            .toMatch(/usual price/);
    });

    it('agrees with a plural good — "herbs is plentiful" was on the Market card', () => {
        const forest = { biome: Biome.Forest, faction: FactionId.Crown };
        expect(describeMarket('herbs', forest)).toBe('herbs are plentiful here');
        expect(describeMarket('timber', forest)).toBe('timber is plentiful here');
    });
});

/**
 * A lesson rides on a tag no land has an opinion about, and the whole design of that rests
 * on the tag staying unclaimed. Adding `learning` to some biome's `resources` would be a
 * one-word change with no obvious consequence, and it would quietly make a forest a cheap
 * place to study.
 */
describe('the tag a lesson is priced on', () => {
    it('is claimed by no biome, in either direction', () => {
        Object.values(BIOMES).forEach(biome => {
            expect(biome.resources).not.toContain(LEARNING_TAG);
            expect(biome.scarcities).not.toContain(LEARNING_TAG);
        });
    });

    it('so the land does not move it, and the people do', () => {
        const forest = { biome: Biome.Forest, faction: FactionId.Crown };
        const mountains = { biome: Biome.Mountains, faction: FactionId.Crown };
        const undercut = { biome: Biome.Forest, faction: FactionId.Consortium };

        expect(priceMultiplier(LEARNING_TAG, forest))
            .toBe(priceMultiplier(LEARNING_TAG, mountains));
        expect(priceMultiplier(LEARNING_TAG, undercut))
            .toBeLessThan(priceMultiplier(LEARNING_TAG, forest));
    });
});
