/**
 * The map inside a base, and how it is kept.
 *
 * A base is stored as its seed, its biome and a sparse diff of what the party changed; its map
 * is generated chunk by chunk from those and compiled into one room per visible chunk. These
 * check each part of that against the plan's *Base map structure*.
 */

import {
    buildBaseMap, compileBaseLayer, generateBaseChunk, baseMapId, isBaseMapInstance, refreshBaseMap, isGenerated,
    generatedTileAt, seenTiles
} from '../data/BaseMap';
import { tileKind } from '../data/TileKinds';
import { Position } from '../../room-editor/types/Room';
import {
    BASE_CHUNK_SIZE, BASE_GENERATOR_VERSION, layersOf, layerOf, setTile, discover, visibleTiles,
    residentChunks, isCleared, startingLayout, isClearedAtStart, chunkOf, localOf, tileKey
} from '../utils/BaseTiles';
import { createBase } from '../utils/Founding';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Room, CELL_TYPES } from '../../room-editor/types/Room';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { isUnderground } from '../../game-map/utils/Light';
import { fogApplies } from '../../game-map/utils/Fog';
import { TERRAIN_TILES } from '../../game-map/data/terrain';

const SEED = 12345;

const founded = (biome = Biome.Forest): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: SEED, day: 3, bases: [] });

const templatesOf = (rooms: Room[]) => new Map(rooms.map(room => [room.id, room]));
const gridOf = (base: Base, depth = 0) => {
    const built = buildBaseMap(base, depth);
    return buildMapGrid(built.instance, templatesOf(built.rooms));
};

/** A base with an underground layer, as a shaft will make one. */
const withCellar = (base: Base): Base => ({
    ...base,
    layers: [...layersOf(base), { depth: 1, underground: true, chunks: {} }]
});

describe('what a base stores', () => {
    const base = founded();

    it('is its seed, its biome, and the chunks it knows, with no tiles until something changes', () => {
        const surface = layerOf(base, 0)!;
        expect(base.seed).toEqual(expect.any(Number));
        expect(base.biome).toBe(Biome.Forest);
        Object.values(surface.chunks).forEach(chunk => {
            expect(chunk.generatorVersion).toBe(BASE_GENERATOR_VERSION);
            expect(chunk.tiles ?? {}).toEqual({});
        });
    });

    it('keeps one tile per change, in its chunk, and nothing for the rest', () => {
        const cleared = setTile(base, 0, { x: 16, y: 5 }, { state: 'cleared' });
        const chunk = layerOf(cleared, 0)!.chunks['1,0'];
        expect(chunk.tiles).toEqual({ '0,5': { state: 'cleared' } });
        expect(JSON.stringify(cleared).length).toBeLessThan(2_000);
    });

    it('stores only discovered chunks, never the ring generated ahead of them', () => {
        const surface = layerOf(base, 0)!;
        expect(Object.keys(surface.chunks)).toHaveLength(9);
        expect(residentChunks(surface).size).toBe(25);
        expect(surface.chunks['2,0']).toBeUndefined();
    });

    it('gives a base saved before layers existed a surface, and keeps it on the next save', () => {
        const old: Base = { ...base, layers: undefined };
        expect(layersOf(old)).toHaveLength(1);
        const known = discover(old);
        expect(known.changed).toBe(true);
        expect(Object.keys(layerOf(known.base, 0)!.chunks)).toHaveLength(9);
    });
});

describe('layers', () => {
    it('has exactly one surface layer, whatever the record says', () => {
        const base = founded();
        const doubled: Base = { ...base, layers: [...layersOf(base), { depth: 0, underground: true, chunks: {} }] };
        const layers = layersOf(doubled);
        expect(layers.filter(layer => layer.depth === 0)).toHaveLength(1);
        expect(layers[0].underground).toBe(false);
    });

    it('records on each layer whether it is underground, and the light reads that, not the id', () => {
        const base = withCellar(founded());
        const surface = buildBaseMap(base, 0).instance;
        const cellar = buildBaseMap(base, 1).instance;

        expect(surface.locationId).toBe(cellar.locationId);
        expect(surface.underground).toBe(false);
        expect(cellar.underground).toBe(true);
        expect(isUnderground(surface)).toBe(false);
        expect(isUnderground(cellar)).toBe(true);
        expect(cellar.id).toBe(baseMapId(base.id, 1));
        expect(isBaseMapInstance(cellar)).toBe(true);
    });

    it('leaves every other map lit the way it always was', () => {
        const town = { ...buildBaseMap(founded()).instance, underground: undefined, locationId: 'loc_city_1' };
        expect(isUnderground(town)).toBe(false);
        expect(isUnderground({ ...town, locationId: 'loc_dungeon_1' })).toBe(true);
    });
});

describe('generation', () => {
    const at = (options: Partial<Parameters<typeof generateBaseChunk>[0]> = {}) =>
        generateBaseChunk({ seed: 7, biome: Biome.Forest, depth: 0, cx: 1, cy: 0, ...options });

    it('is the same every time for the same seed, layer and chunk', () => {
        expect(at()).toEqual(at());
    });

    it('differs from chunk to chunk, layer to layer, and seed to seed', () => {
        expect(at({ cx: 2 })).not.toEqual(at());
        expect(at({ depth: 1 })).not.toEqual(at());
        expect(at({ seed: 8 })).not.toEqual(at());
    });

    it('is made by the version a chunk records, so a new generator cannot change known ground', () => {
        expect(at({ generatorVersion: BASE_GENERATOR_VERSION })).toEqual(at());
        expect(at({ generatorVersion: 1 })).not.toEqual(at({ generatorVersion: 2 }));
    });

    it('fills a chunk with 16 by 16 tiles of the biome, every one of them drawn', () => {
        const chunk = at();
        expect(chunk).toHaveLength(BASE_CHUNK_SIZE);
        chunk.forEach(row => expect(row).toHaveLength(BASE_CHUNK_SIZE));
        new Set(chunk.flat().map(tile => tile.cell)).forEach(type => expect(TERRAIN_TILES[type]).toBeDefined());
        expect(chunk.flat().filter(tile => tile.kind === 'tree').length).toBeGreaterThan(80);
    });
});

describe('what can be seen, and what is discovered', () => {
    it('sees cleared ground and the frontier round it, and nothing further', () => {
        const surface = layerOf(founded(), 0)!;
        const seen = visibleTiles(surface);
        expect(seen.has(tileKey({ x: 8, y: 8 }))).toBe(true);
        expect(seen.has(tileKey({ x: 16, y: 5 }))).toBe(true);
        expect(seen.has(tileKey({ x: -1, y: -1 }))).toBe(true);
        expect(seen.has(tileKey({ x: 17, y: 5 }))).toBe(false);
    });

    it('discovers a chunk as soon as any of it can be seen', () => {
        let base = founded();
        expect(layerOf(base, 0)!.chunks['2,0']).toBeUndefined();
        base = setTile(base, 0, { x: 31, y: 5 }, { state: 'cleared' });
        expect(layerOf(base, 0)!.chunks['2,0']).toEqual({ generatorVersion: BASE_GENERATOR_VERSION, discovered: true });
    });

    it('works chunk and tile coordinates out on both sides of the origin', () => {
        expect(chunkOf({ x: -1, y: 16 })).toEqual({ cx: -1, cy: 1 });
        expect(localOf({ x: -1, y: 16 })).toEqual({ x: 15, y: 0 });
    });
});

describe('the compiled map', () => {
    const base = founded();
    const built = buildBaseMap(base);
    const grid = buildMapGrid(built.instance, templatesOf(built.rooms));
    const layout = startingLayout();

    it('is one room per chunk with anything visible in it, at the chunk\'s corner, origin first', () => {
        expect(built.instance.rooms).toHaveLength(9);
        expect(built.instance.rooms[0].origin).toEqual({ x: 0, y: 0 });
        built.instance.rooms.forEach(room => {
            expect(Math.abs(room.origin.x % BASE_CHUNK_SIZE)).toBe(0);
            expect(Math.abs(room.origin.y % BASE_CHUNK_SIZE)).toBe(0);
        });
        built.rooms.forEach(room => expect(room.cells).toHaveLength(BASE_CHUNK_SIZE));
    });

    it('generates the ring one chunk beyond the known ground, and draws nothing for it', () => {
        expect(compileBaseLayer(base).resident).toHaveLength(25);
        expect(isGenerated({ seed: base.seed, biome: base.biome, depth: 0, cx: 2, cy: -2, base })).toBe(true);
        expect(isGenerated({ seed: base.seed, biome: base.biome, depth: 0, cx: 3, cy: 0, base })).toBe(false);
        expect(grid.cellAt({ x: 40, y: 5 })).toBeNull();
    });

    it('clears the whole origin chunk, with the camp and the way out where the layout says', () => {
        for (let y = 0; y < BASE_CHUNK_SIZE; y++) {
            for (let x = 0; x < BASE_CHUNK_SIZE; x++) {
                expect(isClearedAtStart({ x, y })).toBe(true);
                expect(['grass', 'campfire', 'chest', 'bedroll', 'exit']).toContain(grid.cellAt({ x, y })?.type);
            }
        }
        expect(grid.cellAt(layout.campfire)?.type).toBe('campfire');
        expect(grid.cellAt(layout.chest)?.type).toBe('chest');
        expect(grid.cellAt(layout.bedroll)?.type).toBe('bedroll');
        expect(grid.cellAt(layout.exit)).toEqual({ type: 'exit', walkable: true });
    });

    it('shows the frontier as what it is, blocking unless it is open ground, and hides the rest in black', () => {
        /* Somewhere along the edge, a blocking tile with black beyond it; and open ground walked and seen across. */
        const edge = Array.from({ length: 16 }, (_, y) => ({ x: 16, y }));
        const kindOf = (at: Position) => tileKind(generatedTileAt(base, 0, at).kind);
        const closed = edge.find(at => !kindOf(at)?.open && !kindOf({ x: 17, y: at.y })?.open)!;
        expect(grid.cellAt(closed)!.type).not.toBe('void');
        expect(grid.cellAt(closed)!.walkable).toBe(false);
        const beyond = { x: 17, y: closed.y };
        const seenAcross = seenTiles(base, layerOf(base, 0)!).has(tileKey(beyond));
        expect(grid.cellAt(beyond)?.type === 'void').toBe(!seenAcross);
        edge.filter(at => kindOf(at)?.open).forEach(at => expect(grid.cellAt(at)!.walkable).toBe(true));
    });

    /* No open ground past the camp meant tunnelling to see anything (the Phase 1 playtest). */
    it('has open ground past the camp on new ground, walked on and seen across before it is cleared', () => {
        const all = built.rooms.flatMap(room => room.cells.flat());
        const open = all.filter(cell => cell.walkable && typeof cell.properties?.title === 'string');
        expect(open.length).toBeGreaterThan(0);
        expect(seenTiles(base, layerOf(base, 0)!).size).toBeGreaterThan(visibleTiles(layerOf(base, 0)!).size);
    });

    it('takes cleared ground from the biome', () => {
        const desert = gridOf(founded(Biome.Desert));
        expect(desert.cellAt({ x: 1, y: 1 })?.type).toBe('sand');
    });

    it('draws the chest and bedroll, and names them for the editor', () => {
        expect(TERRAIN_TILES.chest).toBeDefined();
        expect(TERRAIN_TILES.bedroll).toBeDefined();
        expect(CELL_TYPES.chest.walkable).toBe(false);
        expect(CELL_TYPES.bedroll.walkable).toBe(false);
    });

    it('is open to the sky, and not fogged', () => {
        expect(isUnderground(built.instance)).toBe(false);
        expect(fogApplies(built.instance, 'base')).toBe(false);
    });

    it('is the same map every time it is built from the same record', () => {
        expect(buildBaseMap(base).rooms).toEqual(built.rooms);
    });
});

describe('when a tile changes', () => {
    const base = founded();
    const before = buildBaseMap(base);
    const cleared = setTile(base, 0, { x: 16, y: 5 }, { state: 'cleared' });
    const after = buildBaseMap(cleared, 0, templatesOf(before.rooms));

    it('recompiles only the chunk it is in, and keeps every other room as it was', () => {
        const changed = after.rooms.filter(room => !before.rooms.includes(room));
        expect(changed).toHaveLength(1);
        expect(changed[0].id).toContain(`_1_0_`);
        expect(after.rooms.filter(room => before.rooms.includes(room))).toHaveLength(8);
    });

    it('opens the ground for walking and pathfinding, and brings the next tiles into view', () => {
        expect(gridOf(base).isWalkable({ x: 16, y: 5 })).toBe(false);
        const grid = gridOf(cleared);
        expect(isCleared(layerOf(cleared, 0)!, { x: 16, y: 5 })).toBe(true);
        expect(grid.isWalkable({ x: 16, y: 5 })).toBe(true);
        expect(grid.isEnterable({ x: 16, y: 5 })).toBe(true);
        expect(grid.cellAt({ x: 17, y: 5 })?.type).not.toBe('void');
    });

    it('draws what was built, and puts a tile back as generated when its change is undone', () => {
        const built = setTile(base, 0, { x: 3, y: 3 }, { state: 'built', built: 'fence' });
        expect(gridOf(built).cellAt({ x: 3, y: 3 })?.type).toBe('fence');
        const undone = setTile(cleared, 0, { x: 16, y: 5 }, null);
        expect(gridOf(undone).isWalkable({ x: 16, y: 5 })).toBe(false);
    });

    it('keeps who is standing on a stored map when its rooms are brought up to date', () => {
        const stored = {
            ...before.instance,
            entities: [{ id: 'e', characterId: 'c', position: layout().exit, roomInstanceId: 'r', faction: 'party' as const }]
        };
        const fresh = refreshBaseMap(stored, after.instance);
        expect(fresh.entities).toEqual(stored.entities);
        expect(fresh.rooms).toEqual(after.instance.rooms);
    });
});

const layout = () => startingLayout();

describe('what an uncleared tile is called', () => {
    /* The hover title named the picture (Hedge) and the log the kind (Scrub): the Phase 1 playtest. */
    it('is its kind, as the log calls it, not its picture', () => {
        const base = founded(Biome.Hills);
        /* Every chunk's room: the first is the cleared ground round the camp. */
        const wild = buildBaseMap(base, 0).rooms.flatMap(room => room.cells.flat()).filter(cell => !cell.walkable && cell.type !== 'void' && typeof cell.properties?.title === 'string');
        expect(wild.length).toBeGreaterThan(0);
        const names = new Set(wild.map(cell => cell.properties!.title as string));
        expect([...names].some(name => /Scrub|Boulder|Rock outcrop/.test(name))).toBe(true);
    });
});

/*
 * Ground not yet cleared that could pass for cleared ground is marked so (`BaseMap.Uncleared`):
 * a dune of sand drawn beside cleared sand looked the same, and blocked (found in play, 2026-12-03).
 */
describe('what is marked as not yet cleared', () => {
    const marks = (base: Base) => {
        const layer = layerOf(base, 0)!;
        const grid = gridOf(base);
        return [...seenTiles(base, layer)].map(key => {
            const [x, y] = key.split(',').map(Number);
            const at = { x, y };
            return { at, cleared: isCleared(layer, at), kind: tileKind(generatedTileAt(base, 0, at).kind), cell: grid.cellAt(at)! };
        });
    };

    it('marks open ground open, ground in the way that looks walkable blocked, and nothing else', () => {
        [Biome.Forest, Biome.Desert, Biome.Grassland, Biome.Swamp, Biome.Tundra, Biome.Hills].forEach(biome => {
            marks(founded(biome)).forEach(({ cleared, kind, cell }) => {
                const expected = cleared ? undefined
                    : kind?.open ? 'open'
                        : CELL_TYPES[cell.type]?.walkable ? 'blocked' : undefined;
                expect(cell.properties?.uncleared).toBe(expected);
                if (expected === 'open') expect(cell.walkable).toBe(true);
                if (expected === 'blocked') expect(cell.walkable).toBe(false);
            });
        });
    });

    it('takes the mark off once the ground is cleared, though its picture and footing stay the same', () => {
        const base = founded();
        const before = buildBaseMap(base, 0);
        const open = marks(base).find(one => one.cell.properties?.uncleared === 'open'
            && visibleTiles(layerOf(base, 0)!).has(tileKey(one.at)))!;
        expect(open).toBeDefined();
        const after = setTile(base, 0, open.at, { state: 'cleared' });
        const rebuilt = buildBaseMap(after, 0, templatesOf(before.rooms));
        const cell = buildMapGrid(rebuilt.instance, templatesOf(rebuilt.rooms)).cellAt(open.at)!;
        expect(cell.properties?.uncleared).toBeUndefined();
        expect(cell.walkable).toBe(true);
    });
});
