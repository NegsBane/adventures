/**
 * Construction: tile recipes with a material slot, built over time from catalogue materials
 * drawn from the base's store and the party's packs, on cleared ground, with foundations, and
 * taken down again for part of what they cost.
 */

import { TILE_RECIPES, tileRecipe, materialChoice, TILE_CATEGORY_NAMES, TileRecipe } from '../data/TileRecipes';
import {
    buildStep, buildRefusal, materialOnHand, materialShortfall, takeMaterials, buildWorkPerAction,
    bestBuilder, takeDownTile, refundFor, REFUND_SHARE, BuildStep, aChoice
} from '../utils/Construction';
import { SKILL_LEVELS_PER_WORK } from '../utils/Clearing';
import { buildBaseMap } from '../data/BaseMap';
import { createBase } from '../utils/Founding';
import { layerOf, storedTile, startingLayout, setTile } from '../utils/BaseTiles';
import { goodsOf, storeItems, storesOf, capacityOf } from '../utils/Goods';
import { WORK, WORK_PER_ACTION } from '../utils/Work';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { ALL_ITEMS } from '../../items/data';
import { Character } from '../../character-builder/types/Character';
import { Position, CELL_TYPES } from '../../room-editor/types/Room';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { TERRAIN_TILES } from '../../game-map/data/terrain';
import { isConnected } from '../../game-map/data/terrain/Tile';
import { cellPicture } from '../../game-map/utils/CellPictures';
import { makeCharacter } from '../../../test/characterFactory';

const named = (name: string) => ALL_ITEMS.find(item => item.name === name)!;
const timber = named('Timber');
const stone = named('Stone');

/** A station standing at a spot, as building one leaves it. */
const placeStation = (base: Base, id: string, at: Position, width = 1, variant = 'plain'): Base => {
    let out = base;
    for (let i = 0; i < width; i++) {
        out = setTile(out, 0, { x: at.x + i, y: at.y }, {
            state: 'built', built: id, variant, recipe: id, ...(width > 1 ? { anchor: `${at.x},${at.y}` } : {})
        });
    }
    return out;
};

/** A base with a row of every station along the bottom of the camp, within reach of the tests' spots. */
const withStations = (base: Base): Base => {
    let out = base;
    out = placeStation(out, 'workbench', { x: 1, y: 13 });
    out = placeStation(out, 'sawmill', { x: 3, y: 13 }, 2);
    out = placeStation(out, 'forge', { x: 6, y: 13 }, 2);
    out = placeStation(out, 'kiln', { x: 9, y: 13 });
    out = placeStation(out, 'loom', { x: 11, y: 13 });
    return out;
};

const bare = (): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Forest, worldSeed: 12345, day: 3, bases: [] });
const founded = (): Base => withStations(bare());

const recipe = (id: string) => tileRecipe(id)!;
const pick = (id: string, variant: string) => materialChoice(recipe(id), variant)!;
const SPOT: Position = { x: 3, y: 3 };

const carrying = (stock: Array<[string, number]>, id = 'wren', skills: Character['skills'] = {}) => {
    const one = makeCharacter({ id, inventoryItems: stock.map(([name, quantity]) => ({ itemId: named(name).id, quantity })) });
    one.skills = { ...one.skills, ...skills };
    return one;
};

/** Work a tile to the end, or until something stops it, and say how many actions it took. */
const workOut = (options: { base: Base; recipeId: string; variant: string; members: Character[]; at?: Position }) => {
    let base = options.base;
    let steps = 0;
    for (;;) {
        const step: BuildStep = buildStep({
            base, depth: 0, position: options.at ?? SPOT, recipe: recipe(options.recipeId),
            choice: pick(options.recipeId, options.variant), members: options.members, items: ALL_ITEMS
        });
        steps++;
        if (step.status !== 'working') return { step, steps, base };
        base = step.base;
    }
};

const pictureOf = (cell: string) => {
    const tile = TERRAIN_TILES[cell as keyof typeof TERRAIN_TILES];
    const overlay = cellPicture({ type: cell as never, walkable: true }, { hidden: false, markerShown: false, barrier: null, spent: false });
    return { tile, overlay };
};

describe('the tiles', () => {
    it('cover the plan\'s floors, roads, walls, doors and gates, fences, furniture and storage', () => {
        const names = TILE_RECIPES.flatMap(one => one.materials.map(choice => choice.name));
        expect(names).toEqual(expect.arrayContaining([
            'Dirt floor', 'Plank floor', 'Flagstone floor', 'Mosaic floor',
            'Dirt road', 'Gravel road', 'Cobblestone road',
            'Timber wall', 'Stone wall', 'Brick wall', 'Iron-banded wall',
            'Wooden door', 'Reinforced door', 'Iron door', 'Iron gate',
            'Fence', 'Fence gate',
            'Bed', 'Table', 'Bench', 'Shelf', 'Chest', 'Stockpile crate', 'Lumber rack', 'Ore bin', 'Granary'
        ]));
    });

    it('come in the plan\'s variants, one recipe each with a slot for the material', () => {
        const variants = (id: string) => recipe(id).materials.map(one => one.id);
        expect(variants('wall')).toEqual(['timber', 'stone', 'brick', 'iron_banded', 'glass', 'crystal_glass']);
        expect(variants('floor')).toEqual(['dirt', 'plank', 'flagstone', 'mosaic']);
        expect(variants('road')).toEqual(['dirt', 'gravel', 'cobblestone']);
        expect(variants('door')).toEqual(['wood', 'reinforced', 'iron']);
    });

    it('consume catalogue materials directly, by exact name', () => {
        TILE_RECIPES.forEach(one => {
            expect(TILE_CATEGORY_NAMES[one.category]).toBeDefined();
            expect(WORK[one.work]).toBeGreaterThan(0);
            one.materials.forEach(choice => choice.consumes
                .forEach(use => expect(ALL_ITEMS.some(item => item.name === use.item)).toBe(true)));
        });
    });

    it('reuse the pictures the game has where they fit, and draw three for each new one', () => {
        const NEW = ['dirt', 'planks', 'gravel', 'cobbles', 'timber_wall', 'iron_wall', 'lumber_rack', 'ore_bin', 'granary'];
        const OVERLAID = ['reinforced_door', 'iron_door', 'gate', 'fence_gate'];
        TILE_RECIPES.forEach(one => one.materials.forEach(choice => {
            const { tile, overlay } = pictureOf(choice.cell);
            expect(tile !== undefined || overlay !== null).toBe(true);
            expect(CELL_TYPES[choice.cell]).toBeDefined();
        }));
        NEW.forEach(cell => {
            const tile = TERRAIN_TILES[cell as keyof typeof TERRAIN_TILES]!;
            expect(isConnected(tile)).toBe(false);
            if (isConnected(tile)) return;
            expect(new Set([tile.common, tile.uncommon, tile.rare]).size).toBe(3);
        });
        OVERLAID.forEach(cell => expect(pictureOf(cell).overlay).toMatch(/^<svg/));
        ['path', 'masonry', 'wall', 'mosaic', 'bed', 'table', 'shelf', 'bench', 'crate', 'chest', 'fence']
            .forEach(cell => expect(TILE_RECIPES.some(one => one.materials.some(choice => choice.cell === cell))).toBe(true));
    });

    it('can be walked on as their cell says: floors, roads, doors and gates yes, walls and furniture no', () => {
        const walk = (id: string, variant: string) => CELL_TYPES[pick(id, variant).cell].walkable;
        expect(walk('floor', 'plank')).toBe(true);
        expect(walk('road', 'cobblestone')).toBe(true);
        expect(walk('door', 'iron')).toBe(true);
        expect(walk('gate', 'iron')).toBe(true);
        expect(walk('fence_gate', 'wood')).toBe(true);
        expect(walk('wall', 'timber')).toBe(false);
        expect(walk('fence', 'wood')).toBe(false);
        expect(walk('chest', 'wood')).toBe(false);
    });
});

describe('where the materials come from', () => {
    const base = storeItems(founded(), timber.id, 1);
    const wren = carrying([['Timber', 1]], 'wren');
    const ash = carrying([['Timber', 3]], 'ash');
    const source = { base, members: [wren, ash], items: ALL_ITEMS };
    const plank = pick('floor', 'plank');

    it('counts the base\'s store and every pack together', () => {
        expect(materialOnHand('Timber', source)).toBe(5);
        expect(materialShortfall(plank, source)).toEqual([]);
        expect(materialShortfall(pick('floor', 'flagstone'), source)).toEqual(['2 more Stone']);
    });

    it('takes from the store first, then from packs in marching order', () => {
        const taken = takeMaterials(plank, source);
        expect(goodsOf(taken.base).items).toEqual({});
        expect(taken.changed.map(one => one.id)).toEqual(['wren']);
        expect(taken.changed[0].inventory.items).toEqual([]);
    });

    it('never touches what is in a hand', () => {
        const holding = makeCharacter({ id: 'holding', equipment: { mainHand: timber.id } });
        expect(materialOnHand('Timber', { base: founded(), members: [holding], items: ALL_ITEMS })).toBe(0);
    });
});

describe('work', () => {
    it('takes the recipe\'s work, an action at a time, and uses the materials only when it is done', () => {
        const wren = carrying([['Timber', 2]]);
        let base = founded();
        for (let i = 1; i < WORK.short; i++) {
            const step = buildStep({ base, depth: 0, position: SPOT, recipe: recipe('floor'), choice: pick('floor', 'plank'), members: [wren], items: ALL_ITEMS });
            if (step.status !== 'working') throw new Error(step.status);
            expect(step.progress).toBe(i);
            expect(storedTile(layerOf(step.base, 0)!, SPOT)).toEqual({ state: 'cleared', plan: { recipe: 'floor', variant: 'plank' }, progress: i });
            base = step.base;
        }
        const last = buildStep({ base, depth: 0, position: SPOT, recipe: recipe('floor'), choice: pick('floor', 'plank'), members: [wren], items: ALL_ITEMS });
        if (last.status !== 'built') throw new Error(last.status);
        expect(storedTile(layerOf(last.base, 0)!, SPOT)).toEqual({ state: 'built', built: 'planks', variant: 'plank', recipe: 'floor' });
        expect(last.changed[0].inventory.items).toEqual([]);
    });

    it('keeps its progress when the party walks away, and starts again for something else', () => {
        const first = buildStep({ base: founded(), depth: 0, position: SPOT, recipe: recipe('wall'), choice: pick('wall', 'timber'), members: [carrying([['Timber', 3]])], items: ALL_ITEMS });
        if (first.status !== 'working') throw new Error(first.status);
        const again = workOut({ base: first.base, recipeId: 'wall', variant: 'timber', members: [carrying([['Timber', 3]])] });
        expect(again.steps).toBe(WORK.medium - 1);
        const other = buildStep({ base: first.base, depth: 0, position: SPOT, recipe: recipe('floor'), choice: pick('floor', 'dirt'), members: [makeCharacter()], items: ALL_ITEMS });
        expect(other.status === 'working' && other.progress).toBe(1);
    });

    it('goes faster with the material\'s skill, with no roll, set by the best of the party', () => {
        const plain = carrying([['Timber', 3]], 'plain');
        const carpenter = carrying([], 'carpenter', { crafting: { level: SKILL_LEVELS_PER_WORK, bonus: 0, experience: 0 } });
        const timberWall = pick('wall', 'timber');
        expect(buildWorkPerAction(plain, timberWall)).toBe(WORK_PER_ACTION);
        expect(buildWorkPerAction(carpenter, timberWall)).toBe(WORK_PER_ACTION + 1);
        expect(bestBuilder([plain, carpenter], timberWall)?.id).toBe('carpenter');
        expect(bestBuilder([plain, carpenter], pick('wall', 'iron_banded'))?.id).toBe('plain');
        const slow = workOut({ base: founded(), recipeId: 'wall', variant: 'timber', members: [plain] }).steps;
        const fast = workOut({ base: founded(), recipeId: 'wall', variant: 'timber', members: [plain, carpenter] }).steps;
        expect(fast).toBeLessThan(slow);
        expect(buildStep.length).toBe(1);
    });

    it('refuses to start without the materials, and says what is missing', () => {
        const step = buildStep({ base: founded(), depth: 0, position: SPOT, recipe: recipe('floor'), choice: pick('floor', 'flagstone'), members: [makeCharacter()], items: ALL_ITEMS });
        expect(step.status === 'refused' && step.reason).toMatch(/2 more Stone/);
    });
});

describe('where a tile can go', () => {
    const base = founded();

    it('only on cleared ground with nothing on it', () => {
        expect(buildRefusal({ base, depth: 0, position: { x: 16, y: 5 } })).toMatch(/cleared ground/);
        expect(buildRefusal({ base, depth: 0, position: { x: 40, y: 40 } })).toMatch(/cleared ground/);
        expect(buildRefusal({ base, depth: 0, position: startingLayout().campfire })).toMatch(/camp/);
        expect(buildRefusal({ base, depth: 0, position: SPOT, occupied: new Set(['3,3']) })).toMatch(/standing/);
        const floored = setTile(base, 0, SPOT, { state: 'built', built: 'planks', variant: 'plank', recipe: 'floor' });
        expect(buildRefusal({ base: floored, depth: 0, position: SPOT, choice: pick('table', 'wood') })).toMatch(/built there already/);
        expect(buildRefusal({ base, depth: 0, position: SPOT })).toBeNull();
    });

    it('on a foundation, where the tile needs one, and over it', () => {
        const stoneWall = pick('wall', 'stone');
        expect(buildRefusal({ base, depth: 0, position: SPOT, choice: stoneWall })).toMatch(/has to stand on gravel, paving or cobblestones/);
        const flagged = workOut({ base, recipeId: 'floor', variant: 'flagstone', members: [carrying([['Stone', 2]])] });
        if (flagged.step.status !== 'built') throw new Error(flagged.step.status);
        expect(buildRefusal({ base: flagged.step.base, depth: 0, position: SPOT, choice: stoneWall })).toBeNull();
        expect(buildRefusal({ base: flagged.step.base, depth: 0, position: SPOT, choice: pick('wall', 'timber') })).toMatch(/built there already/);

        const walled = workOut({ base: flagged.step.base, recipeId: 'wall', variant: 'stone', members: [carrying([['Stone', 4]])] });
        if (walled.step.status !== 'built') throw new Error(walled.step.status);
        expect(storedTile(layerOf(walled.step.base, 0)!, SPOT)).toEqual({
            state: 'built', built: 'masonry', variant: 'stone', recipe: 'wall',
            under: { built: 'path', variant: 'flagstone', recipe: 'floor' }
        });
        const grid = buildMapGrid(buildBaseMap(walled.step.base).instance,
            new Map(buildBaseMap(walled.step.base).rooms.map(room => [room.id, room])));
        expect(grid.cellAt(SPOT)).toMatchObject({ type: 'masonry', walkable: false, properties: { under: 'path' } });
    });
});

describe('taking a tile down', () => {
    it('gives back half of what it used, rounded down, into the store, and its floor back', () => {
        const flagged = workOut({ base: founded(), recipeId: 'floor', variant: 'flagstone', members: [carrying([['Stone', 2]])] });
        if (flagged.step.status !== 'built') throw new Error('floor');
        const walled = workOut({ base: flagged.step.base, recipeId: 'wall', variant: 'brick', members: [carrying([['Clay', 3], ['Coal', 1]])] });
        if (walled.step.status !== 'built') throw new Error('wall');

        const down = takeDownTile({ base: walled.step.base, depth: 0, position: SPOT, items: ALL_ITEMS });
        if (!down.ok) throw new Error(down.reason);
        expect(REFUND_SHARE).toBe(0.5);
        expect(down.refunded).toEqual([{ item: 'Clay', count: 1 }]);
        expect(goodsOf(down.base).items).toEqual({ [named('Clay').id]: 1 });
        expect(storedTile(layerOf(down.base, 0)!, SPOT)).toEqual({ state: 'built', built: 'path', variant: 'flagstone', recipe: 'floor' });

        const bare = takeDownTile({ base: down.base, depth: 0, position: SPOT, items: ALL_ITEMS });
        if (!bare.ok) throw new Error(bare.reason);
        expect(storedTile(layerOf(bare.base, 0)!, SPOT)).toEqual({ state: 'cleared' });
        expect(goodsOf(bare.base).items[stone.id]).toBe(1);
    });

    it('gives decor back in full', () => {
        const banner: TileRecipe = {
            id: 'banner', name: 'Banner', category: 'decoration', work: 'short', decor: true,
            materials: [{ id: 'wool', name: 'Banner', cell: 'sign', consumes: [{ item: 'Wool', count: 3 }], skill: 'crafting' }]
        };
        expect(refundFor(banner, banner.materials[0])).toEqual([{ item: 'Wool', count: 3 }]);
        expect(refundFor(recipe('wall'), pick('wall', 'timber'))).toEqual([{ item: 'Timber', count: 1 }]);
    });

    it('leaves the camp alone, and says so for ground with nothing built on it', () => {
        expect(takeDownTile({ base: founded(), depth: 0, position: startingLayout().chest, items: ALL_ITEMS }).ok).toBe(false);
        expect(takeDownTile({ base: founded(), depth: 0, position: SPOT, items: ALL_ITEMS }).ok).toBe(false);
    });
});

describe('storage tiles', () => {
    it('count toward the base\'s capacity once built: chest, stockpile, lumber rack, ore bin and granary', () => {
        let base = founded();
        const stock: Array<[string, number]> = [['Timber', 40], ['Stone', 20], ['Nails / Rivets', 2]];
        const spots: Array<[string, Position]> = [
            ['chest', { x: 2, y: 2 }], ['stockpile', { x: 4, y: 2 }], ['lumber_rack', { x: 6, y: 2 }],
            ['ore_bin', { x: 2, y: 4 }], ['granary', { x: 4, y: 4 }]
        ];
        let builder = carrying(stock);
        spots.forEach(([id, at]) => {
            const done = workOut({ base, recipeId: id, variant: 'wood', members: [builder], at });
            if (done.step.status !== 'built') throw new Error(`${id} was not built`);
            base = done.step.base;
            builder = done.step.changed.find(one => one.id === builder.id) ?? builder;
        });
        expect(storesOf(base).map(one => one.id).sort()).toEqual(['chest', 'chest', 'granary', 'lumber_rack', 'ore_bin', 'stockpile'].sort());
        expect(capacityOf(base, ALL_ITEMS).capacity).toBe(40 + 40 + 100 + 200 + 200 + 200);
    });
});

describe('The build log', () => {
    it('names a choice with its article: a stone wall, an iron door, some pennants (the 2026-11-13 playtest read "a pennants")', () => {
        expect(aChoice('Stone wall')).toBe('a stone wall');
        expect(aChoice('Iron door')).toBe('an iron door');
        expect(aChoice('Pennants')).toBe('some pennants');
        expect(aChoice('Timber stairs')).toBe('some timber stairs');
        expect(aChoice('Kegs')).toBe('some kegs');
        expect(aChoice('Midwinter lights')).toBe('some midwinter lights');
        expect(aChoice('Glassworks')).toBe('a glassworks');
    });
});

describe('The cheapest wall', () => {
    /* A new base has no iron, and a timber wall wanted a sawmill that took an ingot (the Phase 1 playtest). */
    it('takes no iron anywhere on the way: a workbench, a plain sawmill, and a timber wall', () => {
        const iron = /Iron ingots|Nails/;
        const wall = materialChoice(tileRecipe('wall')!, 'timber')!;
        expect(wall.station).toBe('sawmill');
        [materialChoice(tileRecipe('workbench')!, 'plain')!, materialChoice(tileRecipe('sawmill')!, 'plain')!, wall]
            .forEach(choice => expect(choice.consumes.some(one => iron.test(one.item))).toBe(false));
    });
});
