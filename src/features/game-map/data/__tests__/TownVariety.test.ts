/**
 * Settlements that differ from each other: in size, in how you get in and out, and in the
 * country they stand in.
 *
 * Every town in the world used to be one width with one gate and green verges, wherever it
 * was. Arriving anywhere meant the same walk.
 */

import { generateCityLevel, buildCityInstance } from '../CityGeneration';
import {
    TOWN_SIZES, TOWN_TIERS, RENDERABLE_TIERS, RENDERABLE_POPULATION, CANVAS_HEADROOM,
    MAX_TOWN_WIDTH, MAX_TOWN_HEIGHT, pickTownSize, extentFor
} from '../TownSizes';
import { buildMapGrid } from '../../utils/MapGrid';
import { getReachableCells } from '../../utils/Movement';
import { createRng } from '../../../../shared/utils/Rng';
import { MapInstance } from '../../../world/types/World';
import { Room } from '../../../room-editor/types/Room';


const sized = (sizeId: string, seed = 'size') =>
    generateCityLevel({ rng: createRng(seed), name: 'Ashford', difficulty: 4, sizeId });

/** A grid over one generated room, for walking it. */
const gridFor = (room: Room) => {
    const instance: MapInstance = {
        id: 'i', locationId: 'l', name: room.name, level: 0, seed: 1,
        rooms: [{
            instanceId: 'i_r0', roomTemplateId: room.id,
            origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: []
        }],
        connections: [], entities: []
    };
    return buildMapGrid(instance, new Map([[room.id, room]]));
};

describe('how big a settlement is', () => {
    /**
     * A tier is a name, not a size — and as of Step 6 the size is not even chosen.
     *
     * The plot stream runs first and the map is measured around what it produced, so the
     * extent *approaches* what the population implies rather than equalling it. It has to
     * work that way: a site that knew how big the map was would know how big the settlement
     * was going to become, and a larger town would stop containing the smaller one.
     */
    it('builds every tier at about the extent its population implies', () => {
        TOWN_SIZES.forEach(tier => {
            const { room, size } = sized(tier.id);
            const want = extentFor(Math.min(tier.population, RENDERABLE_POPULATION));

            expect(size.id).toBe(tier.id);
            /*
             * A proportion plus a constant, because the overshoot is both.
             *
             * The canvas keeps a fixed margin around the outermost building and that building has
             * a width of its own — neither of which scales with the town, so a hamlet runs over
             * its target by proportionally more than a town does and a purely multiplicative
             * tolerance fails at the small end while passing at the large one.
             */
            const slack = (want: number) => want * CANVAS_HEADROOM + 12;

            expect(room.dimensions.width).toBeLessThanOrEqual(slack(want.width));
            expect(room.dimensions.height).toBeLessThanOrEqual(slack(want.height));
            expect(room.dimensions.width).toBeLessThanOrEqual(MAX_TOWN_WIDTH);
            expect(room.dimensions.height).toBeLessThanOrEqual(MAX_TOWN_HEIGHT);
        });
    });

    /** Up to the render cap. Above it every tier draws at the budget — Step 8's problem. */
    it('gets bigger as the tier does', () => {
        const areas = RENDERABLE_TIERS.map(tier => sized(tier.id).footprint);

        // Never smaller, anywhere.
        areas.slice(1).forEach((area, index) =>
            expect(area).toBeGreaterThanOrEqual(areas[index]));

        /*
         * And strictly larger from the hamlet up.
         *
         * A camp and a homestead both come out as one building in a clearing: `areaFor` has
         * a floor under it so that the smallest settlements have room to hold anything at
         * all, and below that floor two different populations ask for the same ground. That
         * is the floor working rather than the tiers failing to differ.
         */
        const fromHamlet = RENDERABLE_TIERS.findIndex(tier => tier.id === 'hamlet');
        areas.slice(fromHamlet + 1).forEach((area, index) =>
            expect(area).toBeGreaterThan(areas[fromHamlet + index]));
    });

    it('puts more in a larger settlement', () => {
        expect(sized('town').parts.length)
            .toBeGreaterThan(sized('hamlet').parts.length * 3);
    });

    /** Even a camp, which is one shelter and the ground around it. */
    it('builds something at every tier, however small', () => {
        TOWN_TIERS.forEach(tier => {
            expect(sized(tier.id, 'any').parts.length).toBeGreaterThan(0);
        });
    });

    it('names the tier on the way in', () => {
        expect(sized('hamlet').room.description).toMatch(/Hamlet/);
        expect(sized('major_city').room.description).toMatch(/Major City/);
        expect(sized('city').room.tags).toContain('size:city');
    });

    /** Drawn from the seed when nobody says, so the world has a mix of places in it. */
    it('varies across the world when not asked for one', () => {
        const tiers = new Set(
            Array.from({ length: 40 }, (_, i) =>
                generateCityLevel({ rng: createRng(`place${i}`), name: 'X', difficulty: 2 }).size.id)
        );
        expect(tiers.size).toBeGreaterThan(2);
    });

    /*
     * The tier *decision* is tested on its own rather than by generating hundreds of towns.
     * A statistical claim needs a large sample, and building a metropolis to find out what
     * size it is costs a hundred times what asking does.
     */
    describe('picking a tier', () => {
        const sample = (difficulty: number, count = 400) =>
            Array.from({ length: count }, (_, i) =>
                pickTownSize(createRng(`tier${i}`), difficulty));

        /**
         * A city needs a hinterland that feeds it and roads that reach it. Neither is true on
         * the frontier, so the far country gets holdfasts and the great cities are in the
         * settled middle — which also makes walking outward feel like leaving somewhere.
         */
        it('keeps the biggest places out of the far country', () => {
            const mean = (difficulty: number) =>
                sample(difficulty).reduce((total, size) => total + size.population, 0) / 400;

            expect(mean(1)).toBeGreaterThan(mean(10) * 2);
        });

        /** But never impossible anywhere — the charter's rule against gating covers geography. */
        it('never rules a size out entirely', () => {
            const found = new Set(sample(10, 2000).map(size => size.id));
            RENDERABLE_TIERS.forEach(tier => expect(found.has(tier.id)).toBe(true));
        });

        it('favours the small end, so a large place stays remarkable', () => {
            const counts = sample(1, 800);
            const small = counts.filter(size => size.population < 50).length;
            const large = counts.filter(size => size.population >= 750).length;

            expect(small).toBeGreaterThan(large);
        });

        it('is reproducible from a seed', () => {
            expect(pickTownSize(createRng('here'), 3).id)
                .toBe(pickTownSize(createRng('here'), 3).id);
        });
    });
});

describe('the edge of town', () => {
    /**
     * No more acre of solid rock.
     *
     * A rectangular map filled its corners with wall, which drew as a brown mass with a
     * settlement buried in it — a town looked like a cave system with a village in the middle.
     * Outside the boundary is now nothing at all.
     */
    /**
     * Asked of a settlement that *is* one map.
     *
     * A city is several quarters now (Step 8), and what lies beyond a quarter is more city —
     * so a quarter filling its own grid is correct rather than the acre-of-masonry problem
     * this guards against. A town still stands in open country and still has to look it.
     */
    it('leaves nothing outside the boundary, rather than an acre of masonry', () => {
        const { room } = sized('town');
        const corner = room.cells[1][1];

        expect(corner.type).toBe('void');
        expect(corner.walkable).toBe(false);
    });

    it('has no wall-coloured mass filling the map', () => {
        const { room, footprint } = sized('town');
        const walls = room.cells.flat().filter(cell => cell.type === 'wall').length;
        const outside = room.dimensions.width * room.dimensions.height - footprint;

        // Walls are buildings and the town wall, not the countryside.
        expect(walls).toBeLessThan(outside);
    });

    /** A hamlet in a field: you leave the way you arrived, in any direction. */
    it('lets you walk out of an open settlement anywhere on its edge', () => {
        ['hamlet', 'village'].forEach(tier => {
            const { room, size } = sized(tier);
            expect(size.walled).toBe(false);

            const ways = room.cells.flat().filter(cell => cell.type === 'exit');
            expect(ways.length).toBeGreaterThan(20);
        });
    });

    /**
     * A city has a wall, and a handful of gates rather than a permeable rim.
     *
     * Counted over the whole settlement: a city is several maps, and its core has quarters on
     * every side and so no gate of its own. Each map still has no more than its share.
     */
    it('walls a large settlement and gives it gates', () => {
        ['town', 'city', 'major_city'].forEach(tier => {
            const { size } = sized(tier);
            expect(size.walled).toBe(true);

            const { rooms } = buildCityInstance({
                rng: createRng('size'), locationId: 'loc_city_0_0', name: 'Ashford', difficulty: 4, sizeId: tier
            });
            const gatesOn = rooms.map(room => room.cells.flat().filter(cell => cell.type === 'exit').length);

            expect(gatesOn.reduce((total, gates) => total + gates, 0)).toBeGreaterThan(0);
            gatesOn.forEach(gates => expect(gates).toBeLessThanOrEqual(size.gates + 1));
        });
    });

    /**
     * Whatever the tier, the party can get out.
     *
     * The charter's no-hard-fail rule reaches all the way here: a settlement you can walk
     * into and not out of would strand a run.
     */
    /*
     * From where the party arrives: a way out, or — in the core of a city, which has no edge of
     * its own — a street into a quarter that has one.
     */
    it('can always be walked out of, whatever the tier', () => {
        TOWN_TIERS.forEach(tier => {
            const { room, entry } = sized(tier.id, 'out');
            const reached = getReachableCells(gridFor(room), entry, 60_000);
            const types = reached.map(cell => room.cells[cell.position.y][cell.position.x].type);
            if (types.includes('exit')) return;

            const { instances } = buildCityInstance({
                rng: createRng('out'), locationId: 'loc_city_0_0', name: 'Ashford', difficulty: 4, sizeId: tier.id
            });
            const streets = instances[0].connections.map(street =>
                street.fromRoomId === room.id ? street.fromCell : street.toCell);
            const keys = new Set(reached.map(cell => `${cell.position.x},${cell.position.y}`));

            expect({ tier: tier.id, street: streets.some(at => keys.has(`${at.x},${at.y}`)) })
                .toEqual({ tier: tier.id, street: true });
        });
    });

    it('keeps every cell reachable at every tier', () => {
        TOWN_TIERS.forEach(tier => {
            const { room, entry } = sized(tier.id, 'reach');
            const walkable = room.cells.flat().filter(cell => cell.walkable).length;
            const reached = getReachableCells(gridFor(room), entry, 60_000).length + 1;

            expect(reached).toBe(walkable);
        });
    });
});

/**
 * The land a town stands on reaches the streets.
 *
 * The world has known about nine biomes since it was built — resources, scarcities, travel
 * costs — and none of it showed up in a settlement.
 */
describe('a town in its own country', () => {
    const inBiome = (biome: string, seed = 'land') =>
        generateCityLevel({
            rng: createRng(seed), name: 'Ashford', difficulty: 5, sizeId: 'town', biome
        });

    it('grounds a meadow town in grass and a desert town in sand', () => {
        const types = (biome: string) =>
            new Set(inBiome(biome).room.cells.flat().map(cell => cell.type));

        expect(types('grassland')).toContain('grass');
        expect(types('desert')).toContain('sand');
        expect(types('tundra')).toContain('snow');
        expect(types('mountains')).toContain('rubble');
    });

    it('says where it is on the way in', () => {
        expect(inBiome('desert').room.description).toMatch(/glare/);
        expect(inBiome('tundra').room.description).toMatch(/wind/);
        expect(inBiome('desert').room.tags).toContain('biome:desert');
    });

    /**
     * What gets built follows what the land has.
     *
     * Measured over a good many settlements: a bias is not a guarantee, and one town is a
     * sample of one. Large ones, too — a hamlet has six buildings in it, which is not enough
     * of anything to see a trend in.
     *
     * A **Town**, which is the largest tier still drawn on one map, so what is counted is the
     * whole settlement. It was a city, of which this counted the core quarter alone — whichever
     * part of the town the tiling put in the middle, which moved when the tiling did.
     *
     * A part counts with what grew from it (`upgradeOf`): a warehouse that became a counting house
     * was a warehouse the land asked for.
     */
    it('builds what the land calls for', () => {
        const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];

        const count = (biome: string, partId: string) =>
            many.reduce((total, seed) => total + generateCityLevel({
                rng: createRng(seed), name: 'X', difficulty: 6, sizeId: 'town', biome
            }).parts.filter(placed => placed.part.id === partId
                || placed.part.upgradeOf === partId).length, 0);

        expect(count('desert', 'well')).toBeGreaterThan(count('forest', 'well'));
        expect(count('mountains', 'smithy')).toBeGreaterThan(count('grassland', 'smithy'));
        /* Twice, not merely more: it was 21 against 22 while the wall chose blind. */
        expect(count('coast', 'warehouse')).toBeGreaterThan(count('mountains', 'warehouse') * 1.5);
        expect(count('coast', 'stall')).toBeGreaterThan(count('mountains', 'stall'));
        expect(count('forest', 'longhouse')).toBeGreaterThan(count('desert', 'longhouse'));
    });

    /** Biased, never gated: a garden in the desert is a surprise, not an impossibility. */
    it('never rules a part out entirely', () => {
        const desert = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
            .flatMap(seed => inBiome('desert', seed).parts.map(entry => entry.part.id));

        expect(desert).toContain('garden');
    });

    it('falls back to somewhere green for a land it has never heard of', () => {
        const types = new Set(inBiome('moonbase').room.cells.flat().map(cell => cell.type));
        expect(types).toContain('grass');
    });
});
