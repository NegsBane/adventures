/**
 * Weather and seasons.
 *
 * The vision: *"seasons could change move speed, visibility, and even the types of random
 * encounters (e.g. 'Frozen Undead' only appearing in winter)."*
 *
 * This is the payoff for making biomes first-class. Seasons are not uniform across the
 * world — a swamp and a tundra do not experience winter alike — so every effect here is
 * expressed as a modifier on the biome's own data rather than a global override.
 *
 * ## Charter constraints
 *
 * - **No spec-check walls.** Weather never makes terrain impassable and never gates an
 *   encounter behind a resource the player cannot have. It shifts odds and speed.
 * - **In-game clarity.** The current season and weather are always shown, with their effect
 *   stated plainly — nothing here should need a wiki.
 */

import { Biome, BIOMES } from './Biome';
import { DAYS_PER_YEAR, dateOf } from './Calendar';
import { deriveSeed, createRng } from '../../../shared/utils/Rng';

export enum Season {
    Spring = 'spring',
    Summer = 'summer',
    Autumn = 'autumn',
    Winter = 'winter'
}

/**
 * The order a year runs in, which begins in **Winter**.
 *
 * It used to begin in Spring, and the year used to be ninety-six days of its own invention.
 * Both now come from `Calendar.ts`: ten months of forty days, and the first of them is the
 * dead of winter. A run opening on the first of Hollowfrost opens in the cold, which is the
 * right note for a game about getting stronger and better equipped.
 */
export const SEASON_ORDER: Season[] = [Season.Winter, Season.Spring, Season.Summer, Season.Autumn];

/**
 * Days in a season: a quarter of the year, which is two and a half months.
 *
 * Derived rather than written down, so the two files cannot disagree about how long a year
 * is — and so that changing the calendar changes the seasons with it.
 */
export const DAYS_PER_SEASON = DAYS_PER_YEAR / SEASON_ORDER.length;

/**
 * Which season a day falls in.
 *
 * Off the **day of the year** rather than the raw count, which is what makes a season a
 * property of the calendar rather than of how long the run has been going. `dateOf` already
 * handles a non-finite day and a negative one; both used to be handled here, and having one
 * answer to *where in the year is this* is the point of the change.
 */
export const seasonForDay = (day: number): Season =>
    SEASON_ORDER[Math.floor(dateOf(day).dayOfYear / DAYS_PER_SEASON)] ?? SEASON_ORDER[0];

export const dayWithinSeason = (day: number): number =>
    dateOf(day).dayOfYear % DAYS_PER_SEASON;

export enum WeatherKind {
    Clear = 'clear',
    Overcast = 'overcast',
    Rain = 'rain',
    Storm = 'storm',
    Snow = 'snow',
    Fog = 'fog',
    Heat = 'heat'
}

export interface WeatherDefinition {
    id: WeatherKind;
    name: string;
    /** Added to each tile's travel cost. Never enough to make terrain impassable. */
    travelCostModifier: number;
    /** Multiplies the biome's visibility. */
    visibilityMultiplier: number;
    /** Extra encounter tags in play while this weather holds. */
    extraEncounterTags: string[];
    description: string;
}

export const WEATHER: Record<WeatherKind, WeatherDefinition> = {
    [WeatherKind.Clear]: {
        id: WeatherKind.Clear,
        name: 'Clear',
        travelCostModifier: 0,
        visibilityMultiplier: 1,
        extraEncounterTags: [],
        description: 'Good going, and you can see what is coming.'
    },
    [WeatherKind.Overcast]: {
        id: WeatherKind.Overcast,
        name: 'Overcast',
        travelCostModifier: 0,
        visibilityMultiplier: 0.85,
        extraEncounterTags: [],
        description: 'Flat grey light, and no shadows to read.'
    },
    [WeatherKind.Rain]: {
        id: WeatherKind.Rain,
        name: 'Rain',
        travelCostModifier: 1,
        visibilityMultiplier: 0.7,
        extraEncounterTags: [],
        description: 'The ground turns to mud and the going is heavy.'
    },
    [WeatherKind.Storm]: {
        id: WeatherKind.Storm,
        name: 'Storm',
        travelCostModifier: 2,
        visibilityMultiplier: 0.45,
        extraEncounterTags: ['elemental'],
        description: 'Wind and water. Something is abroad in it.'
    },
    [WeatherKind.Snow]: {
        id: WeatherKind.Snow,
        name: 'Snow',
        travelCostModifier: 2,
        visibilityMultiplier: 0.6,
        // The vision's example, expressed literally: the frozen dead walk in winter.
        extraEncounterTags: ['undead'],
        description: 'Deep and quiet, and the dead do not mind the cold.'
    },
    [WeatherKind.Fog]: {
        id: WeatherKind.Fog,
        name: 'Fog',
        travelCostModifier: 1,
        visibilityMultiplier: 0.35,
        extraEncounterTags: ['aberration'],
        description: 'You cannot see far, and neither can anything else.'
    },
    [WeatherKind.Heat]: {
        id: WeatherKind.Heat,
        name: 'Blistering Heat',
        travelCostModifier: 1,
        visibilityMultiplier: 1,
        extraEncounterTags: [],
        description: 'The air shakes and every mile costs more than it should.'
    }
};

/**
 * Weighted weather table per season, per biome family.
 *
 * Keyed loosely so a new biome falls back to a temperate table rather than throwing.
 */
const weatherWeights = (biome: Biome, season: Season): Array<{ value: WeatherKind; weight: number }> => {
    const cold = biome === Biome.Tundra || biome === Biome.Mountains;
    const arid = biome === Biome.Desert;
    const wet = biome === Biome.Swamp || biome === Biome.Coast || biome === Biome.Ocean;

    const table: Array<{ value: WeatherKind; weight: number }> = [
        { value: WeatherKind.Clear, weight: 6 },
        { value: WeatherKind.Overcast, weight: 3 }
    ];

    if (season === Season.Winter) {
        table.push({ value: WeatherKind.Snow, weight: cold ? 8 : arid ? 1 : 4 });
        table.push({ value: WeatherKind.Fog, weight: wet ? 4 : 2 });
        table.push({ value: WeatherKind.Rain, weight: arid ? 0 : 2 });
    } else if (season === Season.Summer) {
        table.push({ value: WeatherKind.Heat, weight: arid ? 8 : 3 });
        table.push({ value: WeatherKind.Storm, weight: wet ? 4 : 2 });
        table.push({ value: WeatherKind.Rain, weight: arid ? 0 : 3 });
    } else {
        // Spring and autumn: wet and changeable.
        table.push({ value: WeatherKind.Rain, weight: arid ? 1 : 5 });
        table.push({ value: WeatherKind.Fog, weight: wet ? 4 : 2 });
        table.push({ value: WeatherKind.Storm, weight: 2 });
        if (cold) table.push({ value: WeatherKind.Snow, weight: 2 });
    }

    return table.filter(entry => entry.weight > 0);
};

/**
 * Weather at a place and time.
 *
 * Seeded on the world, the day and a coarse region rather than the exact tile, so weather
 * forms weather *systems* covering a stretch of country instead of changing every step.
 */
export const weatherAt = (options: {
    worldSeed: number;
    day: number;
    biome: Biome;
    position: { x: number; y: number };
}): WeatherDefinition => {
    const { worldSeed, day, biome, position } = options;

    // ~64-tile weather cells: large enough to feel like a front moving through.
    const regionX = Math.floor(position.x / 64);
    const regionY = Math.floor(position.y / 64);

    const rng = createRng(deriveSeed(worldSeed, `weather:${day}:${regionX},${regionY}`));
    const season = seasonForDay(day);

    return WEATHER[rng.pickWeighted(weatherWeights(biome, season))];
};

/* ---- The season itself ------------------------------------------------------ */

/**
 * What a season does, over and above the weather it brings.
 *
 * The vision asked seasons to change *"move speed, visibility, and even the types of random
 * encounters"*, and until this table the season did one thing: it chose the weather. The
 * weather moves speed, sight and encounters on its own, so a snowy day in summer and one in
 * winter were the same day. These are the season's own, and they are deliberately smaller
 * than the weather's — a season is the background a week of weather happens against, not a
 * second storm.
 *
 * - **Speed** is a fraction of a day added to each tile's cost, so it is felt over a journey
 *   rather than on a step: the cost is never rounded per tile (`useOverworld.travelTo`). Summer
 *   is the one season that is *quicker*, and the floor of one still holds.
 * - **Sight** multiplies the biome's, after the weather.
 * - **Encounters**: a tag the season adds to every table, and the races that keep to seasons
 *   (`Race.seasons`) — the Frozen Dead are abroad only in winter, which is the vision's own
 *   example taken at its word.
 *
 * Charter: nothing here walls anything off. Every table still has its year-round creatures,
 * and every road is still walkable in every month.
 */
export interface SeasonEffect {
    /** Added to each tile's travel cost; fractional. */
    travelCostModifier: number;
    visibilityMultiplier: number;
    extraEncounterTags: string[];
    /** What it does, in a sentence, for the date label's tooltip. */
    description: string;
}

export const SEASONS: Record<Season, SeasonEffect> = {
    [Season.Winter]: {
        travelCostModifier: 0.5,
        visibilityMultiplier: 0.85,
        extraEncounterTags: ['undead'],
        description: 'Winter: short days and hard going — slower on the road, you see less far,'
            + ' and the dead are about.'
    },
    [Season.Spring]: {
        travelCostModifier: 0.25,
        visibilityMultiplier: 1,
        extraEncounterTags: ['beast'],
        description: 'Spring: the thaw softens the roads a little, and the beasts are awake'
            + ' and hungry.'
    },
    [Season.Summer]: {
        travelCostModifier: -0.25,
        visibilityMultiplier: 1.15,
        extraEncounterTags: ['bandit'],
        description: 'Summer: long days and dry roads — quicker going and a long view, and'
            + ' more people on the roads, not all of them friendly.'
    },
    [Season.Autumn]: {
        travelCostModifier: 0,
        visibilityMultiplier: 0.9,
        extraEncounterTags: ['fey'],
        description: 'Autumn: the light goes early, and things from the far side of the hedge'
            + ' walk at dusk.'
    }
};

/** The season's effect, tolerating a missing season the way `describeConditions` does. */
export const seasonEffect = (season: Season | undefined): SeasonEffect =>
    SEASONS[season ?? SEASON_ORDER[0]] ?? SEASONS[SEASON_ORDER[0]];

/**
 * Travel cost for a tile, including weather and season. Always at least 1.
 *
 * The season is optional so a caller with no calendar gets the weather alone.
 */
export const travelCostWithWeather = (
    biome: Biome,
    weather: WeatherDefinition,
    season?: Season
): number => Math.max(1,
    BIOMES[biome].travelCost
    + weather.travelCostModifier
    + (season ? seasonEffect(season).travelCostModifier : 0));

/** How far the party can see, including weather and season. Always at least 1 tile. */
export const visibilityWithWeather = (
    biome: Biome,
    weather: WeatherDefinition,
    season?: Season
): number => Math.max(1, Math.round(
    BIOMES[biome].visibility
    * weather.visibilityMultiplier
    * (season ? seasonEffect(season).visibilityMultiplier : 1)));

/**
 * Encounter tags in play, combining the biome's own with anything the weather brings.
 *
 * This is what puts Frozen Undead on a snowbound road without needing a separate
 * winter-only creature list.
 */
export const encounterTagsWithWeather = (biome: Biome, weather: WeatherDefinition): string[] =>
    [...new Set([...BIOMES[biome].encounterTags, ...weather.extraEncounterTags])];

/** One-line summary for the UI. */
export const describeConditions = (season: Season, weather: WeatherDefinition): string => {
    // Tolerate a missing season rather than throwing. A label is cosmetic; taking the whole
    // map down because the calendar is unreadable is the wrong trade.
    const safeSeason = season ?? SEASON_ORDER[0];
    const seasonName = safeSeason.charAt(0).toUpperCase() + safeSeason.slice(1);
    return `${seasonName} · ${weather.name}`;
};
