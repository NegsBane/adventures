/**
 * A base's storage: what it holds, how much it holds comfortably, and turning loads into items.
 *
 * ## Two kinds of goods
 *
 * **Items** are catalogue entries, the things in packs that recipes use. **Trade loads** are the
 * commodities the party carries as cargo (`trade/utils/Cargo.ts`). A load of Timber and the item
 * Timber are unrelated, and a base holds both, apart from anybody's pack.
 *
 * ## Soft capacity
 *
 * Storage tiles set how much a base holds comfortably (`STORAGE_TILES`). Capacity is soft, as a
 * pack's weight is: going over it is shown and has a cost — production at the base slows
 * (`productionRate`) — and **nothing is ever refused**. Putting goods into a base always works.
 * An item is one unit of space and a load is `LOAD_UNITS`. A store for one kind of goods (the
 * lumber rack, the ore bin, the granary) holds only that kind; the rest goes to storage that
 * holds anything.
 *
 * ## Loads and items
 *
 * A storehouse converts between the two, using `COMMODITY_ITEMS`: a load breaks into items,
 * and items bundle into a load. A commodity with no matching item — Livestock, Peat — stays a
 * load.
 *
 * Pure: every change hands back a new base for the caller to save.
 */

import { Item } from '../../items/types/Item';
import { CellType } from '../../room-editor/types/Room';
import { Base, BaseGoods } from '../types/Base';
import { layersOf, storedTile, parseKey, BASE_CHUNK_SIZE } from './BaseTiles';
import { Character } from '../../character-builder/types/Character';
import { quartermasterRoom } from './Roles';
import { servingBuildings, storehouseCapacity } from './Buildings';

export const emptyGoods = (): BaseGoods => ({ items: {}, loads: {} });

/** One movement of goods between the party and a base's store. */
export type GoodsMove =
    | { kind: 'store-item'; memberId: string; itemId: string; count: number }
    | { kind: 'take-item'; memberId: string; itemId: string; count: number }
    | { kind: 'store-load'; tag: string; count: number }
    | { kind: 'take-load'; tag: string; count: number }
    /* At a storehouse only: a stored load into its items, or items into a load. */
    | { kind: 'break-load'; tag: string }
    | { kind: 'bundle-load'; tag: string };

export const goodsOf = (base: Base): BaseGoods => ({
    items: { ...(base.goods?.items ?? {}) },
    loads: { ...(base.goods?.loads ?? {}) }
});

const add = (record: Record<string, number>, key: string, count: number): Record<string, number> => {
    const next = { ...record, [key]: Math.max(0, (record[key] ?? 0) + count) };
    if (next[key] === 0) delete next[key];
    return next;
};

/** Put items into the base. Always succeeds: capacity is soft. */
export const storeItems = (base: Base, itemId: string, count: number): Base => {
    if (count <= 0) return base;
    const goods = goodsOf(base);
    return { ...base, goods: { ...goods, items: add(goods.items, itemId, count) } };
};

/** Take items out, as many as there are up to `count`. Says how many came out. */
export const takeItems = (base: Base, itemId: string, count: number): { base: Base; taken: number } => {
    const goods = goodsOf(base);
    const taken = Math.max(0, Math.min(count, goods.items[itemId] ?? 0));
    if (taken === 0) return { base, taken };
    return { base: { ...base, goods: { ...goods, items: add(goods.items, itemId, -taken) } }, taken };
};

/** Put trade loads into the base. Always succeeds. */
export const storeLoads = (base: Base, tag: string, count: number): Base => {
    if (count <= 0) return base;
    const goods = goodsOf(base);
    return { ...base, goods: { ...goods, loads: add(goods.loads, tag, count) } };
};

/** Take trade loads out, as many as there are up to `count`. */
export const takeLoads = (base: Base, tag: string, count: number): { base: Base; taken: number } => {
    const goods = goodsOf(base);
    const taken = Math.max(0, Math.min(count, goods.loads[tag] ?? 0));
    if (taken === 0) return { base, taken };
    return { base: { ...base, goods: { ...goods, loads: add(goods.loads, tag, -taken) } }, taken };
};

// ---------------------------------------------------------------------------
// Capacity
// ---------------------------------------------------------------------------

/** How much space a trade load takes, in units of one item. */
export const LOAD_UNITS = 10;

/** How fast production runs at a base over its capacity. Placeholder for balancing. */
export const OVER_CAPACITY_RATE = 0.5;

/** What a store holds: anything, or only one kind of goods. */
export type StorageClass = 'any' | 'raw' | 'timber' | 'ore' | 'food';

export interface StorageTile {
    id: string;
    name: string;
    /** The cell type it stands on the map as, where one is drawn yet. */
    cell?: CellType;
    holds: StorageClass;
    capacity: number;
    /** A building rather than a tile: detected from walls and doors, with the *Buildings* section. */
    building?: boolean;
}

/**
 * The plan's storage tiles and buildings. Capacities are placeholders for balancing. Only the
 * chest stands on any base yet — it comes with the charter; the rest are built with the
 * *Construction* and *Buildings* sections, and count the moment one stands on the map.
 */
export const STORAGE_TILES: StorageTile[] = [
    { id: 'chest', name: 'Chest', cell: 'chest', holds: 'any', capacity: 40 },
    { id: 'stockpile', name: 'Crate / stockpile zone', cell: 'crate', holds: 'raw', capacity: 100 },
    { id: 'lumber_rack', name: 'Lumber rack', cell: 'lumber_rack', holds: 'timber', capacity: 200 },
    { id: 'ore_bin', name: 'Ore bin', cell: 'ore_bin', holds: 'ore', capacity: 200 },
    { id: 'granary', name: 'Granary / cellar', cell: 'granary', holds: 'food', capacity: 200 },
    { id: 'storehouse', name: 'Storehouse', holds: 'any', capacity: 400, building: true }
];

const STORAGE_BY_CELL = new Map(STORAGE_TILES.filter(one => one.cell).map(one => [one.cell as string, one]));
const STORAGE_BY_ID = new Map(STORAGE_TILES.map(one => [one.id, one]));

/**
 * Every store standing on the base's maps: the charter's chest, and anything built since. With the
 * party's people, the room the base's Quartermasters make in its storehouses (`Roles.ts`) too.
 */
export const storesOf = (base: Base, people?: Map<string, Character>): StorageTile[] => {
    const found: StorageTile[] = [STORAGE_BY_ID.get('chest')!];
    layersOf(base).forEach(layer => Object.entries(layer.chunks).forEach(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        Object.keys(chunk.tiles ?? {}).forEach(at => {
            const local = parseKey(at);
            const tile = storedTile(layer, { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y });
            if (tile?.state !== 'built' || !tile.built) return;
            const store = STORAGE_BY_CELL.get(tile.built) ?? STORAGE_BY_ID.get(tile.built);
            if (store) found.push(store);
        });
    }));
    /* And every working storehouse, holding more the bigger it is. */
    const storehouses = servingBuildings(base).filter(one => one.purpose === 'storehouse');
    storehouses.forEach(one =>
        found.push({ ...STORAGE_BY_ID.get('storehouse')!, capacity: storehouseCapacity(one.building) }));
    const kept = people
        ? quartermasterRoom(base, people, storehouses.reduce((sum, one) => sum + storehouseCapacity(one.building), 0))
        : 0;
    if (kept > 0) found.push({ id: 'quartermaster', name: 'Kept by the quartermasters', holds: 'any', capacity: kept });
    return found;
};

const ORE_NAMES = /\bore\b|^stone$|^coal$|ingot/i;

/** Which kind of store an item belongs in, past the stores that hold anything. */
export const classOfItem = (item: Item | undefined): StorageClass => {
    if (!item) return 'any';
    if (item.name === 'Timber') return 'timber';
    if (ORE_NAMES.test(item.name)) return 'ore';
    if (item.category === 'Food') return 'food';
    if (item.category === 'Materials') return 'raw';
    return 'any';
};

/** Which kind of store a load belongs in. */
export const classOfLoad = (tag: string): StorageClass => {
    if (tag === 'timber') return 'timber';
    if (tag === 'ore' || tag === 'stone') return 'ore';
    if (tag === 'grain' || tag === 'fish' || tag === 'game' || tag === 'water') return 'food';
    return 'raw';
};

export interface Capacity {
    /** Units held. */
    used: number;
    /** Units the base holds comfortably, every store together. */
    capacity: number;
    /** How far over that it is, after each kind of goods has filled its own stores first. */
    overBy: number;
    over: boolean;
}

/**
 * How full the base is. Each kind of goods fills the stores made for it first; what does not
 * fit, and everything with no store of its own, goes to the stores that hold anything. Raw
 * materials can go in a stockpile as well, and timber and ore count as raw for that.
 */
export const capacityOf = (base: Base, items: Item[], people?: Map<string, Character>): Capacity => {
    const byId = new Map(items.map(item => [item.id, item]));
    const goods = goodsOf(base);
    const need: Record<StorageClass, number> = { any: 0, raw: 0, timber: 0, ore: 0, food: 0 };
    Object.entries(goods.items).forEach(([id, count]) => { need[classOfItem(byId.get(id))] += count; });
    Object.entries(goods.loads).forEach(([tag, count]) => { need[classOfLoad(tag)] += count * LOAD_UNITS; });

    const room: Record<StorageClass, number> = { any: 0, raw: 0, timber: 0, ore: 0, food: 0 };
    const stores = storesOf(base, people);
    stores.forEach(store => { room[store.holds] += store.capacity; });

    const fill = (kind: StorageClass, space: StorageClass): void => {
        const moved = Math.min(need[kind], room[space]);
        need[kind] -= moved;
        room[space] -= moved;
    };
    (['timber', 'ore', 'food', 'raw'] as StorageClass[]).forEach(kind => fill(kind, kind));
    (['timber', 'ore'] as StorageClass[]).forEach(kind => fill(kind, 'raw'));
    (['timber', 'ore', 'food', 'raw', 'any'] as StorageClass[]).forEach(kind => fill(kind, 'any'));

    const used = Object.values(goods.items).reduce((sum, count) => sum + count, 0)
        + Object.values(goods.loads).reduce((sum, count) => sum + count * LOAD_UNITS, 0);
    const overBy = Object.values(need).reduce((sum, left) => sum + left, 0);
    return {
        used,
        capacity: stores.reduce((sum, store) => sum + store.capacity, 0),
        overBy,
        over: overBy > 0
    };
};

/** How fast the base's production runs: full, or slowed while it is over capacity. */
export const productionRate = (base: Base, items: Item[], people?: Map<string, Character>): number =>
    capacityOf(base, items, people).over ? OVER_CAPACITY_RATE : 1;

// ---------------------------------------------------------------------------
// Loads and items
// ---------------------------------------------------------------------------

/**
 * What each trade commodity is as catalogue items, and how many of them make one load. A
 * commodity left out has no matching item and stays a load: Livestock, and Peat.
 */
export const COMMODITY_ITEMS: Record<string, { item: string; perLoad: number }> = {
    grain: { item: 'Oats', perLoad: 10 },
    timber: { item: 'Timber', perLoad: 10 },
    ore: { item: 'Iron Ore', perLoad: 10 },
    stone: { item: 'Stone', perLoad: 10 },
    salt: { item: 'Salt', perLoad: 10 },
    fish: { item: 'River Fish', perLoad: 10 },
    game: { item: 'Venison', perLoad: 5 },
    herbs: { item: 'Herbal Mixes', perLoad: 10 },
    furs: { item: 'Raw Hide', perLoad: 5 },
    gems: { item: 'Rough Gems', perLoad: 5 },
    water: { item: 'Fresh Water', perLoad: 10 }
};

export type Conversion = { ok: true; base: Base } | { ok: false; reason: string };

/** Break one stored load into the items it is made of. */
export const breakLoad = (base: Base, tag: string, items: Item[]): Conversion => {
    const match = COMMODITY_ITEMS[tag];
    if (!match) return { ok: false, reason: 'There is nothing to break this down into. It stays a load.' };
    const item = items.find(one => one.name === match.item);
    if (!item) return { ok: false, reason: `There is no ${match.item} in the catalogue.` };
    const out = takeLoads(base, tag, 1);
    if (out.taken === 0) return { ok: false, reason: 'There is no such load here.' };
    return { ok: true, base: storeItems(out.base, item.id, match.perLoad) };
};

/** Bundle stored items into one load of the commodity they make. */
export const bundleLoad = (base: Base, tag: string, items: Item[]): Conversion => {
    const match = COMMODITY_ITEMS[tag];
    if (!match) return { ok: false, reason: 'Nothing bundles into this load.' };
    const item = items.find(one => one.name === match.item);
    if (!item) return { ok: false, reason: `There is no ${match.item} in the catalogue.` };
    if ((goodsOf(base).items[item.id] ?? 0) < match.perLoad) {
        return { ok: false, reason: `A load takes ${match.perLoad} ${match.item}.` };
    }
    return { ok: true, base: storeLoads(takeItems(base, item.id, match.perLoad).base, tag, 1) };
};
