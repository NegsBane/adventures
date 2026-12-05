/**
 * Founding a base — where one may go, what it costs, and the camp it starts with.
 *
 * The ground is faked: a few tiles and a location or two, so each rule is tested on its own.
 * Nodes come from the real placement, which is a pure function of the tile and the seed.
 */

import {
    BASE_CHARTER, MIN_FOUNDING_DISTANCE, FoundingGround, overlandDistance, foundingRefusal,
    charterHolder, nameForBase, createBase, foundBase, startingLayout, isClearedAtStart, baseIdAt
} from '../utils/Founding';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { WorldLocation } from '../../world/types/World';
import { CHUNK_SIZE } from '../../world/utils/ChunkGeneration';
import { nodeAt, nodeIdAt, HARVESTS_PER_NODE } from '../../gathering/utils/Nodes';
import { Position } from '../../room-editor/types/Room';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { makeCharacter } from '../../../test/characterFactory';
import { SERVICE_BY_ROLE } from '../../trade/utils/Services';
import { shopStock, ALWAYS_STOCKED, willBuy } from '../../trade/utils/Shops';
import { createRng } from '../../../shared/utils/Rng';
import { FactionId } from '../../factions/types/Faction';

const SEED = 12345;

/** The first tile, walking out from the origin, that has (or has not) a node on it. */
const tileWhere = (wantNode: boolean): Position => {
    for (let y = 0; y < 200; y++) {
        for (let x = 0; x < 200; x++) {
            if ((nodeAt({ x, y }, SEED) !== null) === wantNode) return { x, y };
        }
    }
    throw new Error('No such tile');
};

const OPEN = tileWhere(false);
const NODE = tileWhere(true);

const place = (overrides: Partial<WorldLocation> & { position: Position }): WorldLocation => ({
    id: 'loc_town',
    name: 'Ashford',
    kind: 'city',
    seed: 1,
    difficulty: 1,
    discovered: false,
    ...overrides
});

/** Land everywhere, with whatever locations and water a test asks for. */
const ground = (locations: WorldLocation[] = [], water: Position[] = []): FoundingGround => ({
    biomeAt: position => water.some(one => one.x === position.x && one.y === position.y)
        ? Biome.Ocean
        : Biome.Forest,
    locationsInBounds: bounds => locations.filter(one =>
        one.position.x >= bounds.minX && one.position.x <= bounds.maxX
        && one.position.y >= bounds.minY && one.position.y <= bounds.maxY)
});

const base = (position: Position, name = 'Forest Camp'): Base => ({
    id: baseIdAt('party_1', position),
    partyId: 'party_1',
    name,
    position,
    biome: Biome.Forest,
    seed: 1,
    foundedDay: 0,
    createdAt: new Date(0),
    updatedAt: new Date(0)
});

const at = (dx: number, dy: number, from = OPEN): Position => ({ x: from.x + dx, y: from.y + dy });

const charter = ALL_ITEMS.find(item => item.name === BASE_CHARTER) as Item;

describe('the Base Charter', () => {
    it('is in the catalogue', () => {
        expect(charter).toBeDefined();
        expect(charter.price).toBeDefined();
    });

    it('is always on the shelf of a reeve and a clerk, and never bought back', () => {
        ['reeve', 'clerk'].forEach(role => {
            const service = SERVICE_BY_ROLE[role];
            [0, 1, 7].forEach(week => {
                const stock = shopStock({
                    rng: createRng(`office_${role}`),
                    catalog: ALL_ITEMS,
                    service,
                    context: { biome: Biome.Grassland, faction: FactionId.Crown, standings: {} },
                    week
                });
                const line = stock.find(entry => entry.item.name === BASE_CHARTER);
                expect(line?.quantity).toBe(ALWAYS_STOCKED);
            });
            expect(willBuy(charter, service)).toBe(false);
        });
    });
});

describe('where a base may be founded', () => {
    const refusal = (position: Position, options: {
        locations?: WorldLocation[];
        water?: Position[];
        bases?: Base[];
        harvests?: Record<string, number>;
        discovered?: string[];
    } = {}) => foundingRefusal({
        position,
        ground: ground(options.locations, options.water),
        worldSeed: SEED,
        harvests: options.harvests,
        discovered: options.discovered,
        bases: options.bases ?? []
    });

    it('counts distance the way the overland is walked, diagonals as one', () => {
        expect(overlandDistance({ x: 0, y: 0 }, { x: 2, y: 2 })).toBe(2);
        expect(overlandDistance({ x: 0, y: 0 }, { x: -3, y: 1 })).toBe(3);
    });

    it('allows open land', () => {
        expect(refusal(OPEN)).toBeNull();
    });

    it('refuses the ocean', () => {
        expect(refusal(OPEN, { water: [OPEN] })).toMatch(/water/);
    });

    it('refuses a tile with a node that still has something in it', () => {
        expect(refusal(NODE)).toMatch(/in the way/);
    });

    it('allows a tile whose node is used up, since it is gone from the map', () => {
        expect(refusal(NODE, { harvests: { [nodeIdAt(NODE)]: HARVESTS_PER_NODE } })).toBeNull();
    });

    it(`refuses anywhere closer than ${MIN_FOUNDING_DISTANCE} tiles to a town or dungeon`, () => {
        [at(0, 0), at(1, 0), at(2, 2), at(-2, 1)].forEach(position => {
            expect(refusal(OPEN, { locations: [place({ position })] })).toMatch(/Too close/);
        });
        expect(refusal(OPEN, { locations: [place({ kind: 'dungeon', position: at(0, -2) })] }))
            .toMatch(/Too close/);
    });

    it(`allows exactly ${MIN_FOUNDING_DISTANCE} tiles away`, () => {
        [at(3, 0), at(3, 3), at(-3, 2)].forEach(position => {
            expect(refusal(OPEN, { locations: [place({ position })] })).toBeNull();
        });
    });

    it('counts places the party has not found, without naming them', () => {
        const hidden = refusal(OPEN, { locations: [place({ position: at(1, 1) })] });
        expect(hidden).toMatch(/a settlement/);
        expect(hidden).not.toMatch(/Ashford/);

        const known = refusal(OPEN, { locations: [place({ position: at(1, 1) })], discovered: ['loc_town'] });
        expect(known).toMatch(/Ashford/);
    });

    it(`refuses anywhere closer than ${MIN_FOUNDING_DISTANCE} tiles to another base`, () => {
        expect(refusal(OPEN, { bases: [base(at(2, 0), 'Hill Camp')] })).toMatch(/Hill Camp/);
        expect(refusal(OPEN, { bases: [base(at(3, 0))] })).toBeNull();
    });
});

describe('what founding costs', () => {
    const carrying = (id: string, count = 1) =>
        makeCharacter({ id, name: id, inventoryItems: [{ itemId: charter.id, quantity: count }] });

    it('finds whoever carries a charter, first in marching order', () => {
        const empty = makeCharacter({ id: 'a' });
        expect(charterHolder([empty], ALL_ITEMS)).toBeNull();
        expect(charterHolder([empty, carrying('b'), carrying('c')], ALL_ITEMS)?.id).toBe('b');
    });

    it('takes one charter and makes the base', () => {
        const result = foundBase({
            partyId: 'party_1', position: OPEN, ground: ground(), worldSeed: SEED, day: 40,
            members: [carrying('b', 2)], items: ALL_ITEMS, bases: []
        });
        if (!result.ok) throw new Error(result.reason);

        expect(result.holder.inventory.items.find(entry => entry.itemId === charter.id)?.quantity).toBe(1);
        expect(result.base).toMatchObject({
            id: baseIdAt('party_1', OPEN), partyId: 'party_1', position: OPEN, biome: Biome.Forest, foundedDay: 40
        });
    });

    it('refuses without a charter, and says where to get one', () => {
        const result = foundBase({
            partyId: 'party_1', position: OPEN, ground: ground(), worldSeed: SEED, day: 0,
            members: [makeCharacter()], items: ALL_ITEMS, bases: []
        });
        expect(result.ok).toBe(false);
        expect(!result.ok && result.reason).toMatch(/bought in town/);
    });

    it('refuses bad ground without spending the charter', () => {
        const result = foundBase({
            partyId: 'party_1', position: OPEN, ground: ground([], [OPEN]), worldSeed: SEED, day: 0,
            members: [carrying('b')], items: ALL_ITEMS, bases: []
        });
        expect(result.ok).toBe(false);
    });
});

describe('the base record', () => {
    it('reads its biome from the tile and its seed from the world and the tile', () => {
        const one = createBase({ partyId: 'p', position: { x: 4, y: -2 }, biome: Biome.Hills, worldSeed: SEED, day: 0, bases: [] });
        const again = createBase({ partyId: 'p', position: { x: 4, y: -2 }, biome: Biome.Hills, worldSeed: SEED, day: 9, bases: [] });
        const elsewhere = createBase({ partyId: 'p', position: { x: 5, y: -2 }, biome: Biome.Hills, worldSeed: SEED, day: 0, bases: [] });

        expect(one.biome).toBe(Biome.Hills);
        expect(one.id).toBe('base_p_4_-2');
        expect(one.seed).toBe(again.seed);
        expect(one.seed).not.toBe(elsewhere.seed);
    });

    it('allows any number of bases, numbering the names', () => {
        const owned: Base[] = [];
        for (let i = 0; i < 12; i++) {
            owned.push(createBase({
                partyId: 'p', position: { x: i * MIN_FOUNDING_DISTANCE, y: 0 }, biome: Biome.Forest,
                worldSeed: SEED, day: 0, bases: owned
            }));
        }
        expect(owned).toHaveLength(12);
        expect(new Set(owned.map(one => one.name)).size).toBe(12);
        expect(owned[0].name).toBe('Forest Camp');
        expect(owned[1].name).toBe('Forest Camp 2');
        expect(nameForBase(Biome.Desert, owned)).toBe('Desert Camp');
    });
});

describe('the starting camp', () => {
    const layout = startingLayout();
    const inside = (position: Position) =>
        position.x >= 0 && position.x < CHUNK_SIZE && position.y >= 0 && position.y < CHUNK_SIZE;

    it('clears the whole origin chunk, 16 by 16, and nothing past it', () => {
        expect(CHUNK_SIZE).toBe(16);
        expect(isClearedAtStart({ x: 0, y: 0 })).toBe(true);
        expect(isClearedAtStart({ x: 15, y: 15 })).toBe(true);
        expect(isClearedAtStart({ x: 16, y: 0 })).toBe(false);
        expect(isClearedAtStart({ x: -1, y: 4 })).toBe(false);
    });

    it('puts the campfire, chest, bedroll and way out on cleared ground, each on its own tile', () => {
        const spots = [layout.campfire, layout.chest, layout.bedroll, layout.exit];
        spots.forEach(spot => expect(inside(spot)).toBe(true));
        expect(new Set(spots.map(spot => `${spot.x},${spot.y}`)).size).toBe(4);
    });
});
