import { spawnHostiles, thinSpots } from '../Spawning';
import { createRng } from '../../../../shared/utils/Rng';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { MapInstance } from '../../../world/types/World';

const hall = (width: number, height: number, spawns: Array<[number, number]>): { templates: Map<string, Room>; instance: MapInstance } => {
    const cells: RoomCell[][] = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => (x === 0 && y === 0
        ? { type: 'exit', walkable: true }
        : { type: 'floor', walkable: true, ...(spawns.some(([a, b]) => a === x && b === y) ? { placementType: 'spawn_point' } : {}) }) as RoomCell));
    const room = { id: 'r', name: 'r', width, height, cells } as unknown as Room;
    return {
        templates: new Map([['r', room]]),
        instance: {
            id: 'm', locationId: 'l', name: 'm', level: 1, seed: 1, connections: [], entities: [],
            rooms: [{ instanceId: 'i', roomTemplateId: 'r', origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }]
        } as MapInstance
    };
};

describe('a dungeon floor with little on it', () => {
    it('is filled up for its size, apart from each other and from the way in', () => {
        const { instance, templates } = hall(30, 15, [[3, 12]]);
        const spots = thinSpots(instance, templates, [{ x: 3, y: 12 }]).map(one => one.position);
        expect(spots).toHaveLength(4);
        const all = [{ x: 3, y: 12 }, { x: 0, y: 0 }, ...spots];
        all.forEach((one, at) => all.slice(at + 1).forEach(other =>
            expect(Math.max(Math.abs(one.x - other.x), Math.abs(one.y - other.y))).toBeGreaterThanOrEqual(5)));
    });

    it('happens once, and only where it is asked for', () => {
        const { instance, templates } = hall(30, 15, [[3, 12]]);
        const put = (more: object, map = instance) => spawnHostiles({ instance: map, templates, rng: createRng(4), difficulty: 2, ...more }).entities.length;
        expect(put({})).toBe(1);
        expect(put({ fill: true })).toBe(5);
        const emptied = { ...instance, rooms: instance.rooms.map(room => ({ ...room, consumedPlacements: ['done'] })) };
        expect(put({ fill: true }, emptied)).toBe(1);
    });

    it('leaves a floor alone that has enough', () => {
        const spawns = Array.from({ length: 8 }, (_, at): [number, number] => [3 * at + 2, 7]);
        const { instance, templates } = hall(30, 15, spawns);
        expect(thinSpots(instance, templates, spawns.map(([x, y]) => ({ x, y })))).toEqual([]);
    });
});
