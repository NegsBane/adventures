/**
 * Clearing tools and a base's store.
 *
 * - **Tools:** the tier table, matched on names; the new tools in the catalogue, the Crafting
 *   tab and the shops; clearing refused without the right tool and tier, wherever it is kept;
 *   and the tool never used up.
 * - **Materials and storage:** the building material tiers; items and trade loads in a base's
 *   store, with soft capacity; turning loads into items and back; and the store as one more pack
 *   for the Crafting tab.
 */

import { TOOL_TIERS, toolTierOf, bestTool, toolShortfall, makeshiftHint, FIRST_TOOLS } from '../data/Tools';
import { MATERIAL_TIERS, materialTier, materialTierName } from '../data/Materials';
import {
    storeItems, takeItems, storeLoads, takeLoads, goodsOf, capacityOf, productionRate, storesOf,
    COMMODITY_ITEMS, breakLoad, bundleLoad, LOAD_UNITS, OVER_CAPACITY_RATE, STORAGE_TILES, classOfItem
} from '../utils/Goods';
import { storeHolder, withStoreFrom, isStoreHolder, STORE_HOLDER_ID } from '../utils/StoreHolder';
import { clearStep, clearableAt } from '../utils/Clearing';
import { generatedTileAt } from '../data/BaseMap';
import { tileKind, TILE_KINDS } from '../data/TileKinds';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, isCleared } from '../utils/BaseTiles';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { COMMODITIES } from '../../trade/utils/Cargo';
import { SERVICE_BY_ROLE } from '../../trade/utils/Services';
import { dealsIn } from '../../trade/utils/Shops';
import { smithyFor } from '../../crafting/data/Smithy';
import { make, toolFor } from '../../crafting/utils/Workshop';
import { gatheringToolBonus } from '../../items/utils/GatheringTools';
import { makeCharacter } from '../../../test/characterFactory';

const named = (name: string): Item => {
    const item = ALL_ITEMS.find(one => one.name === name);
    if (!item) throw new Error(`No item called ${name}`);
    return item;
};

const RECIPES = smithyFor(ALL_ITEMS);

const NEW_TOOLS = ['Felling Axe', 'Steel Felling Axe', 'Steel Pickaxe', 'Dwarven Drill', 'Steel Spade', 'Sickle', 'Scythe', 'Hoe'];

const founded = (biome = Biome.Forest): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 3, bases: [] });

/** A frontier tile of the given kind, on some forest base, and that base. */
const frontierOf = (kindId: string): { base: Base; at: Position } => {
    for (let seed = 1; seed < 400; seed++) {
        const base = { ...founded(), seed };
        for (let y = 0; y < 16; y++) {
            const at = { x: 16, y };
            if (generatedTileAt(base, 0, at).kind === kindId && clearableAt(base, 0, at)) return { base, at };
        }
    }
    throw new Error(`no ${kindId} on the frontier`);
};

describe('the tool tier table', () => {
    it('ranks each kind of tool, highest tier first, matched on the name', () => {
        const tierOf = (name: string, tool: keyof typeof TOOL_TIERS) => toolTierOf(named(name), tool);
        expect(tierOf('Hatchet', 'axe')).toBe(1);
        expect(tierOf('Felling Axe', 'axe')).toBe(2);
        expect(tierOf('Steel Felling Axe', 'axe')).toBe(3);
        expect(tierOf('Pickaxe / Mattock', 'pickaxe')).toBe(1);
        expect(tierOf('Steel Pickaxe', 'pickaxe')).toBe(2);
        expect(tierOf('Dwarven Drill', 'pickaxe')).toBe(3);
        expect(tierOf('Folding shovel', 'shovel')).toBe(1);
        expect(tierOf('Steel Spade', 'shovel')).toBe(2);
        expect(tierOf('Crowbar', 'crowbar')).toBe(1);
        expect(tierOf('Pry bar', 'crowbar')).toBe(1);
        expect(tierOf('Sickle', 'sickle')).toBe(1);
        expect(tierOf('Scythe', 'sickle')).toBe(2);
        expect(tierOf('Hoe', 'hoe')).toBe(1);
    });

    it('counts nothing else as a tool, and never magic', () => {
        expect(toolTierOf(named('Longsword'), 'axe')).toBe(0);
        expect(toolTierOf(named('Battleaxe'), 'axe')).toBe(0);
        expect(toolTierOf({ ...named('Hatchet'), magic: { kind: 'passive' } as never }, 'axe')).toBe(0);
    });

    it('names a tool every clearing tile asks for', () => {
        TILE_KINDS.filter(kind => kind.tool).forEach(kind =>
            expect(TOOL_TIERS[kind.tool!].some(one => one.tier >= kind.tier)).toBe(true));
    });
});

describe('the new tools', () => {
    it('are in the catalogue as worker tools, with a price', () => {
        NEW_TOOLS.forEach(name => {
            expect(named(name).category).toBe('Worker Tools');
            expect(named(name).price).toBeDefined();
        });
    });

    it('can be made on the Crafting tab', () => {
        NEW_TOOLS.forEach(name => expect(RECIPES.some(one => one.name === name)).toBe(true));
    });

    it('are stocked by the shops that deal in worker tools', () => {
        const sellers = Object.values(SERVICE_BY_ROLE).filter(service => service.deals.includes('Worker Tools'));
        expect(sellers.length).toBeGreaterThan(0);
        NEW_TOOLS.forEach(name => expect(sellers.some(service => dealsIn(named(name), service))).toBe(true));
    });

    it('help at overland nodes too: sickle, scythe and hoe for farming, the axes for felling, the drill for mining', () => {
        expect(gatheringToolBonus(named('Sickle'), 'farming')).toBeGreaterThan(0);
        expect(gatheringToolBonus(named('Scythe'), 'farming')).toBeGreaterThan(0);
        expect(gatheringToolBonus(named('Hoe'), 'farming')).toBeGreaterThan(0);
        expect(gatheringToolBonus(named('Felling Axe'), 'woodcutting')).toBeGreaterThan(0);
        expect(gatheringToolBonus(named('Steel Felling Axe'), 'woodcutting')).toBeGreaterThan(0);
        expect(gatheringToolBonus(named('Dwarven Drill'), 'mining')).toBeGreaterThan(0);
        expect(gatheringToolBonus(named('Steel Spade'), 'mining')).toBeGreaterThan(0);
    });
});

describe('clearing asks for the right tool', () => {
    const { base, at } = frontierOf('tree');
    const hatchet = named('Hatchet');
    const work = (members = [makeCharacter()], on = base) =>
        clearStep({ base: on, depth: 0, position: at, members, items: ALL_ITEMS, roll: () => 0.99 });

    it('refuses a tree without an axe, and says what it takes', () => {
        const step = work();
        expect(step.status).toBe('refused');
        expect(step.status === 'refused' && step.reason).toMatch(/axe, a Hatchet or better/);
    });

    /* In a town with no axe to sell the first tree was the end of it: nobody told of the stone ones. */
    it('tells of the stone tool that can be made by hand, where one would do', () => {
        const step = work();
        expect(step.status === 'refused' && step.reason).toMatch(/crude stone hatchet \(1 stone, 1 timber\) by hand.*Crafting tab/);
        expect(makeshiftHint('pickaxe', 1)).toMatch(/crude stone pickaxe \(2 stone, 1 timber\)/);
        expect(makeshiftHint('axe', 3)).toBeNull();
        expect(makeshiftHint('crowbar', 1)).toBeNull();
        expect(makeshiftHint(null, 0)).toBeNull();
        expect(FIRST_TOOLS).toMatch(/crude stone hatchet.*crude stone pickaxe.*Crafting tab/);
    });

    it('takes an axe from a pack, a hand or the base\'s store', () => {
        expect(work([makeCharacter({ inventoryItems: [{ itemId: hatchet.id, quantity: 1 }] })]).status).toBe('working');
        expect(work([makeCharacter({ equipment: { mainHand: hatchet.id } })]).status).toBe('working');
        expect(work([makeCharacter()], storeItems(base, hatchet.id, 1)).status).toBe('working');
        expect(work([makeCharacter(), makeCharacter({ id: 'b', inventoryItems: [{ itemId: hatchet.id, quantity: 1 }] })]).status)
            .toBe('working');
    });

    it('asks for the tier a tile needs', () => {
        const source = (name: string) => ({ members: [makeCharacter({ inventoryItems: [{ itemId: named(name).id, quantity: 1 }] })], items: ALL_ITEMS });
        expect(tileKind('ancient_tree')?.tier).toBe(3);
        expect(toolShortfall('axe', 3, source('Felling Axe'))).toMatch(/tier 3: a Steel Felling Axe/);
        expect(toolShortfall('axe', 3, source('Steel Felling Axe'))).toBeNull();
        expect(toolShortfall('pickaxe', 2, source('Pickaxe / Mattock'))).toMatch(/Steel Pickaxe/);
        expect(bestTool('pickaxe', source('Dwarven Drill'))).toEqual({ tier: 3, name: 'Dwarven Drill', crude: false });
        expect(toolShortfall(null, 0, { members: [], items: ALL_ITEMS })).toBeNull();
    });

    it('never uses the tool up', () => {
        let current = base;
        const woodsman = makeCharacter({ inventoryItems: [{ itemId: hatchet.id, quantity: 1 }] });
        for (;;) {
            const step = clearStep({ base: current, depth: 0, position: at, members: [woodsman], items: ALL_ITEMS, roll: () => 0.99 });
            if (step.status === 'cleared') {
                expect(step.worker.inventory.items.find(one => one.itemId === hatchet.id)?.quantity).toBe(1);
                expect(isCleared(layerOf(step.base, 0)!, at)).toBe(true);
                return;
            }
            if (step.status !== 'working') throw new Error(step.status);
            current = step.base;
        }
    });
});

describe('building material tiers', () => {
    it('ranks the plan\'s materials from Rough to Rare, every one a catalogue item', () => {
        expect(MATERIAL_TIERS.map(one => one.name)).toEqual(['Rough', 'Worked', 'Forged', 'Fine', 'Rare']);
        MATERIAL_TIERS.flatMap(one => one.materials).filter(name => name !== 'essence')
            .forEach(name => expect(ALL_ITEMS.some(item => item.name === name)).toBe(true));
    });

    it('gives each material its tier', () => {
        expect(materialTier('Timber')).toBe(1);
        expect(materialTier('Glass')).toBe(2);
        expect(materialTier('Iron ingots / Bars')).toBe(3);
        expect(materialTier('Steel Ingot')).toBe(4);
        expect(materialTier('Rough Gems')).toBe(5);
        expect(materialTier('a cinder essence')).toBe(5);
        expect(materialTier('Bread')).toBe(0);
        expect(materialTierName(3)).toBe('Forged');
    });
});

describe('a base\'s store', () => {
    const base = founded();
    const timber = named('Timber');
    const stone = named('Stone');

    it('holds items and trade loads, apart from any pack', () => {
        let store = storeItems(base, timber.id, 5);
        store = storeLoads(store, 'grain', 2);
        expect(goodsOf(store)).toEqual({ items: { [timber.id]: 5 }, loads: { grain: 2 } });
        expect(goodsOf(base)).toEqual({ items: {}, loads: {} });
    });

    it('gives back as much as there is, and no more', () => {
        const store = storeItems(base, timber.id, 3);
        const out = takeItems(store, timber.id, 10);
        expect(out.taken).toBe(3);
        expect(goodsOf(out.base).items).toEqual({});
        expect(takeLoads(storeLoads(base, 'ore', 1), 'ore', 4).taken).toBe(1);
        expect(takeItems(base, timber.id, 1).taken).toBe(0);
    });

    it('holds what the charter\'s chest holds comfortably, and counts a load as ten', () => {
        expect(storesOf(base).map(one => one.id)).toEqual(['chest']);
        const store = storeLoads(storeItems(base, timber.id, 5), 'grain', 2);
        expect(capacityOf(store, ALL_ITEMS)).toMatchObject({ used: 5 + 2 * LOAD_UNITS, capacity: 40, over: false });
    });

    it('never refuses goods: over capacity is shown, and production slows', () => {
        const store = storeItems(base, stone.id, 55);
        expect(goodsOf(store).items[stone.id]).toBe(55);
        expect(capacityOf(store, ALL_ITEMS)).toMatchObject({ used: 55, capacity: 40, overBy: 15, over: true });
        expect(productionRate(store, ALL_ITEMS)).toBe(OVER_CAPACITY_RATE);
        expect(productionRate(base, ALL_ITEMS)).toBe(1);
    });

    it('sets capacity from the stores standing on the map, each holding its own kind first', () => {
        const withPile = setTile(base, 0, { x: 3, y: 3 }, { state: 'built', built: 'crate' });
        expect(storesOf(withPile).map(one => one.id)).toEqual(['chest', 'stockpile']);
        const full = storeItems(withPile, stone.id, 120);
        expect(capacityOf(full, ALL_ITEMS)).toMatchObject({ capacity: 140, over: false });
        const food = storeItems(withPile, named('Oats').id, 50);
        expect(capacityOf(food, ALL_ITEMS).over).toBe(true);
        expect(STORAGE_TILES.map(one => one.name)).toEqual([
            'Chest', 'Crate / stockpile zone', 'Lumber rack', 'Ore bin', 'Granary / cellar', 'Storehouse'
        ]);
        expect(classOfItem(timber)).toBe('timber');
        expect(classOfItem(stone)).toBe('ore');
    });
});

describe('loads and items', () => {
    const base = founded();

    it('maps every commodity with a matching item to one in the catalogue, and leaves the rest as loads', () => {
        Object.values(COMMODITY_ITEMS).forEach(one => expect(ALL_ITEMS.some(item => item.name === one.item)).toBe(true));
        Object.keys(COMMODITY_ITEMS).forEach(tag => expect(COMMODITIES.some(one => one.tag === tag)).toBe(true));
        expect(COMMODITY_ITEMS.peat).toBeUndefined();
        expect(COMMODITY_ITEMS.livestock).toBeUndefined();
    });

    it('breaks a load into its items, and bundles them back', () => {
        const oats = named('Oats');
        const broken = breakLoad(storeLoads(base, 'grain', 1), 'grain', ALL_ITEMS);
        if (!broken.ok) throw new Error(broken.reason);
        expect(goodsOf(broken.base)).toEqual({ items: { [oats.id]: 10 }, loads: {} });
        const bundled = bundleLoad(broken.base, 'grain', ALL_ITEMS);
        if (!bundled.ok) throw new Error(bundled.reason);
        expect(goodsOf(bundled.base)).toEqual({ items: {}, loads: { grain: 1 } });
    });

    it('keeps peat a load, and will not bundle what is not there', () => {
        const peat = breakLoad(storeLoads(base, 'peat', 1), 'peat', ALL_ITEMS);
        expect(peat.ok).toBe(false);
        expect(bundleLoad(base, 'timber', ALL_ITEMS).ok).toBe(false);
    });
});

describe('the store on the Crafting tab', () => {
    const wool = named('Wool');
    const base = storeItems(founded(), wool.id, 3);
    const crafter = makeCharacter({ name: 'Wren', attributes: { dexterity: 18, knowledge: 18 } });

    it('is one more pack, whose change is written back to the base', () => {
        const holder = storeHolder(base, crafter);
        expect(isStoreHolder(holder)).toBe(true);
        expect(holder.id).toBe(STORE_HOLDER_ID);
        expect(holder.inventory.items).toEqual([{ itemId: wool.id, quantity: 3 }]);
        expect(holder.equipment).toEqual({});
        expect(goodsOf(withStoreFrom(base, { ...holder, inventory: { ...holder.inventory, items: [] } })).items).toEqual({});
    });

    it('works at the forge that stands there, before any tool that wears out', () => {
        const anvil = named('Crude stone anvil');
        const smith = { ...crafter, inventory: { ...crafter.inventory, items: [{ itemId: anvil.id, quantity: 1 }] } };
        expect(toolFor('anvil', [smith, storeHolder(base, crafter)], ALL_ITEMS)?.name).toBe('Crude stone anvil');
        const withForge = setTile(base, 0, { x: 4, y: 4 }, { state: 'built', recipe: 'forge' });
        const holder = storeHolder(withForge, crafter);
        expect(toolFor('anvil', [smith, holder], ALL_ITEMS)).toMatchObject({ name: 'Forge', holder: { id: STORE_HOLDER_ID } });
        expect(toolFor('sewing', [smith, holder], ALL_ITEMS)).toBeNull();
        /* And is no thing to be used up, or carried off. */
        expect(holder.inventory.items).toEqual([{ itemId: wool.id, quantity: 3 }]);
    });

    it('lets a recipe draw from what the base holds', () => {
        const blueprint = RECIPES.find(one => one.name === 'Measuring cord or chain')!;
        expect(blueprint.consumes).toEqual([{ item: 'Wool', count: 2 }]);
        const holder = storeHolder(base, crafter);
        const made = make({ crafter, party: [crafter, holder], blueprint, items: ALL_ITEMS, roll: () => 0.99 });
        expect(made.ok && made.succeeded).toBe(true);
        const after = made.changed.find(isStoreHolder)!;
        expect(goodsOf(withStoreFrom(base, after)).items).toEqual({ [wool.id]: 1 });
        expect(made.changed.find(one => one.id === crafter.id)?.inventory.items
            .some(one => ALL_ITEMS.find(item => item.id === one.itemId)?.name === 'Measuring cord or chain')).toBe(true);
    });
});
