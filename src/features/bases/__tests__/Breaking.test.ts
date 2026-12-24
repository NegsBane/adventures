/**
 * Broken tiles and repair, and the raiders' objectives: what breaks and how long it takes, what
 * a broken tile stops doing, mending it by hand and by the Builders, and a raider's march on the
 * core, breaking what stands in the way.
 */

import {
    breakableAt, strikeTile, brokenAt, brokenTiles, repairChoice, repairWork, repairStep, repairTile, toughnessOf,
    BLOWS_BY_TIER, REPAIR_SHARE
} from '../utils/Breaking';
import { marchPlan, Siege } from '../utils/RaiderObjectives';
import { layerCore } from '../utils/Raids';
import { catchUp, startedBuilds } from '../utils/CatchUp';
import { baseAlerts } from '../utils/Overview';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, storedTile, tileKey } from '../utils/BaseTiles';
import { stationsOf } from '../utils/Stations';
import { producersOf } from '../utils/Production';
import { detectBuildings } from '../utils/Buildings';
import { openLayerBelow } from '../utils/Layers';
import { goodsOf, storeItems } from '../utils/Goods';
import { buildBaseMap } from '../data/BaseMap';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { WORK } from '../utils/Work';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (): Base => createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Hills, worldSeed: 12345, day: 3, bases: [] });
const idOf = (name: string): string => ALL_ITEMS.find(item => item.name === name)!.id;
const built = (recipe: string, variant: string, extra: Partial<BaseTile> = {}): BaseTile => {
    const choice = materialChoice(tileRecipe(recipe)!, variant)!;
    return { state: 'built', built: choice.cell, recipe, variant, ...extra };
};
const put = (base: Base, at: Position, tile: BaseTile): Base => setTile(base, 0, at, tile);
const strikeOut = (base: Base, at: Position): Base => {
    let out = base;
    for (let i = 0; i < 20 && breakableAt(out, 0, at); i++) out = strikeTile(out, 0, at)!.base;
    return out;
};
const person = (id: string): Character => ({ ...makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) }), currentHealth: 20, maxHealth: 20 });

/** A room of stone walls from one corner to the other, a wooden door in the middle of its south wall. */
const walledRoom = (base: Base, from: Position, to: Position): Base => {
    let out = base;
    const door = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) {
        for (let y = from.y; y <= to.y; y++) {
            if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
            out = put(out, { x, y }, x === door.x && y === door.y ? built('door', 'wood') : built('wall', 'timber'));
        }
    }
    return out;
};

describe('breaking a tile', () => {
    it('takes blows by its sturdiest material, and breaks only what stands, never floors, roads or stairs', () => {
        expect(toughnessOf(materialChoice(tileRecipe('wall')!, 'timber')!)).toBe(BLOWS_BY_TIER[1]);
        expect(toughnessOf(materialChoice(tileRecipe('wall')!, 'brick')!)).toBe(BLOWS_BY_TIER[2]);
        expect(toughnessOf(materialChoice(tileRecipe('wall')!, 'iron_banded')!)).toBe(BLOWS_BY_TIER[3]);
        expect(toughnessOf(materialChoice(tileRecipe('gate')!, 'iron')!)).toBeGreaterThan(toughnessOf(materialChoice(tileRecipe('door')!, 'wood')!));

        let base = put(founded(), { x: 3, y: 3 }, built('road', 'gravel'));
        expect(breakableAt(base, 0, { x: 3, y: 3 })).toBeNull();
        base = openLayerBelow(put(base, { x: 5, y: 5 }, built('stairway', 'stone')), 0, { x: 5, y: 5 }, 'stairs');
        expect(breakableAt(base, 0, { x: 5, y: 5 })).toBeNull();
        expect(breakableAt(base, 0, { x: 9, y: 3 })).toBeNull();
    });

    it('counts each blow on the tile, and breaks it at its toughness, every cell it covers', () => {
        const at = { x: 3, y: 3 };
        let base = put(founded(), at, built('wall', 'timber'));
        const toughness = breakableAt(base, 0, at)!.toughness;
        for (let blow = 1; blow < toughness; blow++) {
            const out = strikeTile(base, 0, at)!;
            expect(out.broke).toBe(false);
            base = out.base;
            expect(breakableAt(base, 0, at)!.left).toBe(toughness - blow);
        }
        const last = strikeTile(base, 0, at)!;
        expect(last.broke).toBe(true);
        expect(storedTile(layerOf(last.base, 0)!, at)).toMatchObject({ state: 'broken', recipe: 'wall', variant: 'timber' });
        expect(storedTile(layerOf(last.base, 0)!, at)!.damage).toBeUndefined();

        const mill: BaseTile = { ...built('sawmill', 'plain'), anchor: '6,3' };
        const two = strikeOut(put(put(founded(), { x: 6, y: 3 }, mill), { x: 7, y: 3 }, mill), { x: 7, y: 3 });
        expect(storedTile(layerOf(two, 0)!, { x: 6, y: 3 })!.state).toBe('broken');
        expect(brokenTiles(two)).toHaveLength(1);
        expect(brokenTiles(two)[0].position).toEqual({ x: 6, y: 3 });
    });
});

describe('a broken tile', () => {
    it('does nothing: no station, no production, no wall', () => {
        let base = put(founded(), { x: 3, y: 3 }, built('workbench', 'plain'));
        base = put(base, { x: 12, y: 3 }, built('quarry', tileRecipe('quarry')!.materials[0].id));
        base = walledRoom(base, { x: 2, y: 10 }, { x: 6, y: 14 });
        expect(stationsOf(base)).toHaveLength(1);
        expect(producersOf(base)).toHaveLength(1);
        expect(detectBuildings(base)).toHaveLength(1);

        const wrecked = strikeOut(strikeOut(strikeOut(base, { x: 3, y: 3 }), { x: 12, y: 3 }), { x: 2, y: 12 });
        expect(stationsOf(wrecked)).toHaveLength(0);
        expect(producersOf(wrecked)).toHaveLength(0);
        expect(detectBuildings(wrecked)).toHaveLength(0);
    });

    it('is drawn as rubble and walked through when it was a wall, and as itself otherwise', () => {
        let base = walledRoom(founded(), { x: 2, y: 10 }, { x: 6, y: 14 });
        base = put(base, { x: 3, y: 3 }, built('workbench', 'plain'));
        base = strikeOut(strikeOut(base, { x: 2, y: 12 }), { x: 3, y: 3 });
        const map = buildMapGrid(buildBaseMap(base).instance, new Map(buildBaseMap(base).rooms.map(room => [room.id, room])));
        expect(map.cellAt({ x: 2, y: 12 })?.type).toBe('rubble');
        expect(map.isWalkable({ x: 2, y: 12 })).toBe(true);
        expect(map.isWalkable({ x: 2, y: 11 })).toBe(false);
        expect(map.cellAt({ x: 3, y: 3 })?.type).toBe('workbench');
    });

    it('is mended for a quarter of its materials and work, by the party from beside it', () => {
        const at = { x: 3, y: 3 };
        let base = strikeOut(put(founded(), at, built('wall', 'stone')), at);
        const broken = brokenAt(base, 0, at)!;
        expect(repairChoice(broken.choice).consumes).toEqual([{ item: 'Stone', count: Math.ceil(4 * REPAIR_SHARE) }]);
        expect(repairWork(broken.recipe)).toBe(Math.ceil(WORK.medium * REPAIR_SHARE));

        expect(repairStep({ base, depth: 0, position: at, members: [person('ann')], items: ALL_ITEMS }))
            .toMatchObject({ status: 'refused', reason: expect.stringMatching(/needs 1 more Stone/) });
        base = storeItems(base, idOf('Stone'), 3);
        let steps = 0;
        for (;;) {
            const step = repairStep({ base, depth: 0, position: at, members: [person('ann')], items: ALL_ITEMS });
            steps++;
            if (step.status === 'refused') throw new Error(step.reason);
            base = step.base;
            if (step.status === 'repaired') break;
        }
        expect(steps).toBeGreaterThan(1);
        expect(storedTile(layerOf(base, 0)!, at)).toMatchObject({ state: 'built', recipe: 'wall', variant: 'stone' });
        expect(goodsOf(base).items[idOf('Stone')]).toBe(2);
        expect(repairTile(base, 0, at)).toBe(base);
    });

    it('is mended by the Builders before anything new, and the overview says it is broken', () => {
        let base = put(strikeOut(put(founded(), { x: 3, y: 3 }, built('wall', 'timber')), { x: 3, y: 3 }), { x: 5, y: 5 }, { state: 'cleared' });
        base = storeItems(base, idOf('Timber'), 20);
        base = { ...base, stationed: [{ characterId: 'bo', since: 3, at: { x: 1, y: 1 }, role: 'builder' } as BaseStation] };
        expect(startedBuilds(base)[0]).toMatchObject({ repair: true, position: { x: 3, y: 3 } });
        const people = new Map([['bo', person('bo')]]);
        expect(baseAlerts(base, people, ALL_ITEMS).some(one => /1 broken tile to mend: timber wall\. A broken wall/.test(one.text))).toBe(true);

        const away = catchUp({ base: { ...base, workedDay: 3 }, today: 4, people, items: ALL_ITEMS });
        expect(away.report?.repaired).toEqual(['Timber wall']);
        expect(storedTile(layerOf(away.base, 0)!, { x: 3, y: 3 })!.state).toBe('built');
        expect(brokenTiles(away.base)).toEqual([]);
    });
});

describe('a raider on the march', () => {
    const gridOf = (base: Base) => {
        const built_ = buildBaseMap(base);
        return buildMapGrid(built_.instance, new Map(built_.rooms.map(room => [room.id, room])));
    };
    const lookup = (base: Base): Siege['breakable'] => at => {
        const one = breakableAt(base, 0, at);
        return one ? { left: one.left, barrier: one.barrier } : null;
    };

    it('walks on the core over open ground, as far as its move goes', () => {
        const base = founded();
        const core = layerCore(base, 0);
        const march = marchPlan({ grid: gridOf(base), from: { x: 15, y: 15 }, core, budget: 3, selfId: 'r', breakable: lookup(base) });
        expect(march.path).toHaveLength(3);
        expect(march.strike).toBeNull();
        const step = (a: Position, b: Position) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
        expect(step(march.path[2], core)).toBeLessThan(step({ x: 15, y: 15 }, core));
    });

    it('breaks the wall in its way when the core is walled in, and goes through the gap after', () => {
        const core = layerCore(founded(), 0);
        /* A ring of timber walls round the camp, with no way in. */
        let base = founded();
        for (let x = 5; x <= 11; x++) for (let y = 5; y <= 11; y++) {
            if (x === 5 || x === 11 || y === 5 || y === 11) base = put(base, { x, y }, built('wall', 'timber'));
        }
        const from = { x: 8, y: 14 };
        const first = marchPlan({ grid: gridOf(base), from, core, budget: 6, selfId: 'r', breakable: lookup(base) });
        expect(first.strike).toEqual({ x: 8, y: 11 });
        expect(first.path[first.path.length - 1]).toEqual({ x: 8, y: 12 });
        const opened = strikeOut(base, first.strike!);
        const after = marchPlan({ grid: gridOf(opened), from: { x: 8, y: 12 }, core, budget: 6, selfId: 'r', breakable: lookup(opened) });
        expect(after.path[0]).toEqual({ x: 8, y: 11 });
        expect(after.atCore).toBe(true);
    });

    it('goes round by an open door rather than bash a wall, and at the core breaks what stands beside it, walls first', () => {
        const core = layerCore(founded(), 0);
        let base = founded();
        for (let x = 5; x <= 11; x++) for (let y = 5; y <= 11; y++) {
            if (x === 5 || x === 11 || y === 5 || y === 11) base = put(base, { x, y }, (x === 5 && y === 6) ? { state: 'cleared' } : built('wall', 'iron_banded'));
        }
        const round = marchPlan({ grid: gridOf(base), from: { x: 3, y: 13 }, core, budget: 30, selfId: 'r', breakable: lookup(base) });
        expect(round.strike).toBeNull();
        expect(round.path.some(at => at.x === 5 && at.y === 6)).toBe(true);
        expect(round.atCore).toBe(true);

        let beside = put(founded(), { x: 7, y: 9 }, built('workbench', 'plain'));
        beside = put(beside, { x: 9, y: 9 }, built('fence', 'wood'));
        const there = marchPlan({ grid: gridOf(beside), from: { x: 8, y: 9 }, core, budget: 5, selfId: 'r', breakable: lookup(beside) });
        expect(there).toMatchObject({ atCore: true, strike: { x: 9, y: 9 } });
        expect(tileKey(there.strike!)).toBe('9,9');
    });
});
