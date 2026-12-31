import { createRng } from '../../../shared/utils/Rng';
import { buildCityInstance } from '../../game-map/data/CityGeneration';
import { piecesOf, Site, fillGround } from '../utils/Grounds';
import { FREE } from '../utils/Homes';
import { layoutOf } from '../utils/Places';
import { townOf } from '../utils/Yards';

const field = (rows: string[], out = 0): Site & { laid: Map<string, string> } => {
    const laid = new Map<string, string>();
    const free = (x: number, y: number): boolean => rows[y]?.[x] === '.' && !laid.has(`${x},${y}`);
    return {
        width: rows[0].length, height: rows.length, laid, free, out: () => out, sandy: false, full: () => laid.size > 20,
        put: (x, y, kind) => { if (!free(x, y)) return false; if (kind !== 'dirt') laid.set(`${x},${y}`, kind); return true; }
    };
};

describe('the ground nobody has built on', () => {
    it('is taken apart into rectangles that cover all of it once', () => {
        const rows = ['......##', '......##', '..##....', '..##....', '........'];
        const covered = new Map<string, number>();
        piecesOf(field(rows)).forEach(({ x, y, w, h }) => {
            for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) covered.set(`${cx},${cy}`, (covered.get(`${cx},${cy}`) ?? 0) + 1);
        });
        rows.forEach((row, y) => [...row].forEach((cell, x) => expect(covered.get(`${x},${y}`) ?? 0).toBe(cell === '.' ? 1 : 0)));
    });

    it('stays lawn where there is as much as can be drawn', () => {
        const site = field(Array.from({ length: 40 }, () => '.'.repeat(60)), 2);
        fillGround(site, createRng(1));
        expect(site.laid.size).toBeGreaterThan(20);
        expect(site.laid.size).toBeLessThan(120);
    });

    /** What the user reported: "Towns have a lot of empty space. Especially, large towns." It was half to two thirds of them. */
    it('leaves next to nothing bare in a town, large or small', () => {
        ([[1, 200, 'grassland'], [2, 1000, 'forest'], [3, 2400, 'coast'], [4, 5000, 'mountains']] as const).forEach(([seed, population, biome]) => {
            const built = buildCityInstance({ rng: createRng(seed), name: 'Testing', population, biome, locationId: `loc_${seed}` });
            const templates = new Map(built.rooms.map(room => [room.id, room]));
            const map = built.instances[0];
            const layout = layoutOf(map, templates);
            const { homes, yards, earth } = townOf(map, templates, layout);
            const { width, height, kinds } = layout;
            const used = new Set<number>(earth);
            yards.forEach((_, at) => [-1, 0, 1].forEach(dy => [-1, 0, 1].forEach(dx => used.add(at + dy * width + dx))));
            homes.forEach(({ x, y, w, h }) => { for (let cy = y - 1; cy <= y + h; cy++) for (let cx = x - 1; cx <= x + w; cx++) used.add(cy * width + cx); });
            const inside = kinds.filter(kind => kind !== 'void').length;
            const bare = kinds.filter((kind, at) => FREE.has(kind) && !used.has(at)).length;
            expect(bare / inside).toBeLessThan(0.15);
            expect(height).toBeGreaterThan(0);
        });
    });
});
