/**
 * Ground that rises and falls, and building on it: `data/BaseRelief.ts` and `utils/Levels.ts`.
 */

import { Position } from '../../room-editor/types/Room';
import { Biome } from '../../world/types/Biome';
import { climbable, WALK_UP, wayOf } from '../../game-map/utils/Relief';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { findPath } from '../../game-map/utils/Movement';
import { baseLevelAt, buildBaseMap } from '../data/BaseMap';
import { HIGHEST_LEDGE } from '../data/BaseRelief';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base } from '../types/Base';
import { isClearedAtStart, setLevel, setTile } from '../utils/BaseTiles';
import { buildRefusal, finishBuild, takeDownTile } from '../utils/Construction';
import { createBase } from '../utils/Founding';
import { baseGround, groundLine, LEVEL_MOST, levelRefusal } from '../utils/Levels';

const found = (biome: Biome, seed = 3): Base =>
    createBase({ partyId: 'party', position: { x: seed, y: 7 }, biome, worldSeed: 40 + seed, day: 1, bases: [] });
/** A base with its cleared ground as level as a table, to raise by hand. */
const table = (): Base => {
    let base = found(Biome.Grassland);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) base = setLevel(base, 0, { x, y }, 0);
    return base;
};
const raised = (base: Base, cells: Position[], level: number): Base => cells.reduce((after, at) => setLevel(after, 0, at, level), base);
const build = (base: Base, recipe: string, variant: string, position: Position): Base => {
    const made = tileRecipe(recipe)!;
    return finishBuild({ base, depth: 0, position, recipe: made, choice: materialChoice(made, variant)!, members: [], items: [] }).base;
};
const refusal = (base: Base, recipe: string, variant: string, position: Position): string | null => {
    const made = tileRecipe(recipe)!;
    return buildRefusal({ base, depth: 0, position, recipe: made, choice: materialChoice(made, variant)! });
};
const row = (y: number, from: number, to: number): Position[] => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y }));

describe('the ground of a base', () => {
    const lands = [Biome.Grassland, Biome.Forest, Biome.Hills, Biome.Mountains, Biome.Desert, Biome.Swamp, Biome.Coast, Biome.Tundra];

    it('rises and falls where a base is founded now, and is level where one was founded before', () => {
        const base = found(Biome.Hills);
        const around: number[] = [];
        for (let y = -20; y < 36; y++) for (let x = -20; x < 36; x++) around.push(baseLevelAt(base, 0, { x, y }));
        expect(new Set(around).size).toBeGreaterThan(4);
        expect(baseLevelAt(base, 1, { x: 30, y: 30 })).toBe(0);
        /* The same each time, whoever asks first. */
        expect(baseLevelAt(found(Biome.Hills), 0, { x: 30, y: -12 })).toBe(baseLevelAt(base, 0, { x: 30, y: -12 }));

        const { relief: _relief, ...old } = base;
        void _relief;
        for (let y = -20; y < 36; y++) expect(baseLevelAt(old, 0, { x: 28, y })).toBe(0);
        expect(buildBaseMap(old).room.heights).toBeUndefined();
        expect(buildBaseMap(base).room.heights).toHaveLength(16);
    });

    it('lets everybody walk all over what is cleared from the first day, in every land', () => {
        lands.forEach(biome => [1, 2, 3, 4, 5].forEach(seed => {
            const base = found(biome, seed);
            const ground = baseGround(base, 0);
            const seen = new Set(['8,10']);
            const queue: Position[] = [{ x: 8, y: 10 }];
            expect(baseLevelAt(base, 0, { x: 8, y: 8 })).toBe(0);
            while (queue.length > 0) {
                const at = queue.pop()!;
                [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
                    const next = { x: at.x + dx, y: at.y + dy };
                    if (!isClearedAtStart(next) || seen.has(`${next.x},${next.y}`) || !climbable(ground, at, next)) return;
                    seen.add(`${next.x},${next.y}`);
                    queue.push(next);
                });
            }
            expect(seen.size).toBe(256);
        }));
    });
});

describe('a building on uneven ground', () => {
    it('stands on the level of its first tile: the next ones are dug down or filled up to it', () => {
        const base = raised(table(), row(3, 5, 7), 2);
        const wall = build(base, 'wall', 'timber', { x: 4, y: 3 });
        expect(baseLevelAt(wall, 0, { x: 4, y: 3 })).toBe(0);
        expect(refusal(wall, 'wall', 'timber', { x: 5, y: 3 })).toBeNull();
        expect(groundLine(wall, 0, { x: 5, y: 3 }, tileRecipe('wall'))).toBe('The ground is dug down 1 meter, level with what stands beside it.');
        const longer = build(wall, 'wall', 'timber', { x: 5, y: 3 });
        expect(baseLevelAt(longer, 0, { x: 5, y: 3 })).toBe(0);
        expect(groundLine(longer, 0, { x: 4, y: 4 }, tileRecipe('floor'))).toBeNull();
        /* What is no part of a house stands on the ground as it is. */
        expect(groundLine(longer, 0, { x: 6, y: 3 }, tileRecipe('fence'))).toBeNull();
        /* And it stays so when the wall is gone. */
        const down = takeDownTile({ base: longer, depth: 0, position: { x: 5, y: 3 }, items: [] });
        expect(down.ok && baseLevelAt(down.base, 0, { x: 5, y: 3 })).toBe(0);
    });

    it('is refused, and says why, where the ground is too far off', () => {
        const wall = build(raised(table(), row(3, 5, 7), LEVEL_MOST + 1), 'wall', 'timber', { x: 4, y: 3 });
        expect(refusal(wall, 'wall', 'timber', { x: 5, y: 3 })).toMatch(/2 meters above what stands beside it/);
        expect(refusal(wall, 'wall', 'timber', { x: 6, y: 3 })).toBeNull();
    });

    it('has all of a thing that is wider than a tile on one level', () => {
        const base = raised(table(), [{ x: 5, y: 3 }], 1);
        const forge = build(base, 'forge', 'plain', { x: 4, y: 3 });
        expect(baseLevelAt(forge, 0, { x: 5, y: 3 })).toBe(baseLevelAt(forge, 0, { x: 4, y: 3 }));
    });
});

describe('stairs', () => {
    const ledge = (): Base => raised(table(), [...row(2, 0, 15), ...row(1, 0, 15), ...row(0, 0, 15)], 3);

    it('go at the foot of a ledge, turn to it by themselves, and make a way up where there was none', () => {
        const base = ledge();
        const grid = (of: Base) => { const map = buildBaseMap(of); return buildMapGrid(map.instance, new Map(map.rooms.map(room => [room.id, room]))); };
        expect(findPath(grid(base), { x: 4, y: 5 }, { x: 4, y: 1 })).toBeNull();
        expect(refusal(base, 'stairs', 'timber', { x: 4, y: 3 })).toBeNull();
        const built = build(base, 'stairs', 'timber', { x: 4, y: 3 });
        expect(wayOf(baseGround(built, 0), { x: 4, y: 3 })).toBe(0);
        const path = findPath(grid(built), { x: 4, y: 5 }, { x: 4, y: 1 })!;
        expect(path).toEqual(expect.arrayContaining([{ x: 4, y: 3 }, { x: 4, y: 2 }]));
        /* To the other side as well: down in the west, up in the east. */
        const east = build(raised(table(), Array.from({ length: 16 }, (_, y) => ({ x: 12, y })), 2), 'stairs', 'stone', { x: 11, y: 6 });
        expect(wayOf(baseGround(east, 0), { x: 11, y: 6 })).toBe(1);
    });

    it('are refused with the reason where there is nothing to climb, too much, or no room', () => {
        const base = ledge();
        expect(refusal(base, 'stairs', 'timber', { x: 4, y: 6 })).toMatch(/nothing to climb/);
        expect(refusal(base, 'stairs', 'timber', { x: 4, y: 2 })).toMatch(/nothing to climb/);
        expect(refusal(raised(base, row(2, 0, 15), 6), 'stairs', 'timber', { x: 4, y: 3 })).toMatch(/2 meters one flight climbs/);
        const blocked = setTile(base, 0, { x: 4, y: 4 }, { state: 'built', built: 'timber_wall', recipe: 'wall', variant: 'timber' });
        expect(refusal(blocked, 'stairs', 'timber', { x: 4, y: 3 })).toMatch(/clear ground/);
        /* On a base with level ground they are refused as well, and not only on hills. */
        const { relief: _relief, ...old } = table();
        void _relief;
        expect(levelRefusal(old, 0, { x: 4, y: 3 }, tileRecipe('stairs'))).toMatch(/nothing to climb/);
        expect(levelRefusal(old, 0, { x: 4, y: 3 }, tileRecipe('wall'))).toBeNull();
    });

    it('are never what keeps somebody in: no ledge of the land itself is too high to jump up', () => {
        let ledges = 0;
        [found(Biome.Mountains, 2), found(Biome.Hills, 4), found(Biome.Forest, 1)].forEach(base => {
            for (let y = -24; y < 40; y++) {
                for (let x = -24; x < 40; x++) {
                    const rise = Math.max(...[{ x: x + 1, y }, { x, y: y + 1 }].map(at => Math.abs(baseLevelAt(base, 0, { x, y }) - baseLevelAt(base, 0, at))));
                    if (rise > WALK_UP) ledges++;
                    expect(rise).toBeLessThanOrEqual(HIGHEST_LEDGE);
                }
            }
        });
        expect(ledges).toBeGreaterThan(5);
    });
});
