/**
 * Beyond the founding tile: a base's land as the overland at a closer scale, the edges of it,
 * growing into the tiles next door, and how that shows on the overland.
 */

import {
    OVERLAND_TILE_SIZE, FOUNDING_REACH, EDGE_WARP, overlandOffsetAt, overlandTileAt, landAt, absorbAt,
    claimedByOthers, covers, tilesOf, middleOf
} from '../utils/Overland';
import { baseLocation, baseLocationAt, baseLocationsIn, markerStage, baseJoinsAt } from '../utils/BaseLocation';
import { arrivalFor, gatherAt } from '../utils/Arrival';
import { clearStep } from '../utils/Clearing';
import { generateBaseChunk, generatedTileAt, buildBaseMap } from '../data/BaseMap';
import { SURFACE_TABLES, tileKind } from '../data/TileKinds';
import { createBase, foundingRefusal } from '../utils/Founding';
import { setTile, layerOf, chunkOf, BASE_GENERATOR_VERSION } from '../utils/BaseTiles';
import { Base } from '../types/Base';
import { Biome, BIOMES } from '../../world/types/Biome';
import { createChunkManager } from '../../world/utils/ChunkManager';
import { themeFor } from '../../game-map/data/TownThemes';
import { baseMarker, locationPicture } from '../../game-map/utils/LocationPictures';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { Position } from '../../room-editor/types/Room';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';
import { renderHook } from '@testing-library/react';
import { nodeAt } from '../../gathering/utils/Nodes';
import { useOverworld } from '../../game-map/hooks/useOverworld';
import { createGameSession } from '../../game-map/types/GameSession';

const WORLD = 20260930;
const manager = createChunkManager(WORLD);
const land = (at: Position) => BIOMES[manager.biomeAt(at)].passable && !manager.locationAt(at);

/** The first base tile, scanning out from the origin, whose east neighbour passes the test. */
const findBase = (east: (at: Position, here: Position) => boolean): Base => {
    for (let r = 0; r < 120; r++) {
        for (let x = -r; x <= r; x++) {
            const here = { x, y: r };
            if (!land(here)) continue;
            if (east({ x: x + 1, y: r }, here)) {
                return createBase({ partyId: 'p', position: here, biome: manager.biomeAt(here), worldSeed: WORLD, day: 0, bases: [] });
            }
        }
    }
    throw new Error('no such base');
};

const LAND_NEXT = findBase((at, here) => land(at) && manager.biomeAt(at) !== manager.biomeAt(here));
const OCEAN_NEXT = findBase(at => manager.biomeAt(at) === Biome.Ocean && !manager.locationAt(at));
const TOWN_NEXT = findBase(at => manager.locationAt(at)?.kind === 'city');
const DUNGEON_NEXT = findBase(at => manager.locationAt(at)?.kind === 'dungeon');

/** Well inside the east neighbour, past anything the edge's wander can do. */
const DEEP_EAST: Position = { x: FOUNDING_REACH + EDGE_WARP + 16, y: 0 };

describe('the scale', () => {
    it('makes one overland tile 256 by 256 base tiles, the origin chunk in the middle of the founding tile', () => {
        expect(OVERLAND_TILE_SIZE).toBe(256);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) expect(overlandOffsetAt(LAND_NEXT, { x, y })).toEqual({ x: 0, y: 0 });
        expect(overlandOffsetAt(LAND_NEXT, DEEP_EAST)).toEqual({ x: 1, y: 0 });
        expect(overlandOffsetAt(LAND_NEXT, { x: -DEEP_EAST.x, y: 0 })).toEqual({ x: -1, y: 0 });
        expect(overlandTileAt(LAND_NEXT, DEEP_EAST)).toEqual({ x: LAND_NEXT.position.x + 1, y: LAND_NEXT.position.y });
        expect(middleOf({ x: 1, y: -1 })).toEqual({ x: 256, y: -256 });
    });

    it('leaves about eight chunks to clear in any direction before the next tile', () => {
        expect(chunkOf({ x: FOUNDING_REACH - EDGE_WARP, y: 0 }).cx).toBeGreaterThanOrEqual(6);
        expect(chunkOf({ x: -FOUNDING_REACH + EDGE_WARP, y: 0 }).cx).toBeLessThanOrEqual(-6);
    });

    it('makes the edge fuzzy: where it crosses changes along it, and unevenly', () => {
        const crossings: number[] = [];
        for (let y = -120; y <= 120; y += 8) {
            let x = 0;
            while (overlandOffsetAt(LAND_NEXT, { x, y }).x === 0) x++;
            crossings.push(x);
        }
        expect(new Set(crossings).size).toBeGreaterThan(5);
        crossings.forEach(x => expect(Math.abs(x - FOUNDING_REACH)).toBeLessThanOrEqual(EDGE_WARP + 1));
        const steps = crossings.slice(1).map((x, i) => x - crossings[i]);
        expect(new Set(steps).size).toBeGreaterThan(2);
    });
});

describe('the land past the edge', () => {
    it('is the next tile\'s biome, with its own ground once cleared', () => {
        const next = manager.biomeAt({ x: LAND_NEXT.position.x + 1, y: LAND_NEXT.position.y });
        expect(landAt(LAND_NEXT, DEEP_EAST)).toMatchObject({ kind: 'land', biome: next });
        const tile = generatedTileAt(LAND_NEXT, 0, DEEP_EAST);
        expect(SURFACE_TABLES[next].map(([id]) => id)).toContain(tile.kind);
        expect(tile.ground).toBe(themeFor(next).verge);
        expect(generatedTileAt(LAND_NEXT, 0, { x: 20, y: 0 }).ground).toBe(themeFor(LAND_NEXT.biome).verge);
    });

    it('ends in a shore, then open water that cannot be cleared, where the next tile is ocean', () => {
        const kinds: string[] = [];
        for (let x = FOUNDING_REACH - EDGE_WARP; x < FOUNDING_REACH + EDGE_WARP + 40; x++) kinds.push(landAt(OCEAN_NEXT, { x, y: 0 }).kind);
        const firstPast = kinds.find(kind => kind !== 'founding');
        expect(firstPast).toBe('shore');
        expect(kinds).toContain('water');
        expect(generatedTileAt(OCEAN_NEXT, 0, DEEP_EAST).kind).toBe('open_water');
        expect(tileKind('open_water')?.closed).toMatch(/pier/);
        expect(tileKind('shingle')?.closed).toBeUndefined();
    });

    it('is a wall where the next tile is a town, and a rock face where it is a dungeon, neither of which clears', () => {
        expect(landAt(TOWN_NEXT, DEEP_EAST).kind).toBe('town');
        expect(generatedTileAt(TOWN_NEXT, 0, DEEP_EAST).kind).toBe('town_wall');
        expect(landAt(DUNGEON_NEXT, DEEP_EAST).kind).toBe('dungeon');
        expect(generatedTileAt(DUNGEON_NEXT, 0, DEEP_EAST).kind).toBe('rock_face');
        expect(tileKind('town_wall')?.closed).toBeDefined();
        expect(tileKind('rock_face')?.closed).toBeDefined();
    });

    it('is made by generator version 3 and on; chunks already discovered keep the version that made them', () => {
        expect(BASE_GENERATOR_VERSION).toBeGreaterThanOrEqual(3);
        const cx = chunkOf(DEEP_EAST).cx;
        const v2 = generateBaseChunk({ seed: OCEAN_NEXT.seed, biome: OCEAN_NEXT.biome, depth: 0, cx, cy: 0, generatorVersion: 2, base: OCEAN_NEXT });
        expect(v2.flat().some(tile => tile.kind === 'open_water')).toBe(false);
        const v3 = generateBaseChunk({ seed: OCEAN_NEXT.seed, biome: OCEAN_NEXT.biome, depth: 0, cx, cy: 0, generatorVersion: 3, base: OCEAN_NEXT });
        expect(v3.flat().some(tile => tile.kind === 'open_water')).toBe(true);
    });

    it('is the base\'s own biome all the way out for a base founded before it knew its world', () => {
        const old: Base = { ...OCEAN_NEXT, worldSeed: undefined };
        expect(landAt(old, DEEP_EAST).kind).toBe('founding');
        expect(generatedTileAt(old, 0, DEEP_EAST).kind).not.toBe('open_water');
    });
});

describe('clearing at the edges', () => {
    /** A base with a cleared row out east from the camp, up to just short of a tile. */
    const clearedTo = (base: Base, to: number): Base => {
        let out = base;
        for (let x = 16; x < to; x++) out = setTile(out, 0, { x, y: 5 }, { state: 'cleared' });
        return out;
    };
    const workOut = (base: Base, at: Position, claimed?: Map<string, string>) => {
        const members = [makeCharacter({ inventoryItems: ['Hatchet', 'Pickaxe / Mattock', 'Shovel (folding or full-sized)', 'Crowbar']
            .map(name => ({ itemId: ALL_ITEMS.find(item => item.name === name)!.id, quantity: 1 })) })];
        let current = base;
        for (;;) {
            const step = clearStep({ base: current, depth: 0, position: at, members, items: ALL_ITEMS, roll: () => 0.99, claimed });
            if (step.status !== 'working') return step;
            current = step.base;
        }
    };

    it('refuses open water, a town wall and a rock face, saying why', () => {
        const past = (base: Base) => {
            let x = 16;
            while (overlandOffsetAt(base, { x, y: 5 }).x === 0) x++;
            while (landAt(base, { x, y: 5 }).kind === 'shore') x++;
            return x;
        };
        [[OCEAN_NEXT, /Open water/], [TOWN_NEXT, /town/], [DUNGEON_NEXT, /rock face/]].forEach(([base, said]) => {
            const x = past(base as Base);
            const step = workOut(clearedTo(base as Base, x), { x, y: 5 });
            expect(step.status).toBe('refused');
            expect(step.status === 'refused' && step.reason).toMatch(said as RegExp);
        });
    });

    it('absorbs an overland tile when its cleared ground reaches into it, and stores it', () => {
        let x = 16;
        while (overlandOffsetAt(LAND_NEXT, { x, y: 5 }).x === 0) x++;
        const step = workOut(clearedTo(LAND_NEXT, x), { x, y: 5 });
        if (step.status !== 'cleared') throw new Error('the edge tile was not cleared');
        const east = { x: LAND_NEXT.position.x + 1, y: LAND_NEXT.position.y };
        expect(step.base.absorbed).toEqual([east]);
        expect(covers(step.base, east)).toBe(true);
        expect(tilesOf(step.base)).toEqual([LAND_NEXT.position, east]);
        expect(absorbAt(step.base, 0, { x: x + 1, y: 5 }).absorbed).toEqual([east]);
        expect(absorbAt(step.base, 1, { x: 900, y: 5 })).toBe(step.base);
    });

    it('gives a tile to the first base to reach it, and closes it to any other', () => {
        let x = 16;
        while (overlandOffsetAt(LAND_NEXT, { x, y: 5 }).x === 0) x++;
        const east = { x: LAND_NEXT.position.x + 1, y: LAND_NEXT.position.y };
        const other: Base = { ...LAND_NEXT, id: 'other', name: 'Hill Camp', position: { x: east.x + 2, y: east.y }, absorbed: [east] };
        const claimed = claimedByOthers([LAND_NEXT, other], LAND_NEXT);
        expect(claimed.get(`${east.x},${east.y}`)).toBe('Hill Camp');
        const step = workOut(clearedTo(LAND_NEXT, x), { x, y: 5 }, claimed);
        expect(step.status === 'refused' && step.reason).toMatch(/part of Hill Camp/);
    });
});

describe('founding next to a base that has grown', () => {
    it('counts the distance from founding tiles only, and keeps a grown tile its base\'s', () => {
        const grown: Base = { ...LAND_NEXT, absorbed: [{ x: LAND_NEXT.position.x + 1, y: LAND_NEXT.position.y }] };
        const ground = { biomeAt: () => Biome.Grassland, locationsInBounds: () => [] };
        const refusal = (at: Position) => foundingRefusal({ position: at, ground, worldSeed: 1, bases: [grown] });
        expect(refusal({ x: LAND_NEXT.position.x + 3, y: LAND_NEXT.position.y })).toBeNull();
        expect(refusal({ x: LAND_NEXT.position.x + 1, y: LAND_NEXT.position.y })).toMatch(/part of/);
    });
});

describe('on the overland', () => {
    const one: Base = { ...LAND_NEXT };
    const tiles = (count: number): Base => ({
        ...one,
        absorbed: Array.from({ length: count - 1 }, (_, i) => ({ x: one.position.x + 1 + i, y: one.position.y }))
    });

    it('shows the base on every tile it covers, and enters from any of them', () => {
        const base = tiles(3);
        const east = base.absorbed![0];
        expect(baseLocationAt([base], east)?.id).toBe(base.id);
        expect(baseLocationAt([base], east)?.baseTile).toMatchObject({ keep: false, stage: 2 });
        expect(baseLocationAt([base], base.position)?.baseTile?.keep).toBe(true);
        expect(baseLocationsIn([base], { minX: -999, minY: -999, maxX: 999, maxY: 999 })).toHaveLength(3);
    });

    it('draws the marker more built up as tiles are absorbed, a keep on the founding tile and walls on the rest', () => {
        expect([1, 2, 4, 9].map(count => markerStage(tiles(count)))).toEqual([1, 2, 3, 4]);
        const keeps = [1, 2, 3, 4].map(stage => baseMarker(true, stage));
        expect(new Set(keeps).size).toBe(4);
        expect(baseMarker(false, 3)).not.toBe(baseMarker(true, 3));
        expect(baseLocation(tiles(9)).baseTile?.stage).toBe(4);
    });

    it('lets the country show through: the marker has no ground of its own', () => {
        const row = tiles(3);
        [1, 2, 3, 4].forEach(stage => {
            expect(baseMarker(true, stage)).not.toMatch(/<rect width="30" height="30"/);
            expect(baseMarker(false, stage)).not.toMatch(/<rect width="30" height="30"/);
            expect(baseMarker(false, stage, baseJoinsAt(row, row.absorbed![0]))).not.toMatch(/<rect x="0" y="0" width="30" height="30"/);
        });
    });

    /*
     * A base over several tiles drawn as one place: one wall round the whole of it, none between
     * its own tiles (each tile was a small fort of its own, found in play 2026-12-03).
     */
    describe('grown over several tiles', () => {
        /* Stone (stage 3): a wall band is 4 deep, flush with the tile's edge. */
        const WALL = {
            n: '<rect x="0" y="0" width="30" height="4"', s: '<rect x="0" y="26" width="30" height="4"',
            w: '<rect x="0" y="0" width="4" height="30"', e: '<rect x="26" y="0" width="4" height="30"'
        };
        const walls = (svg: string) => (Object.keys(WALL) as Array<keyof typeof WALL>).filter(side => svg.includes(WALL[side]));
        const towers = (svg: string) => ({
            nw: svg.includes('<rect x="0" y="0" width="7" height="7"'), ne: svg.includes('<rect x="23" y="0" width="7" height="7"'),
            sw: svg.includes('<rect x="0" y="23" width="7" height="7"'), se: svg.includes('<rect x="23" y="23" width="7" height="7"')
        });

        it('knows which of the eight tiles round each of its tiles are its own', () => {
            const row = tiles(3);
            const [middle, end] = row.absorbed!;
            expect(baseJoinsAt(row, middle)).toEqual({ n: false, e: true, s: false, w: true, ne: false, se: false, sw: false, nw: false });
            expect(baseJoinsAt(row, end)).toMatchObject({ w: true, e: false });
            expect(baseLocationAt([row], middle)?.baseTile?.joins).toEqual(baseJoinsAt(row, middle));
        });

        it('walls only the sides that face the country, edge to edge, so the wall runs on into the next tile', () => {
            const row = tiles(3);
            const middle = baseMarker(false, 3, baseJoinsAt(row, row.absorbed![0]));
            expect(middle).toMatch(/preserveAspectRatio="none"/);
            expect(walls(middle)).toEqual(['n', 's']);
            expect(walls(baseMarker(false, 3, baseJoinsAt(row, row.absorbed![1])))).toEqual(['n', 's', 'e']);
        });

        it('puts a tower where the wall turns: out at a corner, and in where two tiles’ walls meet', () => {
            /* An L: the keep, one tile east and one south. The keep's south-east corner is the inside of the L. */
            const ell: Base = { ...one, absorbed: [{ x: one.position.x + 1, y: one.position.y }, { x: one.position.x, y: one.position.y + 1 }] };
            const keep = baseMarker(true, 3, baseJoinsAt(ell, one.position));
            expect(walls(keep)).toEqual(['n', 'w']);
            expect(towers(keep)).toEqual({ nw: true, ne: false, sw: false, se: true });
            const east = baseMarker(false, 3, baseJoinsAt(ell, ell.absorbed![0]));
            expect(towers(east)).toEqual({ nw: false, ne: true, sw: false, se: true });
        });

        it('opens a gate in the keep’s wall, and stands alone in a list and on a base of one tile', () => {
            const ell: Base = { ...one, absorbed: [{ x: one.position.x + 1, y: one.position.y }] };
            /* On the south, the keep's own country, in the middle of that wall. */
            expect(baseMarker(true, 3, baseJoinsAt(ell, one.position))).toContain('<rect x="12.5" y="26" width="5" height="4" fill="#3a2e22"/>');
            expect(locationPicture(baseLocation(ell), true)).toBe(baseMarker(true, 2));
            expect(baseMarker(true, 1, baseJoinsAt(one, one.position))).toBe(baseMarker(true, 1));
        });
    });
});

describe('arriving by an absorbed tile', () => {
    it('lands the party at the nearest cleared ground on that part of the base', () => {
        let x = 16;
        while (overlandOffsetAt(LAND_NEXT, { x, y: 5 }).x === 0) x++;
        let base = LAND_NEXT;
        for (let at = 16; at <= x + 3; at++) base = setTile(base, 0, { x: at, y: 5 }, { state: 'cleared' });
        base = absorbAt(base, 0, { x, y: 5 });
        const built = buildBaseMap(base);
        const templates = new Map(built.rooms.map(room => [room.id, room]));
        const party = { ...built.instance, entities: [{ id: 'e', characterId: 'c', position: { x: 8, y: 10 }, roomInstanceId: built.instance.rooms[0].instanceId, faction: 'party' as const }] };
        const grid = buildMapGrid(party, templates);

        const east = { x: base.position.x + 1, y: base.position.y };
        const at = arrivalFor(base, east, grid)!;
        expect(overlandOffsetAt(base, at)).toEqual({ x: 1, y: 0 });
        expect(at.y).toBe(5);
        expect(arrivalFor(base, base.position, grid)).toBeNull();
        expect(gatherAt(party, grid, at).entities[0].position).toEqual(at);
        expect(layerOf(base, 0)).toBeDefined();
    });
});

describe('a node on a tile a base has grown into', () => {
    it('stays on the overland map, drawn over the base, and can still be worked', () => {

        let nodeTile: Position | null = null;
        for (let x = LAND_NEXT.position.x + 1; x < LAND_NEXT.position.x + 400 && !nodeTile; x++) {
            const at = { x, y: LAND_NEXT.position.y };
            if (nodeAt(at, WORLD) && !manager.locationAt(at)) nodeTile = at;
        }
        expect(nodeTile).not.toBeNull();
        const grown: Base = { ...LAND_NEXT, absorbed: [nodeTile!] };
        const world = { id: 'w', name: 'W', seed: WORLD, origin: { x: 0, y: 0 }, discoveredLocationIds: [], createdAt: new Date(), updatedAt: new Date() };
        const session = { ...createGameSession({ partyId: 'p', seed: 1, worldId: 'w', worldPosition: nodeTile! }), currentLocationId: null };
        const view = renderHook(() => useOverworld({
            world, session, onSessionChange: () => undefined, onDiscover: () => undefined, bases: [grown]
        }));

        expect(view.result.current.locationHere?.id).toBe(grown.id);
        expect(view.result.current.locationHere?.baseTile?.keep).toBe(false);
        expect(view.result.current.nodeHere?.position).toEqual(nodeTile);
        const tile = view.result.current.rows.flat().find(one => one.position.x === nodeTile!.x && one.position.y === nodeTile!.y)!;
        expect(tile.location?.kind).toBe('base');
        expect(tile.node).not.toBeNull();
    });
});
