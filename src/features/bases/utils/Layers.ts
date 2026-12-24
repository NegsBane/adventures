/**
 * Underground layers — the plan's *Layers*: how a base goes down, and how the party moves between
 * its layers.
 *
 * - **A way down** is a stairway or a mine shaft (`TileRecipes.ts`, `digs`), built like any tile on
 *   any layer. Digging it takes a pickaxe that gets better the deeper it goes (`digTier`): a plain
 *   one to the first layer, a steel one to the second, a dwarven drill from there on.
 * - **The layer below** is generated only once a way down to it is finished (`openLayerBelow`):
 *   it is added to the base, underground, with the ground round the foot of the way down
 *   cleared and a way back up on the spot. There is no limit to how deep a base goes.
 * - **Moving** is a click on the way down or the way up from beside it (`stairsAt`): the party
 *   arrives beside its foot on the other layer.
 *
 * Pure.
 */

import { Position, CellType } from '../../room-editor/types/Room';
import { Base, BaseLayer, BaseTile } from '../types/Base';
import { layerOf, layersOf, setTile, storedTile } from './BaseTiles';

/** What a way down is: a stairway, or a mine shaft with a ladder. */
export type WayDown = 'stairs' | 'shaft';

/** The cells for each, going down and coming back up. */
export const WAY_CELLS: Record<WayDown, { down: CellType; up: CellType }> = {
    stairs: { down: 'stairs_down', up: 'stairs_up' },
    shaft: { down: 'hatch_down', up: 'hatch_up' }
};

/** The cells that lead between a base's layers. */
export const DOWN_CELLS: CellType[] = ['stairs_down', 'hatch_down'];
export const UP_CELLS: CellType[] = ['stairs_up', 'hatch_up'];

/** The recipe a way up is recorded as, so the tile is known for what it is. Never built by hand. */
export const WAY_UP_RECIPE = 'way_up';

/** The tier of pickaxe digging down from a layer takes: 1 from the surface, 2 from the first, 3 below. */
export const digTier = (depth: number): number => Math.min(3, depth + 1);

/** The ground cleared round the foot of a way down, on the layer below: one step every way. */
export const LANDING = 1;

/** Ordinal words for a layer: *the first layer down*. */
const ORDINALS = ['surface', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/** A layer's name, for the log: *the surface*, *the second layer down*. */
export const layerName = (depth: number): string =>
    depth === 0 ? 'the surface' : `the ${ORDINALS[depth] ?? `${depth}th`} layer down`;

/**
 * The layer below opened at a finished way down: added if it is new, underground, with its
 * landing cleared and the way back up where the way down comes out.
 */
export const openLayerBelow = (base: Base, depth: number, position: Position, way: WayDown): Base => {
    const below = depth + 1;
    let out: Base = base;
    if (!layerOf(base, below)) {
        const layer: BaseLayer = { depth: below, underground: true, chunks: {} };
        out = { ...base, layers: [...layersOf(base), layer] };
    }
    for (let dy = -LANDING; dy <= LANDING; dy++) {
        for (let dx = -LANDING; dx <= LANDING; dx++) {
            const at = { x: position.x + dx, y: position.y + dy };
            const stored = storedTile(layerOf(out, below)!, at);
            if (stored?.state) continue;
            out = setTile(out, below, at, { state: 'cleared' });
        }
    }
    const up: BaseTile = { state: 'built', built: WAY_CELLS[way].up, recipe: WAY_UP_RECIPE, variant: way };
    return setTile(out, below, position, up);
};

/** A way between layers at a tile, if there is one: which way it goes, and to what depth. */
export const stairsAt = (base: Base, depth: number, position: Position): { goes: 'down' | 'up'; to: number } | null => {
    const layer = layerOf(base, depth);
    const built = layer ? storedTile(layer, position)?.built as CellType | undefined : undefined;
    if (built && DOWN_CELLS.includes(built)) return layerOf(base, depth + 1) ? { goes: 'down', to: depth + 1 } : null;
    if (built && UP_CELLS.includes(built) && depth > 0) return { goes: 'up', to: depth - 1 };
    return null;
};

/** Whether a tile is a way between layers, which nothing takes down. */
export const isWayBetween = (tile: BaseTile | undefined): boolean =>
    !!tile?.built && [...DOWN_CELLS, ...UP_CELLS].includes(tile.built as CellType);
