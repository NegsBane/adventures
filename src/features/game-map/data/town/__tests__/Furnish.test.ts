import { generateCityLevel } from '../../CityGeneration';
import { createRng } from '../../../../../shared/utils/Rng';
import { furnishLodging } from '../Furnish';

/** A house drawn by hand, furnished, and drawn again. `@`: whoever lets the rooms. */
const furnished = (...rows: string[]): string[] => {
    const words: Record<string, string> = { '#': 'wall', '.': 'floor', '@': 'floor', D: 'door', k: 'crate', b: 'bed', t: 'table', h: 'hearth', _: 'bench', ':': 'path' };
    const drawn = rows.map(row => [...row]);
    const y = rows.findIndex(row => row.includes('@'));
    furnishLodging({
        kindAt: at => words[drawn[at.y]?.[at.x] ?? ''],
        keeps: at => drawn[at.y][at.x] === '@',
        put: (at, kind) => { drawn[at.y][at.x] = Object.keys(words).find(one => words[one] === kind)!; }
    }, { x: rows[y].indexOf('@'), y }, createRng(5));
    return drawn.map(row => row.join(''));
};
const count = (rows: string[], letter: string): number => rows.join('').split(letter).length - 1;

describe('a house that lets rooms', () => {
    const hall = ['::::::::::::', ':##########:', ':#kk.....k#:', ':#........#:', ':#...@....#:', ':#........#:', ':####D#####:', '::::::::::::'];

    it('has beds for guests, a fire, and a table with a bench to it, where there was a bare hall', () => {
        const rows = furnished(...hall);
        expect(count(rows, 'b')).toBeGreaterThanOrEqual(3);
        expect(count(rows, 'h')).toBe(1);
        expect(count(rows, 't')).toBeGreaterThanOrEqual(1);
        expect(count(rows, '_')).toBeGreaterThanOrEqual(1);
        /* What was there stays, and the way through the door is free. */
        expect(count(rows, 'k')).toBe(3);
        expect(rows[5][5]).toBe('.');
        expect(rows[0]).toBe(hall[0]);
    });

    it('stays as it is when it has all of that, and never shuts anybody in', () => {
        const full = ['######', '#hb.b#', '#_t..#', '#b.@.#', '###D##'];
        expect(furnished(...full)).toEqual(full);
        expect(furnished('###', '#@#', '#D#')).toEqual(['###', '#@#', '#D#']);
    });

    it('is what every town has that has one', () => {
        let houses = 0;
        for (let seed = 1; seed <= 12; seed++) {
            const { room, parts } = generateCityLevel({ rng: createRng(seed), name: 'Testing', population: 900 });
            parts.filter(one => one.part.id === 'guesthouse').forEach(({ rect }) => {
                houses++;
                const inside = room.cells.slice(rect.y, rect.y + rect.height).flatMap(row => row.slice(rect.x, rect.x + rect.width)).map(cell => cell.type);
                expect(inside.filter(kind => kind === 'bed').length).toBeGreaterThanOrEqual(2);
                expect(inside).toEqual(expect.arrayContaining(['hearth', 'table']));
            });
        }
        expect(houses).toBeGreaterThan(3);
    });
});
