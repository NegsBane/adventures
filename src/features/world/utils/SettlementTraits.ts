/**
 * What kind of place a settlement is, as opposed to how big it is.
 *
 * Population decides the *baseline* town — how many buildings, how much ground. These thirteen
 * scores decide **what it becomes**. The same thousand-person settlement is a farming town, a
 * mining town, a trade town, a frontier fortress, a pilgrimage site or a crossroads depending
 * on nothing but this vector.
 *
 * See `docs/Town-Generation.md` §4. This is Step 1 of `docs/Town-Generation-Plan.md`.
 *
 * ## Derived, not rolled
 *
 * Almost every score is *read off what the world already knows*. A settlement in the mountains
 * has ore; one held by the Consortium trades; one far from home is dangerous. Only the two that
 * nothing in the world implies — magical activity and tourism — are drawn from the seed, and
 * both sit low by default so that a town with either is unusual.
 *
 * That matters for more than tidiness. A rolled vector would let a desert town come out with
 * five points of river access, and the player would be right to find that absurd. A derived one
 * cannot contradict the map it stands on.
 *
 * ## Why the caller supplies the surroundings
 *
 * A town's own tile is a poor description of its situation: a grassland town in the lap of the
 * mountains should have ore, and a coastal one two tiles from a forest should have timber. So
 * `derive` takes the neighbouring biomes as an argument rather than sampling them itself —
 * `ChunkGeneration` already has `tileAtWorld` and would otherwise import this module and be
 * imported by it. Keeping the query out here leaves this file pure, cheap to test, and free of
 * any opinion about how the world is stored.
 *
 * ## Scale
 *
 * Every score is an integer 0–5, where **2 is unremarkable**. `favourFor` is built around that
 * midpoint, so a part that likes a trait is neither helped nor hindered by an average one.
 */

import { Biome } from '../types/Biome';
import { FactionId } from '../../factions/types/Faction';
import { Position } from '../../room-editor/types/Room';
import { createRng } from '../../../shared/utils/Rng';
import { dangerAt } from './Danger';

/** The thirteen. Order is fixed so a serialised vector stays readable. */
export const SETTLEMENT_TRAITS = [
    'road', 'river', 'sea', 'fertile', 'mineral', 'forest', 'danger',
    'magical', 'religious', 'noble', 'trade', 'military', 'tourism'
] as const;

export type SettlementTrait = (typeof SETTLEMENT_TRAITS)[number];

/** Every trait, 0–5. */
export type SettlementTraits = Record<SettlementTrait, number>;

/** The midpoint. A settlement at 2 in everything is the one nobody writes songs about. */
export const AVERAGE_TRAIT = 2;
export const MAX_TRAIT = 5;

const blank = (): SettlementTraits =>
    SETTLEMENT_TRAITS.reduce((traits, trait) => {
        traits[trait] = 0;
        return traits;
    }, {} as SettlementTraits);

const clamp = (value: number): number =>
    Math.max(0, Math.min(MAX_TRAIT, Math.round(value)));

type Contribution = Partial<Record<SettlementTrait, number>>;

/**
 * What the land itself gives a settlement.
 *
 * Read against each biome's declared `resources` rather than invented: one that lists `ore`
 * scores for minerals, one that lists `grain` scores for fertility. Where the two would disagree the
 * biome data wins, because trade prices already read from it and a town whose smithies say
 * "ore" while its market says "no ore" is a town at war with itself.
 */
const BIOME_TRAITS: Record<Biome, Contribution> = {
    [Biome.Ocean]: { sea: 5, river: 1, fertile: 0, mineral: 0, forest: 0, road: 1 },
    [Biome.Coast]: { sea: 4, river: 2, fertile: 2, mineral: 1, forest: 1, road: 3, trade: 1 },
    [Biome.Grassland]: { sea: 0, river: 2, fertile: 4, mineral: 1, forest: 1, road: 4 },
    [Biome.Forest]: { sea: 0, river: 2, fertile: 2, mineral: 1, forest: 5, road: 2 },
    [Biome.Hills]: { sea: 0, river: 1, fertile: 2, mineral: 3, forest: 2, road: 2, military: 1 },
    [Biome.Mountains]: {
        sea: 0, river: 1, fertile: 0, mineral: 5, forest: 1, road: 1, danger: 1, military: 1
    },
    [Biome.Desert]: { sea: 0, river: 0, fertile: 0, mineral: 2, forest: 0, road: 2, danger: 1 },
    [Biome.Swamp]: { sea: 1, river: 4, fertile: 1, mineral: 0, forest: 2, road: 1, danger: 1 },
    [Biome.Tundra]: { sea: 1, river: 1, fertile: 0, mineral: 2, forest: 1, road: 1, danger: 1 }
};

/**
 * What a holder does to a place.
 *
 * Deliberately the same four profiles that already shape a town's *walls and density*
 * (`Faction.build`), pushed one layer further out: the Crown garrisons, the Covenant builds
 * chapels, the Consortium warehouses, the Freeholders farm.
 */
const FACTION_TRAITS: Record<FactionId, Contribution> = {
    [FactionId.Crown]: { military: 3, noble: 3, trade: 1, road: 1 },
    [FactionId.Covenant]: { religious: 4, noble: 1, magical: 1, tourism: 1 },
    [FactionId.Consortium]: { trade: 4, road: 2, tourism: 1, sea: 1 },
    [FactionId.Freeholders]: { fertile: 1, trade: 1, forest: 1, military: -1 }
};

const add = (into: SettlementTraits, from: Contribution, weight = 1): void => {
    (Object.keys(from) as SettlementTrait[]).forEach(trait => {
        into[trait] += (from[trait] ?? 0) * weight;
    });
};

/** Everything `derive` needs. Plain data, so a test can build one by hand. */
export interface TraitSource {
    /** The settlement's own seed. Two towns on identical ground still differ a little. */
    seed: number;
    biome?: string;
    /** Where it stands. Distance from the origin is most of `danger`. */
    position?: Position;
    factionId?: FactionId;
    /**
     * The biomes around it, if the caller knows them.
     *
     * Contributed at a third of their weight: the mountains two tiles away are worth ore, but
     * not as much ore as standing on them.
     */
    surroundings?: Biome[];
    /** Raises `danger` directly, for a settlement the world already considers a hard place. */
    difficulty?: number;
}

const NEIGHBOUR_WEIGHT = 1 / 3;

/**
 * The trait vector for one settlement.
 *
 * Pure, and a function of the seed and the map — so the same settlement is the same place on
 * every machine and after every reload (ADR-005). Nothing here is stored; it is cheap enough to
 * recompute and a stored copy is a stored copy that can go stale.
 */
export const deriveTraits = (source: TraitSource): SettlementTraits => {
    const traits = blank();
    const biome = (source.biome as Biome | undefined) ?? Biome.Grassland;

    add(traits, BIOME_TRAITS[biome] ?? BIOME_TRAITS[Biome.Grassland]);

    (source.surroundings ?? []).forEach(neighbour => {
        add(traits, BIOME_TRAITS[neighbour] ?? {}, NEIGHBOUR_WEIGHT);
    });

    // Averaged back down, or a town ringed by mountains would score eight for ore.
    const neighbours = (source.surroundings ?? []).length;
    if (neighbours > 0) {
        const spread = 1 + neighbours * NEIGHBOUR_WEIGHT;
        SETTLEMENT_TRAITS.forEach(trait => { traits[trait] /= spread; });
    }

    if (source.factionId && FACTION_TRAITS[source.factionId]) {
        add(traits, FACTION_TRAITS[source.factionId]);
    }

    /*
     * Danger is distance, mostly.
     *
     * The frontier is where the walls and the watchtowers belong, and `dangerAt` is already the
     * game's answer to "how far out is this" — the same function the encounter tables read, so
     * a settlement's defences and the things it is defending against agree.
     */
    if (source.position) traits.danger += dangerAt(source.position) * 0.5;
    if (source.difficulty) traits.danger += source.difficulty * 0.25;

    /*
     * The two the world does not imply.
     *
     * Low base and a narrow spread on purpose: a town with a mage tower should be a town the
     * player remembers, and it cannot be that if one in three has one.
     */
    const stream = createRng(source.seed).derive('traits');
    traits.magical += stream.float(0, 2.4);
    traits.tourism += stream.float(0, 2.2);

    // A little jitter everywhere, so two towns on identical ground are not identical towns.
    SETTLEMENT_TRAITS.forEach(trait => { traits[trait] += stream.float(-0.6, 0.9); });

    SETTLEMENT_TRAITS.forEach(trait => { traits[trait] = clamp(traits[trait]); });
    return traits;
};

/** A settlement of no particular character. For callers that have nothing to derive from. */
export const AVERAGE_TRAITS: SettlementTraits = SETTLEMENT_TRAITS.reduce((traits, trait) => {
    traits[trait] = AVERAGE_TRAIT;
    return traits;
}, {} as SettlementTraits);

/** What a part declares: the multiplier it wants when a trait is at its maximum. */
export type TraitBias = Partial<Record<SettlementTrait, number>>;

/**
 * How much likelier a part is, given the place.
 *
 * A bias is written as **the multiplier at trait 5**, which is the number an author can reason
 * about — "a granary is two and a half times as likely in the best farmland" — and the curve
 * between is linear through 1 at the average:
 *
 * ```
 * multiplier = 1 + (trait - 2) × (bias - 1) / 3
 * ```
 *
 * So a bias below 1 reads the other way round without needing a second mechanism: a well biased
 * `river: 0.5` is half as likely beside a river and half again as likely in dry country. That
 * matters, because "this part is *unwanted* here" is as much of the character of a place as
 * "this part is wanted here", and a scheme that can only reward would have every town drifting
 * towards the same average.
 *
 * Never returns zero. Nothing is impossible anywhere — a desert town *can* have a garden, it is
 * simply a surprise, which is the same rule `TownThemes.favour` already follows.
 */
export const favourFor = (traits: SettlementTraits, bias?: TraitBias): number => {
    if (!bias) return 1;

    const multiplier = (Object.keys(bias) as SettlementTrait[]).reduce((total, trait) => {
        const strength = bias[trait];
        if (strength === undefined) return total;
        const at = traits[trait] ?? AVERAGE_TRAIT;
        return total * (1 + ((at - AVERAGE_TRAIT) * (strength - 1)) / 3);
    }, 1);

    return Math.max(0.15, multiplier);
};

/** The traits a settlement leads with, strongest first. Used for description and for tests. */
export const dominantTraits = (traits: SettlementTraits, howMany = 3): SettlementTrait[] =>
    [...SETTLEMENT_TRAITS]
        .filter(trait => traits[trait] > AVERAGE_TRAIT)
        .sort((a, b) => traits[b] - traits[a])
        .slice(0, howMany);
