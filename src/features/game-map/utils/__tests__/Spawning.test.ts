import { findPlacements, createMonster, spawnHostiles, markPlacementsConsumed, placeQuarry } from '../Spawning';
import { monsterRoster } from '../../../character-builder/data/Roster';
import { rollMonsterDrops, rollChestContents, rollFloorItem } from '../Loot';
import { STARTER_ROOMS, buildStarterSession } from '../../data/StarterMaps';
import { createRng } from '../../../../shared/utils/Rng';
import { Item } from '../../../items/types/Item';

const templates = new Map(STARTER_ROOMS.map(room => [room.id, room]));

const catalog: Item[] = [
    { id: 'w1', name: 'Longsword', weight: 8, category: 'Weapon', damage: '1d8' },
    { id: 'w2', name: 'Dagger', weight: 2, category: 'Weapon', damage: '1d4' },
    { id: 'a1', name: 'Chainmail', weight: 25, category: 'Armor', armorValue: 5 },
    { id: 'f1', name: 'Bread', weight: 1, category: 'Food' },
    { id: 'g1', name: 'Rope', weight: 10, category: 'General Gear' },
    { id: 'c1', name: 'Gold Coin', weight: 0, category: 'Currency' },
    { id: 'm1', name: 'Bandage', weight: 1, category: 'Medical Supplies' }
];

const undercroftInstance = () =>
    buildStarterSession({ partyId: 'p', seed: 7, memberIds: ['hero'], worldId: 'world_test', worldPosition: { x: 0, y: 0 } })
        .mapInstances.find(m => m.level === 1)!;

describe('Spawning', () => {
    describe('findPlacements', () => {
        it('finds the markers authored in the starter dungeon', () => {
            const markers = findPlacements(undercroftInstance(), templates);
            const kinds = markers.map(m => m.placement).sort();

            expect(kinds).toEqual(['spawn_point', 'treasure_chest']);
        });

        it('reports markers in map space, offset by the room origin', () => {
            const instance = undercroftInstance();
            instance.rooms[0].origin = { x: 100, y: 200 };

            const spawn = findPlacements(instance, templates).find(m => m.placement === 'spawn_point')!;
            expect(spawn.position.x).toBeGreaterThanOrEqual(100);
            expect(spawn.position.y).toBeGreaterThanOrEqual(200);
        });

        it('gives each marker a stable id', () => {
            const first = findPlacements(undercroftInstance(), templates).map(m => m.id);
            const second = findPlacements(undercroftInstance(), templates).map(m => m.id);
            expect(first).toEqual(second);
            expect(new Set(first).size).toBe(first.length);
        });

        it('ignores rooms with a missing template', () => {
            const instance = undercroftInstance();
            instance.rooms[0].roomTemplateId = 'nope';
            expect(findPlacements(instance, templates)).toEqual([]);
        });

        it('finds nothing in a room with no markers', () => {
            const town = buildStarterSession({ partyId: 'p', seed: 1, memberIds: [], worldId: 'world_test', worldPosition: { x: 0, y: 0 } })
                .mapInstances.find(m => m.level === 0)!;
            const markers = findPlacements(town, templates);
            // The town square has an npc_location but no spawn point.
            expect(markers.every(m => m.placement !== 'spawn_point')).toBe(true);
        });
    });

    describe('createMonster', () => {
        it('builds a valid monster character', () => {
            const monster = createMonster(createRng('m1'), 1);

            expect(monster.controlType).toBe('monster');
            expect(monster.maxHealth).toBeGreaterThan(0);
            expect(monster.currentHealth).toBe(monster.maxHealth);
            expect(monster.attributes).toBeDefined();
            expect(monster.race).toBeDefined();
        });

        it('is reproducible from the same seed', () => {
            const a = createMonster(createRng('same'), 1);
            const b = createMonster(createRng('same'), 1);

            expect(a.race.id).toBe(b.race.id);
            expect(a.attributes).toEqual(b.attributes);
            expect(a.maxHealth).toBe(b.maxHealth);
        });

        it('differs across seeds', () => {
            const races = ['s1', 's2', 's3', 's4', 's5']
                .map(seed => createMonster(createRng(seed), 1).race.id);
            expect(new Set(races).size).toBeGreaterThan(1);
        });

        it('scales health with difficulty', () => {
            const weak = createMonster(createRng('x'), 1);
            const strong = createMonster(createRng('x'), 6);

            expect(strong.level).toBeGreaterThan(weak.level);
            expect(strong.maxHealth).toBeGreaterThan(weak.maxHealth);
        });
    });

    describe('spawnHostiles', () => {
        it('spawns one hostile per spawn point', () => {
            const result = spawnHostiles({
                instance: undercroftInstance(),
                templates,
                rng: createRng('spawn')
            });

            expect(result.entities).toHaveLength(1);
            expect(result.monsters).toHaveLength(1);
            expect(result.entities[0].faction).toBe('hostile');
            expect(result.consumed).toHaveLength(1);
        });

        it('places the hostile on the authored marker cell', () => {
            const instance = undercroftInstance();
            const marker = findPlacements(instance, templates).find(m => m.placement === 'spawn_point')!;
            const result = spawnHostiles({ instance, templates, rng: createRng('spawn') });

            expect(result.entities[0].position).toEqual(marker.position);
        });

        it('is reproducible from the same seed', () => {
            const first = spawnHostiles({ instance: undercroftInstance(), templates, rng: createRng('fixed') });
            const second = spawnHostiles({ instance: undercroftInstance(), templates, rng: createRng('fixed') });

            expect(first.monsters[0].race.id).toBe(second.monsters[0].race.id);
            expect(first.entities[0].position).toEqual(second.entities[0].position);
        });

        it('does not respawn consumed markers', () => {
            const instance = undercroftInstance();
            const first = spawnHostiles({ instance, templates, rng: createRng('a') });
            const cleared = markPlacementsConsumed(instance, first.consumed);

            const second = spawnHostiles({ instance: cleared, templates, rng: createRng('a') });

            expect(second.entities).toEqual([]);
            expect(second.monsters).toEqual([]);
        });

        it('records consumption without mutating the original instance', () => {
            const instance = undercroftInstance();
            const result = spawnHostiles({ instance, templates, rng: createRng('a') });
            const cleared = markPlacementsConsumed(instance, result.consumed);

            expect(instance.rooms[0].consumedPlacements).toEqual([]);
            expect(cleared.rooms[0].consumedPlacements).toEqual(result.consumed);
        });

        it('is idempotent when marking the same placements twice', () => {
            const instance = undercroftInstance();
            const result = spawnHostiles({ instance, templates, rng: createRng('a') });
            const once = markPlacementsConsumed(instance, result.consumed);
            const twice = markPlacementsConsumed(once, result.consumed);

            expect(twice.rooms[0].consumedPlacements).toHaveLength(result.consumed.length);
        });
    });
});

describe('what a job sent the party for', () => {
    it('is there on a floor too mild to send it by itself', () => {
        /* The first floor near the start is of level two, whose worst are of the first tier; the job may name one of the third. */
        const race = monsterRoster().find(one => one.threat === 3)!;
        const { monsters } = placeQuarry({ instance: undercroftInstance(), templates, race, count: 3, difficulty: 2, rng: createRng('job'), from: { x: 0, y: 0 } });
        expect(monsters.map(one => one.race?.id)).toEqual([race.id, race.id, race.id]);
        expect(monsters.every(one => one.level === 2)).toBe(true);
    });
});

describe('Loot', () => {
    it('drops items reproducibly from the same seed', () => {
        const a = rollMonsterDrops({ rng: createRng('loot'), catalog, monsterLevel: 3 });
        const b = rollMonsterDrops({ rng: createRng('loot'), catalog, monsterLevel: 3 });
        expect(a.map(i => i.id)).toEqual(b.map(i => i.id));
    });

    it('only ever drops items from the catalog', () => {
        const ids = new Set(catalog.map(i => i.id));
        for (let i = 0; i < 60; i++) {
            rollMonsterDrops({ rng: createRng(`s${i}`), catalog, monsterLevel: 2 })
                .forEach(item => expect(ids.has(item.id)).toBe(true));
        }
    });

    it('sometimes drops nothing — drops are not guaranteed', () => {
        const results = Array.from({ length: 60 }, (_, i) =>
            rollMonsterDrops({ rng: createRng(`n${i}`), catalog, monsterLevel: 1 })
        );
        expect(results.some(drop => drop.length === 0)).toBe(true);
        expect(results.some(drop => drop.length > 0)).toBe(true);
    });

    it('drops nothing from a creature that owns nothing', () => {
        for (const category of ['Beasts', 'Swarms', 'Elementals', 'Constructs', 'Spirits']) {
            for (let i = 0; i < 30; i++) {
                expect(rollMonsterDrops({
                    rng: createRng(`${category}${i}`), catalog, monsterLevel: 5, category
                })).toEqual([]);
            }
        }
    });

    it('still drops from a creature that carries things, or one the table does not know', () => {
        const drops = (category?: string) => Array.from({ length: 30 }, (_, i) =>
            rollMonsterDrops({ rng: createRng(`c${i}`), catalog, monsterLevel: 3, category }));

        expect(drops('Humanoids').some(one => one.length > 0)).toBe(true);
        expect(drops('Something New').some(one => one.length > 0)).toBe(true);
        expect(drops().some(one => one.length > 0)).toBe(true);
    });

    it('handles an empty catalog safely', () => {
        expect(rollMonsterDrops({ rng: createRng('x'), catalog: [], monsterLevel: 1 })).toEqual([]);
        expect(rollChestContents({ rng: createRng('x'), catalog: [] })).toEqual([]);
        expect(rollFloorItem({ rng: createRng('x'), catalog: [] })).toBeNull();
    });

    it('always puts something in a chest', () => {
        for (let i = 0; i < 30; i++) {
            expect(rollChestContents({ rng: createRng(`c${i}`), catalog }).length).toBeGreaterThan(0);
        }
    });

    it('spans several categories rather than only weapons', () => {
        const categories = new Set<string>();
        for (let i = 0; i < 80; i++) {
            rollChestContents({ rng: createRng(`cat${i}`), catalog, difficulty: 4 })
                .forEach(item => categories.add(item.category));
        }
        // Charter: loot is horizontal — a spread of tools, not a power ladder.
        expect(categories.size).toBeGreaterThan(2);
    });

    it('scales chest size with difficulty', () => {
        const small = Array.from({ length: 30 }, (_, i) =>
            rollChestContents({ rng: createRng(`d${i}`), catalog, difficulty: 1 }).length);
        const large = Array.from({ length: 30 }, (_, i) =>
            rollChestContents({ rng: createRng(`d${i}`), catalog, difficulty: 8 }).length);

        const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
        expect(average(large)).toBeGreaterThan(average(small));
    });

    it('returns a single floor item', () => {
        const item = rollFloorItem({ rng: createRng('floor'), catalog });
        expect(item).not.toBeNull();
        expect(catalog.map(i => i.id)).toContain(item!.id);
    });
});
