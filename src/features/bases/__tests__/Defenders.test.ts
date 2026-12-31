/**
 * Defenders and defensive tiles: Militia and a Watch and their room, where the stationed take
 * their stand when a raid comes, the tower's bow, a Militia member's armour, a Healer after the
 * raid, traps, the Watch's warning, and lanterns and braziers against the night.
 */

import {
    musterDefenders, militiaArmour, armForTower, returnTowerBow, tendAfterRaid, isDefender, defenderEntityId, TOWER_BOW
} from '../utils/Defenders';
import { trapAt, springTrap, rearmTraps } from '../utils/Traps';
import { announceRaid, announcement, raidAlert, raidSide, raidMakeup, raidEntrances, entranceRng, layerCore } from '../utils/Raids';
import { roleSlots } from '../utils/Roles';
import { assignPurpose, detectBuildings } from '../utils/Buildings';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, storedTile, tileKey } from '../utils/BaseTiles';
import { buildBaseMap } from '../data/BaseMap';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { CELL_TYPES, Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { lampsOn, isDark } from '../../game-map/utils/Light';
import { resolveAttack } from '../../game-map/utils/Combat';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (): Base => createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Hills, worldSeed: 12345, day: 3, bases: [] });
const built = (recipe: string, variant: string): BaseTile => {
    const choice = materialChoice(tileRecipe(recipe)!, variant)!;
    return { state: 'built', built: choice.cell, recipe, variant };
};
const put = (base: Base, at: Position, tile: BaseTile): Base => setTile(base, 0, at, tile);
const person = (id: string, health = 20, skills: Record<string, number> = {}): Character => ({
    ...makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) }),
    skills: Object.fromEntries(Object.entries(skills).map(([skill, level]) => [skill, { level, experience: 0 } as never])),
    currentHealth: health, maxHealth: 20
});
const staffed = (base: Base, ...stations: Array<[string, string | null, Position?]>): Base => ({
    ...base,
    stationed: stations.map(([characterId, role, at]): BaseStation => ({ characterId, since: 3, at: at ?? { x: 2, y: 2 }, role }))
});
const gridOf = (base: Base) => {
    const map = buildBaseMap(base);
    return buildMapGrid(map.instance, new Map(map.rooms.map(room => [room.id, room])));
};

/** A walled barracks with two beds, from one corner to the other, its door in the south wall. */
const barracks = (base: Base, from: Position, to: Position): Base => {
    let out = base;
    const door = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) {
        if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
        out = put(out, { x, y }, x === door.x && y === door.y ? built('door', 'wood') : built('wall', 'timber'));
    }
    out = put(put(out, { x: from.x + 1, y: from.y + 1 }, built('bed', 'wood')), { x: from.x + 2, y: from.y + 1 }, built('bed', 'wood'));
    const building = detectBuildings(out)[0];
    return assignPurpose(out, building.id, 'barracks');
};

describe('Militia and the Watch', () => {
    it('have room in a barracks, at guard posts and at watchtowers', () => {
        let base = founded();
        expect(roleSlots(base, 'militia')).toBe(0);
        expect(roleSlots(base, 'watch')).toBe(0);
        base = barracks(base, { x: 1, y: 1 }, { x: 6, y: 6 });
        expect(roleSlots(base, 'militia')).toBe(4);
        base = put(put(base, { x: 12, y: 3 }, built('guard_post', 'wood')), { x: 13, y: 12 }, built('watchtower', 'timber'));
        expect(roleSlots(base, 'militia')).toBe(5);
        expect(roleSlots(base, 'watch')).toBe(1);
    });

    it('give a Militia member armour in a fight here, more with skill, and nobody else any', () => {
        const base = staffed(put(founded(), { x: 12, y: 3 }, built('guard_post', 'wood')), ['ann', 'militia'], ['bo', null]);
        const people = new Map([['ann', person('ann', 20, { melee_weapons: 20 })], ['bo', person('bo')]]);
        expect(militiaArmour(base, 'ann', people)).toBeGreaterThanOrEqual(2);
        expect(militiaArmour(base, 'bo', people)).toBe(0);
        /* And it counts: the same blow, one armoured and one not, at the same roll. */
        const hit = (extraArmour: number) => {
            const defender = person('def');
            return resolveAttack({ attacker: person('att'), defender, items: ALL_ITEMS, rollFn: () => 0.55, checkRollFn: () => 0.55, extraArmour });
        };
        const plain = hit(0);
        const armoured = hit(10);
        expect(armoured.damage ?? 0).toBeLessThanOrEqual(plain.damage ?? 0);
        expect(plain.hit || !armoured.hit).toBe(true);
    });
});

describe('the stationed, to arms', () => {
    const people = new Map([
        ['wat', person('wat')], ['mil', person('mil')], ['mil2', person('mil2')], ['cook', person('cook')], ['down', person('down', 0)]
    ]);

    it('a Watch to the tower, Militia ready at the tower left and the guard posts, the rest round the rally point with a bell rung', () => {
        let base = barracks(founded(), { x: 1, y: 1 }, { x: 6, y: 6 });
        base = put(base, { x: 13, y: 12 }, built('watchtower', 'timber'));
        base = put(base, { x: 3, y: 13 }, built('watchtower', 'stone'));
        base = put(base, { x: 12, y: 3 }, built('guard_post', 'wood'));
        base = put(base, { x: 13, y: 9 }, built('alarm_bell', 'copper'));
        base = put(base, { x: 11, y: 11 }, built('rally_point', 'banner'));
        base = staffed(base, ['wat', 'watch', { x: 9, y: 5 }], ['mil', 'militia', { x: 2, y: 2 }], ['mil2', 'militia', { x: 3, y: 3 }],
            ['cook', null, { x: 4, y: 4 }], ['down', null, { x: 5, y: 5 }]);
        const musters = musterDefenders({ base, depth: 0, grid: gridOf(base), people });
        const by = new Map(musters.map(one => [one.characterId, one]));
        /* Towers taken top to bottom: the Watch first, then Militia. */
        expect(by.get('wat')).toMatchObject({ post: 'watchtower', position: { x: 13, y: 12 } });
        expect(by.get('mil')).toMatchObject({ post: 'watchtower', position: { x: 3, y: 13 } });
        expect(by.get('mil2')).toMatchObject({ post: 'guard_post', position: { x: 12, y: 3 } });
        expect(by.get('cook')?.post).toBe('rally_point');
        expect(Math.max(Math.abs(by.get('cook')!.position.x - 11), Math.abs(by.get('cook')!.position.y - 11))).toBeLessThanOrEqual(1);
        expect(by.has('down')).toBe(false);
        expect(new Set(musters.map(one => tileKey(one.position))).size).toBe(musters.length);
        expect(musterDefenders({ base, depth: 1, grid: gridOf(base), people })).toEqual([]);
    });

    it('come from where they are without a bell, and are told apart from the party by their id', () => {
        const base = staffed(put(founded(), { x: 11, y: 11 }, built('rally_point', 'banner')), ['cook', null, { x: 4, y: 4 }]);
        const [one] = musterDefenders({ base, depth: 0, grid: gridOf(base), people });
        expect(one).toMatchObject({ post: 'station', position: { x: 4, y: 4 } });
        expect(isDefender(defenderEntityId('cook'))).toBe(true);
        expect(isDefender('entity_hero')).toBe(false);
    });

    /* A post is known by its recipe: the stone one is another cell to look at, and holds a Watch as the timber one does. */
    it('keep a stone tower as they keep one of timber, in an old save as well', () => {
        const stone = materialChoice(tileRecipe('watchtower')!, 'stone')!;
        expect(stone.cell).toBe('stone_watchtower');
        expect(CELL_TYPES.stone_watchtower.walkable).toBe(CELL_TYPES.watchtower.walkable);
        for (const cell of ['stone_watchtower', 'watchtower'] as const) {
            let base = barracks(founded(), { x: 1, y: 1 }, { x: 6, y: 6 });
            base = put(base, { x: 13, y: 12 }, { ...built('watchtower', 'stone'), built: cell });
            base = staffed(base, ['wat', 'watch', { x: 9, y: 5 }]);
            expect(musterDefenders({ base, depth: 0, grid: gridOf(base), people })[0])
                .toMatchObject({ characterId: 'wat', post: 'watchtower', position: { x: 13, y: 12 } });
        }
    });

    it('lend the tower\'s bow to a defender in a watchtower with none, and take it back after', () => {
        const sword = ALL_ITEMS.find(item => item.name === 'Longsword')!.id;
        const fighter = { ...person('ann'), equipment: { main_hand: sword } };
        const lent = armForTower(fighter, ALL_ITEMS);
        expect(lent).toMatchObject({ lent: true, held: sword });
        expect(lent.who.equipment).toMatchObject({ ranged: TOWER_BOW, main_hand: sword });
        expect(lent.who.drawn).toBe('ranged');
        expect(returnTowerBow(lent.who, lent.held).equipment.ranged).toBeUndefined();
        /* Lent in a game from before the bow had a slot. */
        const before = { ...fighter, equipment: { main_hand: TOWER_BOW } };
        expect(returnTowerBow(before, sword).equipment.main_hand).toBe(sword);
        expect(returnTowerBow(lent.who, lent.held).equipment.main_hand).toBe(sword);
        const archer = { ...person('bo'), equipment: { main_hand: TOWER_BOW } };
        expect(armForTower(archer, ALL_ITEMS).lent).toBe(false);
    });

    it('are revived and tended after a raid by a Healer working here, and not without one', () => {
        let base = barracks(founded(), { x: 1, y: 1 }, { x: 6, y: 6 });
        const infirmaryOf = (b: Base) => assignPurpose(b, detectBuildings(b)[0].id, 'infirmary');
        base = staffed(infirmaryOf(base), ['heal', 'healer'], ['down', null]);
        const tended = tendAfterRaid(base, new Map([['heal', person('heal')], ['down', person('down', 0)]]));
        expect(tended.map(one => [one.id, one.currentHealth])).toEqual([['down', 20]]);
        expect(tendAfterRaid(staffed(founded(), ['down', null]), new Map([['down', person('down', 0)]]))).toEqual([]);
    });
});

describe('traps', () => {
    it('hurt or hold a raider once, and re-arm when the raid is over', () => {
        let base = put(put(founded(), { x: 3, y: 3 }, built('spike_pit', 'iron')), { x: 5, y: 3 }, built('snare', 'rope'));
        expect(trapAt(base, 0, { x: 3, y: 3 })).toMatchObject({ kind: 'spike_pit', armed: true });
        const pit = springTrap(base, 0, { x: 3, y: 3 }, () => 0.99)!;
        expect(pit.damage).toBe(12);
        expect(pit.holds).toBe(false);
        base = pit.base;
        expect(springTrap(base, 0, { x: 3, y: 3 })).toBeNull();
        const snare = springTrap(base, 0, { x: 5, y: 3 })!;
        expect(snare).toMatchObject({ damage: 0, holds: true });
        base = rearmTraps(snare.base);
        expect(trapAt(base, 0, { x: 3, y: 3 })?.armed).toBe(true);
        expect(trapAt(base, 0, { x: 5, y: 3 })?.armed).toBe(true);
        expect(storedTile(layerOf(base, 0)!, { x: 3, y: 3 })!.sprung).toBeUndefined();
    });
});

describe('the Watch\'s warning', () => {
    it('says only that raiders are coming without a Watch, and what, how many and from where with one', () => {
        const base: Base = { ...founded(), raid: { ...announceRaid(founded(), 40, null), size: 3 } };
        expect(announcement(base, base.raid!)).toMatch(/raiders are gathering, due in 7 days\. How many, and from where, a Watch/);
        const told = announcement(base, base.raid!, true);
        expect(told).toMatch(new RegExp(`from the watchtower: raiders, 3 strong \\(${raidMakeup(base, base.raid!).replace(/[()×]/g, '.')}\\), coming from the (north|south|east|west)`));
        expect(raidAlert(base, 42, false, true)?.text).toContain(`from ${raidSide(base, base.raid!)}`);
    });

    it('names the side the raiders really come in from', () => {
        const base: Base = { ...founded(), raid: announceRaid(founded(), 40, null) };
        const [first] = raidEntrances({ base, depth: 0, grid: gridOf(base), count: 1, rng: entranceRng(base, base.raid!), party: [] });
        const core = layerCore(base, 0);
        const side = raidSide(base, base.raid!);
        if (/south/.test(side)) expect(first.y).toBeGreaterThan(core.y);
        if (/north/.test(side)) expect(first.y).toBeLessThan(core.y);
        if (/east/.test(side)) expect(first.x).toBeGreaterThan(core.x);
        if (/west/.test(side)) expect(first.x).toBeLessThan(core.x);
    });
});

describe('lanterns and braziers', () => {
    it('take the night off the ground round them at a base', () => {
        const base = put(put(founded(), { x: 2, y: 2 }, built('brazier', tileRecipe('brazier')!.materials[0].id)),
            { x: 13, y: 2 }, built('lantern_post', tileRecipe('lantern_post')!.materials[0].id));
        const map = buildBaseMap(base);
        const lights = lampsOn(map.instance, new Map(map.rooms.map(room => [room.id, room])));
        expect(isDark(map.instance, lights, { x: 4, y: 4 }, true)).toBe(false);
        expect(isDark(map.instance, lights, { x: 13, y: 5 }, true)).toBe(false);
        expect(isDark(map.instance, lights, { x: 2, y: 14 }, true)).toBe(true);
        expect(isDark(map.instance, lights, { x: 2, y: 14 }, false)).toBe(false);
    });
});
