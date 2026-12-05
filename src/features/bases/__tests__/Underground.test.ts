/**
 * Underground layers and their light: ways down, the layer below, better tools deeper, the
 * underground tables, fixed lights, and work that needs light.
 */

import { digTier, openLayerBelow, stairsAt, layerName, WAY_UP_RECIPE } from '../utils/Layers';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, layersOf, storedTile, isCleared } from '../utils/BaseTiles';
import { buildStep, takeDownTile } from '../utils/Construction';
import { catchUp, startedRefusal, startedBuilds } from '../utils/CatchUp';
import { planTile } from '../utils/Blueprints';
import { produce, producersOf, crewsOf, fixedLightAt } from '../utils/Production';
import { storeItems } from '../utils/Goods';
import { generateBaseChunk, buildBaseMap } from '../data/BaseMap';
import { tileKind, undergroundTable, UNDERGROUND_BANDS, UNDERGROUND_TABLE } from '../data/TileKinds';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { lampsOn, isDark, isUnderground, LAMP_REACH } from '../../game-map/utils/Light';
import { inSight, DARK_REACH } from '../../game-map/utils/Fog';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (biome = Biome.Mountains): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 3, bases: [] });

const idOf = (name: string): string => ALL_ITEMS.find(item => item.name === name)!.id;
const built = (cell: string, recipe: string, variant: string): BaseTile => ({ state: 'built', built: cell, recipe, variant });
const carrying = (...stock: Array<[string, number]>): Character => ({
    ...makeCharacter({ id: 'wren', name: 'Wren', inventoryItems: stock.map(([name, quantity]) => ({ itemId: idOf(name), quantity })) }),
    currentHealth: 20,
    maxHealth: 20
});
const stairway = { recipe: tileRecipe('stairway')!, choice: materialChoice(tileRecipe('stairway')!, 'stone')! };
const STAIRS: Position = { x: 5, y: 5 };

/** Work a tile at a depth until it is built or refused. */
const workOut = (base: Base, depth: number, at: Position, which: { recipe: ReturnType<typeof tileRecipe>; choice: ReturnType<typeof materialChoice> }, members: Character[]) => {
    let current = base;
    for (;;) {
        const step = buildStep({ base: current, depth, position: at, recipe: which.recipe!, choice: which.choice!, members, items: ALL_ITEMS });
        if (step.status !== 'working') return step;
        current = step.base;
    }
};

describe('ways down', () => {
    it('ask a better pickaxe the deeper they go', () => {
        expect([0, 1, 2, 3, 9].map(digTier)).toEqual([1, 2, 3, 3, 3]);
        expect(layerName(0)).toBe('the surface');
        expect(layerName(2)).toBe('the second layer down');
        const bare = workOut(founded(), 0, STAIRS, stairway, [carrying(['Stone', 8], ['Timber', 4])]);
        expect(bare).toMatchObject({ status: 'refused', reason: expect.stringMatching(/Digging down to the first layer down takes a pickaxe/) });
    });

    it('open the layer below when finished: underground, its landing cleared, a way back up', () => {
        const done = workOut(founded(), 0, STAIRS, stairway, [carrying(['Stone', 8], ['Timber', 4], ['Pickaxe / Mattock', 1])]);
        if (done.status !== 'built') throw new Error(JSON.stringify(done));
        const below = layerOf(done.base, 1)!;
        expect(below.underground).toBe(true);
        expect(storedTile(layerOf(done.base, 0)!, STAIRS)?.built).toBe('stairs_down');
        expect(storedTile(below, STAIRS)).toMatchObject({ built: 'stairs_up', recipe: WAY_UP_RECIPE });
        expect(isCleared(below, { x: 4, y: 4 })).toBe(true);
        expect(isCleared(below, { x: 7, y: 7 })).toBe(false);
        expect(stairsAt(done.base, 0, STAIRS)).toEqual({ goes: 'down', to: 1 });
        expect(stairsAt(done.base, 1, STAIRS)).toEqual({ goes: 'up', to: 0 });
        expect(takeDownTile({ base: done.base, depth: 0, position: STAIRS, items: ALL_ITEMS })).toMatchObject({ ok: false, reason: expect.stringMatching(/only way back/) });
    });

    it('go as deep as the tools allow, and a second way down keeps the layer already there', () => {
        let base = openLayerBelow(founded(), 0, STAIRS, 'stairs');
        base = setTile(base, 1, { x: 6, y: 5 }, { state: 'cleared' });
        /* A plain pickaxe will not dig on from the first layer; a steel one will. */
        expect(workOut(base, 1, { x: 6, y: 5 }, stairway, [carrying(['Stone', 8], ['Timber', 4], ['Pickaxe / Mattock', 1])]))
            .toMatchObject({ status: 'refused', reason: expect.stringMatching(/second layer down takes a pickaxe of tier 2/) });
        const deeper = workOut(base, 1, { x: 6, y: 5 }, stairway, [carrying(['Stone', 8], ['Timber', 4], ['Steel Pickaxe', 1])]);
        if (deeper.status !== 'built') throw new Error(JSON.stringify(deeper));
        expect(layersOf(deeper.base).map(one => one.depth)).toEqual([0, 1, 2]);

        const twice = openLayerBelow(setTile(base, 1, { x: 2, y: 2 }, built('wall_torch', 'wall_torch', 'wood')), 0, { x: 9, y: 9 }, 'shaft');
        expect(storedTile(layerOf(twice, 1)!, { x: 2, y: 2 })?.built).toBe('wall_torch');
        expect(storedTile(layerOf(twice, 1)!, { x: 9, y: 9 })?.built).toBe('hatch_up');
    });

    it('can be dug by Builders, with a pickaxe in the store', () => {
        const base: Base = {
            ...planTile({ base: storeItems(storeItems(founded(), idOf('Stone'), 8), idOf('Timber'), 4), depth: 0, position: STAIRS, ...stairway }),
            stationed: [{ characterId: 'wren', since: 3, at: { x: 1, y: 1 }, role: 'builder' } as BaseStation]
        };
        const job = startedBuilds(base)[0];
        expect(startedRefusal(base, job, ALL_ITEMS)).toMatch(/builders cannot dig on: digging down/);
        const tooled = storeItems(base, idOf('Pickaxe / Mattock'), 1);
        expect(startedRefusal(tooled, job, ALL_ITEMS)).toBeNull();
        const result = catchUp({ base: tooled, today: 30, people: new Map([['wren', carrying()]]), items: ALL_ITEMS });
        expect(layerOf(result.base, 1)?.underground).toBe(true);
    });
});

describe('the underground tables', () => {
    it('go by depth band, flavoured by the biome, with harder rock and better finds further down', () => {
        expect(undergroundTable(Biome.Swamp, 1).map(([id]) => id)).toEqual(expect.arrayContaining(['cave_wall', 'packed_earth', 'underground_water', 'bog']));
        expect(undergroundTable(Biome.Desert, 2).map(([id]) => id)).toEqual(expect.arrayContaining(['hard_stone', 'sandstone', 'buried_tomb']));
        expect(undergroundTable(Biome.Forest, 7)).toEqual([...UNDERGROUND_BANDS[2], ['deep_roots', 10], ['cave_fungus', 5]]);
        [...UNDERGROUND_BANDS.flat()].forEach(([id]) => expect(tileKind(id)).toBeDefined());
        expect(tileKind('hard_stone')?.tier).toBe(2);
        expect(tileKind('deep_rock')?.tier).toBe(3);
        expect(tileKind('gem_vein')?.yields.map(one => one.item)).toContain('Rough Gems');
        expect(tileKind('lava')?.closed).toMatch(/Nothing clears it/);
        expect(tileKind('glowing_crystal')?.cell).toBe('glow_crystal');
    });

    it('are what version 5 digs; version 4 and before keep the one old table', () => {
        const kinds = (depth: number, generatorVersion: number) => new Set(
            generateBaseChunk({ seed: 77, biome: Biome.Mountains, depth, cx: 0, cy: 0, generatorVersion }).flat().map(one => one.kind));
        expect([...kinds(1, 4)].every(id => UNDERGROUND_TABLE.some(([one]) => one === id))).toBe(true);
        expect(kinds(3, 5).has('deep_rock')).toBe(true);
        expect(kinds(1, 5).has('deep_rock')).toBe(false);
    });
});

describe('light underground', () => {
    const withTorch = () => setTile(openLayerBelow(founded(), 0, STAIRS, 'stairs'), 1, { x: 4, y: 5 }, built('wall_torch', 'wall_torch', 'wood'));

    it('is always dark, but for what is carried and the fixed lights, which need no fuel', () => {
        const base = withTorch();
        const { instance, rooms } = buildBaseMap(base, 1);
        const templates = new Map(rooms.map(room => [room.id, room]));
        expect(isUnderground(instance)).toBe(true);
        const fixed = lampsOn(instance, templates);
        expect(fixed).toEqual(expect.arrayContaining([expect.objectContaining({ at: { x: 4, y: 5 }, kind: 'wall_torch', radius: LAMP_REACH.wall_torch })]));
        expect(isDark(instance, fixed, { x: 5, y: 5 })).toBe(false);
        expect(isDark(instance, fixed, { x: 9, y: 9 })).toBe(true);
        expect(isDark(instance, [], { x: 4, y: 5 })).toBe(true);
        expect(LAMP_REACH.brazier).toBeGreaterThan(LAMP_REACH.lantern_post);
        expect(LAMP_REACH.lantern_post).toBeGreaterThan(LAMP_REACH.wall_torch);
        ['wall_torch', 'lantern_post', 'brazier', 'glowing_crystal'].forEach(id => expect(tileRecipe(id)?.materials[0].consumes.length).toBeGreaterThan(0));
    });

    it('hides what is in the dark until the party is close', () => {
        /* A corridor dug south from the foot of the stairs, a den's creature standing at the end of it. */
        let base = openLayerBelow(founded(), 0, STAIRS, 'stairs');
        for (let y = 4; y <= 13; y++) base = setTile(base, 1, { x: 5, y }, { state: 'cleared' });
        const { instance, rooms } = buildBaseMap(base, 1);
        const templates = new Map(rooms.map(room => [room.id, room]));
        const wren = carrying();
        const people = new Map([[wren.id, wren], ['wolf', { ...makeCharacter({ id: 'wolf', name: 'Wolf' }), controlType: 'monster' as const }]]);
        const standing = (party: Position) => ({
            ...instance,
            entities: [
                { id: 'entity_wren', characterId: 'wren', position: party, roomInstanceId: instance.rooms[0].instanceId, faction: 'party' as const },
                { id: 'entity_wolf', characterId: 'wolf', position: { x: 5, y: 13 }, roomInstanceId: instance.rooms[0].instanceId, faction: 'hostile' as const }
            ]
        });
        const sees = (party: Position) => {
            const map = standing(party);
            return inSight(map, buildMapGrid(map, templates), people, ALL_ITEMS).has('5,13');
        };
        expect(sees({ x: 5, y: 5 })).toBe(false);
        expect(sees({ x: 5, y: 13 - DARK_REACH })).toBe(true);
    });

    it('is needed to work a production tile underground: unlit, it gets no crew and says so', () => {
        const dark = setTile(openLayerBelow(founded(), 0, STAIRS, 'stairs'), 1, { x: 6, y: 6 }, built('quarry', 'quarry', 'stone'));
        const staffed: Base = { ...dark, stationed: [{ characterId: 'wren', since: 3, at: { x: 1, y: 1 }, role: 'miner' } as BaseStation] };
        const people = new Map([['wren', carrying()]]);
        const [quarry] = producersOf(staffed);
        expect(fixedLightAt(staffed, 1, quarry.position)).toBe(false);
        expect(crewsOf(staffed, people).get(quarry.key)).toEqual([]);
        const unlit = produce({ base: staffed, from: 3, to: 13, people, items: ALL_ITEMS });
        expect(unlit.base.production?.[quarry.key].note).toMatch(/Too dark to work/);
        expect(unlit.made.size).toBe(0);

        const lit = setTile(staffed, 1, { x: 6, y: 7 }, built('wall_torch', 'wall_torch', 'wood'));
        expect(fixedLightAt(lit, 1, quarry.position)).toBe(true);
        expect(crewsOf(lit, people).get(quarry.key)?.map(one => one.id)).toEqual(['wren']);
        expect(produce({ base: lit, from: 3, to: 13, people, items: ALL_ITEMS }).made.size).toBeGreaterThan(0);
    });
});
