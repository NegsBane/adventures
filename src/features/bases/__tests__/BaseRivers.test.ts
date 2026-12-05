/**
 * An overland river across a base's land: river water where the base reaches a river's tile,
 * never on the camp's ground, meeting itself across the edge of the next tile; it cannot be
 * cleared, and a bridge crosses it. And a base on the road.
 */

import { riverAtBase, onTheRoad, byTheRiver, OVERLAND_TILE_SIZE, FOUNDING_REACH } from '../utils/Overland';
import { createBase } from '../utils/Founding';
import { setTile, isCleared, layerOf, BASE_CHUNK_SIZE } from '../utils/BaseTiles';
import { buildRefusal } from '../utils/Construction';
import { clearStep } from '../utils/Clearing';
import { generatedTileAt, generateBaseChunk } from '../data/BaseMap';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base } from '../types/Base';
import { riversOfRegion } from '../../world/utils/Rivers';
import { roadFromRegion } from '../../world/utils/Roads';
import { createChunkManager } from '../../world/utils/ChunkManager';
import { Position, CELL_TYPES } from '../../room-editor/types/Room';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const SEED = 20260930;
const manager = createChunkManager(SEED);
const foundAt = (position: Position): Base =>
    createBase({ partyId: 'p', position, biome: manager.biomeAt(position), worldSeed: SEED, day: 3, bases: [] });

/* A river tile whose river runs on north or south into another river tile, and the base founded on it. */
const river = [-1, 0, 1].flatMap(ry => [-1, 0, 1].flatMap(rx => riversOfRegion(SEED, rx, ry))).find(one => one.tiles.length > 10)!;
const index = river.tiles.findIndex((at, i) => i > 0 && river.tiles[i - 1].x === at.x);
const home = river.tiles[index];
const upstream = river.tiles[index - 1];
const base = foundAt(home);
/* The founding tile's river water, sampled. */
const water: Position[] = [];
for (let y = -FOUNDING_REACH; y < FOUNDING_REACH; y += 2) for (let x = -FOUNDING_REACH; x < FOUNDING_REACH; x += 2) if (riverAtBase(base, { x, y })) water.push({ x, y });

describe('A river across a base', () => {
    it('runs across the founding tile, never over the camp, and a band, not a sea', () => {
        expect(byTheRiver(base)).toBe(true);
        expect(water.length).toBeGreaterThan(20);
        expect(water.length).toBeLessThan((OVERLAND_TILE_SIZE / 2) ** 2 / 10);
        water.forEach(at => expect(at.x >= -4 && at.x < 20 && at.y >= -4 && at.y < 20).toBe(false));
    });

    it('meets itself across the edge with the next river tile', () => {
        /* Upstream lies north or south: the side between the two tiles. */
        const dy = upstream.y - home.y;
        const edge = dy < 0 ? -FOUNDING_REACH : FOUNDING_REACH - 1;
        const here = Array.from({ length: OVERLAND_TILE_SIZE }, (_, i) => i - FOUNDING_REACH).filter(x => riverAtBase(base, { x, y: edge }));
        const there = Array.from({ length: OVERLAND_TILE_SIZE }, (_, i) => i - FOUNDING_REACH).filter(x => riverAtBase(base, { x, y: edge + dy }));
        expect(here.length).toBeGreaterThan(0);
        expect(there.some(x => here.includes(x))).toBe(true);
    });

    it('is river water on the base map, which nothing clears and nobody walks', () => {
        const at = water.find(one => Math.abs(one.x) < 100 && Math.abs(one.y) < 100)!;
        expect(generatedTileAt(base, 0, at).kind).toBe('river_water');
        /* A chunk made before version 6 keeps the ground it had. */
        const [cx, cy] = [Math.floor(at.x / BASE_CHUNK_SIZE), Math.floor(at.y / BASE_CHUNK_SIZE)];
        const local = { x: at.x - cx * BASE_CHUNK_SIZE, y: at.y - cy * BASE_CHUNK_SIZE };
        const old = generateBaseChunk({ seed: base.seed, biome: base.biome, depth: 0, cx, cy, base, generatorVersion: 5 });
        expect(old[local.y][local.x].kind).not.toBe('river_water');
        expect(CELL_TYPES[generatedTileAt(base, 0, at).cell]?.walkable).toBe(false);
        const beside = { x: at.x + 1, y: at.y };
        const opened = setTile(setTile(base, 0, { x: at.x - 1, y: at.y }, { state: 'cleared' }), 0, beside, { state: 'cleared' });
        const who = { ...makeCharacter({ id: 'w', name: 'W' }), currentHealth: 20, maxHealth: 20 };
        const tried = clearStep({ base: opened, depth: 0, position: at, members: [who], items: ALL_ITEMS, roll: () => 0 });
        expect(tried.status).toBe('refused');
        expect('reason' in tried ? tried.reason : '').toContain('A bridge crosses it');
    });

    it('takes a bridge over its water, and only there, and the bridge is walked on', () => {
        const at = water.find(one => Math.abs(one.x) < 100 && Math.abs(one.y) < 100)!;
        const recipe = tileRecipe('bridge')!;
        const choice = materialChoice(recipe, 'timber')!;
        expect(buildRefusal({ base, depth: 0, position: at, recipe, choice })).toBeNull();
        expect(buildRefusal({ base, depth: 0, position: { x: 2, y: 2 }, recipe, choice })).toContain("over a river's water");
        const bridged = setTile(base, 0, at, { state: 'built', built: choice.cell, recipe: 'bridge', variant: 'timber' });
        /* Built, it is ground the base has: drawn as the bridge, which is walked on. */
        expect(isCleared(layerOf(bridged, 0)!, at)).toBe(true);
        expect(choice.cell).toBe('bridge');
        expect(CELL_TYPES.bridge.walkable).toBe(true);
    });
});

describe('A base on the road', () => {
    it('is on the road when a road runs through or beside a tile it covers, and not otherwise', () => {
        const road = [-1, 0, 1].flatMap(ry => [-1, 0, 1].flatMap(rx => [roadFromRegion(SEED, rx, ry, 'east'), roadFromRegion(SEED, rx, ry, 'south')]))
            .find(one => one && one.length > 6)!;
        const on = road[3];
        expect(onTheRoad(foundAt(on))).toBe(true);
        expect(onTheRoad(foundAt({ x: on.x + 1, y: on.y }))).toBe(true);
        /* Far off, in country with no settlement round it, there is none. */
        const nowhere = { x: home.x, y: home.y };
        const near = [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => manager.tileAt({ x: nowhere.x + dx, y: nowhere.y + dy }).road));
        expect(onTheRoad(base)).toBe(near);
    });
});
