/**
 * Lairs: very large boss rooms, offered at random to dungeons.
 *
 * Asked for as rooms about eight times the size of a typical one, in several variations. Each is
 * a design of the `lair` part (`DungeonParts.LAIR_PART`), placed by its own pass in
 * `generateDungeonLevel` — first, and far from the way in. Its heart, with the square round it
 * kept clear, is where its gargantuan master stands (see `Gargantuan.test.ts`); on the bottom
 * floor the dungeon's boss stands beside it.
 *
 * Made rarer since: one bottom floor in five, and one floor in two hundred near the surface rising
 * to one in ten deep down. So the tests below ask for a lair (`DungeonOptions.lair`) rather than
 * waiting for one.
 */

import {
    generateDungeonLevel, buildDungeonInstance, lairChance, isLairHeart, LAIR_HEART_CLEAR, LAIR_AT_BOTTOM,
    LAIR_NEAR_SURFACE, LAIR_DEEP_DOWN, DEPTH_CEILING, LAIR_ON_EVERY_FLOOR
} from '../DungeonGeneration';
import { DUNGEON_TEMPLATES_BY_PART } from '../dungeon/DungeonTemplates';
import { DUNGEON_PARTS } from '../dungeon/DungeonParts';
import { SLOT_WIDTH, SLOT_HEIGHT, doorsOf } from '../elements/Slots';
import { buildMapGrid } from '../../utils/MapGrid';
import { recordFound, secretsOn } from '../../utils/Secrets';
import { withCircuitsWorked } from '../../utils/Mechanisms';
import { MapInstance } from '../../../world/types/World';
import { getReachableCells } from '../../utils/Movement';
import { placeBoss } from '../../utils/Bosses';
import { spawnHostiles, findPlacements, LAIR_MASTER_LEVELS } from '../../utils/Spawning';
import { goalFor } from '../../../world/utils/DungeonGoals';
import { monsterRoster } from '../../../character-builder/data/Roster';
import { createRng } from '../../../../shared/utils/Rng';
import { Position, Room } from '../../../room-editor/types/Room';

const LAIRS = DUNGEON_TEMPLATES_BY_PART.get('lair') ?? [];
const TYPICAL = SLOT_WIDTH * SLOT_HEIGHT;
const SEEDS = Array.from({ length: 40 }, (_, at) => `lair-${at}`);

const heartOf = (room: Room): Position | null => {
    for (let y = 0; y < room.cells.length; y++) {
        const x = room.cells[y].findIndex(isLairHeart);
        if (x >= 0) return { x, y };
    }
    return null;
};

/** A bottom floor with a lair on it. */
const bottomFloor = (seed: string, depth = 3) =>
    generateDungeonLevel({ rng: createRng(seed), name: 'A ruin', difficulty: 5, depth, deepest: true, bottom: true, lair: true });

describe('the lair designs', () => {
    it('come in several variations', () => {
        expect(LAIRS.length).toBeGreaterThanOrEqual(6);
        expect(new Set(LAIRS.map(room => room.name)).size).toBe(LAIRS.length);
    });

    it('are each about eight times the size of a typical room', () => {
        LAIRS.forEach(room => {
            const area = room.dimensions.width * room.dimensions.height;
            expect(area / TYPICAL).toBeGreaterThan(7);
            expect(area / TYPICAL).toBeLessThan(9);
        });
    });

    it('have a doorway on every side, like every element', () => {
        LAIRS.forEach(room => expect(doorsOf(room).size).toBe(4));
    });

    /** One heart, a spawn point, with the square round it left as open floor. */
    it('mark one heart, with room round it for something four cells big', () => {
        LAIRS.forEach(room => {
            const hearts = room.cells.flat().filter(isLairHeart);
            expect(hearts).toHaveLength(1);
            expect(hearts[0].placementType).toBe('spawn_point');

            const heart = heartOf(room)!;
            for (let dy = LAIR_HEART_CLEAR.from; dy <= LAIR_HEART_CLEAR.to; dy++) {
                for (let dx = LAIR_HEART_CLEAR.from; dx <= LAIR_HEART_CLEAR.to; dx++) {
                    if (dx === 0 && dy === 0) continue;
                    const cell = room.cells[heart.y + dy][heart.x + dx];
                    expect(cell.type).toBe('floor');
                    expect(cell.placementType).toBeUndefined();
                }
            }
        });
    });

    it('are never drawn for an ordinary room', () => {
        const part = DUNGEON_PARTS.find(one => one.id === 'lair')!;
        expect(part.kind).toBe('lair');
    });
});

describe('a lair on a floor', () => {
    const lairOf = (level: ReturnType<typeof bottomFloor>) =>
        level.placements.find(placement => placement.part.kind === 'lair');

    /** As asked: one bottom floor in five, and one floor in two hundred near the surface to one in ten deep down. */
    /* Skipped while every floor is given a lair for playtesting — see `LAIR_ON_EVERY_FLOOR`. */
    (LAIR_ON_EVERY_FLOOR ? it.skip : it)('is offered at random, and rarely', () => {
        expect(LAIR_AT_BOTTOM).toBe(0.2);
        expect(lairChance(1, true)).toBe(0.2);
        expect(lairChance(1, false)).toBeCloseTo(LAIR_NEAR_SURFACE);
        expect(LAIR_NEAR_SURFACE).toBe(0.005);
        expect(lairChance(DEPTH_CEILING, false)).toBeCloseTo(LAIR_DEEP_DOWN);
        expect(LAIR_DEEP_DOWN).toBe(0.1);
        expect(lairChance(60, false)).toBeCloseTo(LAIR_DEEP_DOWN);
        expect(lairChance(5, false)).toBeGreaterThan(lairChance(2, false));

        /* And the floors bear it out: about one bottom in five over a few hundred seeds. */
        const many = Array.from({ length: 300 }, (_, at) => `rare-${at}`);
        const found = many.filter(seed => generateDungeonLevel({
            rng: createRng(seed), name: 'A ruin', difficulty: 3, depth: 2, deepest: true, bottom: true
        }).placements.some(placement => placement.part.kind === 'lair')).length;
        expect(found / many.length).toBeGreaterThan(0.12);
        expect(found / many.length).toBeLessThan(0.28);
    });

    it('can be asked for, or refused, whatever the seed says', () => {
        SEEDS.slice(0, 8).forEach(seed => {
            expect(lairOf(bottomFloor(seed))).toBeDefined();
            expect(lairOf(generateDungeonLevel({
                rng: createRng(seed), name: 'A ruin', difficulty: 5, depth: 3, deepest: true, bottom: true, lair: false
            }))).toBeUndefined();
        });
    });

    it('is placed whole, apart from every other room, and never as the room the party arrives in', () => {
        SEEDS.forEach(seed => {
            const level = bottomFloor(seed);
            const lair = lairOf(level);
            if (!lair) return;
            const { width, height } = level.room.dimensions;

            expect(level.placements[0]).not.toBe(lair);
            expect(lair.rect.x).toBeGreaterThan(0);
            expect(lair.rect.y).toBeGreaterThan(0);
            expect(lair.rect.x + lair.rect.width).toBeLessThan(width);
            expect(lair.rect.y + lair.rect.height).toBeLessThan(height);
            level.placements.filter(one => one !== lair).forEach(other => {
                const apart = other.rect.x + other.rect.width <= lair.rect.x
                    || lair.rect.x + lair.rect.width <= other.rect.x
                    || other.rect.y + other.rect.height <= lair.rect.y
                    || lair.rect.y + lair.rect.height <= other.rect.y;
                expect(apart).toBe(true);
            });
        });
    });

    /** With secret doors open and gates worked, as `DungeonLibrary.test` asks it of every floor. */
    it('is joined to the rest of the floor: everything walkable is reachable from the way in', () => {
        let seen = 0;
        SEEDS.forEach(seed => {
            const level = bottomFloor(seed);
            seen++;
            const { room, entry } = level;
            const instance: MapInstance = {
                id: 'i', locationId: 'l', name: room.name, level: 1, seed: 1,
                rooms: [{ instanceId: 'i_r0', roomTemplateId: room.id, origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
                connections: [], entities: []
            };
            const templates = new Map([[room.id, room]]);
            const grid = buildMapGrid(
                withCircuitsWorked(recordFound(instance, templates, secretsOn(instance, templates)), templates), templates);
            const walkable = room.cells.flat().filter(cell => cell.walkable).length;
            expect(getReachableCells(grid, entry, 60_000).length + 1).toBe(walkable);
        });
        expect(seen).toBe(SEEDS.length);
    });

    it('keeps the way down out of the lair, so going deeper never means going through it', () => {
        SEEDS.forEach(seed => {
            const level = generateDungeonLevel({
                rng: createRng(seed), name: 'A ruin', difficulty: 5, depth: 6, deepest: false, bottom: false, lair: true
            });
            const lair = lairOf(level);
            if (!lair || level.placements.length < 3) return;
            level.descents.forEach(at => {
                const inside = at.x >= lair.rect.x && at.x < lair.rect.x + lair.rect.width
                    && at.y >= lair.rect.y && at.y < lair.rect.y + lair.rect.height;
                expect(inside).toBe(false);
            });
        });
    });

    it('keeps its heart and the square round it clear on the finished floor', () => {
        SEEDS.forEach(seed => {
            const level = bottomFloor(seed);
            if (!lairOf(level)) return;
            const heart = heartOf(level.room)!;
            expect(heart).not.toBeNull();
            for (let dy = LAIR_HEART_CLEAR.from; dy <= LAIR_HEART_CLEAR.to; dy++) {
                for (let dx = LAIR_HEART_CLEAR.from; dx <= LAIR_HEART_CLEAR.to; dx++) {
                    if (dx === 0 && dy === 0) continue;
                    const cell = level.room.cells[heart.y + dy][heart.x + dx];
                    expect(cell.walkable).toBe(true);
                    expect(cell.placementType).toBeUndefined();
                    expect(cell.type).not.toBe('exit');
                }
            }
        });
    });
});

describe('who stands in a lair', () => {
    /** Every floor of a few dungeons, with the boss placed as the game places it. */
    const dungeons = SEEDS.slice(0, 24).map(seed => {
        const location = { id: `loc_${seed}`, kind: 'dungeon', name: 'A ruin', seed: 7 };
        const built = buildDungeonInstance({
            rng: createRng(seed), locationId: location.id, name: 'A ruin', difficulty: 6, lairAtBottom: true
        });
        const templates = new Map(built.rooms.map(room => [room.id, room]));
        return { location, built, templates, goal: goalFor(location as never, monsterRoster()) };
    });

    /** The heart is the gargantuan master's; the boss the world named stands at its side. */
    it('puts the boss beside the heart of a lair at the bottom, in the lair', () => {
        let seen = 0;
        dungeons.forEach(({ location, built, templates, goal }) => {
            built.instances.forEach(instance => {
                const heart = findPlacements(instance, templates).find(marker => marker.properties?.lair === true);
                const boss = placeBoss({
                    location, goal, instance, siblings: built.instances, templates,
                    rng: createRng(1), difficulty: 6
                });
                if (!boss || !heart) return;
                seen++;
                expect(boss.entity.position).not.toEqual(heart.position);
                const apart = Math.max(Math.abs(boss.entity.position.x - heart.position.x),
                    Math.abs(boss.entity.position.y - heart.position.y));
                expect(apart).toBeLessThan(20);
            });
        });
        expect(seen).toBeGreaterThan(5);
    });

    it('raises whatever holds a lair where the boss is not, as a captain is raised', () => {
        let seen = 0;
        dungeons.forEach(({ built, templates }) => {
            built.instances.forEach(instance => {
                const heart = findPlacements(instance, templates).find(marker => marker.properties?.lair === true);
                if (!heart) return;
                const spawn = spawnHostiles({ instance, templates, rng: createRng(2), difficulty: 4 });
                const master = spawn.entities.find(entity =>
                    entity.position.x === heart.position.x && entity.position.y === heart.position.y);
                const monster = spawn.monsters.find(one => one.id === master?.characterId);
                expect(monster).toBeDefined();
                expect(monster!.level).toBeGreaterThanOrEqual(4 + LAIR_MASTER_LEVELS - 1);
                seen++;
            });
        });
        expect(seen).toBeGreaterThan(0);
    });
});
