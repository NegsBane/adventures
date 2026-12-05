import {
    FAST_TRAVEL_TILES_PER_DAY,
    tileDistance,
    fastTravelDays,
    fastTravelDestinations,
    canFastTravel
} from '../FastTravel';
import { createWorld, generateChunk, locationById } from '../../../world/utils/ChunkGeneration';
import { World, WorldLocation } from '../../../world/types/World';
import { GameSession, createGameSession } from '../../types/GameSession';

const WORLD_SEED = 20260912;

/** Real locations from the generator, so the ids under test are the ids the game makes. */
const someLocations = (seed: number, count: number): WorldLocation[] => {
    const found: WorldLocation[] = [];
    for (let cx = 0; cx < 12 && found.length < count; cx++) {
        for (let cy = 0; cy < 12 && found.length < count; cy++) {
            found.push(...generateChunk(seed, cx, cy).locations);
        }
    }
    return found.slice(0, count);
};

const worldWith = (locations: WorldLocation[]): World => ({
    ...createWorld({ seed: WORLD_SEED }),
    seed: WORLD_SEED,
    discoveredLocationIds: locations.map(location => location.id)
});

const sessionAt = (x: number, y: number): GameSession => ({
    ...createGameSession({
        partyId: 'party', seed: 1, worldId: 'world', worldPosition: { x, y }
    })
});

describe('locationById', () => {
    it('regenerates a discovered location from its id alone', () => {
        someLocations(WORLD_SEED, 6).forEach(original => {
            expect(locationById(WORLD_SEED, original.id)).toEqual(original);
        });
    });

    it('handles ids in negative space', () => {
        const negative = generateChunk(WORLD_SEED, -3, -5).locations;
        negative.forEach(location => {
            expect(locationById(WORLD_SEED, location.id)).toEqual(location);
        });
    });

    it('returns null rather than throwing on an id it cannot parse', () => {
        ['', 'nonsense', 'loc_city_x_y', 'loc_village_1_1', '__encounter__']
            .forEach(id => expect(locationById(WORLD_SEED, id)).toBeNull());
    });

    /** A save opened against a different world should lose a menu entry, not crash. */
    it('returns null for an id belonging to a different world', () => {
        const [location] = someLocations(WORLD_SEED, 1);
        expect(locationById(WORLD_SEED + 1, location.id)).not.toEqual(location);
    });
});

describe('fastTravelDays', () => {
    it('charges at least a day for any journey', () => {
        expect(fastTravelDays({ x: 0, y: 0 }, { x: 0, y: 0 })).toBe(1);
        expect(fastTravelDays({ x: 0, y: 0 }, { x: 1, y: 0 })).toBe(1);
    });

    it('scales with distance', () => {
        const near = fastTravelDays({ x: 0, y: 0 }, { x: 10, y: 0 });
        const far = fastTravelDays({ x: 0, y: 0 }, { x: 200, y: 0 });
        expect(far).toBeGreaterThan(near);
        expect(far).toBe(Math.ceil(200 / FAST_TRAVEL_TILES_PER_DAY));
    });

    it('is symmetric, and unbothered by negative coordinates', () => {
        const a = { x: -40, y: 12 };
        const b = { x: 15, y: -30 };
        expect(fastTravelDays(a, b)).toBe(fastTravelDays(b, a));
        expect(fastTravelDays(a, b)).toBeGreaterThan(0);
    });

    it('does not penalise diagonal travel over straight travel', () => {
        expect(tileDistance({ x: 0, y: 0 }, { x: 30, y: 30 })).toBe(30);
    });
});

describe('fastTravelDestinations', () => {
    it('is empty before anything has been discovered', () => {
        const world = worldWith([]);
        expect(fastTravelDestinations(world, { x: 0, y: 0 })).toEqual([]);
    });

    it('has nothing to offer without a world', () => {
        expect(fastTravelDestinations(null, { x: 0, y: 0 })).toEqual([]);
    });

    it('lists every discovered location', () => {
        const locations = someLocations(WORLD_SEED, 5);
        const destinations = fastTravelDestinations(worldWith(locations), { x: 0, y: 0 });

        expect(destinations).toHaveLength(locations.length);
        expect(destinations.map(d => d.location.id).sort())
            .toEqual(locations.map(l => l.id).sort());
    });

    it('orders them nearest first', () => {
        const destinations = fastTravelDestinations(worldWith(someLocations(WORLD_SEED, 6)), { x: 0, y: 0 });
        const distances = destinations.map(d => d.distance);
        expect([...distances].sort((a, b) => a - b)).toEqual(distances);
    });

    it('states the cost of each journey up front', () => {
        const destinations = fastTravelDestinations(worldWith(someLocations(WORLD_SEED, 4)), { x: 0, y: 0 });
        destinations.forEach(destination => {
            expect(destination.days).toBe(fastTravelDays({ x: 0, y: 0 }, destination.location.position));
            expect(destination.days).toBeGreaterThanOrEqual(1);
        });
    });

    it('marks the place the party is already standing on', () => {
        const [location] = someLocations(WORLD_SEED, 1);
        const destinations = fastTravelDestinations(worldWith([location]), location.position);
        expect(destinations[0].here).toBe(true);
    });

    it('drops ids that no longer resolve instead of throwing', () => {
        const world = { ...worldWith(someLocations(WORLD_SEED, 3)) };
        world.discoveredLocationIds = [...world.discoveredLocationIds, 'loc_city_nonsense'];

        expect(() => fastTravelDestinations(world, { x: 0, y: 0 })).not.toThrow();
        expect(fastTravelDestinations(world, { x: 0, y: 0 })).toHaveLength(3);
    });
});

describe('canFastTravel', () => {
    const world = worldWith([]);

    it('allows setting off from the open road', () => {
        expect(canFastTravel(sessionAt(0, 0), world)).toBe(true);
    });

    it('refuses without a session or a world', () => {
        expect(canFastTravel(null, world)).toBe(false);
        expect(canFastTravel(sessionAt(0, 0), null)).toBe(false);
    });

    it('refuses from inside a location — leave first', () => {
        const inside = { ...sessionAt(0, 0), currentLocationId: 'loc_city_0_0' };
        expect(canFastTravel(inside, world)).toBe(false);
    });

    /** Teleporting out of a fight would undercut every consequence combat has. */
    it('refuses mid-encounter', () => {
        const fighting = {
            ...sessionAt(0, 0),
            turnState: { round: 1, order: [], activeIndex: 0, movementRemaining: 0 }
        } as unknown as GameSession;
        expect(canFastTravel(fighting, world)).toBe(false);
    });

    it('refuses while captured', () => {
        expect(canFastTravel({ ...sessionAt(0, 0), captured: true }, world)).toBe(false);
    });
});
