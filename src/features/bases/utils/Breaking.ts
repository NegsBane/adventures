/**
 * Broken tiles and repair — the plan's *Broken tiles*.
 *
 * ## Only raiders break a tile
 *
 * Nothing wears out from use or age. A tile is broken by blows from raiders (`strikeTile`),
 * called from the raid's fight and nowhere else, so a raid is the only way a tile breaks.
 *
 * ## What breaks, and how long it takes
 *
 * Anything that stands on the ground and was built: walls, doors, gates, fences, furniture,
 * stations, production. Never a floor or a road, and never a way between layers. Each blow is
 * one; a tile takes `BLOWS_BY_TIER` of its sturdiest material's tier (`data/Materials.ts`), so a
 * timber wall goes in three and an iron gate in six. A tile that covers two cells breaks whole.
 *
 * Raiders strike what stands in their way to the base's core (`RaiderObjectives.ts`): walls,
 * doors, gates and fences first, since those are what is in the way. At the core they break
 * whatever stands beside them.
 *
 * ## A broken tile does nothing
 *
 * It keeps its kind and its place (`BaseTile.state` is `broken`) and does nothing until it is
 * repaired: no station, no production, no storage, and no wall. A broken wall, door, gate or
 * fence is drawn as rubble and can be walked through (`data/BaseMap.ts`); a building with one
 * in its walls is open (`Buildings.ts`).
 *
 * ## Repair
 *
 * A quarter of its materials (rounded up) and a quarter of its work (`REPAIR_SHARE`). The party
 * repairs a broken tile by working it (`repairStep`), and Builders repair broken tiles before
 * anything else (`CatchUp.startedBuilds`).
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { Base, BaseTile } from '../types/Base';
import { MaterialChoice, TileCategory, TileRecipe, materialChoice, tileRecipe } from '../data/TileRecipes';
import { materialTier } from '../data/Materials';
import { BASE_CHUNK_SIZE, layerOf, layersOf, parseKey, setTile, storedTile, tileKey } from './BaseTiles';
import { WORK, putWork, workedBy } from './Work';
import { isWayBetween } from './Layers';
import { MaterialSource, bestBuilder, buildWorkPerAction, materialShortfall, takeMaterials } from './Construction';
import { Character } from '../../character-builder/types/Character';

/** Blows to break a tile, by its sturdiest material's tier. Placeholders for balancing. */
export const BLOWS_BY_TIER: Record<number, number> = { 1: 3, 2: 4, 3: 6, 4: 8, 5: 10 };

/** The share of a tile's materials and work a repair takes. */
export const REPAIR_SHARE = 0.25;

/** What stands in the way: these break first, and broken, they let raiders through. */
export const BARRIERS: TileCategory[] = ['walls', 'doors', 'fences'];

/** What lies on the ground rather than standing on it, and never breaks. */
const GROUND: TileCategory[] = ['floors', 'roads'];

export interface Breakable {
    recipe: TileRecipe;
    choice: MaterialChoice;
    tile: BaseTile;
    /** Every cell it covers: two for a sawmill or a forge. */
    cells: Position[];
    barrier: boolean;
    /** Blows it takes in all, and blows still to go. */
    toughness: number;
    left: number;
}

/** Blows a tile of this material takes: its sturdiest material's tier. */
export const toughnessOf = (choice: MaterialChoice): number => {
    const tier = choice.consumes.reduce((most, one) => Math.max(most, materialTier(one.item)), 1);
    return BLOWS_BY_TIER[Math.min(5, Math.max(1, tier))];
};

/** Whether a recipe is a wall, a door, a gate or a fence. */
export const isBarrier = (recipe: TileRecipe | undefined): boolean => !!recipe && BARRIERS.includes(recipe.category);

/** Every cell a tile covers: those sharing its anchor, or just itself. */
export const tileCellsAt = (base: Base, depth: number, position: Position): Position[] => {
    const layer = layerOf(base, depth);
    const tile = layer ? storedTile(layer, position) : undefined;
    if (!layer || !tile?.anchor) return [position];
    const anchor = tile.anchor;
    const cells: Position[] = [];
    Object.entries(layer.chunks).forEach(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        Object.entries(chunk.tiles ?? {}).forEach(([at, one]) => {
            if (one.anchor !== anchor) return;
            const local = parseKey(at);
            cells.push({ x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y });
        });
    });
    return cells.length > 0 ? cells : [position];
};

/** A built tile raiders can break here, and how far along it is; `null` if there is none. */
export const breakableAt = (base: Base, depth: number, position: Position): Breakable | null => {
    const layer = layerOf(base, depth);
    const tile = layer ? storedTile(layer, position) : undefined;
    if (!tile || tile.state !== 'built' || !tile.recipe || !tile.variant || isWayBetween(tile)) return null;
    const recipe = tileRecipe(tile.recipe);
    const choice = recipe ? materialChoice(recipe, tile.variant) : undefined;
    if (!recipe || !choice || GROUND.includes(recipe.category)) return null;
    const toughness = toughnessOf(choice);
    return {
        recipe, choice, tile, cells: tileCellsAt(base, depth, position),
        barrier: isBarrier(recipe), toughness, left: Math.max(1, toughness - (tile.damage ?? 0))
    };
};

/**
 * A raider's blow on a tile: one more toward breaking it, and broken at its toughness — every
 * cell it covers. The one way a tile breaks. Unchanged if nothing breakable is there.
 */
export const strikeTile = (base: Base, depth: number, position: Position): { base: Base; broke: boolean; name: string } | null => {
    const target = breakableAt(base, depth, position);
    if (!target) return null;
    const damage = (target.tile.damage ?? 0) + 1;
    if (damage < target.toughness) {
        return { base: setTile(base, depth, position, { ...target.tile, damage }), broke: false, name: target.choice.name };
    }
    let out = base;
    target.cells.forEach(at => {
        const tile = storedTile(layerOf(out, depth)!, at);
        if (!tile) return;
        const { damage: _was, progress: _progress, ...rest } = tile;
        void _was; void _progress;
        out = setTile(out, depth, at, { ...rest, state: 'broken' });
    });
    return { base: out, broke: true, name: target.choice.name };
};

export interface BrokenTile {
    depth: number;
    /** Its first cell: the anchor of a tile that covers two. */
    position: Position;
    recipe: TileRecipe;
    choice: MaterialChoice;
    progress: number;
}

/** A broken tile here, if there is one. */
export const brokenAt = (base: Base, depth: number, position: Position): BrokenTile | null => {
    const layer = layerOf(base, depth);
    const tile = layer ? storedTile(layer, position) : undefined;
    if (tile?.state !== 'broken' || !tile.recipe || !tile.variant) return null;
    const recipe = tileRecipe(tile.recipe);
    const choice = recipe ? materialChoice(recipe, tile.variant) : undefined;
    if (!recipe || !choice) return null;
    return { depth, position: tile.anchor ? parseKey(tile.anchor) : position, recipe, choice, progress: tile.progress ?? 0 };
};

/** Every broken tile at a base, each once, top layer first. */
export const brokenTiles = (base: Base): BrokenTile[] => {
    const seen = new Set<string>();
    return layersOf(base).flatMap(layer => Object.entries(layer.chunks).flatMap(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        return Object.entries(chunk.tiles ?? {}).flatMap(([at, tile]) => {
            if (tile.state !== 'broken') return [];
            const local = parseKey(at);
            const one = brokenAt(base, layer.depth, { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y });
            const id = one ? `${layer.depth}:${tileKey(one.position)}` : '';
            if (!one || seen.has(id)) return [];
            seen.add(id);
            return [one];
        });
    }));
};

/** What a repair uses up: a quarter of each material, rounded up. */
export const repairChoice = (choice: MaterialChoice): MaterialChoice => ({
    ...choice,
    name: choice.name,
    consumes: choice.consumes.map(one => ({ item: one.item, count: Math.max(1, Math.ceil(one.count * REPAIR_SHARE)) }))
});

/** The work a repair takes: a quarter of the tile's. */
export const repairWork = (recipe: TileRecipe): number => Math.max(1, Math.ceil(WORK[recipe.work] * REPAIR_SHARE));

/** The tile whole again, every cell it covers. Checks nothing and takes nothing: the caller has. */
export const repairTile = (base: Base, depth: number, position: Position): Base => {
    let out = base;
    tileCellsAt(base, depth, position).forEach(at => {
        const tile = storedTile(layerOf(out, depth)!, at);
        if (tile?.state !== 'broken') return;
        const { damage: _was, progress: _progress, ...rest } = tile;
        void _was; void _progress;
        out = setTile(out, depth, at, { ...rest, state: 'built' });
    });
    return out;
};

export type RepairStep =
    | { status: 'refused'; reason: string }
    | { status: 'working'; base: Base; builder: Character; progress: number; needed: number }
    | { status: 'repaired'; base: Base; builder: Character; changed: Character[]; entry: string };

/** One action of the party's work on a broken tile, and the repair if that finishes it. */
export const repairStep = (options: MaterialSource & { depth: number; position: Position; seen?: string }): RepairStep => {
    const broken = brokenAt(options.base, options.depth, options.position);
    if (!broken) return { status: 'refused', reason: 'There is nothing broken here.' };
    const cost = repairChoice(broken.choice);
    const short = materialShortfall(cost, options);
    if (short.length > 0) return { status: 'refused', reason: `Mending the ${broken.choice.name.toLowerCase()} needs ${short.join(', ')}.` };
    const builder = bestBuilder(options.members, broken.choice);
    if (!builder) return { status: 'refused', reason: 'Nobody is standing to do the work.' };

    const needed = repairWork(broken.recipe);
    const job = putWork(broken.progress, buildWorkPerAction(builder, broken.choice, options.base), needed);
    const anchor = broken.position;
    const tile = storedTile(layerOf(options.base, options.depth)!, anchor)!;
    if (!job.done) {
        return { status: 'working', base: setTile(options.base, options.depth, anchor, { ...tile, progress: job.progress }), builder, progress: job.progress, needed };
    }
    const taken = takeMaterials(cost, options);
    const by = workedBy(builder.name, options.seen);
    return {
        status: 'repaired',
        base: repairTile(taken.base, options.depth, anchor),
        builder,
        changed: taken.changed,
        entry: `${by.name} mends the ${broken.choice.name.toLowerCase()}${by.advice}.`
    };
};
