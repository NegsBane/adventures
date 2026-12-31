/**
 * The visible artifacts of growth.
 *
 * Step 7 of `docs/Town-Generation-Plan.md`, and the payoff step: the first point at which a
 * generated settlement looks like somewhere that *grew* rather than somewhere that was laid out.
 *
 * Everything here is a consequence of the plot stream already knowing each site's ring, so the
 * tests are mostly about whether the consequences actually reach the screen.
 */

import { streamPlots, streetFor, RING_WIDTH } from '../PlotStream';
import { generateCityLevel } from '../../CityGeneration';
import { TOWN_PARTS, TOWN_PARTS_BY_ID } from '../../TownElements';
import { buildMapGrid } from '../../../utils/MapGrid';
import { getReachableCells } from '../../../utils/Movement';
import { createRng } from '../../../../../shared/utils/Rng';
import { MapInstance } from '../../../../world/types/World';
import { Room } from '../../../../room-editor/types/Room';

const town = (seed: string, population = 700) =>
    generateCityLevel({ rng: createRng(seed), name: 'x', difficulty: 8, population });

const gridFor = (room: Room) => buildMapGrid({
    id: 'i', locationId: 'l', name: room.name, level: 1, seed: 1,
    rooms: [{
        instanceId: 'r', roomTemplateId: room.id,
        origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: []
    }],
    connections: [], entities: []
} as MapInstance, new Map([[room.id, room]]));

describe('the streets', () => {
    /** Narrow lanes in the old middle, proper streets further out. */
    it('widens as the settlement gets newer', () => {
        expect(streetFor(0, 2)).toBeLessThan(streetFor(5, 2));
        expect(streetFor(0, 2)).toBe(2);
    });

    it('never narrows', () => {
        for (let ring = 1; ring < 12; ring++) {
            expect(streetFor(ring, 2)).toBeGreaterThanOrEqual(streetFor(ring - 1, 2));
        }
    });

    it('stops widening rather than running away', () => {
        expect(streetFor(50, 2)).toBeLessThanOrEqual(6);
    });
});

describe('the nucleus', () => {
    it('is there, in every settlement that has room for anything', () => {
        ['n0', 'n1', 'n2', 'n3'].forEach(seed => {
            const heart = town(seed).parts.find(placed => placed.nucleus);
            expect(heart).toBeDefined();
        });
    });

    /** The one place in a settlement that never moves however large it grows. */
    it('sits at the heart of the square', () => {
        const built = town('n4');
        const heart = built.parts.find(placed => placed.nucleus)!;

        const from = Math.hypot(
            heart.rect.x + heart.rect.width / 2 - built.nucleus.x,
            heart.rect.y + heart.rect.height / 2 - built.nucleus.y
        );

        expect(from).toBeLessThan(RING_WIDTH);
    });

    it('is the same thing, in the same place, at every size of the same town', () => {
        const heartOf = (population: number) => {
            const built = town('n5', population);
            const heart = built.parts.find(placed => placed.nucleus)!;
            return {
                id: heart.part.id,
                x: heart.rect.x - built.nucleus.x,
                y: heart.rect.y - built.nucleus.y
            };
        };

        expect(heartOf(900)).toEqual(heartOf(300));
        expect(heartOf(300)).toEqual(heartOf(120));
    });

    it('is something worth gathering round rather than a house', () => {
        ['n6', 'n7', 'n8'].forEach(seed => {
            const heart = town(seed).parts.find(placed => placed.nucleus)!;
            expect(heart.part.kind).toBe('feature');
        });
    });

    /** It is still a building, and quantity ceilings are for everybody. */
    it('never pushes a part past its ceiling', () => {
        ['n9', 'n10', 'n11'].forEach(seed => {
            const tally = new Map<string, number>();
            town(seed).parts.forEach(placed =>
                tally.set(placed.part.id, (tally.get(placed.part.id) ?? 0) + 1));

            tally.forEach((count, id) => {
                const part = TOWN_PARTS_BY_ID.get(id)!;
                expect({ id, count, within: count <= (part.unique ? 1 : part.quantity!.max) })
                    .toEqual({ id, count, within: true });
            });
        });
    });
});

describe('the streets', () => {
    /**
     * They used to be rings, and this test used to check that they were.
     *
     * §8.2 calls the line where one ring of growth gave way to the next an outgrown wall, and
     * it was drawn literally: concentric circles at a fixed radius from the nucleus, painted
     * before anything was built. The test asserted that most cells on those circles were
     * paved, which they faithfully were.
     *
     * What it could not assert — what a test of *a shape* never can — is whether the road went
     * anywhere. It did not. The rings crossed buildings at random, joined nothing to anything,
     * and read on screen as a bullseye.
     *
     * So the question changed, and this is the new one: **is every building on the network,
     * and does the network reach the way out?** That is what a street is for, and unlike a
     * radius it is worth being true.
     */
    it('joins every building to the network the town shares', () => {
        const built = town('r0', 900);

        const paved = (at: { x: number; y: number }) =>
            ['path', 'steps'].includes(built.room.cells[at.y]?.[at.x]?.type ?? '');

        /*
         * Flood the paving from the market square, which is paved by definition.
         *
         * Not from the gate: the gate is an `exit`, which a road may not paint over — so a lane
         * arrives *beside* it rather than on it, and flooding from the gate itself would be
         * testing the one cell the pass is forbidden to touch.
         */
        const start = {
            x: built.plaza.x + Math.floor(built.plaza.width / 2),
            y: built.plaza.y + Math.floor(built.plaza.height / 2)
        };
        expect(paved(start)).toBe(true);

        const seen = new Set<string>([`${start.x},${start.y}`]);
        const queue = [start];
        while (queue.length > 0) {
            const at = queue.pop()!;
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
                const next = { x: at.x + dx, y: at.y + dy };
                const key = `${next.x},${next.y}`;
                if (seen.has(key) || !paved(next)) return;
                seen.add(key);
                queue.push(next);
            });
        }

        /* Every building has a doorstep, and every doorstep is on that network. */
        const stranded = built.parts
            .filter(placed => placed.part.kind === 'building' && !placed.nucleus)
            .filter(placed => {
                for (let y = placed.rect.y - 1; y <= placed.rect.y + placed.rect.height; y++) {
                    for (let x = placed.rect.x - 1; x <= placed.rect.x + placed.rect.width; x++) {
                        if (seen.has(`${x},${y}`)) return false;
                    }
                }
                return true;
            })
            .map(placed => placed.part.id);

        expect(stranded).toEqual([]);

        /* And the network reaches the way out, which is the point of having one. */
        const entry = built.entry;
        const atTheGate = [-2, -1, 0, 1, 2].some(dx => [-2, -1, 0, 1, 2].some(dy =>
            seen.has(`${entry.x + dx},${entry.y + dy}`)));
        expect(atTheGate).toBe(true);
    });

    /**
     * And it is a network rather than a car park.
     *
     * The failure the rings hid: paving three cells out from every *plot* meant the aprons met
     * and a third of the settlement came out paved, which is why nobody could see the roads
     * drawn on top of it. A tenth is a town with streets in it; a third is a town with a town
     * in it.
     */
    /**
     * And **every quarter** gets them, not only the one with the market square in it.
     *
     * The failure this exists for: `plaza` is in whole-settlement coordinates and a city is
     * drawn one quarter at a time, so the square is off the grid of every quarter that does
     * not contain it. The road pass took the hub as a precondition and gave up when it could
     * not find one — so the middle quarter of a nine-quarter city had streets and the eight
     * around it had bare grass.
     *
     * Nothing threw, every other test passed, and the only way to see it was to look at four
     * quarters of the same town side by side. Which is exactly the kind of thing a test
     * should be doing instead.
     */
    it('lays streets in every quarter of a city', () => {
        const options = {
            name: 'x', difficulty: 8, population: 9_000,
            traits: undefined as never
        };

        const first = generateCityLevel({
            ...options, rng: createRng('city'), quarter: 0
        });
        expect(first.quarters).toBeGreaterThan(4);

        const bare: string[] = [];

        for (let quarter = 0; quarter < first.quarters; quarter++) {
            const level = generateCityLevel({
                ...options, rng: createRng('city'), quarter
            });
            const all = level.room.cells.flat();
            const walkable = all.filter(cell => cell.walkable).length;
            const paved = all.filter(cell => cell.type === 'path').length;

            /*
             * Five per cent is the line between "doorsteps only" and "doorsteps and a road
             * network". Measured: a quarter with no streets came out at 3–4%, one with them
             * at 6–10%, and the gap between those is the whole of this bug.
             */
            if (paved / walkable < 0.05) {
                bare.push(`q${quarter}: ${Math.round((paved / walkable) * 100)}%`);
            }
        }

        expect(bare).toEqual([]);
    });

    /* A quarter it was, until towns stood close (`Close.ts`): with half the ground, and lanes through it, a third. */
    it('leaves most of the ground unpaved', () => {
        ['r0', 'r2', 'r3'].forEach(seed => {
            const built = town(seed, 900);
            const all = built.room.cells.flat();
            const walkable = all.filter(cell => cell.walkable).length;
            const paved = all.filter(cell => cell.type === 'path').length;

            expect({ seed, share: paved / walkable < 0.4 })
                .toEqual({ seed, share: true });
        });
    });

    it('leaves the buildings standing on it rather than cutting through them', () => {
        const built = town('r1', 900);

        built.parts.filter(placed => !placed.nucleus).forEach(placed => {
            const inside = built.room.cells[placed.rect.y + Math.floor(placed.rect.height / 2)]
                ?.[placed.rect.x + Math.floor(placed.rect.width / 2)];
            expect(inside?.type).not.toBe('void');
        });
    });

    /** The charter's hard rule, across the new paving. */
    it('keeps every cell reachable from the entry', () => {
        ['r2', 'r3', 'r4'].forEach(seed => {
            const built = town(seed, 900);
            const walkable = built.room.cells.flat().filter(cell => cell.walkable).length;
            const reached = getReachableCells(gridFor(built.room), built.entry, 80_000).length + 1;

            expect({ seed, reached, walkable }).toEqual({ seed, reached: walkable, walkable });
        });
    });
});

describe('growing out of something', () => {
    it('declares what each upgrade grew from', () => {
        const known = new Set(TOWN_PARTS.map(part => part.id));

        TOWN_PARTS.forEach(part => {
            if (part.upgradeOf === undefined) return;
            expect(known.has(part.upgradeOf)).toBe(true);
            expect(part.upgradeOf).not.toBe(part.id);
        });
    });

    it('has something to grow out of at all', () => {
        expect(TOWN_PARTS.filter(part => part.upgradeOf !== undefined).length)
            .toBeGreaterThan(0);
    });

    /**
     * A temple stands where the chapel was.
     *
     * §7.4 — a settlement that outgrows a building **rebuilds on the same ground** rather than
     * putting the larger version up beside it. So the test is about replacement, not position:
     * a town that grows a temple ends up with the same number of sacred buildings it had, one of
     * which is now a temple.
     *
     * Position follows from that and is not asserted, because it is only as central as the
     * building that was promoted. The generator takes the oldest one it can actually fit a temple
     * on, and the very oldest chapel is sometimes on a plot too small.
     *
     * Leaving this to the pressure model does not work, which is why the promotion exists at all:
     * a temple only becomes affordable towards the end of the stream, and by then the only ground
     * left is the small outer plots it does not fit on. Towns of a thousand came out with none.
     */
    it('rebuilds an upgrade on old ground rather than adding one beside it', () => {
        const seeds = Array.from({ length: 30 }, (_, i) => `g${i}`);
        let found = 0;

        seeds.forEach(seed => {
            const ids = town(seed, 1050).parts
                .filter(placed => !placed.nucleus)
                .map(placed => placed.part.id);

            TOWN_PARTS.filter(part => part.upgradeOf !== undefined).forEach(part => {
                const grown = ids.filter(id => id === part.id).length;
                if (grown === 0) return;
                found++;

                const base = TOWN_PARTS_BY_ID.get(part.upgradeOf as string)!;
                const remaining = ids.filter(id => id === base.id).length;
                const ceiling = base.unique ? 1 : base.quantity!.max;

                expect({ seed, part: part.id, replaced: grown + remaining <= ceiling })
                    .toEqual({ seed, part: part.id, replaced: true });
            });
        });

        expect(found).toBeGreaterThan(0);
    });
});

describe('density', () => {
    /** The visible goal: a packed old middle and a loose new edge. */
    it('falls as the settlement gets newer', () => {
        const sites = streamPlots(createRng('d0').seed, 50, 2);
        const reach = (site: typeof sites[0]) => Math.hypot(site.x, site.y);
        const outermost = Math.max(...sites.map(reach));

        const share = (from: number, to: number) => {
            const here = sites.filter(site => reach(site) > from && reach(site) <= to).length;
            return here === 0 ? Infinity : (Math.PI * (to ** 2 - from ** 2)) / here;
        };

        const third = outermost / 3;

        expect(share(third, third * 2)).toBeGreaterThan(share(0, third));
        expect(share(third * 2, outermost)).toBeGreaterThan(share(third, third * 2));
    });
});
