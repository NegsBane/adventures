/**
 * Ghosts, the build queue and templates — the plan's *Blueprints and templates*.
 *
 * ## Ghosts
 *
 * A ghost is a tile planned and not yet worked: `BaseTile.plan` with no progress. Placing one
 * asks only that the ground will take it (`Construction.buildRefusal`): cleared, free, not the
 * camp, on the floor it needs. It asks nothing of the materials or the station, because a ghost
 * is a promise: Builders fill it once the store has what it needs (`CatchUp.ts`), and the party
 * can work one itself like any tile it has started.
 *
 * ## The queue
 *
 * The order the Builders work planned tiles in, ghosts and tiles started alike (`Base.queue`).
 * New plans go to the back; the player can move one up or down, or cancel it. A tile planned
 * and not in the queue — one the party started building by hand — comes after those that are.
 *
 * ## Templates
 *
 * A finished building can be saved as a template (`BaseBlueprint`): every built tile inside it
 * and round its edge — walls, doors, floors, furniture, stations — from its corner, with the floor
 * each stands on. Templates belong to the party, and are stamped down at any base as ghosts. A
 * tile that needs a floor the ground has not got is planned as the floor first, with the tile to
 * follow on top of it (`plan.next`); a tile already built as the template has it is left alone;
 * a tile that cannot go is skipped, and said.
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { Base, BaseBlueprint, BlueprintTile } from '../types/Base';
import { MaterialChoice, TileRecipe, isLaid, materialChoice, tileRecipe } from '../data/TileRecipes';
import { layerOf, parseKey, setTile, storedTile, tileKey } from './BaseTiles';
import { Building } from './Buildings';
import { buildRefusal } from './Construction';
import { planKey, startedBuilds } from './CatchUp';

/** Why a ghost cannot be planned here, or `null` if it can. */
export const planRefusal = (options: {
    base: Base;
    depth: number;
    position: Position;
    recipe: TileRecipe;
    choice: MaterialChoice;
    occupied?: Set<string>;
}): string | null => {
    const layer = layerOf(options.base, options.depth);
    const planned = layer ? storedTile(layer, options.position)?.plan : undefined;
    if (planned) {
        const recipe = tileRecipe(planned.recipe);
        const name = recipe ? materialChoice(recipe, planned.variant)?.name : undefined;
        return `A ${(name ?? 'tile').toLowerCase()} is planned there already. Cancel it first: with X where it lies, or in the build queue.`;
    }
    return buildRefusal(options);
};

/** Plan a ghost: no work in it yet, at the back of the queue. Check `planRefusal` first. */
export const planTile = (options: {
    base: Base;
    depth: number;
    position: Position;
    recipe: TileRecipe;
    choice: MaterialChoice;
    /** What is to go on top of it once it is built. */
    next?: { recipe: string; variant: string };
}): Base => {
    const { depth, position, recipe, choice, next } = options;
    const layer = layerOf(options.base, depth)!;
    const stored = storedTile(layer, position);
    const base = setTile(options.base, depth, position, {
        ...(stored ?? {}),
        state: stored?.state ?? 'cleared',
        plan: { recipe: recipe.id, variant: choice.id, ...(next ? { next } : {}) },
        progress: 0
    });
    const key = planKey(depth, position);
    const queue = (base.queue ?? []).filter(one => one !== key);
    return { ...base, queue: [...queue, key], updatedAt: new Date() };
};

/** Cancel a planned tile, ghost or started: the plan and any work in it go. */
export const cancelPlan = (base: Base, depth: number, position: Position): Base => {
    const layer = layerOf(base, depth);
    const stored = layer ? storedTile(layer, position) : undefined;
    if (!stored?.plan) return base;
    const rest = { ...stored };
    delete rest.plan;
    delete rest.progress;
    const key = planKey(depth, position);
    return { ...setTile(base, depth, position, rest), queue: (base.queue ?? []).filter(one => one !== key), updatedAt: new Date() };
};

/** Move a planned tile one place up (-1) or down (1) the queue. */
export const moveInQueue = (base: Base, key: string, by: -1 | 1): Base => {
    const order = startedBuilds(base).map(one => planKey(one.depth, one.position));
    const at = order.indexOf(key);
    const to = at + by;
    if (at < 0 || to < 0 || to >= order.length) return base;
    [order[at], order[to]] = [order[to], order[at]];
    return { ...base, queue: order, updatedAt: new Date() };
};

/**
 * A template of a finished building: every built tile inside it, and round it — its walls and
 * doors, corners included — from the corner of the box they fill. The charter's own camp is not
 * built, so is not in it. A tile of a station wider than one is kept once, where it was placed.
 */
export const blueprintFrom = (options: { base: Base; depth?: number; building: Building; name: string; id: string }): BaseBlueprint => {
    const { base, building, name, id } = options;
    const depth = options.depth ?? 0;
    const layer = layerOf(base, depth)!;
    const inside = new Set(building.interior.map(tileKey));
    const xs = building.interior.map(one => one.x);
    const ys = building.interior.map(one => one.y);
    const minX = Math.min(...xs) - 1;
    const minY = Math.min(...ys) - 1;
    const maxX = Math.max(...xs) + 1;
    const maxY = Math.max(...ys) + 1;
    const nearInside = (at: Position) =>
        [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => inside.has(tileKey({ x: at.x + dx, y: at.y + dy }))));

    const tiles: BlueprintTile[] = [];
    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            const at = { x, y };
            if (!nearInside(at)) continue;
            const tile = storedTile(layer, at);
            if (tile?.state !== 'built' || !tile.recipe || !tile.variant) continue;
            if (tile.anchor && tile.anchor !== tileKey(at)) continue;
            tiles.push({
                dx: x - minX,
                dy: y - minY,
                recipe: tile.recipe,
                variant: tile.variant,
                ...(tile.under?.recipe && tile.under.variant
                    ? { under: { recipe: tile.under.recipe, variant: tile.under.variant } }
                    : {})
            });
        }
    }
    return { id, name, width: maxX - minX + 1, height: maxY - minY + 1, tiles };
};

/** Everything a template takes to build, by material, floors under it included. */
export const blueprintMaterials = (blueprint: BaseBlueprint): Array<{ item: string; count: number }> => {
    const totals = new Map<string, number>();
    const add = (recipeId: string, variant: string) => {
        const recipe = tileRecipe(recipeId);
        const choice = recipe ? materialChoice(recipe, variant) : undefined;
        choice?.consumes.forEach(one => totals.set(one.item, (totals.get(one.item) ?? 0) + one.count));
    };
    blueprint.tiles.forEach(one => {
        if (one.under) add(one.under.recipe, one.under.variant);
        add(one.recipe, one.variant);
    });
    return [...totals].map(([item, count]) => ({ item, count })).sort((a, b) => b.count - a.count);
};

export interface Stamped {
    base: Base;
    /** Ghosts planned. */
    placed: number;
    /** Tiles already built as the template has them. */
    already: number;
    /** Tiles that could not go, each with why. */
    skipped: string[];
}

/**
 * Stamp a template down as ghosts with its corner at `origin`, in the template's order, top row
 * to bottom, each to the back of the queue.
 */
export const stampBlueprint = (options: {
    base: Base;
    depth: number;
    origin: Position;
    blueprint: BaseBlueprint;
    occupied?: Set<string>;
}): Stamped => {
    const { depth, origin, blueprint, occupied } = options;
    let base = options.base;
    let placed = 0;
    let already = 0;
    const skipped: string[] = [];
    const ordered = [...blueprint.tiles].sort((a, b) => a.dy - b.dy || a.dx - b.dx);

    ordered.forEach(one => {
        const position = { x: origin.x + one.dx, y: origin.y + one.dy };
        const recipe = tileRecipe(one.recipe);
        const choice = recipe ? materialChoice(recipe, one.variant) : undefined;
        if (!recipe || !choice) {
            skipped.push(`${tileKey(position)}: a tile this game no longer builds.`);
            return;
        }
        const stored = storedTile(layerOf(base, depth)!, position);
        if (stored?.state === 'built' && stored.recipe === one.recipe && stored.variant === one.variant) {
            already++;
            return;
        }

        const underRecipe = one.under ? tileRecipe(one.under.recipe) : undefined;
        const underChoice = underRecipe && one.under ? materialChoice(underRecipe, one.under.variant) : undefined;
        const floorFirst = underRecipe !== undefined && underChoice !== undefined && stored?.built !== underChoice.cell;
        /* Something else stands there: a floor would go under it, but what the template wants on it could not follow. */
        const taken = floorFirst && stored?.built !== undefined && !isLaid(tileRecipe(stored.recipe ?? ''));
        const why = taken ? 'Something is built there already.' : floorFirst
            ? planRefusal({ base, depth, position, recipe: underRecipe!, choice: underChoice!, occupied })
            : planRefusal({ base, depth, position, recipe, choice, occupied });
        if (why) {
            skipped.push(`${choice.name} at ${tileKey(position)}: ${why}`);
            return;
        }
        base = floorFirst
            ? planTile({ base, depth, position, recipe: underRecipe!, choice: underChoice!, next: { recipe: one.recipe, variant: one.variant } })
            : planTile({ base, depth, position, recipe, choice });
        placed++;
    });

    return { base, placed, already, skipped };
};

/** A queue key's layer and tile. */
export const fromPlanKey = (key: string): { depth: number; position: Position } => {
    const [depth, at] = key.split(':');
    return { depth: Number(depth), position: parseKey(at) };
};
