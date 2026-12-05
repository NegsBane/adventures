/**
 * The year, as this world counts it.
 *
 * Ten months of forty days, four hundred days to a year. Asked for in those terms, and the
 * shape is worth keeping for a reason beyond taste: everything in this game is priced in
 * **days** — the chapel heals for three of them, a lesson takes two, a guild roster turns
 * over every seven, a journey across a province takes a dozen. A day count is the one unit
 * the whole design already agrees on, and this is a way of reading it rather than a second
 * clock to keep in step.
 *
 * So there is no stored date. `GameSession.dayNumber` is the truth and everything here is a
 * pure function of it, which is the same arrangement `maxFocusOf` and `seasonForDay` keep and
 * for the same reason: a derived value cannot go stale, and a stored one has to be re-derived
 * at exactly the right moment for ever.
 *
 * ## The seasons sit across the months, not inside them
 *
 * Winter runs from the start of the year to the middle of the third month, Spring from there
 * to the end of the fifth, and so on — four equal quarters of a hundred days, with two of the
 * four boundaries falling **mid-month**.
 *
 * That is deliberate and it is the nicer reading of the request. A calendar whose seasons
 * changed neatly on the first of a month would be a calendar with four months in it wearing
 * ten months' names; this way the third month is half of winter and half of spring, which is
 * what a month in the middle of a thaw actually is.
 *
 * ## What this changed underneath
 *
 * `Weather.ts` had a year of its own: four seasons of twenty-four days, ninety-six to the
 * year, beginning in Spring. It is now defined in terms of this file and begins in Winter.
 * Nothing about weather itself moved — the same season still biases the same rolls — but a
 * save carries a `dayNumber` and that number now lands in a different season than it used to.
 * There is no migration to write and nothing to lose: the weather on a given day was always
 * derived, never recorded.
 */

/** Days in one month. */
export const DAYS_PER_MONTH = 40;

/**
 * What the months are called.
 *
 * Invented, as asked. They are ordered to be read as a year with weather in it — the first
 * three are the cold ones, the middle are the green ones, the last are the failing ones —
 * so a player who never learns which number a month is can still tell roughly where in the
 * year they are from the name alone.
 */
export const MONTHS: string[] = [
    'Hollowfrost',
    'Deepmire',
    'Thawing',
    'Greentide',
    'Brightsow',
    'Highsun',
    'Goldmere',
    'Emberfall',
    'Duskwane',
    'Longdark'
];

/** Days in a year. Ten months of forty. */
export const DAYS_PER_YEAR = MONTHS.length * DAYS_PER_MONTH;

export interface GameDate {
    /** 1 upward. A run opens on the first day of year 1. */
    year: number;
    /** 1 to 10. */
    month: number;
    monthName: string;
    /** 1 to 40. */
    dayOfMonth: number;
    /** 0 to 399, for anything that wants the position in the year. */
    dayOfYear: number;
}

/**
 * Read a day count as a date.
 *
 * Day 0 is the first of Hollowfrost, year 1 — so the number a player sees is one more than
 * the number the session holds, everywhere. That is the right way round: *day 0* is a
 * programmer's answer and every calendar a person has ever used starts at one.
 *
 * A non-finite day must never crash the calendar, for exactly the reason `seasonForDay`
 * records: `undefined + 1` is `NaN`, `?? 0` does not catch `NaN`, and a session written
 * before `dayNumber` existed could otherwise poison every label on the screen.
 */
export const dateOf = (day: number): GameDate => {
    const safe = Number.isFinite(day) ? Math.floor(day) : 0;

    /* Floored, so a day count that ever goes negative still reads as a real date. */
    const year = Math.floor(safe / DAYS_PER_YEAR) + 1;
    const dayOfYear = ((safe % DAYS_PER_YEAR) + DAYS_PER_YEAR) % DAYS_PER_YEAR;
    const month = Math.floor(dayOfYear / DAYS_PER_MONTH);

    return {
        year,
        month: month + 1,
        monthName: MONTHS[month],
        dayOfMonth: (dayOfYear % DAYS_PER_MONTH) + 1,
        dayOfYear
    };
};

/** The long form, for a label with room: *12 Thawing, Year 1*. */
export const formatDate = (day: number): string => {
    const date = dateOf(day);
    return `${date.dayOfMonth} ${date.monthName}, Year ${date.year}`;
};

/** And the short one, for a strip that has not: *12 Thawing*. */
export const formatDay = (day: number): string => {
    const date = dateOf(day);
    return `${date.dayOfMonth} ${date.monthName}`;
};
