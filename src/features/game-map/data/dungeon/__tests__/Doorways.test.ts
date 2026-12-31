import { CELL_TYPES, CellType, RoomCell } from '../../../../room-editor/types/Room';
import { createRng } from '../../../../../shared/utils/Rng';
import { generateDungeonLevel } from '../../DungeonGeneration';
import { clearDoorways } from '../Doorways';

const drawn = (...rows: string[]): RoomCell[][] => rows.map(row => [...row].map(letter => {
    const type: CellType = letter === '#' ? 'wall' : letter === '+' ? 'door' : 'floor';
    return { type, walkable: CELL_TYPES[type].walkable, ...(letter === '!' ? { placementType: 'treasure_chest' as const } : {}) } as RoomCell;
}));
const chests = (cells: RoomCell[][]): string[] =>
    cells.flatMap((row, y) => row.flatMap((cell, x) => (cell.placementType === 'treasure_chest' ? [`${x},${y}`] : [])));

describe('the way through a door', () => {
    it('has no chest in it: that goes to a wall of the same room', () => {
        const cells = drawn('#######', '#.....#', '#.....#', '#..!..#', '###+###', '#..!..#', '#.....#', '#######');
        expect(clearDoorways(cells)).toBe(2);
        const [first] = chests(cells);
        expect(chests(cells)).toHaveLength(2);
        expect(chests(cells)).not.toContain('3,3');
        expect(chests(cells)).not.toContain('3,5');
        expect(Number(first.split(',')[1])).toBeLessThan(4);
    });

    it('leaves a chest alone that is in nobody’s way', () => {
        const cells = drawn('#####', '#!..#', '#...#', '##+##');
        expect(clearDoorways(cells)).toBe(0);
        expect(chests(cells)).toEqual(['1,1']);
    });

    it('is free on every floor that is made', () => {
        for (let seed = 0; seed < 25; seed++) {
            const { room } = generateDungeonLevel({ rng: createRng(`doors${seed}`), name: 'A deep place', difficulty: 3, depth: 1 + seed % 3 });
            chests(room.cells).forEach(spot => {
                const [x, y] = spot.split(',').map(Number);
                const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => room.cells[y + b]?.[x + a]?.type ?? 'wall');
                expect([seed, spot, beside.filter(type => /door|gate|portcullis/.test(type))]).toEqual([seed, spot, []]);
            });
        }
    });
});
