/** The map in large is for reading: what is known fills the window, and what is there has a name. */

import { cellToFill, knownPart, landmarksOf, leadsOn, sidesOf } from '../MapInFull';

const seen = (...cells: Array<[number, number]>) => new Set(cells.map(([x, y]) => `${x},${y}`));

describe('the part of a map that is shown in large', () => {
    it('is what the party knows, with a margin, and not the dark around it', () => {
        const part = knownPart(seen([60, 40], [110, 70]), 200, 120);
        expect(part).toEqual({ x: 57, y: 37, width: 57, height: 37 });
        /* On a window of 1500 by 700 that is far more than twice the corner's size. */
        expect(cellToFill(part, { width: 1500, height: 700 })).toBeGreaterThan(18);
    });

    it('keeps some room around a first small room, and stays on the map at its edge', () => {
        expect(knownPart(seen([1, 1], [4, 3]), 200, 120)).toEqual({ x: 0, y: 0, width: 36, height: 22 });
        expect(knownPart(seen([199, 119]), 200, 120)).toEqual({ x: 164, y: 98, width: 36, height: 22 });
    });

    it('is all of it where nothing is hidden, or nothing seen, and never more than there is', () => {
        [null, undefined, new Set<string>()].forEach(explored => expect(knownPart(explored, 25, 15)).toEqual({ x: 0, y: 0, width: 25, height: 15 }));
        expect(knownPart(seen([3, 3]), 25, 15)).toEqual({ x: 0, y: 0, width: 25, height: 15 });
    });

    it('never draws a cell larger than a thumb', () => {
        expect(cellToFill({ x: 0, y: 0, width: 19, height: 12 }, { width: 3000, height: 2000 })).toBe(60);
    });
});

describe('what is named on it', () => {
    const at = (label: string, x: number, y: number) => ({ label, at: { x, y } });

    it('is only what stands on ground that was seen', () => {
        expect(landmarksOf([at('Open the chest', 3, 3), at('Go down the stairs', 9, 9)], seen([3, 3])).map(one => one.label)).toEqual(['Open the chest']);
    });

    it('names a wide gate once, and two chests apart twice', () => {
        const spots = [at('Leave', 5, 0), at('Leave', 6, 0), at('Leave', 7, 0), at('Open the chest', 2, 9), at('Open the chest', 20, 9)];
        expect(landmarksOf(spots, null).map(one => `${one.label} ${one.at.x}`)).toEqual(['Leave 6', 'Open the chest 2', 'Open the chest 20']);
    });

    it('names the rim of a camp once, though one can leave all around it', () => {
        const rim = Array.from({ length: 12 }, (_, x) => [at('Leave', x, 0), at('Leave', x, 7)]).flat()
            .concat(Array.from({ length: 6 }, (_, y) => [at('Leave', 0, y + 1), at('Leave', 11, y + 1)]).flat());
        expect(landmarksOf(rim, null)).toHaveLength(1);
    });
});

describe('where a floor goes on', () => {
    /* A room, a door in its west wall that nobody has come near, and a long passage behind it. */
    const floor = ['##########################', '#####################....#', '#...............+........#', '#.###################....#', '#.########################'];
    const passes = (at: { x: number; y: number }) => /[.+]/.test(floor[at.y]?.[at.x] ?? '#');
    const size = { width: 26, height: 5 };
    const room = new Set([1, 2, 3].flatMap(y => [20, 21, 22, 23, 24, 25].map(x => `${x},${y}`)));

    it('says so at the edge of what is known, once', () => {
        expect(leadsOn(size, passes, room)).toEqual([{ x: 20, y: 2 }]);
    });

    it('says nothing where all is seen, where nothing is hidden, and for the corner of a room', () => {
        const all = new Set(floor.flatMap((row, y) => [...row].map((_, x) => `${x},${y}`)));
        expect(leadsOn(size, passes, all)).toEqual([]);
        expect(leadsOn(size, passes, null)).toEqual([]);
        all.delete('24,1');
        expect(leadsOn(size, passes, all)).toEqual([]);
    });

    it('does not give away a door that nobody has noticed', () => {
        expect(leadsOn(size, at => passes(at) && floor[at.y][at.x] !== '+', new Set([...room, '17,2', '18,2', '19,2']))).toEqual([]);
    });
});

describe('the names on it', () => {
    it('do not lie over each other', () => {
        const part = { x: 0, y: 0, width: 100, height: 60 };
        const two = [{ label: 'Go up the stairs', at: { x: 40, y: 20 } }, { label: 'Cross over to level 3', at: { x: 46, y: 20 } }];
        expect(sidesOf(two, 10, part)).toEqual(['left', 'right']);
        expect(sidesOf(two.slice(0, 1), 10, part, [{ x: 43, y: 20 }])).toEqual(['left']);
        expect(sidesOf([{ label: 'Leave', at: { x: 98, y: 20 } }], 10, part)).toEqual(['left']);
        expect(sidesOf([{ label: 'Leave', at: { x: 10, y: 20 } }], 10, part)).toEqual(['right']);
    });
});
