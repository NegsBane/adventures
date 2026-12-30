/**
 * One sun over the road and the towns. On the road it went back after noon, on purpose, so that
 * nobody walked in the dark; now it goes on, and the dark is short instead.
 */

import { LandTile, lookAlong, lookOnArrival, ROAD_DAY, roadHour, turnFor } from '../../../live-world/utils/Lands';
import { DAY_TRAVEL_COST } from '../../hooks/useOverworld';
import { clockAt, clockOnArriving, hourOnRoad, turnOnLeaving } from '../RoadClock';
import { TOWN_DAY } from '../Light';
import { hourInTown } from '../TownTalk';

/** Every tile of a few days on open ground. */
const walk = Array.from({ length: ROAD_DAY * DAY_TRAVEL_COST * 3 }, (_, at) =>
    roadHour(Math.floor(at / DAY_TRAVEL_COST), (at % DAY_TRAVEL_COST) / DAY_TRAVEL_COST));
const forward = (from: number, to: number): number => (to - from + 24) % 24;

it('never turns back, and never stands still for long', () => {
    walk.slice(1).forEach((hour, at) => expect(forward(walk[at], hour)).toBeLessThan(4));
    /* Told in quarters of an hour, so a tile may bring nothing new; two in a row always do. */
    walk.slice(2).forEach((hour, at) => expect(forward(walk[at], hour)).toBeGreaterThan(0));
});

it('goes a little at a time by day, so the light does not jump', () => {
    walk.slice(1).forEach((hour, at) => { if (hour > 7.5 && hour < 17) expect(forward(walk[at], hour)).toBeLessThanOrEqual(0.5); });
});

it('leaves nobody long in the dark', () => {
    const dark = walk.map(hour => hour < 6.2 || hour > 17.8);
    expect(dark.filter(Boolean).length / dark.length).toBeLessThan(0.14);
    expect(dark.some(Boolean)).toBe(true);
});

it('goes on over the road from the hour the town had, and into a town at the hour of the road', () => {
    [7, 10.5, 16, 18.5, 23, 2, 5].forEach(hour => {
        const session = { dayNumber: 37, dayProgress: 3, townClock: clockAt(hour, 5 * TOWN_DAY + 9) };
        expect(hourInTown(session.townClock)).toBeCloseTo(hour, 5);
        const out = { ...session, roadTurn: turnOnLeaving(session) };
        expect(Math.min(forward(hour, hourOnRoad(out)), forward(hourOnRoad(out), hour))).toBeLessThanOrEqual(0.26);
        expect(hourInTown(clockOnArriving(out))).toBeCloseTo(hourOnRoad(out), 5);
        /* The days its clock has counted stay counted: arriving is no new day. */
        expect(Math.floor(clockOnArriving(out) / TOWN_DAY)).toBe(5);
    });
});

it('is first light after a night in camp, whatever the hour was', () => {
    const session = { dayNumber: 12, dayProgress: 5, townClock: 0 };
    expect(hourOnRoad({ ...session, roadTurn: turnOnLeaving(session, 7) })).toBeCloseTo(7, 0);
    expect(turnFor(7, 12, 0.5)).toBeGreaterThanOrEqual(0);
});

describe('coming out into the country', () => {
    const tile = (road: number | undefined, location: boolean): LandTile =>
        ({ tile: { road } as LandTile['tile'], location: location ? {} as LandTile['location'] : null, node: null });

    /** 0 looks north, a quarter turn to the left west: the stage's own angles. */
    it('looks away from the gate, along its road', () => {
        expect(lookOnArrival(tile(4, true), null)).toBeCloseTo(-Math.PI / 2);
        expect(lookOnArrival(tile(1, true), null)).toBeCloseTo(0);
        expect(Math.abs(lookOnArrival(tile(undefined, true), 1)!)).toBeCloseTo(Math.PI);
    });

    it('looks the way it was going on open ground', () => {
        expect(lookOnArrival(tile(undefined, false), lookAlong(-1, 0))).toBeCloseTo(Math.PI / 2);
        expect(lookOnArrival(tile(undefined, false), null)).toBeUndefined();
    });
});
