/**
 * The notice board, which used to be scenery beside a crier telling you to read it.
 */

import { readNoticeBoard } from '../NoticeBoard';
import { Quest } from '../../../quests/types/Quest';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { MapInstance } from '../../../world/types/World';

const board = { x: 10, y: 10 };

const town = (people: Array<{ x: number; y: number; role?: string }>, id = 'city_a'): { map: MapInstance; room: Room } => ({
    room: {
        id: `room_${id}`, name: 'Yewdale', description: '', dimensions: { width: 20, height: 20 },
        cells: Array.from({ length: 20 }, (_, y) => Array.from({ length: 20 }, (_, x): RoomCell => {
            const who = people.find(one => one.x === x && one.y === y);
            return who
                ? { type: 'floor', walkable: true, placementType: 'npc_location', properties: who.role ? { role: who.role } : {} }
                : { type: 'floor', walkable: true };
        })),
        createdAt: new Date(), updatedAt: new Date(), tags: [], difficulty: 1
    },
    map: {
        id, locationId: 'loc_yewdale', name: id === 'city_a' ? 'Yewdale' : 'Yewdale, the North Quarter', level: 0, seed: 1,
        rooms: [{ instanceId: `${id}_r0`, roomTemplateId: `room_${id}`, origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [], entities: []
    }
});

const offer = (overrides: Partial<Quest> = {}): Quest => ({
    id: 'q1',
    title: 'Meat for the winter',
    giver: { id: 'g', name: 'Osgar', locationId: 'loc_yewdale', locationName: 'Yewdale', role: 'butcher' },
    motivator: 'reward',
    steps: [{ kind: 'reach', description: 'Travel to the Cold Delve', required: 1, progress: 0, locationId: 'loc_delve', locationName: 'the Cold Delve' }],
    at: 0,
    status: 'offered',
    turnInAt: 'giver',
    experienceReward: 50,
    goldReward: 5,
    ...overrides
} as unknown as Quest);

const read = (places: Array<ReturnType<typeof town>>, offers: Quest[] = []) => readNoticeBoard({
    board, mapId: 'city_a', maps: places.map(one => one.map), templates: new Map(places.map(one => [one.room.id, one.room])),
    seed: 5, townName: 'Yewdale', locationId: 'loc_yewdale', offers
});

const butcher = { x: 10, y: 2, role: 'butcher' };

it('says what work is posted, who asks for it by name, which way they are, and where it leads', () => {
    const { jobs } = read([town([butcher])], [offer()]);
    expect(jobs).toHaveLength(1);
    expect(jobs[0].giver).toMatchObject({ title: 'the butcher', way: '8 paces north' });
    expect(jobs[0].giver!.name).not.toBe('');
    expect(jobs[0].place).toEqual({ id: 'loc_delve', name: 'the Cold Delve' });
});

it('leaves off work that is taken, or somebody else’s town', () => {
    const { jobs } = read([town([butcher])], [
        offer({ status: 'active' }),
        offer({ id: 'q2', giver: { ...offer().giver, locationId: 'loc_elsewhere' } })
    ]);
    expect(jobs).toEqual([]);
});

it('lists the trades of the town, nearest first, each once, and nobody without one', () => {
    const { people } = read([town([butcher, { x: 14, y: 14, role: 'healer' }, { x: 11, y: 11, role: 'healer' }, { x: 9, y: 10 }])]);
    expect(people.map(one => [one.title, one.way])).toEqual([['the healer', 'a pace south-east'], ['the butcher', '8 paces north']]);
});

it('names the quarter of whoever is not on this map', () => {
    const { people } = read([town([butcher]), town([{ x: 3, y: 3, role: 'smith' }], 'city_a_Q1')]);
    expect(people.map(one => one.way)).toEqual(['8 paces north', 'in the North Quarter']);
});
