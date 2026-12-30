/**
 * What a base looks like from where the party stands: what is still to clear looks like something
 * in the way, unexplored ground is country in fog, and what stands behind the edge stands there
 * before the edge is cleared. The flat map and every rule keep to what they had.
 */

import { OPEN_KIND, SURFACE_TABLES, TILE_KINDS, tileKind, undergroundTable } from '../data/TileKinds';
import { buildBaseMap, generatedTileAt, glimpsedTiles, GLIMPSE, seenTiles } from '../data/BaseMap';
import { clearableAt, clearingRoute } from '../utils/Clearing';
import { createBase } from '../utils/Founding';
import { layerOf, parseKey, setTile, surfaceLayer, visibleTiles } from '../utils/BaseTiles';
import { clearingMotion, buildingMotion, motionAt } from '../utils/Motions';
import { tileRecipe } from '../data/TileRecipes';
import { restInBed } from '../utils/Rest';
import { workedBy } from '../utils/Work';
import { closesOn, inReach, LIVE_REACH, REACH } from '../utils/Sites';
import { prospectLines, prospectOf } from '../utils/Prospect';
import { themeFor } from '../../game-map/data/TownThemes';
import { Biome } from '../../world/types/Biome';
import { CELL_TYPES, CellType, Position } from '../../room-editor/types/Room';
import { layoutOf, placeOrder } from '../../live-world/utils/Places';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { makeCharacter } from '../../../test/characterFactory';
import { ALL_ITEMS } from '../../items/data';
import { Base } from '../types/Base';

const LAND = [Biome.Coast, Biome.Grassland, Biome.Forest, Biome.Hills, Biome.Mountains, Biome.Swamp, Biome.Desert, Biome.Tundra];
const found = (biome = Biome.Forest): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 3, bases: [] });
const laidOut = (base: Base, depth = 0, snowed = false) => {
    const built = buildBaseMap(base, depth);
    return layoutOf(built.instance, new Map(built.rooms.map(one => [one.id, one])), snowed);
};
const kindAt = (layout: ReturnType<typeof laidOut>, at: Position) => layout.kinds[(at.y - layout.minY) * layout.width + at.x - layout.minX];

describe('what is still to be cleared', () => {
    /** What the stage draws as ground with nothing on it. */
    const EMPTY = new Set(['grass', 'sand', 'snow', 'silt', 'floor', 'path', 'dirt', 'planks', 'gravel', 'cobbles', 'mosaic']);
    const lookOf = (id: string) => tileKind(id)!.look ?? tileKind(id)!.cell;

    it('looks like something in the way in every land, and below ground', () => {
        LAND.forEach(biome => {
            const kinds = [...SURFACE_TABLES[biome].map(([id]) => id), OPEN_KIND[biome]!, ...[1, 2, 3].flatMap(depth => undergroundTable(biome, depth).map(([id]) => id))];
            kinds.forEach(id => {
                expect([id, EMPTY.has(lookOf(id))]).toEqual([id, false]);
                expect(lookOf(id)).not.toBe(themeFor(biome).verge);
            });
        });
        TILE_KINDS.forEach(kind => expect([kind.id, EMPTY.has(lookOf(kind.id))]).toEqual([kind.id, false]));
    });

    it('is told to the stage by its look, and drawn on the flat map as ever; snow does not cover it', () => {
        const base = [...Array(40).keys()].reduce((out, x) => setTile(out, 0, { x: 16, y: x % 16 }, null), found(Biome.Grassland));
        const open = [...seenTiles(base, layerOf(base, 0)!)].map(parseKey).find(at => generatedTileAt(base, 0, at).kind === 'meadow')!;
        expect(open).toBeDefined();
        expect(kindAt(laidOut(base), open)).toBe('meadow');
        expect(kindAt(laidOut(base, 0, true), open)).toBe('meadow');
        const cell = buildBaseMap(base).rooms.flatMap(room => room.cells.flat()).find(one => one.properties?.look === 'meadow')!;
        expect(['grass', 'flowers']).toContain(cell.type);
    });
});

describe('cleared ground', () => {
    it('is clean: in the mountains and the swamp it was heaps of rubble, as if it still had to be cleared', () => {
        LAND.forEach(biome => {
            const layout = laidOut(found(biome));
            expect(['grass', 'sand', 'snow']).toContain(kindAt(layout, { x: 3, y: 3 }));
        });
    });

    it('goes on beyond the base, whatever pond lies at the edge: a desert base had the sea around it', () => {
        const around = (biome: Biome) => {
            const base = setTile(found(biome), 0, { x: 16, y: 5 }, { refill: { kind: 'oasis' } });
            const built = buildBaseMap(base);
            const templates = new Map(built.rooms.map(one => [one.id, one]));
            return placeOrder(built.instance, layoutOf(built.instance, templates), { x: 8, y: 10 }, { hour: 9 }).around;
        };
        expect(LAND.map(around)).not.toContain('water');
        expect(around(Biome.Desert)).toBe('sand');
        expect(around(Biome.Swamp)).toBe('grass');
    });
});

describe('unexplored ground', () => {
    const near = (a: Position, b: Position) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

    it('is country in fog under the sky, and more rock below it; never a hole', () => {
        const base = found();
        const above = laidOut(base);
        expect(above.kinds).toContain('mist');
        expect(above.kinds).not.toContain('void');
        const deep: Base = { ...base, layers: [surfaceLayer(), { depth: 1, underground: true, chunks: {} }] };
        const dug = laidOut(setTile(deep, 1, { x: 5, y: 5 }, { state: 'cleared' }), 1);
        expect(dug.kinds).not.toContain('mist');
        expect(dug.kinds).not.toContain('void');
        expect(kindAt(dug, { x: 1, y: 1 })).toBe('rock');
    });

    it('is known a few tiles past the edge, so that nothing appears beside what was cleared', () => {
        /* A forest: what comes down is a tree, a brush or a boulder on the edge, one after another. */
        let base = found(Biome.Forest);
        let cleared = 0;
        for (let step = 0; step < 12; step++) {
            const layer = layerOf(base, 0)!;
            const edge = [...visibleTiles(layer)].map(parseKey).filter(at => { const kind = clearableAt(base, 0, at); return kind && !kind.closed; });
            const at = edge[(step * 7) % edge.length];
            const before = laidOut(base);
            const next = setTile(base, 0, at, { state: 'cleared' });
            const after = laidOut(next);
            /* Whatever is another thing now than it was, but for the tile itself, comes out of the fog and never out of open land. */
            if (before.width === after.width && before.height === after.height) {
                after.kinds.forEach((kind, i) => {
                    const here = { x: i % after.width + after.minX, y: Math.floor(i / after.width) + after.minY };
                    if (kind === before.kinds[i] || near(here, at) === 0) return;
                    expect(before.kinds[i]).toBe('mist');
                    cleared++;
                    /* Beside the tile nothing changes, unless it is ground one can walk on, or wood: the fog lay on it till now, with the same trees in it. */
                    if (near(here, at) === 1) expect(['meadow', 'rubble', 'desert_orchard', 'tree']).toContain(kind);
                });
            }
            base = next;
        }
        expect(cleared).toBeGreaterThan(0);
    });

    it('and stays out of reach: no rule and no flat map knows of it, and one cannot walk onto it', () => {
        const base = found(Biome.Grassland);
        const layer = layerOf(base, 0)!;
        const seen = seenTiles(base, layer);
        const glimpsed = glimpsedTiles(base, layer, seen);
        expect(glimpsed.size).toBeGreaterThan(0);
        const walks = (at: Position) => {
            const kind = tileKind(generatedTileAt(base, 0, at).kind)!;
            const look = kind.look ?? kind.cell;
            return ['meadow', 'tree', 'pine'].includes(look) || CELL_TYPES[look as CellType]?.walkable === true;
        };
        const rooms = buildBaseMap(base);
        glimpsed.forEach(key => {
            const at = parseKey(key);
            expect(seen.has(key)).toBe(false);
            expect(clearableAt(base, 0, at)).toBeNull();
            expect(clearingRoute(base, 0, at)).toBeNull();
            expect(walks(at)).toBe(false);
        });
        rooms.rooms.flatMap(room => room.cells.flat()).filter(cell => cell.properties?.glimpse).forEach(cell => expect(cell).toMatchObject({ type: 'void', walkable: false }));
        expect(GLIMPSE).toBeGreaterThan(1);
    });
});

describe('work that is seen', () => {
    it('is done with the tool for it: an axe on a tree, a hammer on a wall, a spade in clay', () => {
        const motion = (id: string) => clearingMotion(tileKind(id)!);
        expect([motion('tree'), motion('boulder'), motion('clay_bank'), motion('tall_grass'), motion('brush'), motion('snowdrift'), motion('fairy_ring')])
            .toEqual(['chop', 'mine', 'dig', 'cut', 'cut', 'dig', 'pick']);
        expect(buildingMotion(tileRecipe('wall'))).toBe('build');
        expect(buildingMotion(tileRecipe('clay_pit'))).toBe('dig');
        expect(buildingMotion(tileRecipe('stairway'))).toBe('dig');
    });

    it('is asked of the tile before the stroke: what stands there, what is planned, or what is placed', () => {
        const base = setTile(found(), 0, { x: 16, y: 5 }, { refill: { kind: 'tree' } });
        expect(motionAt(base, 0, { x: 16, y: 5 })).toBe('chop');
        expect(motionAt(base, 0, { x: 3, y: 3 }, 'wall')).toBe('build');
        expect(motionAt(setTile(base, 0, { x: 3, y: 3 }, { state: 'cleared', plan: { recipe: 'clay_pit', variant: 'dug' } }), 0, { x: 3, y: 3 })).toBe('dig');
    });

    it('is told under the name of whoever is seen, with the word of whoever knows how', () => {
        expect(workedBy('Finn')).toEqual({ name: 'Finn', advice: '' });
        expect(workedBy('Finn', 'Finn')).toEqual({ name: 'Finn', advice: '' });
        expect(workedBy('Finn', 'Wren')).toEqual({ name: 'Wren', advice: " with Finn's advice" });
        expect(workedBy('Ares', 'Wren').advice).toBe(" with Ares' advice");
    });

    it('reaches two tiles in the live world, one on the flat map, and never the tile stood on', () => {
        const party = [{ x: 5, y: 5 }];
        expect([5, 6, 7, 8].map(x => inReach(party, { x, y: 5 }, REACH))).toEqual([false, true, false, false]);
        expect([5, 6, 7, 8].map(x => inReach(party, { x, y: 5 }, LIVE_REACH))).toEqual([false, true, true, false]);
    });
});

describe('work two tiles off', () => {
    const party = [{ x: 5, y: 5 }];
    /** The party's side at x 5, a line of these at x 6 (y 3 to 7), and what is worked on at x 7. */
    const line = (...recipes: string[]) => {
        const base = recipes.reduce((out, id, i) => {
            const choice = tileRecipe(id)!.materials[0];
            return setTile(out, 0, { x: 6, y: 3 + i }, { state: 'built', built: choice.cell, recipe: id, variant: choice.id });
        }, found());
        const built = buildBaseMap(base);
        const closes = closesOn(buildMapGrid(built.instance, new Map(built.rooms.map(one => [one.id, one]))));
        return (y = 5, at = 7) => inReach(party, { x: at, y }, LIVE_REACH, closes);
    };

    it('is not done through a wall, a shut door or rock, but past the end of one, and over furniture', () => {
        expect(line('wall', 'wall', 'wall', 'wall', 'wall')()).toBe(false);
        expect(line('wall', 'wall', 'door', 'wall', 'wall')()).toBe(false);
        expect(line('wall', 'wall', 'wall', 'wall', 'wall')(5, 6)).toBe(true);
        expect(line('table', 'table', 'table', 'table', 'table')()).toBe(true);
        expect(line('wall', 'wall', 'wall')()).toBe(true);
        /* Straight across a corner there is one tile between, and that decides. */
        expect(line('wall', 'wall', 'wall', 'wall')(7)).toBe(false);
        expect(line('wall', 'wall', 'wall', 'table')(7)).toBe(true);
        /* Boulders and packed earth are as good as walls; a tree is not. */
        const past = (kind: string) => {
            const base = [4, 5, 6].reduce((out, y) => setTile(out, 0, { x: 6, y }, { refill: { kind } }), found());
            const built = buildBaseMap(base);
            return inReach(party, { x: 7, y: 5 }, LIVE_REACH, closesOn(buildMapGrid(built.instance, new Map(built.rooms.map(one => [one.id, one])))));
        };
        expect([past('boulder'), past('packed_earth'), past('tree')]).toEqual([false, false, true]);
    });
});

describe('a night at the base', () => {
    it('mends whoever sleeps there: health, wounds, bleeding and poison, and the downed are up', () => {
        const hurt = {
            ...makeCharacter({ id: 'swithwyn', name: 'Swithwyn' }), currentHealth: 0,
            conditions: [{ id: 'bleeding', rounds: 5 }, { id: 'poisoned', rounds: 9 }] as never,
            injuries: [{ id: 'leg', name: 'Bad leg', scarred: false }] as never
        };
        const rested = restInBed(hurt, ALL_ITEMS);
        expect(rested.currentHealth).toBe(rested.maxHealth);
        expect(rested.conditions).toBeUndefined();
        expect(rested.injuries!.every(one => one.scarred)).toBe(true);
        /* A copy: whoever is on the screen is not changed behind it. */
        expect(hurt.currentHealth).toBe(0);
        expect(hurt.conditions).toHaveLength(2);
    });
});

describe('before a base is founded', () => {
    const ground = (biome: Biome) => ({ biomeAt: () => biome, locationsInBounds: () => [] });
    const ask = (biome: Biome) => prospectOf({ position: { x: 40, y: -12 }, ground: ground(biome), worldSeed: 12345, partyId: 'p', bases: [], day: 0 });

    it('says what stands on the ground, what is best made there and what grows', () => {
        const hills = ask(Biome.Hills);
        expect(hills.name).toBe('Hills Camp');
        expect(hills.production).toEqual(expect.arrayContaining(['quarry', 'mine']));
        expect(prospectLines(hills)[0]).toMatch(/^Hills: boulder, rock outcrop and scrub, with open heath between\./);
        expect(prospectLines(hills)[1]).toMatch(/^Best made here: a quarry and a mine\./);
        expect(ask(Biome.Forest).production).toEqual(['lumber yard']);
        LAND.forEach(biome => expect(prospectLines(ask(biome)).join(' ')).not.toMatch(/undefined|_/));
    });

    it('gives the base the name that was asked for, and its land\'s where that is taken', () => {
        const make = (name: string, bases: Base[] = []) => createBase({ partyId: 'p', position: { x: 1, y: 1 }, biome: Biome.Forest, worldSeed: 1, day: 0, bases, name });
        expect(make("  Wren's   Rest ").name).toBe("Wren's Rest");
        expect(make('').name).toBe('Forest Camp');
        expect(make("wren's rest", [make("Wren's Rest")]).name).toBe('Forest Camp');
    });
});
