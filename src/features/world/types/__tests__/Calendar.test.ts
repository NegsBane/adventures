/**
 * The calendar, and the one thing about it that is easy to get wrong.
 *
 * Ten months of forty days is arithmetic and would barely be worth a test. The **seasons**
 * are not: they are four equal quarters laid across ten months, so two of the four boundaries
 * fall in the *middle of a month* — spring begins on the 21st of Thawing, autumn on the 21st
 * of Emberfall. That is the property somebody simplifying this later would quietly break, and
 * it is what most of these assert.
 */

import {
    DAYS_PER_MONTH, DAYS_PER_YEAR, MONTHS, dateOf, formatDate
} from '../Calendar';
import { Season, seasonForDay, DAYS_PER_SEASON, SEASON_ORDER } from '../Weather';

describe('the shape of a year', () => {
    it('is ten months of forty days', () => {
        expect(MONTHS).toHaveLength(10);
        expect(DAYS_PER_MONTH).toBe(40);
        expect(DAYS_PER_YEAR).toBe(400);
    });

    it('has four seasons of a hundred days', () => {
        expect(SEASON_ORDER).toHaveLength(4);
        expect(DAYS_PER_SEASON).toBe(100);
        expect(DAYS_PER_SEASON * SEASON_ORDER.length).toBe(DAYS_PER_YEAR);
    });

    it('starts a run on the first of the first month', () => {
        expect(dateOf(0)).toMatchObject({ year: 1, month: 1, dayOfMonth: 1, dayOfYear: 0 });
        expect(formatDate(0)).toBe('1 Hollowfrost, Year 1');
    });

    it('rolls the month on the fortieth day and the year on the four hundredth', () => {
        expect(dateOf(DAYS_PER_MONTH - 1)).toMatchObject({ month: 1, dayOfMonth: 40 });
        expect(dateOf(DAYS_PER_MONTH)).toMatchObject({ month: 2, dayOfMonth: 1 });
        expect(dateOf(DAYS_PER_YEAR - 1)).toMatchObject({ year: 1, month: 10, dayOfMonth: 40 });
        expect(dateOf(DAYS_PER_YEAR)).toMatchObject({ year: 2, month: 1, dayOfMonth: 1 });
    });

    it('counts the day of the year from nought to three hundred and ninety-nine', () => {
        expect(dateOf(DAYS_PER_YEAR + 5).dayOfYear).toBe(5);
    });
});

describe('the seasons lie across the months, not inside them', () => {
    it('opens the year in winter', () => {
        expect(seasonForDay(0)).toBe(Season.Winter);
    });

    it('runs the four in order, a hundred days each', () => {
        SEASON_ORDER.forEach((season, at) => {
            expect(seasonForDay(DAYS_PER_SEASON * at)).toBe(season);
            expect(seasonForDay(DAYS_PER_SEASON * at + DAYS_PER_SEASON - 1)).toBe(season);
        });
    });

    /**
     * The point of the whole design, and the assertion worth keeping.
     *
     * Spring begins **on the 21st of the third month**, not on the first of the fourth. A
     * calendar whose seasons turned neatly on a month boundary would be four months wearing
     * ten months' names; this way the third month is half thaw and half winter.
     */
    it('turns spring in the middle of the third month', () => {
        expect(dateOf(99)).toMatchObject({ month: 3, dayOfMonth: 20 });
        expect(seasonForDay(99)).toBe(Season.Winter);

        expect(dateOf(100)).toMatchObject({ month: 3, dayOfMonth: 21 });
        expect(seasonForDay(100)).toBe(Season.Spring);
    });

    it('turns autumn in the middle of the eighth month', () => {
        expect(dateOf(299)).toMatchObject({ month: 8, dayOfMonth: 20 });
        expect(seasonForDay(299)).toBe(Season.Summer);

        expect(dateOf(300)).toMatchObject({ month: 8, dayOfMonth: 21 });
        expect(seasonForDay(300)).toBe(Season.Autumn);
    });

    it('turns summer and winter on a month boundary, which the other two do not', () => {
        /* 5.0 and 10.0 months elapsed land exactly on the first of a month. */
        expect(dateOf(200)).toMatchObject({ month: 6, dayOfMonth: 1 });
        expect(seasonForDay(200)).toBe(Season.Summer);
        expect(seasonForDay(400)).toBe(Season.Winter);
    });

    it('is the same season on the same day of a later year', () => {
        expect(seasonForDay(150)).toBe(seasonForDay(150 + DAYS_PER_YEAR));
    });
});

/**
 * A day that is not a number must not take the calendar down with it.
 *
 * Reachable from saved data rather than theoretical: `undefined + 1` is `NaN`, `?? 0` does
 * not catch `NaN`, and a session written before `dayNumber` existed would otherwise poison
 * every label on screen. `seasonForDay` has guarded this since it was written; `dateOf` has
 * to, because everything now reads the date through it.
 */
describe('a day that is not a day', () => {
    it('reads NaN as the first day rather than throwing', () => {
        expect(dateOf(NaN)).toMatchObject({ year: 1, month: 1, dayOfMonth: 1 });
        expect(SEASON_ORDER).toContain(seasonForDay(NaN));
    });

    it('reads a negative day as a real date before the start', () => {
        expect(dateOf(-1)).toMatchObject({ year: 0, month: 10, dayOfMonth: 40 });
        expect(SEASON_ORDER).toContain(seasonForDay(-1));
    });

    it('floors a fractional day rather than inventing half of one', () => {
        expect(dateOf(5.9).dayOfMonth).toBe(dateOf(5).dayOfMonth);
    });
});
