/**
 * Fitting a map to the space available.
 *
 * Every map view is a window onto something larger than the screen — that was already true
 * of the unbounded overworld (ADR-010), and it is now true of towns and dungeons too, which
 * previously rendered every cell at a fixed size and pushed the page into a scrollbar.
 *
 * Two different problems, so two different fits:
 *
 * - **Unbounded.** There is always more world, so tile size is the thing to fix and the
 *   number of tiles falls out of the container. Bigger window, more world visible.
 * - **Bounded.** A town or dungeon has edges. Showing the whole thing at once is better
 *   when it fits, so the tile size stretches to fill the space; only when it genuinely
 *   cannot fit does the view crop to a window that follows the party.
 *
 * Everything here is pure and takes pixel sizes as arguments, so the arithmetic is testable
 * without a browser.
 */

import { Position } from '../../room-editor/types/Room';

/** Below this a tile is too small to read a symbol in. */
export const TILE_MIN = 14;

/**
 * The size a tile is drawn at in normal play: **64 px**, in every view and in every mode.
 *
 * It was 34, with fights zoomed ×4 to a 64 px ceiling so the camera "pushed in" for combat.
 * Tiles are becoming images, and an image wants one size to be drawn for rather than two —
 * so exploring and fighting are both drawn at the size fights used to be, and there is no
 * zoom. A bigger window shows more tiles, not bigger ones.
 */
export const TILE_MAX = 64;

/**
 * Fewest tiles worth showing across; below this, tiles shrink rather than the map showing
 * less. Set so that any ordinary window reaches the full 64 px — 15 × 9 tiles is a map area
 * of 960 × 576, and only a smaller one than that draws smaller tiles.
 */
export const MIN_COLS = 15;
export const MIN_ROWS = 9;

/** Used before the container has been measured — notably under test, and on first paint. */
export const DEFAULT_TILE = TILE_MAX;
export const DEFAULT_COLS = 35;
export const DEFAULT_ROWS = 21;

export interface ViewportFit {
    /** Pixel size of one tile. */
    tile: number;
    cols: number;
    rows: number;
}

const clamp = (value: number, min: number, max: number): number =>
    Math.max(min, Math.min(max, value));

/** Odd counts put the centre tile exactly in the middle, with no half-tile bias. */
const odd = (value: number): number => {
    const whole = Math.floor(value);
    if (whole < 1) return 1;
    return whole % 2 === 0 ? whole - 1 : whole;
};

const unmeasured = (width: number, height: number): boolean =>
    !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0;

/**
 * Fit for a world with no edges: hold tiles at a readable size and show as many as fit.
 *
 * Tile size is driven by the *minimum* useful tile count rather than by the container
 * alone, so a wide window gets more world rather than enormous tiles.
 *
 * `maxTile` lowers the ceiling, for the zoomed-out view of a fight that wants to see the whole
 * room rather than the party's corner of it (`docs/Combat-Experience.md`, 6c).
 */
export const fitUnbounded = (width: number, height: number, maxTile: number = TILE_MAX): ViewportFit => {
    if (unmeasured(width, height)) {
        return { tile: DEFAULT_TILE, cols: DEFAULT_COLS, rows: DEFAULT_ROWS };
    }

    const tile = clamp(
        Math.floor(Math.min(width / MIN_COLS, height / MIN_ROWS)),
        TILE_MIN,
        clamp(maxTile, TILE_MIN, TILE_MAX)
    );

    return { tile, cols: odd(width / tile), rows: odd(height / tile) };
};

export interface TileWindow {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}

/**
 * A window of `cols` × `rows` tiles with `centre` exactly in the middle — always.
 *
 * This used to be held inside the map: near an edge the window stopped scrolling and the party
 * slid towards the corner of the screen instead, which is where the minimap and the other
 * overlays sit, and characters and monsters disappeared under them. So the window no longer
 * stops at the map. Past the edge is drawn as void — the same as the countryside around a
 * town — and the party is in the middle of the screen wherever it stands, as it is on the
 * overworld. Pair it with `fitUnbounded` for the size, which fills the view rather than
 * shrinking to a small map; a small room sits in the middle with void round it.
 *
 * `cols` and `rows` are odd from `fitUnbounded`, which is what makes *the middle* one cell.
 */
export const windowAround = (centre: Position, cols: number, rows: number): TileWindow => {
    const minX = centre.x - Math.floor(cols / 2);
    const minY = centre.y - Math.floor(rows / 2);
    return { minX, minY, maxX: minX + cols - 1, maxY: minY + rows - 1 };
};
