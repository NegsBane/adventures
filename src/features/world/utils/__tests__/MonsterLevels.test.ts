/** How strong monsters are is a rule the player can work out on the map: from the start outward, and downward. */

import { CHUNK_SIZE, createWorld } from '../ChunkGeneration';
import { floorLevel, knowStart, monsterLevelAt, startOf, tilesToNextLevel } from '../MonsterLevels';

const start = { x: 40, y: -25 };
const chunksAway = (chunks: number, over = 0) => ({ x: start.x + chunks * CHUNK_SIZE + over, y: start.y });

describe('the level of monsters', () => {
    it('is one at the start, and one more for every four chunks from it', () => {
        expect([0, 1, 3, 4, 7, 8, 12, 40].map(chunks => monsterLevelAt(chunksAway(chunks), start))).toEqual([1, 1, 1, 2, 2, 3, 4, 11]);
        expect(monsterLevelAt(chunksAway(3, CHUNK_SIZE - 1), start)).toBe(1);
    });

    it('is the same in every direction, and measured from the start and not from the middle of the map', () => {
        const far = 9 * CHUNK_SIZE;
        const around = [[far, 0], [-far, 0], [0, far], [0, -far], [far, far], [-far, far]];
        around.forEach(([x, y]) => expect(monsterLevelAt({ x: start.x + x, y: start.y + y }, start)).toBe(3));
    });

    it('is one above the land on the first floor of a dungeon, and one more on every second below', () => {
        /* The example it was asked for with: a dungeon five chunks away. */
        const land = monsterLevelAt(chunksAway(5), start);
        expect(land).toBe(2);
        expect([1, 2, 3, 4, 5, 6, 7].map(floor => floorLevel(land, floor))).toEqual([3, 3, 4, 4, 5, 5, 6]);
    });

    it('says how far the next one is', () => {
        expect(tilesToNextLevel(start, start)).toBe(64);
        expect(tilesToNextLevel(chunksAway(3, 15), start)).toBe(1);
        expect(tilesToNextLevel(chunksAway(4), start)).toBe(64);
    });

    it('knows where a world begins from its seed, and believes the world where it says so itself', () => {
        const world = createWorld({ seed: 77123 });
        expect(startOf(world.seed)).toEqual(world.origin);
        knowStart({ seed: world.seed, origin: { x: 5, y: 6 } });
        expect(startOf(world.seed)).toEqual({ x: 5, y: 6 });
        knowStart(world);
    });
});
