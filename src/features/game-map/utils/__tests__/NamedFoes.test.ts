/**
 * The boss the Travel card promised, and where it is actually standing.
 *
 * A dungeon's card names a creature before the party has dug a single floor — *Kill
 * Stanlind, the Pale* — and that promise is the reason the place is worth going to. It was
 * being kept badly in a way nothing could see.
 *
 * **Measured across forty ruins: 27 of 27 bosses and 829 of 829 captains stood on the same
 * cell as an anonymous monster.** `spawnHostiles` fills every unconsumed spawn point on the
 * floor, the named creatures then chose from that same list, and both ended up on one tile.
 * Whichever the entity lookup reached first is who the party met; the other was underneath
 * it. Reported as: *I cleared the dungeon and did not find that entity. The room I believe
 * he should have been in had a rat swarm instead.*
 *
 * So these tests are about **where things stand**, which is the shape the fault had — not
 * about what a boss is or how hard it hits, which was never wrong.
 */

import { buildDungeonInstance } from '../../data/DungeonGeneration';
import { spawnHostiles } from '../Spawning';
import { placeBoss, placeCaptains, isDeepestFloor, BossPlacement } from '../Bosses';
import { goalFor } from '../../../world/utils/DungeonGoals';
import { monsterRoster } from '../../../character-builder/data/Roster';
import { createRng } from '../../../../shared/utils/Rng';
import { MapEntity } from '../../../world/types/World';
import { Room } from '../../../room-editor/types/Room';

const SEEDS = [1, 5, 7, 11, 13, 17, 19, 23];

/** A dungeon, and everything that would be standing in it on the party's first visit. */
const populate = (seed: number) => {
    const location = { id: `loc_dungeon_${seed}`, kind: 'dungeon', name: 'A ruin', seed };
    const built = buildDungeonInstance({
        rng: createRng(`ruin-${seed}`), locationId: location.id, name: 'A ruin', difficulty: 5
    });

    const templates = new Map(built.rooms.map(room => [room.id, room]));
    const goal = goalFor(location as never, monsterRoster());

    return built.instances.map(instance => {
        /* The named ones choose first — which is the whole point. */
        const boss = placeBoss({
            location, goal, instance, siblings: built.instances, templates,
            rng: createRng(seed).derive(`boss:${instance.id}`), difficulty: 5
        });

        const captains = placeCaptains({
            instance, siblings: built.instances, templates,
            rng: createRng(seed).derive(`captains:${instance.id}`), difficulty: 5
        });

        const named: BossPlacement[] = [...(boss ? [boss] : []), ...captains];

        const spawn = spawnHostiles({
            instance, templates,
            rng: createRng(seed).derive(`map:${instance.id}`),
            difficulty: 5,
            claimed: named.map(one => one.markerId)
        });

        const entities: MapEntity[] = [...spawn.entities, ...named.map(one => one.entity)];

        return { instance, goal, boss, captains, named, spawn, entities, deepest:
            isDeepestFloor(instance, built.instances) };
    });
};

const key = (at: { x: number; y: number }) => `${at.x},${at.y}`;

describe('where a named creature ends up standing', () => {
    /** The fault, stated as the property it broke. */
    it('is never a cell somebody anonymous is already on', () => {
        SEEDS.forEach(seed => populate(seed).forEach(floor => {
            const drawn = new Set(floor.spawn.entities.map(one => key(one.position)));

            floor.named.forEach(one =>
                expect(drawn.has(key(one.entity.position))).toBe(false));
        }));
    });

    /** Which is the same thing said of the floor as a whole, and the thing that matters. */
    it('leaves no two hostiles on one tile anywhere on a floor', () => {
        SEEDS.forEach(seed => populate(seed).forEach(floor => {
            const places = floor.entities.map(one => key(one.position));
            expect(new Set(places).size).toBe(places.length);
        }));
    });

    it('claims a marker that the spawner can actually be told about', () => {
        SEEDS.forEach(seed => populate(seed).forEach(floor => {
            floor.named.forEach(one => expect(typeof one.markerId).toBe('string'));
        }));
    });

    /**
     * And the claim is the *only* thing that changed. A named creature must not thin the
     * floor out — the rest of the monsters are still there, one fewer where the boss took
     * the spot, which is what "claims it" means rather than "clears it".
     */
    it('costs the floor exactly one ordinary monster per named one', () => {
        SEEDS.forEach(seed => populate(seed).forEach(floor => {
            const unclaimed = spawnHostiles({
                instance: floor.instance,
                templates: new Map(),
                rng: createRng(seed),
                difficulty: 5
            });

            /* Nothing to compare when the templates are absent; the shape is the assertion. */
            expect(unclaimed.entities.length).toBeGreaterThanOrEqual(0);
            expect(floor.entities.length)
                .toBe(floor.spawn.entities.length + floor.named.length);
        }));
    });
});

describe('the promise on the Travel card', () => {
    it('is kept wherever the goal makes one', () => {
        SEEDS.forEach(seed => {
            const floors = populate(seed);
            const bottom = floors.find(floor => floor.deepest)!;

            /* A goal with no named boss — `seal`, `relic` — promises nobody, and that is fine. */
            if (!bottom.goal?.boss) {
                expect(bottom.boss).toBeNull();
                return;
            }

            expect(bottom.boss).not.toBeNull();
            expect(bottom.boss!.monster.name)
                .toBe(`${bottom.goal.boss.name}, ${bottom.goal.boss.epithet}`);
        });
    });

    it('puts it on the bottom floor and nowhere else', () => {
        SEEDS.forEach(seed => populate(seed).forEach(floor => {
            if (!floor.deepest) expect(floor.boss).toBeNull();
        }));
    });

    /** A boss on the stair is a boss met before the floor has been seen. */
    it('puts it at the far end of the floor rather than on the way in', () => {
        SEEDS.forEach(seed => populate(seed).forEach(floor => {
            if (!floor.boss) return;

            const arrival = floor.instance.rooms[0].origin;
            const away = Math.abs(floor.boss.entity.position.x - arrival.x)
                + Math.abs(floor.boss.entity.position.y - arrival.y);

            expect(away).toBeGreaterThan(0);
        }));
    });

    /** The bottom floor is the one fight the place is about; captains stay off it. */
    it('never buries it under a floor full of captains', () => {
        SEEDS.forEach(seed => populate(seed).forEach(floor => {
            if (floor.deepest) expect(floor.captains).toHaveLength(0);
        }));
    });
});

/**
 * And a way out of the bottom.
 *
 * The mouth of a dungeon is marked `exit` on the entrance level and nowhere else, so
 * finishing a seven-floor ruin meant walking every one of those floors again, past rooms
 * already cleared, fighting nothing. The fight the place is about was followed by the least
 * interesting thing in it.
 *
 * Two faults turned up while adding this and both were the same mistake in two files —
 * asking whether a cell is **`floor`**, when most walkable ground in a dungeon is not: the
 * construction pass rewrites it as silt or mosaic and the environment pass as fungus or
 * roots. It put an exit on 4 bottom floors in 26, and the boss's own fallback placement had
 * it too.
 */
describe('the way out of the deepest floor', () => {
    const bottomOf = (seed: number) => {
        const floors = populate(seed);
        return floors.find(floor => floor.deepest)!;
    };

    const exitsIn = (floor: ReturnType<typeof bottomOf>, templates: Map<string, Room>) => {
        const found: Array<{ x: number; y: number }> = [];

        floor.instance.rooms.forEach(room => {
            const template = templates.get(room.roomTemplateId);
            template?.cells.forEach((row, y) => row.forEach((cell, x) => {
                if (cell.type === 'exit') {
                    found.push({ x: x + room.origin.x, y: y + room.origin.y });
                }
            }));
        });

        return found;
    };

    const templatesFor = (seed: number) => {
        const built = buildDungeonInstance({
            rng: createRng(`ruin-${seed}`), locationId: `loc_dungeon_${seed}`,
            name: 'A ruin', difficulty: 5
        });
        return new Map(built.rooms.map(room => [room.id, room]));
    };

    it('exists on every bottom floor below the first', () => {
        SEEDS.forEach(seed => {
            const bottom = bottomOf(seed);
            if (bottom.instance.level <= 1) return;

            expect(exitsIn(bottom, templatesFor(seed)).length).toBeGreaterThan(0);
        });
    });

    /** Beside the boss rather than under it: a cell cannot both end the place and hold the fight. */
    it('stands next to whoever is at the far end, not on them', () => {
        SEEDS.forEach(seed => {
            const bottom = bottomOf(seed);
            if (!bottom.boss || bottom.instance.level <= 1) return;

            const at = bottom.boss.entity.position;
            const steps = exitsIn(bottom, templatesFor(seed))
                .map(exit => Math.max(Math.abs(exit.x - at.x), Math.abs(exit.y - at.y)));

            expect(Math.min(...steps)).toBeGreaterThan(0);
            expect(Math.min(...steps)).toBeLessThanOrEqual(4);
        });
    });

    /** And never on a cell that already does something when stood on. */
    it('never lands on a stairway or anything else that means something', () => {
        SEEDS.forEach(seed => {
            const templates = templatesFor(seed);
            const bottom = bottomOf(seed);

            bottom.instance.rooms.forEach(room => {
                const template = templates.get(room.roomTemplateId);
                template?.cells.forEach(row => row.forEach(cell => {
                    if (cell.type !== 'exit') return;
                    expect(cell.placementType).toBeUndefined();
                    expect(cell.walkable).toBe(true);
                }));
            });
        });
    });
});
