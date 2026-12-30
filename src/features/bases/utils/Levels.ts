/**
 * Building on ground that rises and falls (`data/BaseRelief.ts`).
 *
 * ## A house is level
 *
 * Walls, doors and floors that touch are one building, and one building stands on one level: that of
 * its first tile. So whoever builds the next one beside it digs the ground down or fills it up to that
 * level as part of the job, at no cost, as anybody does who builds on a slope, as long as it is no more
 * than `LEVEL_MOST`. The build card says so before it is done (`groundLine`), and further off than that
 * the tile is refused with the reason. Leveled ground stays so when the wall is gone again.
 *
 * A thing wider than a tile stands on one level too. Everything else stands on the ground as it is.
 *
 * ## Stairs
 *
 * The *Stairs* recipe goes on the lower side of a ledge and climbs it. Which way they lead, and how
 * high, is not asked: they turn to what there is to climb (`game-map/utils/Relief.wayOfStairs`).
 * Where there is nothing to climb, or no room to step onto them, they are refused.
 *
 * Pure.
 */

import { CELL_TYPES, CellType, Position, RoomCell } from '../../room-editor/types/Room';
import { FOUR_WAYS, HighGround, LEVEL_METERS, metersOf, STAIRS_MOST, WALK_UP, wayOfStairs } from '../../game-map/utils/Relief';
import { baseLevelAt, generatedTileAt } from '../data/BaseMap';
import { TileCategory, TileRecipe, tileRecipe } from '../data/TileRecipes';
import { tileKind } from '../data/TileKinds';
import { Base } from '../types/Base';
import { campCellAt, EIGHT_WAYS, isCleared, layerOf, setLevel, storedTile } from './BaseTiles';

/** The most levels that ground is dug down or filled up under a building: a meter and a half. */
export const LEVEL_MOST = 3;

/** What stands level with what it touches: the parts of a building. */
const LEVELS: TileCategory[] = ['walls', 'doors', 'floors'];
export const isPartOfBuilding = (recipe: TileRecipe | undefined): boolean => !!recipe && LEVELS.includes(recipe.category);

/** The level the parts of a building beside this tile stand on, each once. */
const levelsBeside = (base: Base, depth: number, position: Position): number[] => {
    const layer = layerOf(base, depth);
    if (!layer) return [];
    return [...new Set(EIGHT_WAYS.flatMap(way => {
        const at = { x: position.x + way.x, y: position.y + way.y };
        const stored = storedTile(layer, at);
        const part = isPartOfBuilding(tileRecipe(stored?.recipe ?? '')) || isPartOfBuilding(tileRecipe(stored?.under?.recipe ?? ''));
        return stored?.built && part ? [baseLevelAt(base, depth, at)] : [];
    }))];
};

/** The level a tile has to have for this to be built on it: its own, or that of the building it joins. */
export const wantedLevel = (base: Base, depth: number, position: Position, recipe: TileRecipe | undefined): number => {
    const own = baseLevelAt(base, depth, position);
    if (!base.relief || depth !== 0 || !isPartOfBuilding(recipe)) return own;
    const beside = levelsBeside(base, depth, position);
    return beside.length === 0 || beside.includes(own) ? own : beside.reduce((best, one) => (Math.abs(one - own) < Math.abs(best - own) ? one : best));
};

/** What a base's ground is to somebody who walks on it. */
export const baseGround = (base: Base, depth: number): HighGround => ({
    levelAt: at => baseLevelAt(base, depth, at),
    cellAt: (at): RoomCell | null => {
        const layer = layerOf(base, depth);
        if (!layer) return null;
        const wild = generatedTileAt(base, depth, at);
        const type = !isCleared(layer, at) ? wild.cell
            : (storedTile(layer, at)?.built as CellType | undefined) ?? campCellAt(depth, at) ?? wild.ground;
        return { type: !isCleared(layer, at) && !tileKind(wild.kind)?.open ? 'void' : type, walkable: CELL_TYPES[type]?.walkable === true };
    }
});

/** Why the ground is not fit for this, or `null` if it is, or is made so. */
export const levelRefusal = (base: Base, depth: number, position: Position, recipe: TileRecipe | undefined): string | null => {
    if (recipe?.ground === 'rise') {
        const ground = baseGround(base, depth);
        if (wayOfStairs(ground, position) >= 0) return null;
        const own = ground.levelAt(position);
        const rises = FOUR_WAYS.map(way => ({ x: position.x + way.x, y: position.y + way.y })).filter(at => ground.levelAt(at) - own > WALK_UP);
        if (rises.length === 0) return 'There is nothing to climb here. Stairs go at the foot of a ledge, on the lower ground.';
        if (rises.every(at => ground.levelAt(at) - own > STAIRS_MOST)) return `That is more than the ${STAIRS_MOST * LEVEL_METERS} meters one flight climbs.`;
        return 'Stairs need clear ground on top of the ledge and before their foot, straight across from it.';
    }
    if (!base.relief || depth !== 0) return null;
    const off = wantedLevel(base, depth, position, recipe) - baseLevelAt(base, depth, position);
    if (Math.abs(off) <= LEVEL_MOST) return null;
    return `The ground here lies ${metersOf(off)} ${off > 0 ? 'below' : 'above'} what stands beside it. A building stands on one level: keep a tile away, or build stairs.`;
};

/** What happens to the ground when this is built, in a line for the card, or `null` if it stays as it is. */
export const groundLine = (base: Base, depth: number, position: Position, recipe: TileRecipe | undefined): string | null => {
    const off = wantedLevel(base, depth, position, recipe) - baseLevelAt(base, depth, position);
    if (off === 0 || Math.abs(off) > LEVEL_MOST) return null;
    return `The ground is ${off > 0 ? 'filled up' : 'dug down'} ${metersOf(off)}, level with what stands beside it.`;
};

/** The base with the ground under a finished tile made level: with the building it joins, or with the first tile of a wide thing. */
export const leveled = (base: Base, depth: number, tiles: Position[], recipe: TileRecipe): Base => {
    if (!base.relief || depth !== 0 || (tiles.length < 2 && !isPartOfBuilding(recipe))) return base;
    const level = wantedLevel(base, depth, tiles[0], recipe);
    return tiles.reduce((after, at) => (baseLevelAt(after, depth, at) === level ? after : setLevel(after, depth, at, level)), base);
};
