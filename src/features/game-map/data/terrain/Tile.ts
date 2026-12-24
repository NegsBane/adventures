/**
 * The shape of a tile's pictures: three of the same ground, drawn with rising detail.
 *
 * A floor drawn from one picture is wallpaper, and the eye finds the repeat at once. Three
 * pictures in a fixed proportion break that up without making the ground busy:
 *
 * | Variant    | Share | What it is                                            |
 * |------------|-------|-------------------------------------------------------|
 * | `common`   | ~75%  | The ground itself, as plain as it can be and still be |
 * | `uncommon` | ~20%  | The same, with a little more going on                 |
 * | `rare`     | ~5%   | Something on it worth a glance: a flower, a stone     |
 *
 * The plain one has to be most of the map, because it is what everything else (tokens,
 * markers, the coloured rings) is drawn on top of.
 *
 * ## Drawing one
 *
 * - A 30×30 viewBox, like the avatars and every other picture in the game.
 * - **Full bleed, one base colour for all three.** Each variant starts with the same flat
 *   fill, ideally the colour `CELL_TYPES` already gives that terrain, and draws inside it.
 *   That way any two variants can sit side by side without a seam.
 * - **A thing on the ground uses that ground as its base.** A bench or a grave is something
 *   standing on a floor, not a floor, so its base is what it usually stands on (the floor's
 *   tan, a plot of earth) rather than its own colour. The exception is a thing that comes
 *   in blocks of cells and should read as one object (heavy gear), which uses its own.
 * - Keep detail away from the very edge. A blade of grass cut off at a tile border shows
 *   the grid. The exceptions are patterns meant to join (brick courses, a bench's planks),
 *   which line up across the edge on purpose.
 * - No `id`s, gradients that need ids, or filters: the picture is used as a CSS background
 *   many times over, and an id would be repeated on every cell.
 * - **Draw it in daylight.** Light is the map's job, applied over the picture: ground out of
 *   sight or past the torch is dimmed by a filter on the cell (`.remembered`, `.unlit`), and
 *   the torch's flicker is an overlay above the cells. A tile that darkened or warmed itself
 *   would be lit twice, and would look wrong in a town at noon.
 */

import { CellType } from '../../../room-editor/types/Room';

export interface TileVariants {
    common: string;
    uncommon: string;
    rare: string;
}

/** Which of a cell's four neighbours it joins. */
export interface Sides {
    north: boolean;
    east: boolean;
    south: boolean;
    west: boolean;
}

/**
 * A terrain whose picture depends on its neighbours.
 *
 * Most terrains fill their cell, so a block of them joins whichever way it runs and they need
 * no help. A fence does not: it is posts and rails, and the rails have to run toward the next
 * fence, which can be on any side. So a connected tile is drawn from its sides: `draw` is
 * called once for each of the sixteen combinations it meets, and the results are cached.
 *
 * `joinsTo` is what counts as a neighbour to join besides the terrain itself (a fence runs up
 * to a wall as well as to the next length of fence).
 */
export interface ConnectedTile {
    joinsTo: readonly CellType[];
    draw: (sides: Sides) => TileVariants;
}

export type TerrainTile = TileVariants | ConnectedTile;

export const isConnected = (tile: TerrainTile): tile is ConnectedTile => 'draw' in tile;

/** How often each variant is drawn. Read top to bottom against a roll in [0, 1). */
export const TILE_SHARES: ReadonlyArray<{ variant: keyof TileVariants; share: number }> = [
    { variant: 'common', share: 0.75 },
    { variant: 'uncommon', share: 0.2 },
    { variant: 'rare', share: 0.05 }
];

/** A tile picture: the base colour edge to edge, then whatever is drawn on it. */
export const tileSvg = (base: string, body: string): string =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30" preserveAspectRatio="none">'
    + `<rect width="30" height="30" fill="${base}"/>${body}</svg>`;
