import {
    Connection,
    cellKey,
    parseCellKey,
    samePosition,
    findConnectionAt,
    traverseConnection
} from '../World';

const connection = (overrides: Partial<Connection> = {}): Connection => ({
    id: 'conn_1',
    fromRoomId: 'room_a',
    fromCell: { x: 5, y: 0 },
    toRoomId: 'room_b',
    toCell: { x: 5, y: 9 },
    kind: 'door',
    ...overrides
});

describe('World model', () => {
    describe('cell keys', () => {
        it('round-trips a position', () => {
            expect(parseCellKey(cellKey({ x: 3, y: 7 }))).toEqual({ x: 3, y: 7 });
        });

        it('handles zero and negative coordinates', () => {
            expect(parseCellKey(cellKey({ x: 0, y: -4 }))).toEqual({ x: 0, y: -4 });
        });

        it('compares positions by value', () => {
            expect(samePosition({ x: 1, y: 2 }, { x: 1, y: 2 })).toBe(true);
            expect(samePosition({ x: 1, y: 2 }, { x: 2, y: 1 })).toBe(false);
        });
    });

    describe('findConnectionAt', () => {
        it('finds a connection from its origin side', () => {
            const conns = [connection()];
            expect(findConnectionAt(conns, 'room_a', { x: 5, y: 0 })?.id).toBe('conn_1');
        });

        it('finds a two-way connection from its far side', () => {
            const conns = [connection()];
            expect(findConnectionAt(conns, 'room_b', { x: 5, y: 9 })?.id).toBe('conn_1');
        });

        it('does not find a one-way connection from its far side', () => {
            const conns = [connection({ oneWay: true })];

            expect(findConnectionAt(conns, 'room_a', { x: 5, y: 0 })?.id).toBe('conn_1');
            expect(findConnectionAt(conns, 'room_b', { x: 5, y: 9 })).toBeUndefined();
        });

        it('returns undefined for an unconnected cell', () => {
            expect(findConnectionAt([connection()], 'room_a', { x: 1, y: 1 })).toBeUndefined();
        });

        it('does not match the right cell in the wrong room', () => {
            expect(findConnectionAt([connection()], 'room_c', { x: 5, y: 0 })).toBeUndefined();
        });

        it('picks the correct connection when a room has several', () => {
            const conns = [
                connection({ id: 'north', fromCell: { x: 5, y: 0 } }),
                connection({ id: 'south', fromCell: { x: 5, y: 9 }, toRoomId: 'room_c' })
            ];
            expect(findConnectionAt(conns, 'room_a', { x: 5, y: 9 })?.id).toBe('south');
        });
    });

    describe('traverseConnection', () => {
        it('moves to the far side from the origin', () => {
            expect(traverseConnection(connection(), 'room_a', { x: 5, y: 0 }))
                .toEqual({ roomId: 'room_b', cell: { x: 5, y: 9 } });
        });

        it('moves back from the far side of a two-way connection', () => {
            expect(traverseConnection(connection(), 'room_b', { x: 5, y: 9 }))
                .toEqual({ roomId: 'room_a', cell: { x: 5, y: 0 } });
        });

        it('refuses to traverse a one-way connection in reverse', () => {
            expect(() => traverseConnection(connection({ oneWay: true }), 'room_b', { x: 5, y: 9 }))
                .toThrow(/cannot be traversed in reverse/);
        });

        it('supports a connection whose endpoints are in the same room', () => {
            const loop = connection({ toRoomId: 'room_a', toCell: { x: 1, y: 1 } });
            expect(traverseConnection(loop, 'room_a', { x: 5, y: 0 }))
                .toEqual({ roomId: 'room_a', cell: { x: 1, y: 1 } });
        });

        it('round-trips through find and traverse', () => {
            const conns = [connection()];
            const found = findConnectionAt(conns, 'room_a', { x: 5, y: 0 })!;
            const there = traverseConnection(found, 'room_a', { x: 5, y: 0 });

            const back = findConnectionAt(conns, there.roomId, there.cell)!;
            expect(traverseConnection(back, there.roomId, there.cell))
                .toEqual({ roomId: 'room_a', cell: { x: 5, y: 0 } });
        });
    });
});
