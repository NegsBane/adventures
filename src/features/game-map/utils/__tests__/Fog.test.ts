/**
 * Where there is fog of war, and where there is not.
 *
 * A town has none, whichever of its quarters the party is in: a city's quarters are numbered on
 * the machinery that numbers a dungeon's floors, and every one but the first used to be fogged.
 */

import { CELL_TYPES, CellType, Position, Room, RoomCell } from '../../../room-editor/types/Room';
import { MapEntity } from '../../../world/types/World';
import { buildMapGrid } from '../MapGrid';
import { disguised, fogApplies, roomAround } from '../Fog';
import { MapInstance } from '../../../world/types/World';

const map = (locationId: string, level: number): MapInstance => ({
    id: `${locationId}_${level}`,
    locationId,
    name: 'Somewhere',
    level,
    seed: 1,
    rooms: [],
    connections: [],
    entities: []
});

describe('fogApplies', () => {
    it('fogs every floor of a dungeon', () => {
        expect(fogApplies(map('loc_dungeon_3_4', 0), 'dungeon')).toBe(true);
        expect(fogApplies(map('loc_dungeon_3_4', 2), 'dungeon')).toBe(true);
    });

    it('never fogs a city, in any of its quarters', () => {
        expect(fogApplies(map('loc_city_1_2', 0), 'city')).toBe(false);
        expect(fogApplies(map('loc_city_1_2', 1), 'city')).toBe(false);
        expect(fogApplies(map('loc_city_1_2', 5), 'city')).toBe(false);
    });

    it('fogs what lies below a place that is not a city', () => {
        expect(fogApplies(map('loc_starter_town', 0), 'city')).toBe(false);
        expect(fogApplies(map('loc_starter_town', 1), 'city')).toBe(true);
    });
});

describe('a room or a hall that somebody walks into', () => {
    const LETTERS: Record<string, CellType> = { '#': 'rock', '.': 'silt', '+': 'door', '?': 'secret_door', '~': 'water' };
    const drawn = [
        '#####################',
        '#.........#.........#',
        '#...~~~...+.........#',
        '#...~~~...#.........#',
        '#.........#.........?',
        '####+################',
        '   #.#...............',
        '   #.########........',
        '   #........#........'
    ];
    const cells = drawn.map(row => [...row].map(letter => {
        const type = LETTERS[letter] ?? 'void';
        return { type, walkable: CELL_TYPES[type].walkable } as RoomCell;
    }));
    const templates = new Map([['r', { id: 'r', cells } as unknown as Room]]);
    const at = (position: Position): Set<string> => {
        const floor: MapInstance = {
            ...map('loc_dungeon_1_1', 2),
            rooms: [{ instanceId: 'i', roomTemplateId: 'r', origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
            entities: [{ id: 'a', characterId: 'a', faction: 'party', position, roomInstanceId: 'i' } as MapEntity]
        };
        return roomAround(floor, buildMapGrid(floor, templates));
    };

    it('is known whole, with its walls and doors and what stands in it, and nothing beyond', () => {
        const seen = at({ x: 1, y: 1 });
        ['9,4', '0,0', '10,2', '4,5', '5,2', '5,3'].forEach(one => expect(seen.has(one)).toBe(true));
        ['11,2', '4,6', '15,3'].forEach(one => expect(seen.has(one)).toBe(false));
    });

    it('goes for a hall as well, to its last bend', () => {
        const seen = at({ x: 4, y: 6 });
        expect(seen.has('11,8')).toBe(true);
        expect(seen.has('4,4')).toBe(false);
    });

    it('is not known from the doorway', () => {
        expect(at({ x: 10, y: 2 }).size).toBe(0);
    });

    it('does not give away a door that nobody has noticed', () => {
        expect(at({ x: 12, y: 1 }).has('20,4')).toBe(true);
        expect(disguised(cells, () => false)[4][20]).toMatchObject({ type: 'rock', walkable: false });
        expect(disguised(cells, () => true)).toEqual(cells);
    });
});
