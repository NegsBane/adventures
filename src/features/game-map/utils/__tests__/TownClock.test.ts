/**
 * Day and night in town, and waking up to day after a night's sleep.
 */

import { isNightInTown, morningAfter, TOWN_WATCH } from '../Light';

describe('the town clock', () => {
    it('turns to night on the second hundred actions and back on the third', () => {
        expect(isNightInTown(0)).toBe(false);
        expect(isNightInTown(TOWN_WATCH - 1)).toBe(false);
        expect(isNightInTown(TOWN_WATCH)).toBe(true);
        expect(isNightInTown(TOWN_WATCH * 2)).toBe(false);
    });

    it('wakes a party that slept at night to the morning', () => {
        const night = TOWN_WATCH + 40;
        expect(isNightInTown(morningAfter(night))).toBe(false);
        expect(morningAfter(night)).toBe(TOWN_WATCH * 2);
    });

    it('wakes a party that slept by day to the morning after the night that followed', () => {
        expect(morningAfter(30)).toBe(TOWN_WATCH * 2);
        expect(isNightInTown(morningAfter(30))).toBe(false);
    });

    it('treats a save without a clock as the first morning', () => {
        expect(morningAfter(undefined)).toBe(TOWN_WATCH * 2);
    });
});
