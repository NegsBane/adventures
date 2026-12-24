import { ESSENTIAL_SERVICES, servicesOwed } from '../town/Pressure';
import {
    CITY_WIDTH,
    CITY_HEIGHT,
    generateCityLevel,
    buildCityInstance
} from '../CityGeneration';
import { buildMapGrid } from '../../utils/MapGrid';
import { getReachableCells } from '../../utils/Movement';
import { findEntryCell } from '../../utils/MapEntry';
import { createRng } from '../../../../shared/utils/Rng';
import { FactionId, FACTION_ORDER } from '../../../factions/types/Faction';
import { TOWN_PARTS_BY_ID } from '../TownElements';
import { TOWN_SIZES_BY_ID } from '../TownSizes';
import { CellType } from '../../../room-editor/types/Room';

/**
 * A settlement of a known size.
 *
 * Towns come in tiers now, from hamlet to metropolis, which is deliberate and which makes
 * every structural test unrepeatable unless the tier is pinned. Most of what these tests care
 * about — connectivity, population, who holds it — is the same at every size, so they fix the
 * tier and the size behaviour gets its own section at the bottom.
 */
const level = (seed = 'city', difficulty = 1, sizeId = 'city') =>
    generateCityLevel({ rng: createRng(seed), name: 'Ashford', difficulty, sizeId });

/** The tier the helper above uses, for anything that needs the dimensions. */
const CITY = TOWN_SIZES_BY_ID.get('city')!;

const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f'];

describe('generateCityLevel', () => {
    /**
     * The map is measured, not chosen.
     *
     * Step 6 of the town plan runs the plot stream first and fits the grid round what came
     * out of it, so a settlement no longer has an extent anybody declared. What still has to
     * hold is that the grid is rectangular and inside the ceiling.
     */
    it('produces a rectangular settlement inside the ceiling', () => {
        const { room, size } = level();
        expect(size.id).toBe('city');
        expect(room.cells).toHaveLength(room.dimensions.height);
        room.cells.forEach(row => expect(row).toHaveLength(room.dimensions.width));
        expect(room.dimensions.width).toBeLessThanOrEqual(CITY_WIDTH);
        expect(room.dimensions.height).toBeLessThanOrEqual(CITY_HEIGHT);
    });

    it('is reproducible from a seed', () => {
        const a = level('same');
        const b = level('same');
        expect(a.room.cells.map(r => r.map(c => c.type)))
            .toEqual(b.room.cells.map(r => r.map(c => c.type)));
        expect(a.entry).toEqual(b.entry);
    });

    it('differs between seeds', () => {
        expect(level('one').room.cells.map(r => r.map(c => c.type)))
            .not.toEqual(level('two').room.cells.map(r => r.map(c => c.type)));
    });

    /**
     * The point of a separate generator: a town is mostly open ground with buildings in it,
     * where a dungeon is mostly rock with rooms carved out. If this ratio ever inverts, the
     * town has quietly become a maze.
     *
     * Measured against the town, not against the grid it is drawn on. The wall follows an
     * irregular outline now, so most of the bounding box is the ground the town sits *in*
     * rather than the town — comparing to `cells.length` would be measuring the countryside.
     */
    it('is mostly open ground, unlike a dungeon', () => {
        SEEDS.forEach(seed => {
            const { room, footprint } = level(seed, 6);
            const walkable = room.cells.flat().filter(cell => cell.walkable).length;
            expect(walkable).toBeGreaterThan(footprint * 0.6);
        });
    });

    /** And the town has to be a decent size, or "mostly open" is true of a courtyard. */
    it('encloses a town worth crossing', () => {
        SEEDS.forEach(seed => {
            expect(level(seed).footprint).toBeGreaterThan(CITY.width * CITY.height * 0.35);
        });
    });

    /**
     * No two towns share a silhouette.
     *
     * The outline is a seeded wobble around an ellipse, so the wall itself — not merely
     * what is built inside it — should differ from settlement to settlement.
     */
    it('gives every settlement its own outline', () => {
        const outlines = new Set(
            SEEDS.map(seed => level(seed).room.cells
                .map(row => row.map(cell => (cell.walkable ? '.' : '#')).join(''))
                .join('|'))
        );
        expect(outlines.size).toBe(SEEDS.length);
    });

    it('raises buildings rather than leaving an empty field', () => {
        const { buildings } = level('built', 3);
        expect(buildings.length).toBeGreaterThanOrEqual(4);
    });

    /** However a town is bounded, it never reaches the edge of the grid it is drawn on. */
    it('never touches the edge of its own map', () => {
        SEEDS.forEach(seed => {
            const { room } = level(seed, 6);
            const { width, height } = room.dimensions;

            const border = [
                ...room.cells[0],
                ...room.cells[height - 1],
                ...room.cells.map(row => row[0]),
                ...room.cells.map(row => row[width - 1])
            ];
            expect(border.every(cell => !cell.walkable)).toBe(true);
        });
    });

    /**
     * A walled town has gates, and they are gaps in the masonry rather than decorations.
     *
     * The charter's no-hard-fail rule reaches here: a town you can walk into and not out of
     * would strand a run, so at least one exit has to be both present and stood on.
     */
    /*
     * A walled Town: the largest tier on one map, so the gate is this map's. A City's core has
     * quarters on every side and no gate of its own — see `the edge of town` in TownVariety.
     */
    it('gives a walled town gates you can actually reach', () => {
        SEEDS.forEach(seed => {
            const { room, entry } = level(seed, 6, 'town');

            const gates = room.cells.flat().filter(cell => cell.type === 'exit');
            expect(gates.length).toBeGreaterThan(0);
            expect(gates.every(cell => cell.walkable)).toBe(true);

            // The way in is beside the way out, not somewhere across town from it.
            const beside = [
                room.cells[entry.y - 1]?.[entry.x], room.cells[entry.y + 1]?.[entry.x],
                room.cells[entry.y]?.[entry.x - 1], room.cells[entry.y]?.[entry.x + 1]
            ];
            expect(beside.some(cell => cell?.type === 'exit')).toBe(true);
        });
    });

    /*
     * There was an `entrance` tile one step inside the gate, which did nothing; the party
     * arrives on a way out now, on the side it walked up from.
     */
    it('has no entrance tile, and arrives on the way out the party approached', () => {
        SEEDS.forEach(seed => {
            const { room } = level(seed, 1, 'town');
            expect(room.cells.flat().some(cell => cell.type === 'entrance')).toBe(false);

            const south = findEntryCell(room, { x: 0, y: 1 })!;
            const north = findEntryCell(room, { x: 0, y: -1 })!;
            expect(room.cells[south.y][south.x].type).toBe('exit');
            expect(room.cells[north.y][north.x].type).toBe('exit');
            expect(north.y).toBeLessThanOrEqual(south.y);
        });
    });

    /**
     * The charter's hard rule, and the reason buildings sit on a lattice with streets
     * between them: there must be no way to generate a town the party cannot cross, and no
     * building whose door opens onto nothing.
     */
    it('makes every walkable cell reachable from the gate, on every seed', () => {
        SEEDS.forEach(seed => {
            const { room, entry } = level(seed, 5);
            const { instance } = buildCityInstance({
                rng: createRng(seed), locationId: 'loc_city_0_0', name: 'Ashford', difficulty: 5
            });
            const grid = buildMapGrid(instance, new Map([[instance.rooms[0].roomTemplateId, room]]));

            const walkable = room.cells.flat().filter(cell => cell.walkable).length;
            const reached = getReachableCells(grid, entry, 10_000).length + 1;

            expect(reached).toBe(walkable);
        });
    });

    /** A town is where you regroup. Monsters belong outside the walls. */
    it('never spawns hostiles inside the walls', () => {
        SEEDS.forEach(seed => {
            const cells = level(seed, 8).room.cells.flat();
            expect(cells.some(cell => cell.placementType === 'spawn_point')).toBe(false);
        });
    });

    it('puts people in the square worth talking to', () => {
        SEEDS.forEach(seed => {
            const cells = level(seed).room.cells.flat();
            const folk = cells.filter(cell => cell.placementType === 'npc_location');
            expect(folk.length).toBeGreaterThan(0);
            expect(folk.every(cell => cell.walkable)).toBe(true);
        });
    });

    /**
     * A town is full of people, and almost none of them will join you.
     *
     * This test used to assert the opposite shape — that `npc_location` markers were *fewer*
     * than buildings — because a marker meant "a recruit lives here" and handing out a
     * companion at every door would have made a town a queue of free party members.
     *
     * The model changed: a marker is a *person*. Businesses have somebody minding them,
     * townsfolk stand in the street, and whether any of them comes with you is decided when
     * spoken to and is rare (`TownNpcs.RECRUIT_CHANCE`). So the town should now be busy.
     */
    it('is populated, by people and not by recruits', () => {
        const { room } = level('homes', 4);
        const folk = room.cells.flat().filter(cell => cell.placementType === 'npc_location');

        expect(folk.length).toBeGreaterThan(6);
        expect(folk.every(cell => cell.walkable)).toBe(true);
    });

    it('records what an occupant does, so they speak as what they are', () => {
        const { room } = level('roles', 6);
        const withTrade = room.cells.flat().filter(cell =>
            cell.placementType === 'npc_location' &&
            typeof cell.properties?.role === 'string');

        expect(withTrade.length).toBeGreaterThan(0);
    });

    it('builds up a larger town at higher difficulty', () => {
        // Same tier both times: a hamlet has fewer buildings than a city for reasons that
        // have nothing to do with how built-up it is.
        const sparse = SEEDS.reduce((total, seed) => total + level(seed, 1).buildings.length, 0);
        const dense = SEEDS.reduce((total, seed) => total + level(seed, 8).buildings.length, 0);
        expect(dense).toBeGreaterThan(sparse);
    });

    it('leaves the plaza clear of buildings', () => {
        const { plaza, buildings } = level('plaza', 8);
        expect(buildings).not.toContainEqual(plaza);
    });

    it('places nothing on the entry cell', () => {
        SEEDS.forEach(seed => {
            const { room, entry } = level(seed, 6);
            expect(room.cells[entry.y][entry.x].placementType).toBeUndefined();
        });
    });
});

describe('buildCityInstance', () => {
    it('builds a playable instance around the settlement', () => {
        const { room, instance } = buildCityInstance({
            rng: createRng('inst'), locationId: 'loc_city_1_2', name: 'Ashford', difficulty: 2
        });

        expect(instance.rooms).toHaveLength(1);
        expect(instance.rooms[0].roomTemplateId).toBe(room.id);
        expect(instance.name).toBe('Ashford');
        expect(instance.entities).toEqual([]);
    });

    /** Ids must not collide with the dungeon generator's, or re-entry loads the wrong map. */
    it('keys the instance by location so it is found again on re-entry', () => {
        const { instance } = buildCityInstance({
            rng: createRng('inst'), locationId: 'loc_city_1_2', name: 'Ashford'
        });
        expect(instance.id).toBe('city_loc_city_1_2');
        expect(instance.locationId).toBe('loc_city_1_2');
    });
});

/**
 * Control is visible in the streets, not only in a menu.
 *
 * The vision asks that "city maps visibly reflect who controls them". Each faction builds
 * differently, and the charter's connectivity rule has to survive all of it.
 */
describe('settlements under a holder', () => {
    const held = (faction: FactionId, seed = 'held', difficulty = 4) =>
        generateCityLevel({ rng: createRng(seed), name: 'Ashford', difficulty, faction });

    it('builds a different town for a different holder', () => {
        const consortium = held(FactionId.Consortium).room.cells.map(r => r.map(c => c.type));
        const covenant = held(FactionId.Covenant).room.cells.map(r => r.map(c => c.type));
        expect(consortium).not.toEqual(covenant);
    });

    it('is still reproducible for the same holder', () => {
        expect(held(FactionId.Crown).room.cells.map(r => r.map(c => c.type)))
            .toEqual(held(FactionId.Crown).room.cells.map(r => r.map(c => c.type)));
    });

    it('names the holder on the way in', () => {
        expect(held(FactionId.Crown).room.description).toMatch(/Crown/);
        expect(held(FactionId.Crown).room.tags).toContain(`faction:${FactionId.Crown}`);
    });

    it('leaves an unheld town plainly built', () => {
        const plain = generateCityLevel({ rng: createRng('plain'), name: 'Ashford' });
        expect(plain.room.description).not.toMatch(/colours over the gate/);
        expect(plain.room.tags).not.toContain('faction:crown');
    });

    /** A fortifying holder walls the square; a mercantile one leaves it open. */
    it('walls the plaza for a fortifying holder and not for an open one', () => {
        const wallsIn = (level: ReturnType<typeof held>) => {
            const { room, plaza } = level;
            return room.cells[plaza.y][plaza.x].type === 'wall';
        };

        expect(wallsIn(held(FactionId.Crown))).toBe(true);
        expect(wallsIn(held(FactionId.Consortium))).toBe(false);
    });

    it('builds a trade coalition denser than a rural holding', () => {
        const total = (faction: FactionId) =>
            SEEDS.reduce((sum, seed) => sum + held(faction, seed).buildings.length, 0);

        expect(total(FactionId.Consortium)).toBeGreaterThan(total(FactionId.Freeholders));
    });

    /**
     * The charter's hard rule again, now with a keep in the middle of the town: a walled
     * plaza must have a way in, or whoever is inside it is stranded.
     */
    it('keeps every cell reachable from the gate under every holder', () => {
        FACTION_ORDER.forEach(faction => {
            SEEDS.forEach(seed => {
                const { room, entry } = held(faction, seed, 6);
                const { instance } = buildCityInstance({
                    rng: createRng(seed),
                    locationId: 'loc_city_0_0',
                    name: 'Ashford',
                    difficulty: 6,
                    faction
                });
                const grid = buildMapGrid(
                    instance,
                    new Map([[instance.rooms[0].roomTemplateId, room]])
                );

                const walkable = room.cells.flat().filter(cell => cell.walkable).length;
                const reached = getReachableCells(grid, entry, 20_000).length + 1;

                expect(reached).toBe(walkable);
            });
        });
    });

    it('still keeps hostiles outside the walls whoever holds it', () => {
        FACTION_ORDER.forEach(faction => {
            const cells = held(faction, 'safety', 8).room.cells.flat();
            expect(cells.some(cell => cell.placementType === 'spawn_point')).toBe(false);
        });
    });

    it('still has people to meet whoever holds it', () => {
        FACTION_ORDER.forEach(faction => {
            const cells = held(faction, 'folk').room.cells.flat();
            expect(cells.some(cell => cell.placementType === 'npc_location')).toBe(true);
        });
    });

    it('gives a mercantile holder more goods than a closed one', () => {
        const goods = (faction: FactionId) =>
            SEEDS.reduce((sum, seed) => sum + held(faction, seed, 6).room.cells.flat()
                .filter(cell =>
                    cell.placementType === 'treasure_chest' ||
                    cell.placementType === 'random_item_spot').length, 0);

        expect(goods(FactionId.Consortium)).toBeGreaterThan(goods(FactionId.Covenant));
    });
});

/**
 * A town built from parts, not from one stamped box.
 */
describe('town parts', () => {
    const SPREAD = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

    const partsAcross = (difficulty = 6) =>
        SPREAD.flatMap(seed => level(seed, difficulty).parts);

    it('draws on many different kinds of part', () => {
        const kinds = new Set(partsAcross().map(placed => placed.part.id));
        expect(kinds.size).toBeGreaterThan(8);
    });

    it('builds more than houses', () => {
        const kinds = new Set(partsAcross().map(placed => placed.part.id));
        // The specific things the request named.
        ['inn', 'tavern', 'stable', 'fountain', 'town_hall', 'market']
            .forEach(wanted => expect(TOWN_PARTS_BY_ID.has(wanted)).toBe(true));

        // And a good spread of them actually reaches the ground.
        expect([...kinds].filter(id => id !== 'house').length).toBeGreaterThan(6);
    });

    it('lays open features as well as buildings', () => {
        const kinds = partsAcross().map(placed => placed.part.kind);
        expect(kinds).toContain('building');
        expect(kinds).toContain('feature');
    });

    /** Two inns in one village would give the whole thing away. */
    it('never builds two of anything unique in one town', () => {
        SPREAD.forEach(seed => {
            const placed = level(seed, 8).parts;
            const uniques = placed
                .filter(entry => entry.part.unique)
                .map(entry => entry.part.id);

            expect(new Set(uniques).size).toBe(uniques.length);
        });
    });

    it('gives buildings varied footprints', () => {
        const shapes = new Set(
            partsAcross().map(placed => `${placed.rect.width}x${placed.rect.height}`)
        );
        expect(shapes.size).toBeGreaterThan(4);
    });

    it('puts somebody in the businesses', () => {
        SPREAD.forEach(seed => {
            const { room, parts } = level(seed, 6);
            const withRoles = parts.filter(entry => entry.part.role);
            if (withRoles.length === 0) return;

            const folk = room.cells.flat().filter(cell => cell.placementType === 'npc_location');
            expect(folk.length).toBeGreaterThanOrEqual(withRoles.length);
        });
    });

    it('still fits every part inside its plot', () => {
        SPREAD.forEach(seed => {
            level(seed, 8).parts.forEach(({ rect }) => {
                expect(rect.x).toBeGreaterThan(0);
                expect(rect.y).toBeGreaterThan(0);
                expect(rect.x + rect.width).toBeLessThan(CITY_WIDTH);
                expect(rect.y + rect.height).toBeLessThan(CITY_HEIGHT);
            });
        });
    });

    it('is reproducible down to the part list', () => {
        const ids = (seed: string) =>
            level(seed, 6).parts.map(placed => `${placed.part.id}@${placed.rect.x},${placed.rect.y}`);

        expect(ids('same')).toEqual(ids('same'));
    });
});

/**
 * The request behind the hand-drawn template library: buildings that are not rectangles,
 * towns that are not small, and a settlement that is not painted entirely in brown.
 */
describe('nothing is built on top of anything else', () => {
    /**
     * Two parts may not occupy the same ground, whatever is drawn on it.
     *
     * Reported as *a rare building still comes out sealed*, and the reported cause was
     * wrong in a way worth keeping: the note reasoned that two **designs** could touch,
     * since the plot stream spaces sites and a design is offset at random within its
     * site. Measured over forty settlements, no two sites overlap and no two stamped
     * buildings do either. The only thing placed without reference to a site was the
     * **nucleus** — the well, the fountain, the statue — which went at the centre of the
     * square unconditionally, and so went through the middle of somebody’s cottage.
     *
     * Every tier, because it only ever happened in the small ones: a camp’s plaza is a
     * large share of the camp, and a site can sit over it.
     */
    const EVERY_TIER = [...TOWN_SIZES_BY_ID.keys()];

    it('holds across every tier', () => {
        const overlapping: string[] = [];

        EVERY_TIER.forEach((sizeId, at) => {
            ['a', 'b', 'c', 'd', 'e'].forEach(seed => {
                const built = generateCityLevel({
                    rng: createRng(`${seed}:${sizeId}`),
                    name: 'Ashford',
                    difficulty: 1 + at,
                    sizeId
                });

                built.parts.forEach((one, index) => {
                    built.parts.slice(index + 1).forEach(two => {
                        const hits = one.rect.x < two.rect.x + two.rect.width
                            && two.rect.x < one.rect.x + one.rect.width
                            && one.rect.y < two.rect.y + two.rect.height
                            && two.rect.y < one.rect.y + one.rect.height;

                        if (hits) {
                            overlapping.push(
                                `${sizeId}/${seed}: ${one.part.id} over ${two.part.id}`);
                        }
                    });
                });
            });
        });

        expect(overlapping).toEqual([]);
    });

    /**
     * And the settlement still has the thing it formed around.
     *
     * The control, and it is not hypothetical: the first repair looked for a clear spot
     * **on the square only** and found none in ten settlements of forty, so a quarter of
     * the game’s towns lost their nucleus rather than moving it. A well two streets off
     * the square is a settlement that grew over its own middle, which is a true thing to
     * say about a hamlet. No well at all is not.
     */
    it('keeps the nucleus, wherever it has to stand', () => {
        const withHeart = [...TOWN_SIZES_BY_ID.keys()]
            .map((sizeId, at) => generateCityLevel({
                rng: createRng(`heart:${sizeId}`), name: 'Ashford', difficulty: 1 + at, sizeId
            }))
            .filter(built => built.parts.some(one => one.nucleus));

        expect(withHeart.length).toBeGreaterThan(TOWN_SIZES_BY_ID.size - 3);
    });
});

describe('a town built from drawings', () => {
    const SPREAD = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

    /**
     * A building is no longer a hollow rectangle.
     *
     * Measured, not asserted: a rectangular building paints every cell of its bounding box,
     * so the share of the box a design actually touches is exactly the thing that used to be
     * 1.0 for every building in the game. An ell, a courtyard plan or a tee comes in well
     * under it.
     */
    it('draws buildings that are not rectangles', () => {
        const irregular = SPREAD.flatMap(seed => level(seed, 8).parts)
            .filter(placed => placed.part.kind === 'building')
            .filter(placed => {
                const painted = placed.design.room.cells
                    .reduce((total, row) =>
                        total + row.filter(cell => cell.type !== 'void').length, 0);
                return painted < placed.rect.width * placed.rect.height;
            });

        expect(irregular.length).toBeGreaterThan(0);
    });

    /** And the ones that are rectangles are at least furnished rather than hollow. */
    it('furnishes the insides', () => {
        const furnishings: CellType[] = [
            'table', 'counter', 'bed', 'hearth', 'machine', 'altar', 'bench', 'shelf'
        ];

        SPREAD.forEach(seed => {
            const found = new Set(
                level(seed, 8).room.cells.flat()
                    .map(cell => cell.type)
                    .filter(type => furnishings.includes(type))
            );
            // Several distinct kinds, not one thing repeated.
            expect(found.size).toBeGreaterThan(3);
        });
    });

    /**
     * Wherever the party sleeps, there is somewhere to sleep drawn in it.
     *
     * Rewritten. It looked for an `inn` specifically and asserted it was defined — which
     * stopped being reliable when `guesthouse` became a **second provider of the `bed`
     * guarantee**, deliberately, because with the inn as the only one every settlement over
     * fifty people in the world got the same inn.
     *
     * So the sample may legitimately contain neither an inn nor a guesthouse in any one
     * town, but never no lodging at all across the spread. The bar and the tables are the
     * inn's own character and are asserted only of an inn; the bed is the promise, and is
     * asserted of whichever building is keeping it.
     */
    it('draws a bed into whatever keeps the lodging promise', () => {
        const LODGINGS = ['inn', 'guesthouse'];

        const found = SPREAD
            .map(seed => level(seed, 8))
            .flatMap(town => town.parts.filter(placed => LODGINGS.includes(placed.part.id)));

        // Across the whole spread, somewhere has lodging — or the guarantee is broken.
        expect(found.length).toBeGreaterThan(0);

        found.forEach(placed => {
            const inside = new Set(placed.design.room.cells.flat().map(cell => cell.type));
            expect(inside).toContain('bed');

            if (placed.part.id === 'inn') {
                expect(inside).toContain('counter'); // the bar
                expect(inside).toContain('table');   // and tables to drink at
            }
        });
    });

    /**
     * A town is somewhere you arrive in and cross.
     *
     * The old settlement fitted in 67×45 and held about a dozen buildings, which is a
     * hamlet. This is the floor that keeps it from quietly shrinking again.
     */
    it('is a town rather than a hamlet', () => {
        SPREAD.forEach(seed => {
            const town = level(seed, 6);
            expect(town.footprint).toBeGreaterThan(5000);
            expect(town.parts.length).toBeGreaterThan(25);
        });
    });

    /**
     * Every town has the buildings that *do* something.
     *
     * A weighted draw will not produce these: houses carry a weight of twenty-six against the
     * inn's five. Correct for how a town reads, and it left settlements with nowhere to sleep
     * and nobody to hire from — so the unique buildings are assigned before the draw.
     */
    /**
     * The promise to the player, not a list of buildings.
     *
     * This used to assert an inn, a tavern, a chapel and a town hall in every settlement,
     * which was a description of the landmark-reservation pass that produced them rather
     * than of anything the player needs. Step 5 of the town plan replaced that pass with an
     * explicit guarantee (§10.2): somewhere to sleep, somewhere to be healed, somewhere to
     * buy something, and — once a settlement is large enough to support one — somebody to
     * hire.
     *
     * A tavern is no longer promised, and should not be. It is a thing a town has because
     * people want a drink, which is exactly the kind of decision the pressure model exists
     * to make.
     */
    /**
     * Asked of the whole settlement, which since Step 8 may be several maps.
     *
     * A city keeps its promise across its quarters, not in each of them — there is one
     * temple in a city, not one per district, because the pressure model runs over the
     * settlement rather than over each map.
     */
    it('keeps its promise to the player, whatever it builds', () => {
        ['a', 'b', 'c', 'd', 'e', 'f'].forEach(seed => {
            const town = level(seed, 6);
            const ids = new Set(
                Array.from({ length: town.quarters }, (_, quarter) =>
                    generateCityLevel({
                        rng: createRng(seed), name: 'Ashford', difficulty: 6,
                        sizeId: 'city', quarter
                    }))
                    .flatMap(map => map.parts.map(placed => placed.part.id))
            );

            servicesOwed(town.size.population).forEach(service => {
                const kept = ESSENTIAL_SERVICES[service].providers.some(id => ids.has(id));
                expect({ seed, service, kept }).toEqual({ seed, service, kept: true });
            });
        });
    });

    /** Asked of a settlement that is one map; a city spreads its landmarks over several. */
    it('gives the landmarks the biggest sites', () => {
        const town = generateCityLevel({
            rng: createRng('sites'), name: 'Ashford', difficulty: 8, population: 900
        });
        const area = (placed: { rect: { width: number; height: number } }) =>
            placed.rect.width * placed.rect.height;

        const landmarks = town.parts.filter(placed => placed.part.unique);
        const houses = town.parts.filter(placed => placed.part.id === 'house');

        const mean = (list: typeof town.parts) =>
            list.reduce((total, placed) => total + area(placed), 0) / Math.max(1, list.length);

        expect(mean(landmarks)).toBeGreaterThan(mean(houses));
    });

    /** Ten designs apiece is only worth having if a run actually sees several of them. */
    it('uses many different designs for the same kind of building', () => {
        const houses = SPREAD.flatMap(seed => level(seed, 6).parts)
            .filter(placed => placed.part.id === 'house')
            .map(placed => placed.design.room.id);

        expect(new Set(houses).size).toBeGreaterThan(4);
    });

    /**
     * Colour, which is the other half of why a town read as one enormous brown room.
     *
     * Grass and paving are the ground; the rest arrives with the drawings. The specific
     * number matters less than that it is not two.
     */
    describe('the ground', () => {
        it('is grass and paving rather than floorboards', () => {
            SPREAD.forEach(seed => {
                const types = level(seed, 6).room.cells.flat().map(cell => cell.type);
                expect(types).toContain('grass');
                expect(types).toContain('path');
            });
        });

        it('paves the middle and leaves the edges green', () => {
            const { room } = level('ground', 6);
            const paving = room.cells.flat().filter(cell => cell.type === 'path').length;
            const grass = room.cells.flat().filter(cell => cell.type === 'grass').length;

            expect(paving).toBeGreaterThan(200);
            expect(grass).toBeGreaterThan(200);
        });

        it('keeps floorboards indoors', () => {
            const { room } = level('indoors', 6);
            const floor = room.cells.flat().filter(cell => cell.type === 'floor').length;
            const outdoors = room.cells.flat()
                .filter(cell => cell.type === 'grass' || cell.type === 'path').length;

            // A town is mostly outdoors. It used to be entirely floorboards.
            expect(outdoors).toBeGreaterThan(floor * 2);
        });

        it('uses more than two colours', () => {
            const palette = new Set(
                SPREAD.flatMap(seed => level(seed, 8).room.cells.flat().map(cell => cell.type))
            );
            expect(palette.size).toBeGreaterThan(12);
        });

        it('finds water, planting and stonework somewhere in a settlement', () => {
            const palette = new Set(
                SPREAD.flatMap(seed => level(seed, 8).room.cells.flat().map(cell => cell.type))
            );

            expect(palette).toContain('water');    // fountains, wells, bathhouses
            expect(palette).toContain('hedge');    // gardens
            expect(palette).toContain('statue');   // monuments
        });
    });
});

/**
 * A town that changes hands is the **same town under new management**.
 *
 * The vision asks that *"if a dark cult takes over a city, the zoomed-in map should change
 * to reflect that — new NPCs, darker lighting, corrupted crafting stations"*, and the
 * balance in that sentence is the whole difficulty: it has to *change*, and it has to still
 * be somewhere the party recognises. A rebuild from scratch is not a change of holder, it is
 * a different town wearing the name, and a player who knew where the inn was would be right
 * to call it a bug.
 *
 * Measured across twelve seeds before any of this was written: plots, nucleus, size tier and
 * district centres identical in 12 of 12, with about 65% of the buildings in common. These
 * tests pin both halves of that, because either one drifting is a real fault and neither
 * would announce itself.
 */
describe('a settlement under two different holders', () => {
    const held = (faction: FactionId, seed = 'held') =>
        generateCityLevel({
            rng: createRng(seed), name: 'Ashford', difficulty: 6,
            sizeId: 'city', faction
        });

    const pairs = (seed: string) => ({
        crown: held(FactionId.Crown, seed),
        consortium: held(FactionId.Consortium, seed)
    });

    const seeds = ['held-1', 'held-2', 'held-3', 'held-4', 'held-5', 'held-6'];

    it('stands on exactly the same ground', () => {
        seeds.forEach(seed => {
            const { crown, consortium } = pairs(seed);

            expect(consortium.nucleus).toEqual(crown.nucleus);
            expect(consortium.plots).toEqual(crown.plots);
            expect(consortium.size.id).toBe(crown.size.id);
            expect(consortium.districts.map(one => one.centre))
                .toEqual(crown.districts.map(one => one.centre));
        });
    });

    /**
     * The other half, and the one a test is actually needed for: *something* has to be
     * different, or the holder is decoration. It is not asserted as a percentage — that
     * would be pinning a measurement rather than a property — but as *some, and not all*.
     */
    it('builds different things on that ground', () => {
        seeds.forEach(seed => {
            const { crown, consortium } = pairs(seed);

            const ours = crown.parts.map(one => one.part.id).sort();
            const theirs = consortium.parts.map(one => one.part.id).sort();

            expect(theirs).not.toEqual(ours);
            expect(theirs.filter(id => ours.includes(id)).length).toBeGreaterThan(0);
        });
    });

    /** And says whose it is, in the sentence the arrival log reads out. */
    it('names its holder in its own description', () => {
        const { crown, consortium } = pairs('held-1');

        expect(crown.room.description).toContain('Crown');
        expect(consortium.room.description).toContain('Consortium');
    });

    it('carries the holder as a tag, for anything that wants to ask later', () => {
        FACTION_ORDER.forEach(faction => {
            expect(held(faction).room.tags).toContain(`faction:${faction}`);
        });
    });
});
