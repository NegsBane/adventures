import { openNear, parked, stockOf } from '../utils/Livestock';
import { createBase } from '../../bases/utils/Founding';
import { Biome } from '../../world/types/Biome';

const field = (width: number, height: number, set: Record<string, string> = {}) => ({
    minX: 0, minY: 0, width, height, locked: new Set<string>(),
    kinds: Array.from({ length: width * height }, (_, at) => set[`${at % width},${Math.floor(at / width)}`] ?? 'grass')
}) as unknown as Parameters<typeof parked>[0];

const stock = (cart: 'cart' | 'wagon' | null, mount = true) => ({ animals: [], cart, mount: mount ? { id: 'riding_horse', name: 'Riding horse' } : null });

describe('what waits by the way into a base', () => {
    it('puts the wagon on open ground with room around it, off the way out, and the horse beside it', () => {
        const { layout, mountAt } = parked(field(15, 15, { '7,14': 'exit', '7,13': 'path', '7,12': 'path' }), stock('wagon'));
        const at = layout.kinds.indexOf('wagon');
        const [x, y] = [at % 15, Math.floor(at / 15)];
        expect(Math.max(Math.abs(x - 7), Math.abs(y - 14))).toBeGreaterThanOrEqual(3);
        expect(layout.unders?.get(at)).toBe('grass');
        expect(layout.kinds.indexOf('exit')).toBe(14 * 15 + 7);
        expect(Math.max(Math.abs(mountAt![0] - x), Math.abs(mountAt![1] - y))).toBeGreaterThanOrEqual(2);
    });

    it('leaves the ground as it is where there is no room, or nothing to park', () => {
        const walls = field(5, 5, Object.fromEntries(Array.from({ length: 25 }, (_, at) => [`${at % 5},${Math.floor(at / 5)}`, at === 22 ? 'exit' : 'stone_wall'])));
        expect(parked(walls, stock('cart')).layout).toBe(walls);
        const open = field(9, 9, { '4,8': 'exit' });
        expect(parked(open, stock(null, false))).toEqual({ layout: open, mountAt: null });
        expect(parked(open, undefined).layout).toBe(open);
    });

    it('finds the nearest open cell', () => {
        expect(openNear(field(5, 5, { '2,2': 'well' }), [2, 2], 0)).toEqual([1, 1]);
    });

    it('has nobody in a base that keeps nothing', () => {
        const base = createBase({ partyId: 'p', position: { x: 1, y: 1 }, biome: Biome.Grassland, worldSeed: 1, day: 0, bases: [] });
        expect(stockOf(base, ['riding_horse', 'covered_wagon'])).toEqual({
            animals: [], cart: 'wagon', mount: { id: 'riding_horse', name: expect.any(String) }
        });
    });
});
