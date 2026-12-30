/**
 * Which creatures appear where.
 *
 * Biomes carry `encounterTags` (see `types/Biome.ts`); this maps those tags onto the
 * monster-race categories that already exist in `MonsterRaces.ts`, so a forest yields
 * beasts and fey while open water yields krakens and merrow.
 *
 * This is the payoff for making biomes first-class: encounter selection, trade and weather
 * all read the same per-biome data instead of each inventing its own terrain strings.
 *
 * Charter: no spec-check walls. Tables are broad and every biome falls back to a general
 * pool, so a player is never confronted with a creature they had no way to prepare for.
 */

import { Race } from '../../character-builder/types/Character';
import { MONSTER_RACES } from '../../character-builder/data/MonsterRaces';
import { isGargantuan } from '../../character-builder/data/Roster';
import { Biome, BIOMES } from '../types/Biome';
import { Season } from '../types/Weather';
import { Rng } from '../../../shared/utils/Rng';
import { pickByThreat } from './Threat';
import { belongsIn } from './Habitat';

/** Biome encounter tag → monster race categories. */
const TAG_TO_CATEGORIES: Record<string, string[]> = {
    aquatic: ['Aquatic', 'Swarms'],
    humanoid: ['Humanoids'],
    bandit: ['Humanoids'],
    beast: ['Beasts', 'Swarms', 'Hybrids'],
    fey: ['Spirits', 'Hybrids'],
    giant: ['Giants'],
    draconic: ['Draconic'],
    undead: ['Undead', 'Vampires'],
    elemental: ['Elementals', 'Constructs'],
    aberration: ['Aberrations', 'Demons']
};

/** Used when a biome's tags yield nothing, so an encounter is never empty. */
const FALLBACK_CATEGORIES = ['Humanoids', 'Beasts'];

const racesInCategories = (categories: string[]): Race[] =>
    MONSTER_RACES.filter(race => race.category !== undefined && categories.includes(race.category)
        /* A faction's soldiers come only as its forces (`Race.faction`). */
        && race.faction === undefined
        /* Nothing four cells big on the road: gargantuan creatures live in lairs. */
        && !isGargantuan(race));

/** Whether a race is abroad in a season. Any race is when the season is not known. */
const inSeason = (race: Race, season?: Season): boolean =>
    !season || !race.seasons || (race.seasons as string[]).includes(season);

/**
 * Every race that can appear in a biome — in a season, when one is given.
 *
 * A race kept to other seasons (`Race.seasons`) is left out, which is how the Frozen Dead
 * walk only in winter. If that ever empties a table, the fallback pool answers, so no road is
 * ever left with nothing on it.
 *
 * What needs water is left out where there is none (`Habitat.belongsIn`), whatever tag brought it.
 */
export const racesForBiome = (biome: Biome, extraTags: string[] = [], season?: Season, hour?: 'day' | 'night'): Race[] => {
    const categories = [...BIOMES[biome].encounterTags, ...extraTags]
        .flatMap(tag => TAG_TO_CATEGORIES[tag] ?? []);

    const here = (names: string[]): Race[] =>
        byHour(racesInCategories(names).filter(race => inSeason(race, season) && belongsIn(race, biome)), hour);
    const candidates = here([...new Set(categories)]);
    return candidates.length > 0 ? candidates : here(FALLBACK_CATEGORIES);
};

/**
 * The creatures of a kind (`tags`) among those of a biome: a beasts' den in the hills holds the
 * hills' beasts. Where the biome has none of the kind, the kind itself, as `racesForBiome` with
 * the tags added would give. A den's tags used to be added to the biome's pool, so a beasts' den
 * in the hills held goblins (the base Phase 1 playtest).
 */
export const racesOfKindForBiome = (biome: Biome, tags: string[], season?: Season, hour?: 'day' | 'night'): Race[] => {
    if (tags.length === 0) return racesForBiome(biome, [], season, hour);
    const wanted = new Set(tags.flatMap(tag => TAG_TO_CATEGORIES[tag] ?? []));
    const within = racesForBiome(biome, [], season, hour).filter(race => wanted.has(race.category ?? ''));
    if (within.length > 0) return within;
    const widened = racesForBiome(biome, tags, season, hour);
    const ofKind = widened.filter(race => wanted.has(race.category ?? ''));
    return ofKind.length > 0 ? ofKind : widened;
};

/**
 * The night's creatures and the day's (`Race.nocturnal`), where the hour is known: at a base.
 * By day the nocturnal are left out; at night they are what comes, where the biome has any,
 * and otherwise everything does. Without an hour, as on the overland and underground, all.
 */
const byHour = (races: Race[], hour?: 'day' | 'night'): Race[] => {
    if (!hour) return races;
    if (hour === 'day') return races.filter(race => !race.nocturnal);
    const night = races.filter(race => race.nocturnal);
    return night.length > 0 ? night : races;
};

/**
 * Pick one race appropriate to a biome, and to how dangerous the ground is.
 *
 * The biome decides *what lives here*; `difficulty` decides how bad the worst of it is
 * allowed to be. Without the second the tables would field a kraken in the shallows off the
 * starting town — correctly on theme, and completely unsurvivable. See `Threat.ts`.
 *
 * Difficulty is optional so older callers keep working; left out, anything the biome holds is
 * fair game.
 */
export const pickRaceForBiome = (
    rng: Rng,
    biome: Biome,
    extraTags: string[] = [],
    difficulty?: number,
    season?: Season
): Race => {
    const candidates = racesForBiome(biome, extraTags, season);
    return difficulty === undefined
        ? rng.pick(candidates)
        : pickByThreat(rng, difficulty, candidates);
};

/**
 * How many hostiles a wilderness encounter fields.
 *
 * Kept small: a run starts with one character (ADR-009), so an early ambush by a pack
 * would be an unwinnable wall rather than a setback.
 */
export const encounterSize = (rng: Rng, partySize: number): number => {
    const ceiling = Math.max(1, Math.min(3, partySize + 1));
    return rng.int(1, ceiling);
};
