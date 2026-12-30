/**
 * A raid in the live world. Eight raiders stood where they had appeared until the party went to them,
 * and the pits and the guard post never mattered. Now they come, a trap on their way springs, and a
 * wall without a gate is broken down.
 */

import { act, renderHook } from '@testing-library/react';
import { Position, Room, RoomCell } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { Siege } from '../../bases/utils/RaiderObjectives';
import { Order } from '../types';
import { breakIn, SNARED, useLiveRaid } from '../hooks/useLiveRaid';

const mockOrders: Order[] = [];
jest.mock('../utils/Stage', () => ({ stage: { tell: (...orders: Order[]) => { mockOrders.push(...orders); } } }));

/** #: a wall that can be broken, .: open ground, P: where the party is. */
const YARD = [
    '...............',
    '.....#####.....',
    '.....#...#.....',
    '.....#.P.#.....',
    '.....#...#.....',
    '.....#####.....',
    '...............'
];
const PARTY = { x: 7, y: 3 };
const yard = (sketch = YARD): Room => ({
    id: 'yard', name: 'Yard', description: '', dimensions: { width: 15, height: 7 },
    cells: sketch.map(row => [...row].map((char): RoomCell => (char === '#' ? { type: 'wall', walkable: false } : { type: 'grass', walkable: true }))),
    createdAt: new Date(), updatedAt: new Date(), tags: [], difficulty: 1
});
const map = (breached: string[] = []): MapInstance => ({
    id: 'basemap_b', locationId: 'b', name: '', level: 0, seed: 1, underground: false, breached,
    rooms: [{ instanceId: 'r', roomTemplateId: 'yard', origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }], connections: [], entities: []
});
const isWall = (at: Position, room = yard()): boolean => room.cells[at.y]?.[at.x]?.type === 'wall';

const siegeOf = (more: Partial<Siege> = {}): Siege & { struck: Position[] } => {
    const struck: Position[] = [];
    return {
        struck, raiders: ['a'], marching: true, armour: () => 0, core: PARTY,
        trapAt: () => false, spring: () => null,
        breakable: at => (isWall(at) ? { left: 2, barrier: true } : null),
        strike: at => { struck.push(at); return { broke: struck.length >= 2, name: 'Palisade', cells: [at] }; },
        ...more
    };
};

const setUp = (siege: Siege, at: Position, room = yard()) => {
    mockOrders.length = 0;
    const cells = { current: new Map<string, Position>([['raider', at], ['wren', PARTY]]) };
    const said: string[] = [], hurt: number[] = [], broken: Position[][] = [];
    let ground = map();
    const templates = new Map([['yard', room]]);
    const hook = renderHook(() => useLiveRaid({
        standing: true, paused: false, map: ground, templates, siege, cells,
        raiders: [{ id: 'raider', name: 'Goblin', swift: 3 }], against: ['wren'], toStage: ({ x, y }) => [x, y],
        harm: (_, damage) => { hurt.push(damage); }, onSay: text => { said.push(text); },
        onBreach: through => { broken.push(through); ground = map(through.map(one => `${one.x},${one.y}`)); }
    }));
    return { hook, cells, said, hurt, broken };
};
const round = () => act(() => { jest.advanceTimersByTime(3000); });

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

it('falls into a pit it sets foot on, and is held by a snare for a while', () => {
    const pit = siegeOf({ trapAt: () => true, spring: () => ({ damage: 4, holds: false, name: 'Spike pit' }) });
    const one = setUp(pit, { x: 1, y: 1 });
    act(() => one.hook.result.current.steps('wren', { x: 2, y: 1 })); // the party knows its own
    expect(one.hurt).toEqual([]);
    act(() => one.hook.result.current.steps('raider', { x: 2, y: 1 }));
    expect(one.hurt).toEqual([4]);
    expect(one.said).toEqual(['Goblin falls into a spike pit for 4 damage!']);
    one.hook.unmount();

    const two = setUp(siegeOf({ trapAt: () => true, spring: () => ({ damage: 0, holds: true, name: 'Snare' }) }), { x: 1, y: 1 });
    act(() => two.hook.result.current.steps('raider', { x: 2, y: 1 }));
    const speeds = () => mockOrders.filter(order => order.do === 'stats' && 'swift' in order).map(order => order.swift as number);
    expect(speeds()).toHaveLength(1);
    expect(speeds()[0]).toBeLessThan(0.2);
    act(() => { jest.advanceTimersByTime(SNARED); });
    expect(speeds()[1]).toBe(3);
    two.hook.unmount();
});

it('goes to the wall where no way is open, breaks it blow by blow, and hunts on through the gap', () => {
    const siege = siegeOf();
    const { hook, cells, said, broken } = setUp(siege, { x: 1, y: 3 });
    round();
    const sent = mockOrders.find(order => order.do === 'move')!;
    expect(mockOrders).toContainEqual({ do: 'stats', id: 'raider', hunts: false });
    const [x, y] = sent.goes as [number, number];
    expect(siege.struck).toEqual([]);
    cells.current.set('raider', { x, y });
    round();
    round();
    hook.rerender();
    expect(siege.struck).toHaveLength(2);
    expect(broken).toHaveLength(1);
    expect(said).toEqual(['Goblin strikes the palisade.', 'Goblin breaks the palisade!']);
    mockOrders.length = 0;
    round();
    expect(mockOrders).toEqual([{ do: 'stats', id: 'raider', hunts: true }]);
    expect(siege.struck).toHaveLength(2);
    hook.unmount();
});

it('leaves an open gate and raiders left over to themselves', () => {
    const templates = new Map([['yard', yard(YARD.map((row, at) => (at === 3 ? '.......P.#.....' : row)))]]);
    expect(breakIn(map(), templates, siegeOf(), { x: 1, y: 3 }, [PARTY])).toBeNull();
    /* A step from the party with the wall between them: that is no fight yet. */
    expect(breakIn(map(), new Map([['yard', yard()]]), siegeOf(), { x: 4, y: 3 }, [PARTY])?.strike).toEqual({ x: 5, y: 3 });
    const idle = setUp(siegeOf({ marching: false, trapAt: () => true, spring: () => ({ damage: 4, holds: false, name: 'Spike pit' }) }), { x: 1, y: 3 });
    act(() => idle.hook.result.current.steps('raider', { x: 2, y: 3 }));
    round();
    expect(idle.hurt).toEqual([]);
    expect(mockOrders).toEqual([]);
    idle.hook.unmount();
});
