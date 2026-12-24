/**
 * Overland rivers and roads: rivers downhill to the sea, roads between neighbouring
 * settlements, both pure and drawn over the biome; a Fishing Spot on a river; and what they do
 * to a step on the overland, on foot, mounted and by boat.
 */

import { renderHook, act } from '@testing-library/react';
import {
    riversOfRegion, riverMasksOfChunk, riverAt, MIN_RIVER, MAX_RIVER, SOURCE_HEIGHT, RIVER_CROSSING, DIRECTIONS
} from '../Rivers';
import { roadFromRegion, roadMasksOfChunk, roadAt, settlementOfRegion, ROAD_TRAVEL } from '../Roads';
import { createChunkManager } from '../ChunkManager';
import { generateChunk, tileAtWorld, elevationAt, SEA_LEVEL, createWorld, CHUNK_SIZE, locationsForRegion } from '../ChunkGeneration';
import { BIOMES, Biome } from '../../types/Biome';
import { World } from '../../types/World';
import { weatherAt, travelCostWithWeather, seasonForDay } from '../../types/Weather';
import { nodeAt } from '../../../gathering/utils/Nodes';
import { useOverworld } from '../../../game-map/hooks/useOverworld';
import { buildStarterSession } from '../../../game-map/data/StarterMaps';
import { GameSession } from '../../../game-map/types/GameSession';
import { Position } from '../../../room-editor/types/Room';

const SEED = 20260930;
const stride = (a: Position, b: Position) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const regionsAround = (n: number) => Array.from({ length: (2 * n + 1) ** 2 }, (_, i) => ({ rx: (i % (2 * n + 1)) - n, ry: Math.floor(i / (2 * n + 1)) - n }));

describe('Rivers', () => {
    const rivers = regionsAround(2).flatMap(({ rx, ry }) => riversOfRegion(SEED, rx, ry));

    it('rise on high ground and run downhill, a step at a time, to the sea', () => {
        expect(rivers.length).toBeGreaterThan(10);
        rivers.forEach(river => {
            const [source] = river.tiles;
            expect(elevationAt(source.x, source.y, SEED)).toBeGreaterThanOrEqual(SOURCE_HEIGHT);
            expect(river.tiles.length).toBeGreaterThanOrEqual(MIN_RIVER);
            expect(river.tiles.length).toBeLessThanOrEqual(MAX_RIVER);
            river.tiles.forEach((at, i) => {
                expect(elevationAt(at.x, at.y, SEED)).toBeGreaterThanOrEqual(SEA_LEVEL);
                const next = river.tiles[i + 1] ?? river.mouth;
                expect(Math.abs(next.x - at.x) + Math.abs(next.y - at.y)).toBe(1);
            });
            expect(elevationAt(river.mouth.x, river.mouth.y, SEED)).toBeLessThan(SEA_LEVEL);
            /* Downhill on the whole: the source well above the last tile. */
            const last = river.tiles[river.tiles.length - 1];
            expect(elevationAt(source.x, source.y, SEED)).toBeGreaterThan(elevationAt(last.x, last.y, SEED));
        });
    });

    it('are the same every time, and lie on their tiles as the ways they run', () => {
        expect(riversOfRegion(SEED, 0, 0)).toEqual(riversOfRegion(SEED, 0, 0));
        const river = rivers.find(one => one.tiles.length > 10)!;
        const at = river.tiles[5];
        const mask = riverAt(at, SEED);
        const bit = (to: Position) => DIRECTIONS.find(d => d.dx === to.x - at.x && d.dy === to.y - at.y)!.bit;
        expect(mask & bit(river.tiles[4])).toBeTruthy();
        expect(mask & bit(river.tiles[6])).toBeTruthy();
        const cx = Math.floor(at.x / CHUNK_SIZE), cy = Math.floor(at.y / CHUNK_SIZE);
        expect(riverMasksOfChunk(SEED, cx, cy).get(`${at.x},${at.y}`)).toBe(mask);
    });

    it('lie over the biome without changing it, and move no place', () => {
        const river = rivers[0];
        const at = river.tiles[1];
        const cx = Math.floor(at.x / CHUNK_SIZE), cy = Math.floor(at.y / CHUNK_SIZE);
        const chunk = generateChunk(SEED, cx, cy);
        const tile = chunk.tiles[at.y - cy * CHUNK_SIZE][at.x - cx * CHUNK_SIZE];
        expect(tile.river).toBeTruthy();
        expect(tile.biome).toBe(tileAtWorld(at.x, at.y, SEED).biome);
        expect(tileAtWorld(at.x, at.y, SEED).river).toBeUndefined();
        /* A chunk's places are its regions' places, rivers or no. */
        const rx = Math.floor(cx * CHUNK_SIZE / 64), ry = Math.floor(cy * CHUNK_SIZE / 64);
        locationsForRegion(rx, ry, SEED).filter(one => Math.floor(one.position.x / CHUNK_SIZE) === cx && Math.floor(one.position.y / CHUNK_SIZE) === cy)
            .forEach(one => expect(chunk.locations.map(l => l.id)).toContain(one.id));
    });

    it('make a Fishing Spot the likeliest thing to find on them', () => {
        const riverTiles = rivers.flatMap(one => one.tiles);
        const nodes = riverTiles.map(at => nodeAt(at, SEED)).filter(Boolean);
        expect(nodes.length).toBeGreaterThan(0);
        const counts = new Map<string, number>();
        nodes.forEach(one => counts.set(one!.kind.id, (counts.get(one!.kind.id) ?? 0) + 1));
        const fishing = counts.get('fishing_spot') ?? 0;
        [...counts.entries()].filter(([id]) => id !== 'fishing_spot').forEach(([, count]) => expect(fishing).toBeGreaterThan(count));
        /* Even where the land itself has no fish. */
        expect(nodes.some(one => one!.kind.id === 'fishing_spot'
            && ![Biome.Coast, Biome.Swamp].includes(tileAtWorld(one!.position.x, one!.position.y, SEED).biome))).toBe(true);
    });
});

describe('Roads', () => {
    const pairs = regionsAround(2).flatMap(({ rx, ry }) => (['east', 'south'] as const).map(toward => ({ rx, ry, toward, road: roadFromRegion(SEED, rx, ry, toward) })));

    it('join neighbouring settlements over land they can cross, end to end', () => {
        const built = pairs.filter(one => one.road);
        expect(built.length).toBeGreaterThan(3);
        built.forEach(({ rx, ry, toward, road }) => {
            const from = settlementOfRegion(SEED, rx, ry)!;
            const to = settlementOfRegion(SEED, toward === 'east' ? rx + 1 : rx, toward === 'south' ? ry + 1 : ry)!;
            expect(road![0]).toEqual(from.position);
            expect(road![road!.length - 1]).toEqual(to.position);
            road!.forEach((at, i) => {
                if (i > 0) expect(stride(at, road![i - 1])).toBe(1);
                if (i > 0 && i < road!.length - 1) expect(BIOMES[tileAtWorld(at.x, at.y, SEED).biome].passable).toBe(true);
            });
        });
        /* None between regions with no settlement. */
        pairs.filter(one => !settlementOfRegion(SEED, one.rx, one.ry)).forEach(one => expect(one.road).toBeNull());
    });

    it('are the same every time, lie on their tiles as the ways they run, over the biome', () => {
        const { road } = pairs.find(one => one.road && one.road.length > 6)!;
        expect(roadFromRegion(SEED, pairs[0].rx, pairs[0].ry, pairs[0].toward)).toEqual(pairs[0].road);
        const at = road![3];
        expect(roadAt(at, SEED)).toBeTruthy();
        const cx = Math.floor(at.x / CHUNK_SIZE), cy = Math.floor(at.y / CHUNK_SIZE);
        expect(roadMasksOfChunk(SEED, cx, cy).get(`${at.x},${at.y}`)).toBe(roadAt(at, SEED));
        const tile = generateChunk(SEED, cx, cy).tiles[at.y - cy * CHUNK_SIZE][at.x - cx * CHUNK_SIZE];
        expect(tile.road).toBeTruthy();
        expect(tile.biome).toBe(tileAtWorld(at.x, at.y, SEED).biome);
    });
});

describe('A step on the overland', () => {
    const world: World = { ...createWorld({ seed: 'roads-and-rivers' }), seed: SEED };
    const manager = createChunkManager(SEED);
    const session = (at: Position): GameSession => ({
        ...buildStarterSession({ partyId: 'p', seed: 4242, memberIds: ['hero'], worldId: world.id, worldPosition: at }),
        travelProgress: 0, dayProgress: 0, dayNumber: 0
    });
    const neighbours = (at: Position) => DIRECTIONS.filter(d => d.dx === 0 || d.dy === 0).map(d => ({ x: at.x + d.dx, y: at.y + d.dy }));
    /* What the step costs, as the overland reckons it before rivers and roads. */
    const landCost = (to: Position, biome = manager.biomeAt(to)) =>
        travelCostWithWeather(biome, weatherAt({ worldSeed: SEED, day: 0, biome: manager.biomeAt(to), position: to }), seasonForDay(0));
    const step = (from: Position, to: Position, conveyances: string[] = []) => {
        const onSessionChange = jest.fn();
        const { result } = renderHook(() => useOverworld({ world, session: session(from), onSessionChange, onDiscover: jest.fn(), conveyances }));
        act(() => result.current.travelTo(to));
        return { moved: onSessionChange.mock.calls[0]?.[0] as GameSession, afloat: result.current.travellingAs };
    };
    const tiles = regionsAround(2).flatMap(({ rx, ry }) => riversOfRegion(SEED, rx, ry)).flatMap(one => one.tiles);

    it('costs less along a road, and a mount still counts, down to the least a tile costs', () => {
        const road = regionsAround(2).flatMap(({ rx, ry }) => [roadFromRegion(SEED, rx, ry, 'east'), roadFromRegion(SEED, rx, ry, 'south')])
            .find(one => one && one.length > 8)!;
        /* A straight stretch, off any river, between two road tiles. */
        const i = road.findIndex((at, k) => k > 0 && k < road.length - 1 && (at.x === road[k + 1].x || at.y === road[k + 1].y)
            && !manager.tileAt(road[k + 1]).river && !manager.tileAt(at).river);
        const [from, to] = [road[i], road[i + 1]];
        const walked = step(from, to).moved;
        expect(walked.dayProgress).toBeCloseTo(Math.max(0.5, landCost(to) * ROAD_TRAVEL));
        const ridden = step(from, to, ['riding_horse']).moved;
        expect(ridden.dayProgress).toBeCloseTo(Math.max(0.5, landCost(to) * ROAD_TRAVEL * 0.5));
    });

    it('costs extra to ford a river on foot, but never stops it; a bridge costs nothing more', () => {
        const at = tiles.find(one => !manager.tileAt(one).road
            && neighbours(one).some(n => manager.isPassable(n) && !manager.tileAt(n).river && !manager.tileAt(n).road))!;
        const from = neighbours(at).find(n => manager.isPassable(n) && !manager.tileAt(n).river && !manager.tileAt(n).road)!;
        const forded = step(from, at).moved;
        expect(forded.worldPosition).toEqual(at);
        expect(forded.dayProgress).toBeCloseTo(Math.max(0.5, landCost(at)) + RIVER_CROSSING);
        /* Where a road crosses a river, the road's bridge takes the river's cost away. */
        const bridged = tiles.find(one => manager.tileAt(one).road
            && neighbours(one).some(n => manager.isPassable(n) && !manager.tileAt(n).road && !manager.tileAt(n).river));
        expect(bridged).toBeDefined();
        const off = neighbours(bridged!).find(n => manager.isPassable(n) && !manager.tileAt(n).road && !manager.tileAt(n).river)!;
        expect(step(off, bridged!).moved.dayProgress).toBeCloseTo(Math.max(0.5, landCost(bridged!)));
    });

    it('is sailed with a boat, along the river from the river, at the boat’s pace and with no fording', () => {
        const river = regionsAround(2).flatMap(({ rx, ry }) => riversOfRegion(SEED, rx, ry)).find(one => one.tiles.length > 10)!;
        const [from, to] = [river.tiles[3], river.tiles[4]];
        const sailed = step(from, to, ['coastal_cog']);
        expect(sailed.moved.dayProgress).toBeCloseTo(Math.max(0.5, landCost(to, Biome.Ocean) * 0.8));
        expect(sailed.afloat?.kind).toBe('boat');
    });
});
