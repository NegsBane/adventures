/**
 * Roofs (`utils/Roofs.ts`): the engine's rule, said in the app. In the live world four walls and a
 * door stayed open to the snow without a word, because a roof wants a floor. These are the cases
 * the engine's own tests have (`Packs/Places/Tests`): if one side changes, both have to.
 */

import { roofGroundOf, roofLine, roofNews, roofRoomAt, RoofCell, RoofGround, ROOF_SHORT } from '../utils/Roofs';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { Biome } from '../../world/types/Biome';
import { Base } from '../types/Base';

const WORDS: Record<string, RoofCell> = {
    '#': { cell: 'timber_wall' }, D: { cell: 'door' }, '.': { cell: 'grass' }, d: { cell: 'dirt' }, p: { cell: 'planks' }, g: { cell: 'gravel' },
    t: { cell: 'table' }, T: { cell: 'table', under: 'planks' }, o: { cell: 'tree' }, '*': { cell: 'rubble' }
};
const plan = (...rows: string[]): RoofGround => at => WORDS[rows[at.y]?.[at.x]] ?? null;
const at = (x: number, y: number) => ({ x, y });

describe('which rooms get a roof', () => {
    it('one with walls, a door and a floor, of tamped earth too', () => {
        expect(roofRoomAt(plan('.......', '.####..', '.#pp#..', '.#ppD..', '.####..', '.......'), at(2, 2))?.roofed).toBe(true);
        expect(roofRoomAt(plan('.......', '.####..', '.#dd#..', '.#ddD..', '.####..', '.......'), at(2, 2))?.roofed).toBe(true);
    });

    it('not one on bare ground, and it says how much floor is missing', () => {
        const bare = roofRoomAt(plan('.......', '.####..', '.#..#..', '.#..D..', '.####..', '.......'), at(2, 2))!;
        expect(bare).toMatchObject({ closed: true, roofed: false, missing: 3 });
        const half = roofRoomAt(plan('.......', '.####..', '.#pp#..', '.#..D..', '.####..', '.......'), at(2, 2))!;
        expect(half).toMatchObject({ closed: true, roofed: false, missing: 1 });
        /* Gravel is a road, and no floor. */
        expect(roofRoomAt(plan('.......', '.####..', '.#gg#..', '.#ggD..', '.####..', '.......'), at(2, 2))?.roofed).toBe(false);
    });

    it('furniture counts as the floor it stands on, and as neither on bare ground', () => {
        const room = (thing: string) => plan('.......', '.####..', `.#${thing}.#..`, `.#p${thing}D..`, '.####..', '.......');
        expect(roofRoomAt(room('T'), at(3, 2))?.roofed).toBe(true);
        expect(roofRoomAt(room('t'), at(3, 2))).toMatchObject({ roofed: false, missing: 1 });
    });

    it('a doorway without a door closes a room, and so does a hole in its wall', () => {
        expect(roofRoomAt(plan('.......', '.#####.', '.#ppp#.', '.#ppp#.', '.##.##.', '.......', '.......'), at(2, 2))?.roofed).toBe(true);
        expect(roofRoomAt(plan('.......', '.#####.', '.#ppp#.', '.#ppp*.', '.#####.', '.......'), at(2, 2))?.roofed).toBe(true);
        /* A wall that is missing is no doorway. */
        expect(roofRoomAt(plan('.......', '.#####.', '.#ppp#.', '.#ppp#.', '.......', '.......'), at(2, 2))).toMatchObject({ closed: false, roofed: false });
        /* A yard with a tree and a way in is a yard. */
        expect(roofRoomAt(plan('.......', '.#####.', '.#ppo#.', '.#ppp#.', '.##.##.', '.......', '.......'), at(2, 2))?.roofed).toBe(false);
    });

    it('nothing on a wall, and no roof where the known ground ends', () => {
        const ground = plan('####', '#pp.', '#pp', '####');
        expect(roofRoomAt(ground, at(0, 0))).toBeNull();
        expect(roofRoomAt(ground, at(1, 1))?.roofed).toBe(false);
    });
});

describe('what a base says of roofs', () => {
    const base = createBase({ partyId: 'p', position: at(4, 4), biome: Biome.Grassland, worldSeed: 5, day: 0, bases: [] });
    const built = (from: Base, x: number, y: number, recipe: string, variant: string, cell: string) =>
        setTile(from, 0, at(x, y), { state: 'built', built: cell, recipe, variant });
    const wall = (from: Base, x: number, y: number) => built(from, x, y, 'wall', 'timber', 'timber_wall');
    /** A room of two by two inside, from (1, 1) to (4, 4), its door in the east. One wall is left out. */
    const walls = (gap: boolean): Base => {
        let out = base;
        for (let y = 1; y <= 4; y++) {
            for (let x = 1; x <= 4; x++) {
                if (x > 1 && x < 4 && y > 1 && y < 4) continue;
                if (x === 4 && y === 3) { out = built(out, x, y, 'door', 'wood', 'door'); continue; }
                if (gap && x === 1 && (y === 2 || y === 3)) continue;
                out = wall(out, x, y);
            }
        }
        return out;
    };

    it('says what a roof takes while a wall or a floor is laid, and how much is missing in a closed room', () => {
        expect(roofLine(base, 0, at(3, 3))).toBe(ROOF_SHORT);
        expect(roofLine(walls(false), 0, at(2, 2))).toBe('This room is closed. With 3 more tiles of floor it gets a roof.');
        expect(roofLine(base, 1, at(3, 3))).toBeNull();
    });

    it('says it once: when the last wall closes a room without a floor', () => {
        const before = setTile(walls(false), 0, at(1, 2), { state: 'cleared' });
        /* A hole one tile wide in a wall of a small room is a doorway already: two sides of a corner are not. */
        const open = setTile(setTile(before, 0, at(1, 1), { state: 'cleared' }), 0, at(2, 1), { state: 'cleared' });
        const closed = wall(wall(wall(open, 1, 2), 1, 1), 2, 1);
        expect(roofNews(open, closed, 0, at(2, 1))).toMatch(/closed, but it has no roof yet\. A roof needs a floor too: 3 more tiles of floor/);
        /* Closed before, or with its roof: nothing. */
        expect(roofNews(closed, built(closed, 2, 2, 'floor', 'dirt', 'dirt'), 0, at(2, 2))).toBeNull();
        let floored = open;
        [[2, 2], [3, 2], [2, 3], [3, 3]].forEach(([x, y]) => { floored = built(floored, x, y, 'floor', 'dirt', 'dirt'); });
        const done = wall(wall(wall(floored, 1, 2), 1, 1), 2, 1);
        expect(roofNews(floored, done, 0, at(2, 1))).toBeNull();
        expect(roofRoomAt(roofGroundOf(done), at(2, 2))?.roofed).toBe(true);
    });

    it('counts the floor under what stands on it', () => {
        let one = walls(false);
        [[2, 2], [3, 2]].forEach(([x, y]) => { one = built(one, x, y, 'floor', 'plank', 'planks'); });
        one = setTile(one, 0, at(2, 3), { state: 'built', built: 'forge', recipe: 'forge', variant: 'plain', under: { built: 'planks', recipe: 'floor', variant: 'plank' } });
        expect(roofRoomAt(roofGroundOf(one), at(2, 2))?.roofed).toBe(true);
    });
});
