/**
 * The minimap's colour rules.
 *
 * Tested against the pure renderer rather than through a canvas, which is the reason
 * `utils/MiniMap.ts` has no canvas in it. The rules worth guarding are all about *precedence*
 * — what wins when a tile is a town and unexplored, or the party's own tile and a dungeon —
 * and precedence is exactly the sort of thing that quietly inverts when somebody reorders a
 * function six months from now.
 */

import {
    renderMiniMap, colourAt, toRgb, windowAround, chunksCovering,
    MINIMAP_WIDTH, MINIMAP_HEIGHT, TOWN_COLOUR, DUNGEON_COLOUR, UNEXPLORED_COLOUR, PARTY_COLOUR,
    RIVER_COLOUR, ROAD_COLOUR, MiniMapSource, trackedNodesIn
} from '../MiniMap';
import { Biome, BIOMES } from '../../../world/types/Biome';
import { WorldLocation } from '../../../world/types/World';
import { CHUNK_SIZE } from '../../../world/utils/ChunkGeneration';

const PARTY = { x: 0, y: 0 };

const town = (x: number, y: number): WorldLocation => ({
    id: `loc_city_${x}_${y}`, name: 'Ashford', kind: 'city',
    position: { x, y }, seed: 1, difficulty: 1, discovered: true
} as WorldLocation);

const dungeon = (x: number, y: number): WorldLocation => ({
    id: `loc_dungeon_${x}_${y}`, name: 'The Deep', kind: 'dungeon',
    position: { x, y }, seed: 1, difficulty: 1, discovered: true
} as WorldLocation);

const source = (over: Partial<MiniMapSource> = {}): MiniMapSource => ({
    explored: () => true,
    biomeAt: () => Biome.Grassland,
    locations: [],
    ...over
});

/** The pixel at a world tile, as `#rrggbb`, read back out of the rendered bytes. */
const pixelAt = (pixels: Uint8ClampedArray, tile: { x: number; y: number }): string => {
    const bounds = windowAround(PARTY);
    const at = ((tile.y - bounds.minY) * MINIMAP_WIDTH + (tile.x - bounds.minX)) * 4;

    return '#' + [pixels[at], pixels[at + 1], pixels[at + 2]]
        .map(byte => byte.toString(16).padStart(2, '0')).join('');
};

describe('what colour a tile is', () => {
    const locations = new Map<string, WorldLocation>();

    it('paints open country the colour of its biome', () => {
        expect(colourAt({ x: 4, y: 4 }, source({ biomeAt: () => Biome.Desert }), PARTY, locations))
            .toBe(BIOMES[Biome.Desert].color);
    });

    it('paints a town magenta so it stands out', () => {
        const here = new Map([['4,4', town(4, 4)]]);
        expect(colourAt({ x: 4, y: 4 }, source(), PARTY, here)).toBe(TOWN_COLOUR);
        expect(TOWN_COLOUR).toBe('#ff00ff');
    });

    it('paints a dungeon black', () => {
        const here = new Map([['4,4', dungeon(4, 4)]]);
        expect(colourAt({ x: 4, y: 4 }, source(), PARTY, here)).toBe(DUNGEON_COLOUR);
    });

    it('paints country the party has not seen black', () => {
        expect(colourAt({ x: 4, y: 4 }, source({ explored: () => false }), PARTY, locations))
            .toBe(UNEXPLORED_COLOUR);
    });

    it('marks the party', () => {
        expect(colourAt(PARTY, source(), PARTY, locations)).toBe(PARTY_COLOUR);
    });
});

describe('which rule wins', () => {
    /**
     * The one that would turn the map into a cheat sheet if it went the other way.
     *
     * A minimap is a record of where the party has been. A town showing through the dark
     * because the generator happens to know it is there would make it a list of where to go
     * next, which is a different and much worse thing.
     */
    it('never shows a town in country the party has not seen', () => {
        const here = new Map([['4,4', town(4, 4)]]);

        expect(colourAt({ x: 4, y: 4 }, source({ explored: () => false }), PARTY, here))
            .toBe(UNEXPLORED_COLOUR);
    });

    it('shows the party rather than what they are standing on', () => {
        const here = new Map([['0,0', town(0, 0)]]);
        expect(colourAt(PARTY, source(), PARTY, here)).toBe(PARTY_COLOUR);
    });
});

describe('the rendered image', () => {
    it('is one pixel per tile, opaque throughout', () => {
        const pixels = renderMiniMap(source(), PARTY);

        expect(pixels).toHaveLength(MINIMAP_WIDTH * MINIMAP_HEIGHT * 4);
        for (let at = 3; at < pixels.length; at += 4) expect(pixels[at]).toBe(255);
    });

    it('puts the party on the exact centre pixel', () => {
        const pixels = renderMiniMap(source(), PARTY);
        const centre = ((MINIMAP_HEIGHT - 1) / 2 * MINIMAP_WIDTH + (MINIMAP_WIDTH - 1) / 2) * 4;

        expect(`#${[pixels[centre], pixels[centre + 1], pixels[centre + 2]]
            .map(b => b.toString(16).padStart(2, '0')).join('')}`).toBe(PARTY_COLOUR);
    });

    it('places a town at the tile it actually occupies', () => {
        const pixels = renderMiniMap(source({ locations: [town(12, -7)] }), PARTY);

        expect(pixelAt(pixels, { x: 12, y: -7 })).toBe(TOWN_COLOUR);
        expect(pixelAt(pixels, { x: 13, y: -7 })).toBe(BIOMES[Biome.Grassland].color);
    });

    /** Negative coordinates are ordinary here: the world has no origin corner (ADR-010). */
    it('reads the same distance in every direction from the party', () => {
        const bounds = windowAround({ x: 100, y: -40 });

        expect(bounds.maxX - bounds.minX).toBe(MINIMAP_WIDTH - 1);
        expect(bounds.maxY - bounds.minY).toBe(MINIMAP_HEIGHT - 1);
        expect((bounds.minX + bounds.maxX) / 2).toBe(100);
        expect((bounds.minY + bounds.maxY) / 2).toBe(-40);
    });

    it('draws only what the party has seen', () => {
        const pixels = renderMiniMap(
            source({ explored: position => position.x >= 0 }), PARTY
        );

        expect(pixelAt(pixels, { x: 5, y: 3 })).toBe(BIOMES[Biome.Grassland].color);
        expect(pixelAt(pixels, { x: -5, y: 3 })).toBe(UNEXPLORED_COLOUR);
    });
});

/* Asked for 2026-12-05: roads and rivers on the overland minimap. */
describe('roads and rivers', () => {
    const river = new Set(['4,4', '5,4', '6,4']);
    const road = new Set(['5,2', '5,3', '5,4', '5,5']);
    const ways = (over: Partial<MiniMapSource> = {}) => source({
        waterwaysAt: ({ x, y }) => ({ river: river.has(`${x},${y}`), road: road.has(`${x},${y}`) }),
        ...over
    });
    const none = new Map<string, WorldLocation>();

    it('draws a river over the land it runs through, and a road over the land it crosses', () => {
        expect(colourAt({ x: 4, y: 4 }, ways(), PARTY, none)).toBe(RIVER_COLOUR);
        expect(colourAt({ x: 5, y: 2 }, ways(), PARTY, none)).toBe(ROAD_COLOUR);
        expect(colourAt({ x: 7, y: 4 }, ways(), PARTY, none)).toBe(BIOMES[Biome.Grassland].color);
    });

    it('draws a bridge as road', () => {
        expect(colourAt({ x: 5, y: 4 }, ways(), PARTY, none)).toBe(ROAD_COLOUR);
    });

    it('shows neither in country the party has not seen', () => {
        const fogged = ways({ explored: () => false });
        expect(colourAt({ x: 4, y: 4 }, fogged, PARTY, none)).toBe(UNEXPLORED_COLOUR);
        expect(colourAt({ x: 5, y: 2 }, fogged, PARTY, none)).toBe(UNEXPLORED_COLOUR);
    });

    it('keeps the party, a town and a dungeon over a road or a river', () => {
        expect(colourAt({ x: 5, y: 3 }, ways(), { x: 5, y: 3 }, none)).toBe(PARTY_COLOUR);
        expect(colourAt({ x: 5, y: 5 }, ways(), PARTY, new Map([['5,5', town(5, 5)]]))).toBe(TOWN_COLOUR);
        expect(colourAt({ x: 6, y: 4 }, ways(), PARTY, new Map([['6,4', dungeon(6, 4)]]))).toBe(DUNGEON_COLOUR);
    });

    /** Each must stand out from every kind of land it can cross. */
    it('stands out from every biome', () => {
        Object.values(BIOMES).forEach(biome => {
            expect(biome.color.toLowerCase()).not.toBe(RIVER_COLOUR);
            expect(biome.color.toLowerCase()).not.toBe(ROAD_COLOUR);
        });
        const distance = (a: string, b: string) => {
            const x = toRgb(a), y = toRgb(b);
            return Math.abs(x.r - y.r) + Math.abs(x.g - y.g) + Math.abs(x.b - y.b);
        };
        expect(distance(ROAD_COLOUR, BIOMES[Biome.Desert].color)).toBeGreaterThan(100);
        expect(distance(RIVER_COLOUR, BIOMES[Biome.Coast].color)).toBeGreaterThan(60);
    });

    it('draws them in the rendered image', () => {
        const pixels = renderMiniMap(ways(), PARTY);
        expect(pixelAt(pixels, { x: 4, y: 4 })).toBe(RIVER_COLOUR);
        expect(pixelAt(pixels, { x: 5, y: 3 })).toBe(ROAD_COLOUR);
    });

    it('draws neither where nothing says where they are', () => {
        expect(colourAt({ x: 4, y: 4 }, source(), PARTY, none)).toBe(BIOMES[Biome.Grassland].color);
    });
});

describe('what a step reveals', () => {
    it('covers a single chunk when the viewport sits inside one', () => {
        expect(chunksCovering({ minX: 1, minY: 1, maxX: 3, maxY: 3 })).toEqual(['0,0']);
    });

    it('covers every chunk a viewport straddles', () => {
        const keys = chunksCovering({
            minX: -1, minY: -1, maxX: CHUNK_SIZE, maxY: CHUNK_SIZE
        });

        expect(keys.sort()).toEqual(['-1,-1', '-1,0', '-1,1', '0,-1', '0,0', '0,1',
            '1,-1', '1,0', '1,1'].sort());
    });

    it('reveals a chunk at a time, which is the trade being made', () => {
        expect(chunksCovering({ minX: 0, minY: 0, maxX: CHUNK_SIZE - 1, maxY: CHUNK_SIZE - 1 }))
            .toEqual(['0,0']);
    });
});

describe('colour parsing', () => {
    it('reads the six-digit hex every colour in the game is written in', () => {
        expect(toRgb('#ff00ff')).toEqual({ r: 255, g: 0, b: 255 });
        expect(toRgb('#000000')).toEqual({ r: 0, g: 0, b: 0 });
        expect(toRgb('#4a7ba7')).toEqual({ r: 0x4a, g: 0x7b, b: 0xa7 });
    });

    it('reads every biome colour, so none of them renders as a hole in the map', () => {
        Object.values(BIOMES).forEach(biome => {
            expect(toRgb(biome.color)).not.toEqual({ r: 0, g: 0, b: 0 });
        });
    });

    /** Failing to black is the same as unexplored: wrong, but never misleading. */
    it('falls back to black rather than throwing on something it cannot read', () => {
        expect(toRgb('rebeccapurple')).toEqual({ r: 0, g: 0, b: 0 });
        expect(toRgb('#abc')).toEqual({ r: 0, g: 0, b: 0 });
    });
});

/*
 * Asked for 2026-10-30: pick a resource on the overland and have every one of them marked on the
 * minimap. The marks follow the minimap's own rule — nothing in country the party has not seen.
 */
describe('marking a resource', () => {
    const nodes = new Map([['3,4', 'timber_stand'], ['-5,2', 'timber_stand'], ['6,6', 'iron_deposit'], ['8,1', 'timber_stand']]);
    const withNodes = (over: Partial<MiniMapSource> = {}) => source({
        nodeKindAt: position => nodes.get(`${position.x},${position.y}`) ?? null,
        ...over
    });
    const sorted = (list: Array<{ x: number; y: number }>) => list.map(at => `${at.x},${at.y}`).sort();

    it('finds every node of the marked kinds in the window', () => {
        expect(sorted(trackedNodesIn(withNodes(), PARTY, new Set(['timber_stand'])))).toEqual(['-5,2', '3,4', '8,1']);
        expect(sorted(trackedNodesIn(withNodes(), PARTY, new Set(['timber_stand', 'iron_deposit'])))).toHaveLength(4);
    });

    it('marks nothing in country the party has not seen', () => {
        const fogged = withNodes({ explored: position => position.x >= 0 });
        expect(sorted(trackedNodesIn(fogged, PARTY, new Set(['timber_stand'])))).toEqual(['3,4', '8,1']);
    });

    it('marks nothing on a town', () => {
        const built = withNodes({ locations: [town(3, 4)] });
        expect(sorted(trackedNodesIn(built, PARTY, new Set(['timber_stand'])))).toEqual(['-5,2', '8,1']);
    });

    it('marks nothing when nothing is picked', () => {
        expect(trackedNodesIn(withNodes(), PARTY, new Set())).toEqual([]);
    });
});
