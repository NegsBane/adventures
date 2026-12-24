import {
    TILE_MIN,
    TILE_MAX,
    DEFAULT_TILE,
    DEFAULT_COLS,
    DEFAULT_ROWS,
    fitUnbounded,
    windowAround
} from '../Viewport';

describe('fitUnbounded', () => {
    it('falls back to a sensible viewport before the container is measured', () => {
        [[0, 0], [800, 0], [0, 600], [NaN, 600], [-10, -10]].forEach(([w, h]) => {
            expect(fitUnbounded(w, h)).toEqual({
                tile: DEFAULT_TILE, cols: DEFAULT_COLS, rows: DEFAULT_ROWS
            });
        });
    });

    it('keeps tiles within a legible range at any size', () => {
        [[320, 240], [800, 600], [1440, 900], [3840, 2160]].forEach(([w, h]) => {
            const fit = fitUnbounded(w, h);
            expect(fit.tile).toBeGreaterThanOrEqual(TILE_MIN);
            expect(fit.tile).toBeLessThanOrEqual(TILE_MAX);
        });
    });

    /**
     * 64 px is the size tiles are drawn at in play — the size the tile art is made for. Every
     * window a desktop browser will give the map reaches it; only a cramped one shrinks.
     */
    it('draws 64 px tiles in any ordinary window', () => {
        expect(TILE_MAX).toBe(64);
        [[960, 576], [1280, 676], [1440, 856], [1920, 1036], [3840, 2116]].forEach(([w, h]) => {
            expect(fitUnbounded(w, h).tile).toBe(64);
        });
    });

    it('draws smaller tiles under a lower ceiling, for a fight zoomed out', () => {
        const near = fitUnbounded(1920, 1036);
        const far = fitUnbounded(1920, 1036, 44);
        expect(far.tile).toBe(44);
        expect(far.cols).toBeGreaterThan(near.cols);
        expect(fitUnbounded(1920, 1036, 2).tile).toBe(14);
    });

    it('shrinks tiles only when fewer than 15 × 9 would fit', () => {
        expect(fitUnbounded(800, 500).tile).toBeLessThan(64);
        expect(fitUnbounded(800, 500).tile).toBeGreaterThanOrEqual(TILE_MIN);
    });

    it('shows more world in a bigger window rather than bigger tiles forever', () => {
        const small = fitUnbounded(800, 600);
        const large = fitUnbounded(2400, 1400);
        expect(large.cols).toBeGreaterThan(small.cols);
        expect(large.rows).toBeGreaterThan(small.rows);
    });

    /** An even count would leave the party half a tile off centre. */
    it('always returns odd tile counts so the party sits exactly in the middle', () => {
        [[800, 600], [1000, 700], [1234, 811], [1920, 1080]].forEach(([w, h]) => {
            const fit = fitUnbounded(w, h);
            expect(fit.cols % 2).toBe(1);
            expect(fit.rows % 2).toBe(1);
        });
    });

    it('never returns a viewport that would overflow its container', () => {
        [[800, 600], [1000, 700], [1920, 1080], [640, 480]].forEach(([w, h]) => {
            const fit = fitUnbounded(w, h);
            expect(fit.cols * fit.tile).toBeLessThanOrEqual(w);
            expect(fit.rows * fit.tile).toBeLessThanOrEqual(h);
        });
    });
});

describe('windowAround', () => {
    it('centres on the focus', () => {
        expect(windowAround({ x: 50, y: 50 }, 11, 7)).toEqual({ minX: 45, minY: 47, maxX: 55, maxY: 53 });
    });

    it('follows the focus as it moves', () => {
        const before = windowAround({ x: 50, y: 50 }, 11, 7);
        const after = windowAround({ x: 53, y: 50 }, 11, 7);
        expect(after.minX).toBe(before.minX + 3);
    });

    /**
     * It used to stop at the map's edge, so the party slid into the corner of the screen —
     * under the minimap — near any border. Past the edge is void now, and the party stays put.
     */
    it('keeps the focus in the middle at a corner of the map', () => {
        const topLeft = windowAround({ x: 0, y: 0 }, 11, 7);
        expect(topLeft).toEqual({ minX: -5, minY: -3, maxX: 5, maxY: 3 });
    });

    it('always yields the requested size, with the focus exactly in the middle', () => {
        [-20, 0, 5, 50, 99, 140].forEach(x => {
            const view = windowAround({ x, y: x }, 15, 9);
            expect(view.maxX - view.minX + 1).toBe(15);
            expect(view.maxY - view.minY + 1).toBe(9);
            expect(view.minX + 7).toBe(x);
            expect(view.minY + 4).toBe(x);
        });
    });
});
