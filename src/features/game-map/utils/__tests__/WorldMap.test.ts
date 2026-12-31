/** The map of the world is moved and made larger by hand: what is under the pointer stays there, and it is never lost out of sight. */

import { CHUNK_SIZE, generateChunk } from '../../../world/utils/ChunkGeneration';
import { chunksOf, extentOf, LEAST_SCALE, MOST_SCALE, moved, paintChunk, toScreen, wholeView, zoomed } from '../WorldMap';

const frame = { width: 1400, height: 700 };

describe('what the map covers', () => {
    it('is all chunks that were seen and all places that are known, with some dark around them', () => {
        const extent = extentOf(chunksOf(['0,0', '-2,1', 'nonsense']), [{ x: 90, y: -30 }]);
        expect(extent).toEqual({ minX: -38, minY: -36, width: 90 + 32 + 1 + 12, height: 31 + 30 + 1 + 12 });
    });

    it('is something also before the first step', () => {
        expect(extentOf([], []).width).toBeGreaterThan(0);
        const long = Array.from({ length: 200_000 }, (_, at) => `${at},0`);
        expect(extentOf(chunksOf(long), []).width).toBe(200_000 * CHUNK_SIZE + 12);
    });

    it('all fits in the first view', () => {
        const extent = extentOf(chunksOf(['-9,-9', '20,4']), []);
        const view = wholeView(extent, frame);
        const [low, high] = [toScreen({ x: extent.minX, y: extent.minY }, view, frame), toScreen({ x: extent.minX + extent.width - 1, y: extent.minY + extent.height - 1 }, view, frame)];
        expect(Math.min(low.x, low.y)).toBeGreaterThanOrEqual(0);
        expect(high.x).toBeLessThanOrEqual(frame.width);
        expect(high.y).toBeLessThanOrEqual(frame.height);
    });
});

describe('the view', () => {
    const view = { x: 10, y: -4, scale: 3 };

    it('keeps what is under the pointer there, closer and farther', () => {
        const tile = { x: 57, y: -31 };
        const under = toScreen(tile, view, frame);
        [1.4, 3, 0.5].forEach(times => {
            const now = toScreen(tile, zoomed(view, times, under, frame), frame);
            expect(now.x).toBeCloseTo(under.x, 6);
            expect(now.y).toBeCloseTo(under.y, 6);
        });
    });

    it('has an end in both directions', () => {
        expect(zoomed(view, 1000, { x: 0, y: 0 }, frame).scale).toBe(MOST_SCALE);
        expect(zoomed(view, 0.0001, { x: 0, y: 0 }, frame).scale).toBe(LEAST_SCALE);
    });

    it('goes with the hand, and never leaves the world', () => {
        const extent = { minX: -20, minY: -20, width: 100, height: 60 };
        expect(moved(view, 30, -15, extent)).toEqual({ x: 0, y: 1, scale: 3 });
        expect(moved(view, 99_999, 99_999, extent)).toEqual({ x: -20, y: -20, scale: 3 });
        expect(moved(view, -99_999, -99_999, extent)).toEqual({ x: 80, y: 40, scale: 3 });
    });
});

it('paints a chunk one tile a pixel, all of it', () => {
    const pixels = paintChunk(generateChunk(4175185364, -4, 0));
    expect(pixels).toHaveLength(CHUNK_SIZE * CHUNK_SIZE * 4);
    expect(pixels.filter((_, at) => at % 4 === 3).every(alpha => alpha === 255)).toBe(true);
    expect(new Set(Array.from({ length: CHUNK_SIZE * CHUNK_SIZE }, (_, at) => pixels.slice(at * 4, at * 4 + 3).join())).size).toBeGreaterThan(1);
});
