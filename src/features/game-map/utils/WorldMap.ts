/**
 * The map of the whole world, as far as the party knows it (`components/WorldMapDialog`).
 *
 * Every chunk they have seen, painted one tile a pixel, and a view of it that is moved and made larger. The
 * minimap and the map on M show the country around the party and go along with it; this one is for looking
 * where everything lies, and for setting out.
 */

import { Position } from '../../room-editor/types/Room';
import { BIOMES } from '../../world/types/Biome';
import { CHUNK_SIZE, WorldChunk } from '../../world/utils/ChunkGeneration';
import { RIVER_COLOUR, ROAD_COLOUR, toRgb } from './MiniMap';

/** A piece of the world, in tiles. */
export interface Extent { minX: number; minY: number; width: number; height: number }

/** Which tile is in the middle of the picture, and how many screen pixels a tile has. */
export interface MapView { x: number; y: number; scale: number }

export interface Size { width: number; height: number }

/** Dark tiles around what is known. */
const MARGIN = 6;

export const LEAST_SCALE = 0.4;
export const MOST_SCALE = 24;

/** The chunks behind keys like "3,-2"; whatever is no such key is left out. */
export const chunksOf = (keys: Iterable<string>): Array<{ cx: number; cy: number }> => [...keys].flatMap(key => {
    const [cx, cy] = key.split(',').map(Number);
    return Number.isInteger(cx) && Number.isInteger(cy) ? [{ cx, cy }] : [];
});

/** All that is known: the chunks seen and the places on the Travel list, which the party may only have heard of. */
export const extentOf = (chunks: Array<{ cx: number; cy: number }>, places: Position[]): Extent => {
    const xs = [...chunks.flatMap(one => [one.cx * CHUNK_SIZE, one.cx * CHUNK_SIZE + CHUNK_SIZE - 1]), ...places.map(at => at.x)];
    const ys = [...chunks.flatMap(one => [one.cy * CHUNK_SIZE, one.cy * CHUNK_SIZE + CHUNK_SIZE - 1]), ...places.map(at => at.y)];
    if (xs.length === 0) return { minX: -MARGIN, minY: -MARGIN, width: 2 * MARGIN + 1, height: 2 * MARGIN + 1 };
    /* By a loop, and not Math.min(...xs): a long journey has more of them than a call may have arguments. */
    const [minX, maxX] = xs.reduce(([low, high], x) => [Math.min(low, x), Math.max(high, x)], [Infinity, -Infinity]);
    const [minY, maxY] = ys.reduce(([low, high], y) => [Math.min(low, y), Math.max(high, y)], [Infinity, -Infinity]);
    return { minX: minX - MARGIN, minY: minY - MARGIN, width: maxX - minX + 1 + 2 * MARGIN, height: maxY - minY + 1 + 2 * MARGIN };
};

const limited = (scale: number): number => Math.max(LEAST_SCALE, Math.min(MOST_SCALE, scale));

/** The view that shows all of it. */
export const wholeView = (extent: Extent, frame: Size): MapView => ({
    x: extent.minX + extent.width / 2,
    y: extent.minY + extent.height / 2,
    scale: limited(Math.min(frame.width / extent.width, frame.height / extent.height, 16))
});

/** Where a tile's middle is in the frame, in screen pixels. */
export const toScreen = (at: Position, view: MapView, frame: Size): Position => ({
    x: frame.width / 2 + (at.x + 0.5 - view.x) * view.scale,
    y: frame.height / 2 + (at.y + 0.5 - view.y) * view.scale
});

/** Closer or farther, with whatever is under the pointer staying there. */
export const zoomed = (view: MapView, times: number, at: Position, frame: Size): MapView => {
    const scale = limited(view.scale * times);
    const offX = at.x - frame.width / 2;
    const offY = at.y - frame.height / 2;
    return { scale, x: view.x + offX / view.scale - offX / scale, y: view.y + offY / view.scale - offY / scale };
};

/** Moved by so many screen pixels, and never so far that nothing of the world is left to see. */
export const moved = (view: MapView, dx: number, dy: number, extent: Extent): MapView => ({
    ...view,
    x: Math.max(extent.minX, Math.min(extent.minX + extent.width, view.x - dx / view.scale)),
    y: Math.max(extent.minY, Math.min(extent.minY + extent.height, view.y - dy / view.scale))
});

/** One chunk of the world as RGBA bytes, one tile a pixel, in the colors of the minimap. */
export const paintChunk = (chunk: Pick<WorldChunk, 'tiles'>): Uint8ClampedArray => {
    const pixels = new Uint8ClampedArray(CHUNK_SIZE * CHUNK_SIZE * 4);
    chunk.tiles.forEach((row, y) => row.forEach((tile, x) => {
        const { r, g, b } = toRgb(tile.road ? ROAD_COLOUR : tile.river ? RIVER_COLOUR : BIOMES[tile.biome].color);
        const at = (y * CHUNK_SIZE + x) * 4;
        pixels[at] = r;
        pixels[at + 1] = g;
        pixels[at + 2] = b;
        pixels[at + 3] = 255;
    }));
    return pixels;
};
