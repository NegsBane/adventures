import { CELL_TYPES, CellType } from '../../../room-editor/types/Room';
import { groundOf } from '../Relief';
import { atHeight, lightOf, reliefPictureAt } from '../ReliefPictures';
import { renderLocalMap } from '../LocalMap';

const cells = (...rows: string[]) => rows.map(row => [...row].map(letter => {
    const type: CellType = letter === 's' ? 'steps' : letter === ' ' ? 'void' : 'grass';
    return { type, walkable: CELL_TYPES[type].walkable };
}));

describe('heights on the flat map', () => {
    const ground = groundOf(cells('...', '.s.', '.. '), [[3, 3, 3], [0, 0, 0], [0, 0, 9]]);
    const drawn = (x: number, y: number): string => decodeURIComponent(reliefPictureAt(ground, { x, y }) ?? '');

    it('show a ledge on the ground below it, and stairs with the steps they have', () => {
        expect(drawn(0, 1)).toContain('#6f675b');
        expect(drawn(1, 1)).not.toBe(drawn(0, 1));
        /* On top there is only light, and on level ground at the bottom nothing at all. */
        expect(drawn(0, 0)).toContain('#fff');
        expect(drawn(0, 0)).not.toContain('#6f675b');
        expect(drawn(0, 2)).toBe('');
        expect(drawn(2, 2)).toBe('');
    });

    it('make hills lighter and hollows darker, on the small maps as well', () => {
        expect(lightOf(4)).toBeGreaterThan(lightOf(1));
        expect(lightOf(40)).toBeLessThan(0.3);
        expect(atHeight([100, 100, 100], 0)).toEqual([100, 100, 100]);
        expect(atHeight([100, 100, 100], 4)[0]).toBeGreaterThan(100);
        expect(atHeight([100, 100, 100], -4)[0]).toBeLessThan(100);
        const flat = renderLocalMap({ cells: cells('..'), entities: [], partyIds: new Set() });
        const high = renderLocalMap({ cells: cells('..'), entities: [], partyIds: new Set(), heights: [[0, 6]] });
        expect(high.pixels[0]).toBe(flat.pixels[0]);
        expect(high.pixels[4]).toBeGreaterThan(flat.pixels[4]);
    });
});
