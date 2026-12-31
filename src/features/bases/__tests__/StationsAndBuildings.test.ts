/**
 * Crafting stations and buildings at a base.
 *
 * - **Stations:** tiles, some two wide, that tile recipes are built at — near one, or in the same
 *   building — in tiers that unlock finer materials. The Crafting tab never asks for one.
 * - **Buildings:** areas walls and doors close in, found by flood fill, given a purpose when they
 *   hold its tiles, and giving its bonus. A building needs no purpose.
 */

import {
    TILE_RECIPES, tileRecipe, materialChoice, stationTierFor, isStation, MaterialChoice
} from '../data/TileRecipes';
import { stationsOf, stationShortfall, STATION_REACH } from '../utils/Stations';
import {
    detectBuildings, buildingAt, purposeAt, PURPOSES, purposeRefusal, assignPurpose, servingBuildings, hasPurpose,
    storehouseCapacity, barracksSlots, STOREHOUSE_BASE, STOREHOUSE_PER_TILE, SMITHY_WORK, MAX_BUILDING
} from '../utils/Buildings';
import { buildStep, buildWorkPerAction, takeDownTile, buildRefusal } from '../utils/Construction';
import { capacityOf, storesOf } from '../utils/Goods';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, storedTile, startingLayout } from '../utils/BaseTiles';
import { Base, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { ALL_ITEMS } from '../../items/data';
import { smithyFor } from '../../crafting/data/Smithy';
import { make } from '../../crafting/utils/Workshop';
import { TERRAIN_TILES } from '../../game-map/data/terrain';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Forest, worldSeed: 12345, day: 3, bases: [] });

const built = (cell: string, recipe = cell, variant = 'plain'): BaseTile => ({ state: 'built', built: cell, recipe, variant });
const put = (base: Base, at: Position, tile: BaseTile): Base => setTile(base, 0, at, tile);

/** A box of timber walls with a door in the middle of its south wall. */
const room = (base: Base, from: Position, to: Position, door?: Position): Base => {
    let out = base;
    for (let x = from.x; x <= to.x; x++) {
        for (let y = from.y; y <= to.y; y++) {
            if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
            out = put(out, { x, y }, door && door.x === x && door.y === y ? built('door', 'door', 'wood') : built('timber_wall', 'wall', 'timber'));
        }
    }
    return out;
};

const carrying = (stock: Array<[string, number]>) =>
    makeCharacter({ inventoryItems: stock.map(([name, quantity]) => ({ itemId: ALL_ITEMS.find(item => item.name === name)!.id, quantity })) });

const workOut = (base: Base, recipeId: string, variant: string, at: Position, stock: Array<[string, number]>) => {
    const recipe = tileRecipe(recipeId)!;
    const choice = materialChoice(recipe, variant)!;
    const members = [carrying(stock)];
    let current = base;
    for (;;) {
        const step = buildStep({ base: current, depth: 0, position: at, recipe, choice, members, items: ALL_ITEMS });
        if (step.status !== 'working') return step;
        current = step.base;
    }
};

describe('the stations', () => {
    it('are the plan\'s six, each a tile with three pictures, the sawmill and the forge two wide', () => {
        const stations = TILE_RECIPES.filter(isStation);
        expect(stations.map(one => one.id)).toEqual(['workbench', 'sawmill', 'forge', 'kiln', 'loom', 'alchemy_table']);
        expect(stations.filter(one => (one.width ?? 1) > 1).map(one => one.id)).toEqual(['sawmill', 'forge']);
        stations.forEach(one => {
            const tile = TERRAIN_TILES[one.id as keyof typeof TERRAIN_TILES] as { common: string; uncommon: string; rare: string };
            expect(new Set([tile.common, tile.uncommon, tile.rare]).size).toBe(3);
        });
    });

    it('chain from the workbench, which needs none, so there is always a way to begin', () => {
        const at = (id: string) => tileRecipe(id)!.materials[0].station;
        expect(at('workbench')).toBeUndefined();
        expect(['sawmill', 'forge', 'kiln', 'loom'].map(at)).toEqual(['workbench', 'workbench', 'workbench', 'workbench']);
        expect(at('alchemy_table')).toBe('kiln');
    });

    it('come in tiers: a plain one is tier 1, a masterwork one tier 2', () => {
        TILE_RECIPES.filter(isStation).forEach(one => {
            expect(materialChoice(one, 'plain')?.stationTier).toBe(1);
            expect(materialChoice(one, 'fine')?.stationTier).toBe(2);
        });
    });

    it('are listed on the tile recipes that need them, as the plan\'s chain has it', () => {
        const needs = (id: string, variant: string) => materialChoice(tileRecipe(id)!, variant)?.station;
        expect(needs('floor', 'dirt')).toBeUndefined();
        expect(needs('floor', 'flagstone')).toBe('workbench');
        expect(needs('floor', 'plank')).toBe('sawmill');
        expect(needs('wall', 'timber')).toBe('sawmill');
        expect(needs('wall', 'iron_banded')).toBe('forge');
        expect(needs('gate', 'iron')).toBe('forge');
        expect(needs('wall', 'brick')).toBe('kiln');
        expect(needs('floor', 'mosaic')).toBe('kiln');
        expect(needs('bed', 'wood')).toBe('loom');
    });
});

describe('building at a station', () => {
    const plank = materialChoice(tileRecipe('floor')!, 'plank')!;

    it('needs the station within reach', () => {
        const base = founded();
        expect(stationShortfall(base, 0, { x: 3, y: 3 }, plank)).toMatch(/at a sawmill, within 12 tiles/);
        const withMill = put(put(base, { x: 1, y: 1 }, { ...built('sawmill'), anchor: '1,1' }), { x: 2, y: 1 }, { ...built('sawmill'), anchor: '1,1' });
        expect(stationShortfall(withMill, 0, { x: 3, y: 3 }, plank)).toBeNull();
        expect(stationShortfall(withMill, 0, { x: 2 + STATION_REACH, y: 1 }, plank)).toBeNull();
        expect(stationShortfall(withMill, 0, { x: 3 + STATION_REACH, y: 1 }, plank)).toMatch(/sawmill/);
    });

    it('or in the same building, however far across it', () => {
        let base = room(founded(), { x: 0, y: 1 }, { x: 15, y: 5 }, { x: 0, y: 3 });
        base = put(base, { x: 1, y: 3 }, built('workbench'));
        const flagstone = materialChoice(tileRecipe('floor')!, 'flagstone')!;
        expect(Math.abs(14 - 1)).toBeGreaterThan(STATION_REACH);
        expect(stationShortfall(base, 0, { x: 14, y: 3 }, flagstone)).toBeNull();
    });

    it('asks a masterwork station for the finer materials', () => {
        const steelThing: MaterialChoice = { id: 'steel', name: 'Steel grille', cell: 'gate', consumes: [{ item: 'Steel Ingot', count: 2 }], skill: 'smithing', station: 'forge' };
        expect(stationTierFor(steelThing)).toBe(2);
        expect(stationTierFor(materialChoice(tileRecipe('gate')!, 'iron')!)).toBe(1);
        const plainForge = put(put(founded(), { x: 1, y: 1 }, { ...built('forge'), anchor: '1,1' }), { x: 2, y: 1 }, { ...built('forge'), anchor: '1,1' });
        expect(stationShortfall(plainForge, 0, { x: 3, y: 3 }, steelThing)).toMatch(/masterwork forge/);
        const fineForge = put(put(founded(), { x: 1, y: 1 }, { ...built('forge', 'forge', 'fine'), anchor: '1,1' }), { x: 2, y: 1 }, { ...built('forge', 'forge', 'fine'), anchor: '1,1' });
        expect(stationShortfall(fineForge, 0, { x: 3, y: 3 }, steelThing)).toBeNull();
        expect(stationsOf(fineForge)).toEqual([{ id: 'forge', tier: 2, anchor: { x: 1, y: 1 }, tiles: [{ x: 1, y: 1 }, { x: 2, y: 1 }] }]);
    });

    it('builds a two-tile station across both tiles, and takes both down together', () => {
        let base = put(founded(), { x: 1, y: 13 }, built('workbench'));
        const forge = workOut(base, 'forge', 'plain', { x: 3, y: 3 }, [['Stone', 6], ['Iron ingots / Bars', 2]]);
        if (forge.status !== 'built') throw new Error(forge.status === 'refused' ? forge.reason : 'not built');
        base = forge.base;
        const layer = layerOf(base, 0)!;
        expect(storedTile(layer, { x: 3, y: 3 })).toMatchObject({ built: 'forge', anchor: '3,3' });
        expect(storedTile(layer, { x: 4, y: 3 })).toMatchObject({ built: 'forge', anchor: '3,3' });
        expect(stationsOf(base).find(one => one.id === 'forge')?.tiles).toHaveLength(2);

        const down = takeDownTile({ base, depth: 0, position: { x: 4, y: 3 }, items: ALL_ITEMS });
        if (!down.ok) throw new Error(down.reason);
        expect(storedTile(layerOf(down.base, 0)!, { x: 3, y: 3 })).toEqual({ state: 'cleared' });
        expect(storedTile(layerOf(down.base, 0)!, { x: 4, y: 3 })).toEqual({ state: 'cleared' });
        expect(down.refunded).toEqual([{ item: 'Stone', count: 3 }, { item: 'Iron ingots / Bars', count: 1 }]);
    });

    it('will not put a two-tile station where its second tile cannot go', () => {
        const blocked = put(founded(), { x: 4, y: 3 }, built('table', 'table', 'wood'));
        expect(buildRefusal({ base: blocked, depth: 0, position: { x: 3, y: 3 }, recipe: tileRecipe('forge')!, choice: materialChoice(tileRecipe('forge')!, 'plain') }))
            .toMatch(/2 tiles side by side/);
    });

    it('leaves the Crafting tab alone: no recipe there names a station, and it makes things with none', () => {
        smithyFor(ALL_ITEMS).forEach(recipe => expect('station' in recipe).toBe(false));
        const cord = smithyFor(ALL_ITEMS).find(one => one.name === 'Measuring cord or chain')!;
        const maker = carrying([['Wool', 2]]);
        expect(make({ crafter: maker, party: [maker], blueprint: cord, items: ALL_ITEMS, roll: () => 0.99 }).succeeded).toBe(true);
    });
});

describe('buildings', () => {
    const box = () => room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }, { x: 4, y: 6 });

    it('are found where walls and a door close an area in, and named by their first tile', () => {
        const found = detectBuildings(box());
        expect(found).toHaveLength(1);
        expect(found[0].id).toBe('3,3');
        expect(found[0].interior).toHaveLength(9);
        expect(found[0].doors).toEqual([{ x: 4, y: 6 }]);
        expect(buildingAt(found, { x: 5, y: 5 })?.id).toBe('3,3');
        expect(buildingAt(found, { x: 8, y: 8 })).toBeNull();
    });

    it('are not found without a door, with a gap in the wall, or behind a fence', () => {
        expect(detectBuildings(room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }))).toHaveLength(0);
        const gap = setTile(box(), 0, { x: 2, y: 4 }, null);
        expect(detectBuildings(gap)).toHaveLength(0);
        let fenced = founded();
        for (let x = 2; x <= 6; x++) for (let y = 2; y <= 6; y++) {
            if (x === 2 || x === 6 || y === 2 || y === 6) fenced = put(fenced, { x, y }, built('fence', 'fence', 'wood'));
        }
        expect(detectBuildings(fenced)).toHaveLength(0);
        expect(MAX_BUILDING).toBe(400);
    });

    it('follow the walls: take one down and the building is gone', () => {
        const down = takeDownTile({ base: box(), depth: 0, position: { x: 2, y: 4 }, items: ALL_ITEMS });
        if (!down.ok) throw new Error(down.reason);
        expect(detectBuildings(down.base)).toHaveLength(0);
    });

    it('need no purpose: a building is a building, and does nothing', () => {
        const base = box();
        expect(detectBuildings(base)).toHaveLength(1);
        expect(servingBuildings(base)).toEqual([]);
        expect(storesOf(base).map(one => one.id)).toEqual(['chest']);
    });
});

describe('purposes', () => {
    const withChest = () => put(room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }, { x: 4, y: 6 }), { x: 3, y: 3 }, built('chest', 'chest', 'wood'));

    it('are given only to a building that holds their tiles', () => {
        const empty = room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }, { x: 4, y: 6 });
        const building = detectBuildings(empty)[0];
        expect(purposeRefusal(empty, 0, building, 'storehouse')).toMatch(/chest or a stockpile crate/);
        expect(purposeRefusal(empty, 0, building, 'smithy')).toMatch(/forge/);
        expect(purposeRefusal(empty, 0, building, 'barracks')).toMatch(/two beds/);
        const chested = withChest();
        expect(purposeRefusal(chested, 0, detectBuildings(chested)[0], 'storehouse')).toBeNull();
    });

    it('count the charter\'s own chest: a hut round the camp\'s chest can be a storehouse', () => {
        /* Found in a playtest: the camp is drawn by rule, not saved, and was not seen inside. */
        const { chest } = startingLayout();
        let hut = founded();
        for (const at of [{ x: chest.x - 1, y: chest.y }, { x: chest.x + 1, y: chest.y }, { x: chest.x, y: chest.y - 1 }]) {
            hut = put(hut, at, built('masonry', 'wall', 'stone'));
        }
        hut = put(hut, { x: chest.x, y: chest.y + 1 }, built('door', 'door', 'wood'));
        const [building] = detectBuildings(hut);
        expect(building.interior).toEqual([chest]);
        expect(purposeRefusal(hut, 0, building, 'storehouse')).toBeNull();
        expect(hasPurpose(assignPurpose(hut, building.id, 'storehouse'), 'storehouse')).toBe(true);
    });

    it('make a storehouse: more storage the bigger it is, and loads turned to items there', () => {
        const base = assignPurpose(withChest(), '3,3', 'storehouse');
        expect(hasPurpose(base, 'storehouse')).toBe(true);
        const building = detectBuildings(base)[0];
        expect(storehouseCapacity(building)).toBe(STOREHOUSE_BASE + STOREHOUSE_PER_TILE * 9);
        expect(capacityOf(base, ALL_ITEMS).capacity).toBe(40 + 40 + STOREHOUSE_BASE + STOREHOUSE_PER_TILE * 9);
        /* Most of it from the room: a closet round a chest held ten times the chest (the Phase 1 playtest). */
        expect(STOREHOUSE_BASE + STOREHOUSE_PER_TILE).toBeLessThanOrEqual(80);
        expect(storehouseCapacity(building)).toBeGreaterThanOrEqual(5 * (STOREHOUSE_BASE + STOREHOUSE_PER_TILE));
    });

    it('lapse when the tiles they need are taken out, and come back with them', () => {
        const base = assignPurpose(withChest(), '3,3', 'storehouse');
        const emptied = setTile(base, 0, { x: 3, y: 3 }, { state: 'cleared' });
        expect(hasPurpose(emptied, 'storehouse')).toBe(false);
        expect(emptied.purposes).toEqual({ '3,3': 'storehouse' });
        expect(hasPurpose(put(emptied, { x: 4, y: 4 }, built('crate', 'stockpile', 'wood')), 'storehouse')).toBe(true);
        expect(assignPurpose(base, '3,3', null).purposes).toEqual({});
    });

    it('make a smithy speed iron work at the base, and barracks hold militia by size', () => {
        let base = put(room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }, { x: 4, y: 6 }), { x: 3, y: 3 }, { ...built('forge'), anchor: '3,3' });
        base = put(base, { x: 4, y: 3 }, { ...built('forge'), anchor: '3,3' });
        const iron = materialChoice(tileRecipe('gate')!, 'iron')!;
        const smith = makeCharacter();
        expect(buildWorkPerAction(smith, iron, base)).toBe(1);
        const smithy = assignPurpose(base, '3,3', 'smithy');
        expect(buildWorkPerAction(smith, iron, smithy)).toBe(1 + SMITHY_WORK);
        expect(buildWorkPerAction(smith, materialChoice(tileRecipe('wall')!, 'timber')!, smithy)).toBe(1);

        let barracks = room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }, { x: 4, y: 6 });
        barracks = put(put(barracks, { x: 3, y: 3 }, built('bed', 'bed', 'wood')), { x: 5, y: 3 }, built('bed', 'bed', 'wood'));
        const hall = detectBuildings(barracks)[0];
        expect(purposeRefusal(barracks, 0, hall, 'barracks')).toBeNull();
        expect(barracksSlots(hall)).toBe(2);
    });
});

describe('what a house could be', () => {
    const hut = (): Base => room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }, { x: 4, y: 6 });
    const taproom = (): Base => [['counter', 3, 3], ['barrel', 4, 3], ['hearth', 5, 3], ['table', 5, 4]]
        .reduce((base, [cell, x, y]) => put(base, { x: x as number, y: y as number }, built(cell as string)), hut());

    it('is offered inside it, the one that asks for the most first', () => {
        expect(purposeAt(taproom(), 0, { x: 4, y: 5 })?.purpose).toBe('tavern');
        expect(purposeAt(taproom(), 0, { x: 10, y: 10 })).toBeNull();
    });

    it('is not offered for an empty house, nor for one that has a purpose', () => {
        expect(purposeAt(hut(), 0, { x: 4, y: 4 })).toBeNull();
        const base = taproom();
        expect(purposeAt(assignPurpose(base, detectBuildings(base)[0].id, 'kitchen'), 0, { x: 4, y: 5 })).toBeNull();
    });

    it('says what it gives without a word about files', () => {
        Object.values(PURPOSES).forEach(one => expect(one.gives).not.toMatch(/\.ts/));
    });
});
