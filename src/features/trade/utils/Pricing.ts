/**
 * Regional prices.
 *
 * The vision: *"a region that produces timber should sell it cheaply and pay well for
 * grain."* Biomes have carried `resources` and `scarcities` since they were defined; this is
 * what finally reads them, so the ecology that was only data becomes a reason to carry
 * goods from one place to another.
 *
 * Three things move a price, in order of how much:
 *
 * 1. **What the land produces.** A forest is thick with timber and short of grain.
 * 2. **Who holds it.** The Consortium undercuts; the Crown adds its levy.
 * 3. **What they make of you.** Standing shifts the margin, never the availability.
 *
 * ## Charter constraints
 *
 * - **Gold is for luxury, never for the right to keep playing.** Nothing here prices
 *   healing, rest or escape. Trade goods only.
 * - **No spec-check walls.** A bad reputation makes a merchant expensive, never closed.
 *   The multiplier is clamped so a price can always be paid eventually.
 */

import { Biome, BIOMES } from '../../world/types/Biome';
import { Price } from '../../items/types/Item';
import { FactionId, FACTIONS, StandingRecord, standingWith } from '../../factions/types/Faction';

/** Cheaper where it is produced. */
export const ABUNDANCE_DISCOUNT = 0.65;
/** Dearer where it cannot be had locally. */
export const SCARCITY_MARKUP = 1.6;

/** Bounds on the final multiplier, so no price becomes absurd or free. */
export const MIN_MULTIPLIER = 0.4;
export const MAX_MULTIPLIER = 2.5;

const clamp = (value: number, min: number, max: number): number =>
    Math.max(min, Math.min(max, value));

/** Copper is the unit everything is compared in; gold and silver are display. */
export const toCopper = (price: Price): number =>
    price.copper + price.silver * 10 + price.gold * 100;

/** Normalise a copper amount back into coins, largest first. */
export const fromCopper = (total: number): Price => {
    let remaining = Math.max(0, Math.round(total));
    const gold = Math.floor(remaining / 100);
    remaining %= 100;
    const silver = Math.floor(remaining / 10);
    return { gold, silver, copper: remaining % 10 };
};

/**
 * How a biome values one kind of good.
 *
 * Returns 1 for anything the region has no opinion about, which is most goods — a local
 * economy should tilt a handful of prices sharply rather than nudge everything.
 */
export const biomeMultiplier = (biome: Biome, tag: string): number => {
    const definition = BIOMES[biome];
    if (definition.resources.includes(tag)) return ABUNDANCE_DISCOUNT;
    if (definition.scarcities.includes(tag)) return SCARCITY_MARKUP;
    return 1;
};

/**
 * The tag a lesson's price rides on.
 *
 * Deliberately a word no land produces and no land lacks, so `biomeMultiplier` returns 1 and
 * two of the three factors are left standing. That is the honest answer rather than a way of
 * opting out: a forest being thick with timber is a fact about **timber**, and a swamp
 * charging more for `Fireball` than a mountain does would be this model applied somewhere it
 * does not reach. Knowledge is not hauled, so no region is short of it.
 *
 * What does survive is the half of the model that was always about people rather than about
 * goods — the Crown's levy, the Consortium undercutting, and a standing that shifts the
 * margin. Which is enough to give a party a reason to ask the next town what *their* teacher
 * wants, and enough that a spell is not the one purchase in the game that the world has no
 * opinion about.
 *
 * Charter-safe, and it is worth being explicit about why, because the note at the top of this
 * file forbids pricing rest or healing: a lesson is the clearest case in the game of gold
 * buying **luxury**. Nothing about a spell is needed to keep playing.
 */
export const LEARNING_TAG = 'learning';

/**
 * Standing's effect on price.
 *
 * Deliberately gentle — at most ±15%. Reputation should be felt at the margin and never
 * become the main way to make money, or the game turns into a reputation grind.
 */
export const standingMultiplier = (standing: number): number => 1 - (standing / 50) * 0.15;

export interface PricingContext {
    biome: Biome;
    faction: FactionId;
    standings?: StandingRecord;
}

/**
 * The multiplier applied to a good's base price here and now.
 *
 * Clamped at both ends: the charter forbids a price the party can never pay, and a free
 * good would make arbitrage infinite.
 */
export const priceMultiplier = (tag: string, context: PricingContext): number => {
    const { biome, faction, standings = {} } = context;

    const multiplier =
        biomeMultiplier(biome, tag) *
        FACTIONS[faction].priceModifier *
        standingMultiplier(standingWith(standings, faction));

    return clamp(multiplier, MIN_MULTIPLIER, MAX_MULTIPLIER);
};

/**
 * What a good costs here.
 *
 * Always at least one copper: a trade good with no value is not a trade good, and a zero
 * price would let the party buy an unbounded quantity.
 */
export const priceFor = (base: Price, tag: string, context: PricingContext): Price =>
    fromCopper(Math.max(1, toCopper(base) * priceMultiplier(tag, context)));

/**
 * What a merchant here will pay for a good.
 *
 * The spread is the reason a caravan makes money by *moving*: buy where a thing is
 * abundant, sell where it is scarce. Without it, trade would be a no-op loop.
 */
export const SELL_SPREAD = 0.7;

export const sellPriceFor = (base: Price, tag: string, context: PricingContext): Price =>
    fromCopper(Math.max(1, toCopper(base) * priceMultiplier(tag, context) * SELL_SPREAD));

/** Plain-language summary for the UI, so a price never needs a wiki to read. */
export const describeMarket = (tag: string, context: PricingContext): string => {
    const definition = BIOMES[context.biome];
    /* Most goods are mass nouns — *timber is* — but some are plural: *herbs are*. */
    const plural = PLURAL_GOODS.has(tag);
    const is = plural ? 'are' : 'is';
    const trades = plural ? 'trade' : 'trades';
    if (definition.resources.includes(tag)) return `${tag} ${is} plentiful here`;
    if (definition.scarcities.includes(tag)) return `${tag} ${is} hard to come by here`;
    return `${tag} ${trades} at ${plural ? 'their' : 'its'} usual price`;
};

const PLURAL_GOODS = new Set(['herbs', 'furs', 'gems']);
