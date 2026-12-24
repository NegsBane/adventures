import {
    Season,
    SEASON_ORDER,
    DAYS_PER_SEASON,
    WeatherKind,
    WEATHER,
    seasonForDay,
    dayWithinSeason,
    weatherAt,
    travelCostWithWeather,
    visibilityWithWeather,
    encounterTagsWithWeather,
    describeConditions
} from '../Weather';
import { Biome, BIOMES } from '../Biome';

const SEED = 4242;

const sampleWeather = (biome: Biome, day: number, count = 60) =>
    Array.from({ length: count }, (_, i) =>
        weatherAt({ worldSeed: SEED, day, biome, position: { x: i * 64, y: i * 64 } })
    );

describe('Seasons', () => {
    it('cycles through all four', () => {
        const seen = Array.from({ length: DAYS_PER_SEASON * 4 }, (_, day) => seasonForDay(day));
        expect(new Set(seen)).toEqual(new Set(SEASON_ORDER));
    });

    /*
     * Read off `SEASON_ORDER` rather than naming the four seasons in sequence.
     *
     * This used to assert *starts in spring* with the four written out, and it broke the day
     * the calendar changed — the year is ten months of forty days now and it opens in the
     * dead of winter (`Calendar.ts`). The assertion that matters is that the order is the
     * order and that a year wraps, neither of which depends on which season is first.
     */
    it('advances through the order, a season at a time', () => {
        SEASON_ORDER.forEach((season, at) => {
            expect(seasonForDay(DAYS_PER_SEASON * at)).toBe(season);
            /* And still that season on its last day. */
            expect(seasonForDay(DAYS_PER_SEASON * at + DAYS_PER_SEASON - 1)).toBe(season);
        });
    });

    it('opens the year in winter', () => {
        expect(seasonForDay(0)).toBe(Season.Winter);
    });

    it('wraps after a full year', () => {
        expect(seasonForDay(DAYS_PER_SEASON * SEASON_ORDER.length)).toBe(SEASON_ORDER[0]);
    });

    it('handles negative days without breaking', () => {
        expect(SEASON_ORDER).toContain(seasonForDay(-1));
        expect(dayWithinSeason(-1)).toBeGreaterThanOrEqual(0);
        expect(dayWithinSeason(-1)).toBeLessThan(DAYS_PER_SEASON);
    });
});

describe('Weather', () => {
    it('is deterministic for a place and day', () => {
        const args = { worldSeed: SEED, day: 5, biome: Biome.Forest, position: { x: 10, y: 10 } };
        expect(weatherAt(args)).toEqual(weatherAt(args));
    });

    it('forms systems rather than changing every step', () => {
        // Neighbouring tiles share a weather cell, so they share weather.
        const a = weatherAt({ worldSeed: SEED, day: 3, biome: Biome.Grassland, position: { x: 10, y: 10 } });
        const b = weatherAt({ worldSeed: SEED, day: 3, biome: Biome.Grassland, position: { x: 11, y: 10 } });
        expect(a.id).toBe(b.id);
    });

    it('changes from day to day', () => {
        const days = Array.from({ length: 30 }, (_, day) =>
            weatherAt({ worldSeed: SEED, day, biome: Biome.Grassland, position: { x: 0, y: 0 } }).id);
        expect(new Set(days).size).toBeGreaterThan(1);
    });

    it('never produces an unknown kind', () => {
        Object.values(Biome).forEach(biome => {
            sampleWeather(biome, 0, 10).forEach(weather => {
                expect(WEATHER[weather.id]).toBeDefined();
            });
        });
    });

    describe('seasonal character', () => {
        /* Derived from the order, so a reshuffled year does not silently test nothing. */
        const dayIn = (season: Season) => DAYS_PER_SEASON * SEASON_ORDER.indexOf(season);
        const WINTER = dayIn(Season.Winter);
        const SUMMER = dayIn(Season.Summer);

        it('snows in winter but not in summer', () => {
            const winter = sampleWeather(Biome.Tundra, WINTER).map(w => w.id);
            const summer = sampleWeather(Biome.Tundra, SUMMER).map(w => w.id);

            expect(winter).toContain(WeatherKind.Snow);
            expect(summer).not.toContain(WeatherKind.Snow);
        });

        it('bakes the desert in summer', () => {
            expect(sampleWeather(Biome.Desert, SUMMER).map(w => w.id)).toContain(WeatherKind.Heat);
        });

        it('does not rain in the desert in winter', () => {
            expect(sampleWeather(Biome.Desert, WINTER).map(w => w.id)).not.toContain(WeatherKind.Rain);
        });

        it('snows more in cold country than warm', () => {
            const snowIn = (biome: Biome) =>
                sampleWeather(biome, WINTER).filter(w => w.id === WeatherKind.Snow).length;

            expect(snowIn(Biome.Tundra)).toBeGreaterThan(snowIn(Biome.Desert));
        });
    });

    describe('effects', () => {
        it('slows travel but never blocks it', () => {
            Object.values(Biome).forEach(biome => {
                Object.values(WEATHER).forEach(weather => {
                    const cost = travelCostWithWeather(biome, weather);
                    expect(cost).toBeGreaterThanOrEqual(1);
                    expect(Number.isFinite(cost)).toBe(true);
                });
            });
        });

        it('makes a storm cost more than clear skies', () => {
            expect(travelCostWithWeather(Biome.Grassland, WEATHER[WeatherKind.Storm]))
                .toBeGreaterThan(travelCostWithWeather(Biome.Grassland, WEATHER[WeatherKind.Clear]));
        });

        it('reduces visibility but never to nothing', () => {
            Object.values(Biome).forEach(biome => {
                Object.values(WEATHER).forEach(weather => {
                    expect(visibilityWithWeather(biome, weather)).toBeGreaterThanOrEqual(1);
                });
            });
        });

        it('fog blinds more than clear weather', () => {
            expect(visibilityWithWeather(Biome.Grassland, WEATHER[WeatherKind.Fog]))
                .toBeLessThan(visibilityWithWeather(Biome.Grassland, WEATHER[WeatherKind.Clear]));
        });

        // The vision's literal example.
        it('puts the frozen dead on a snowbound road', () => {
            const tags = encounterTagsWithWeather(Biome.Grassland, WEATHER[WeatherKind.Snow]);
            expect(tags).toContain('undead');
            // …and not when it is clear.
            expect(encounterTagsWithWeather(Biome.Grassland, WEATHER[WeatherKind.Clear]))
                .not.toContain('undead');
        });

        it('keeps the biome tags alongside the weather ones', () => {
            const tags = encounterTagsWithWeather(Biome.Forest, WEATHER[WeatherKind.Snow]);
            BIOMES[Biome.Forest].encounterTags.forEach(tag => expect(tags).toContain(tag));
        });

        it('does not duplicate a tag the biome already has', () => {
            const tags = encounterTagsWithWeather(Biome.Mountains, WEATHER[WeatherKind.Snow]);
            expect(tags.filter(tag => tag === 'undead')).toHaveLength(1);
        });
    });

    it('describes conditions readably', () => {
        expect(describeConditions(Season.Winter, WEATHER[WeatherKind.Snow])).toBe('Winter · Snow');
    });

    // Regression: a save written before `dayNumber` existed deserialised with the field
    // undefined, `undefined + 1` made it NaN, and NaN indexed the season array to undefined
    // — which blanked the whole Game Map on `season.charAt`. The calendar must never be able
    // to hand back a missing season, whatever it is asked.
    describe('surviving a corrupt day count', () => {
        const badDays: Array<[string, number]> = [
            ['NaN', NaN],
            ['Infinity', Infinity],
            ['-Infinity', -Infinity]
        ];

        it.each(badDays)('returns a real season for %s', (_label, day) => {
            const season = seasonForDay(day);
            expect(SEASON_ORDER).toContain(season);
        });

        it('returns a real season when handed undefined', () => {
            expect(SEASON_ORDER).toContain(seasonForDay(undefined as unknown as number));
        });

        it('still describes conditions when the season is missing', () => {
            const describe_ = () => describeConditions(
                undefined as unknown as Season,
                WEATHER[WeatherKind.Snow]
            );
            expect(describe_).not.toThrow();
            expect(describe_()).toContain('Snow');
        });

        it('picks weather without throwing on a corrupt day', () => {
            expect(() => weatherAt({
                worldSeed: SEED,
                day: NaN,
                biome: Biome.Grassland,
                position: { x: 0, y: 0 }
            })).not.toThrow();
        });
    });
});
