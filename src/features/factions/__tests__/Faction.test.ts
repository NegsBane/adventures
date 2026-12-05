import {
    FactionId,
    FACTIONS,
    FACTION_ORDER,
    STANDING_MIN,
    STANDING_MAX,
    clampStanding,
    standingWith,
    standingLabel,
    adjustStanding
} from '../types/Faction';
import {
    baseFactionAt,
    factionForLocation,
    setTerritory,
    hasChangedHands
} from '../utils/Territory';

const WORLD_SEED = 20260912;

describe('the faction roster', () => {
    it('lists every faction exactly once', () => {
        expect(FACTION_ORDER).toHaveLength(Object.keys(FACTIONS).length);
        expect(new Set(FACTION_ORDER).size).toBe(FACTION_ORDER.length);
    });

    /** A rivalry that only runs one way would make one faction a free lunch. */
    it('pairs every faction with a rival that names it back', () => {
        FACTION_ORDER.forEach(id => {
            const rival = FACTIONS[id].rivalId;
            expect(rival).not.toBe(id);
            expect(FACTIONS[rival].rivalId).toBe(id);
        });
    });

    it('gives each faction a distinct way of building', () => {
        const builds = FACTION_ORDER.map(id => JSON.stringify(FACTIONS[id].build));
        expect(new Set(builds).size).toBe(builds.length);
    });
});

describe('standing', () => {
    it('treats an unknown faction as neutral', () => {
        expect(standingWith({}, FactionId.Crown)).toBe(0);
    });

    it('clamps at both ends', () => {
        expect(clampStanding(9999)).toBe(STANDING_MAX);
        expect(clampStanding(-9999)).toBe(STANDING_MIN);
    });

    it('labels the range from hostile to trusted', () => {
        expect(standingLabel(STANDING_MIN)).toBe('hostile');
        expect(standingLabel(-10)).toBe('cold');
        expect(standingLabel(0)).toBe('neutral');
        expect(standingLabel(10)).toBe('warm');
        expect(standingLabel(STANDING_MAX)).toBe('trusted');
    });

    it('raises standing with the faction helped', () => {
        const after = adjustStanding({}, FactionId.Crown, 10);
        expect(after[FactionId.Crown]).toBe(10);
    });

    /** The rule the whole faction system exists for. */
    it('costs standing with that faction\'s rival', () => {
        const after = adjustStanding({}, FactionId.Crown, 10);
        expect(after[FACTIONS[FactionId.Crown].rivalId]).toBeLessThan(0);
    });

    it('costs the rival less than the friend gains, so siding is still worth it', () => {
        const after = adjustStanding({}, FactionId.Crown, 10);
        const gained = after[FactionId.Crown]!;
        const lost = Math.abs(after[FACTIONS[FactionId.Crown].rivalId]!);
        expect(lost).toBeLessThan(gained);
    });

    it('leaves uninvolved factions alone', () => {
        const after = adjustStanding({}, FactionId.Crown, 10);
        expect(after[FactionId.Covenant] ?? 0).toBe(0);
        expect(after[FactionId.Consortium] ?? 0).toBe(0);
    });

    /** The charter forbids an unwinnable state: nobody can be put beyond reconciling with. */
    it('never falls past the floor, however badly the party behaves', () => {
        let standings = {};
        for (let i = 0; i < 100; i++) {
            standings = adjustStanding(standings, FactionId.Crown, -20);
        }
        FACTION_ORDER.forEach(id => {
            expect(standingWith(standings, id)).toBeGreaterThanOrEqual(STANDING_MIN);
        });
    });

    it('never rises past the ceiling either', () => {
        let standings = {};
        for (let i = 0; i < 100; i++) {
            standings = adjustStanding(standings, FactionId.Consortium, 20);
        }
        expect(standingWith(standings, FactionId.Consortium)).toBe(STANDING_MAX);
    });

    it('is reversible — making amends recovers standing', () => {
        const wronged = adjustStanding({}, FactionId.Crown, -20);
        const mended = adjustStanding(wronged, FactionId.Crown, 20);
        expect(standingWith(mended, FactionId.Crown)).toBe(0);
    });
});

describe('territory', () => {
    const somewhere = { id: 'loc_city_2_3', position: { x: 150, y: 200 } };

    it('is a pure function of position and seed', () => {
        expect(baseFactionAt(WORLD_SEED, somewhere.position))
            .toBe(baseFactionAt(WORLD_SEED, somewhere.position));
    });

    it('differs between worlds', () => {
        const seeds = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => baseFactionAt(seed, somewhere.position));
        expect(new Set(seeds).size).toBeGreaterThan(1);
    });

    /** Control should form stretches of country, not a checkerboard. */
    it('is coherent across neighbouring tiles', () => {
        const here = baseFactionAt(WORLD_SEED, { x: 100, y: 100 });
        [
            { x: 101, y: 100 }, { x: 100, y: 101 }, { x: 105, y: 105 }
        ].forEach(position => {
            expect(baseFactionAt(WORLD_SEED, position)).toBe(here);
        });
    });

    it('eventually changes as you cross the world', () => {
        const seen = new Set(
            Array.from({ length: 40 }, (_, i) => baseFactionAt(WORLD_SEED, { x: i * 64, y: 0 }))
        );
        expect(seen.size).toBeGreaterThan(1);
    });

    it('works in negative space', () => {
        expect(FACTION_ORDER).toContain(baseFactionAt(WORLD_SEED, { x: -500, y: -300 }));
    });

    it('falls back to the region when nothing has changed hands', () => {
        expect(factionForLocation(WORLD_SEED, somewhere, {}))
            .toBe(baseFactionAt(WORLD_SEED, somewhere.position));
    });

    it('lets a location change hands without rewriting the world', () => {
        const natural = baseFactionAt(WORLD_SEED, somewhere.position);
        const taker = FACTION_ORDER.find(id => id !== natural)!;

        const overrides = setTerritory({}, WORLD_SEED, somewhere, taker);

        expect(factionForLocation(WORLD_SEED, somewhere, overrides)).toBe(taker);
        // The country around it is untouched — the town is now an enclave.
        expect(baseFactionAt(WORLD_SEED, somewhere.position)).toBe(natural);
    });

    it('reports what the player changed', () => {
        const natural = baseFactionAt(WORLD_SEED, somewhere.position);
        const taker = FACTION_ORDER.find(id => id !== natural)!;
        const overrides = setTerritory({}, WORLD_SEED, somewhere, taker);

        expect(hasChangedHands(overrides, somewhere)).toBe(true);
        expect(hasChangedHands({}, somewhere)).toBe(false);
    });

    /** Retaking somewhere should make it derivable again, not store a redundant entry. */
    it('drops the override when control returns to its natural holder', () => {
        const natural = baseFactionAt(WORLD_SEED, somewhere.position);
        const taker = FACTION_ORDER.find(id => id !== natural)!;

        const taken = setTerritory({}, WORLD_SEED, somewhere, taker);
        const returned = setTerritory(taken, WORLD_SEED, somewhere, natural);

        expect(returned).toEqual({});
        expect(factionForLocation(WORLD_SEED, somewhere, returned)).toBe(natural);
    });

    it('does not mutate the overrides it was given', () => {
        const original = {};
        setTerritory(original, WORLD_SEED, somewhere, FactionId.Consortium);
        expect(original).toEqual({});
    });
});
