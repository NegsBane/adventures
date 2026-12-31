/** The map in large is for reading: what is known fills the window, and what is there has a name. */

import { cellToFill, knownPart, landmarksOf } from '../MapInFull';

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
