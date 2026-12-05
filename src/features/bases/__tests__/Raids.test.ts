/**
 * Raids and faction forces: rolled from the seed, announced a week ahead, held for the party,
 * brought to the edge of the base (or up its tunnels), won for what the raiders carried, or left
 * over with the work stopped. And the factions' soldiers, met only as their forces.
 */

import {
    rollRaids, raidRolled, raidCanBeRolled, announceRaid, raidIsDue, raidingFaction, raidStrength, raidersFor,
    raidEntrances, startRaid, LONE_RAIDERS, withdrawRaiders, settleRaid, leaveRaid, workPaused, raidAlert, announcement, layerCore,
    RAID_WARNING_DAYS, RAID_GRACE_DAYS, RAID_REST_DAYS, RAID_FEWEST, RAID_MOST, TILES_PER_RAIDER, RAID_ARRIVAL_DISTANCE,
    UNDERGROUND_RAID_MIN_TILES, PAUSED_NOTE
} from '../utils/Raids';
import { catchUp } from '../utils/CatchUp';
import { baseAlerts } from '../utils/Overview';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, isCleared, tileKey, clearedTiles, startingLayout } from '../utils/BaseTiles';
import { openLayerBelow } from '../utils/Layers';
import { goodsOf, storeItems } from '../utils/Goods';
import { assignPurpose } from '../utils/Buildings';
import { planTile } from '../utils/Blueprints';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { buildBaseMap } from '../data/BaseMap';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { baseFactionAt } from '../../factions/utils/Territory';
import { FactionId, FACTION_ORDER } from '../../factions/types/Faction';
import { monsterRoster, allMonsterRaces, factionSoldiers } from '../../character-builder/data/Roster';
import { racesForBiome } from '../../world/utils/EncounterTables';
import { BIOMES } from '../../world/types/Biome';
import { createRng } from '../../../shared/utils/Rng';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (biome = Biome.Hills): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 3, bases: [] });

const person = (id: string, health = 20): Character => ({ ...makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) }), currentHealth: health, maxHealth: 20 });
const staffed = (base: Base, ...stations: Array<[string, string]>): Base => ({
    ...base,
    stationed: stations.map(([characterId, role]): BaseStation => ({ characterId, since: base.foundedDay, at: { x: 2, y: 2 }, role }))
});

/** The first day a base's raid roll comes up, on or after `from`. */
const firstRaidDay = (base: Base, from: number): number => {
    for (let day = from; day < from + 2000; day++) if (raidRolled(base, day)) return day;
    throw new Error('no raid in 2000 days');
};

/** Clear a square of ground on a layer. */
const clearSquare = (base: Base, depth: number, from: Position, size: number): Base => {
    let out = base;
    for (let y = from.y; y < from.y + size; y++) {
        for (let x = from.x; x < from.x + size; x++) out = setTile(out, depth, { x, y }, { state: 'cleared' });
    }
    return out;
};

/** A walled room with a door in its south wall and a bed in it, made an infirmary. */
const infirmary = (base: Base, from: Position, to: Position): Base => {
    const put = (one: Base, at: Position, cell: string, recipe: string, variant: string) =>
        setTile(one, 0, at, { state: 'built', built: cell, recipe, variant });
    let out = base;
    const door = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) {
        for (let y = from.y; y <= to.y; y++) {
            if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
            out = x === door.x && y === door.y ? put(out, { x, y }, 'door', 'door', 'wood') : put(out, { x, y }, 'timber_wall', 'wall', 'timber');
        }
    }
    const bed = { x: from.x + 1, y: from.y + 1 };
    return assignPurpose(put(out, bed, 'bed', 'bed', 'wood'), tileKey(bed), 'infirmary');
};

const holderOf = (base: Base): FactionId => baseFactionAt(12345, base.position);

describe('the factions\' soldiers', () => {
    it('are three for each faction, in its colours, never drawn by the road, a dungeon or a bounty', () => {
        FACTION_ORDER.forEach(faction => {
            const soldiers = factionSoldiers(faction);
            expect(soldiers.map(one => one.threat).sort()).toEqual([1, 2, 3]);
            soldiers.forEach(one => expect(one.category).toBe('Soldiers'));
        });
        const soldierIds = new Set(allMonsterRaces().filter(one => one.faction).map(one => one.id));
        expect(soldierIds.size).toBe(12);
        expect(monsterRoster().some(one => soldierIds.has(one.id))).toBe(false);
        (Object.keys(BIOMES) as Biome[]).forEach(biome =>
            expect(racesForBiome(biome, ['humanoid', 'bandit']).some(one => soldierIds.has(one.id))).toBe(false));
    });
});

describe('a raid\'s roll', () => {
    it('comes from the seed and the day, so it is the same however often it is asked', () => {
        const base = founded();
        const day = firstRaidDay(base, base.foundedDay + RAID_GRACE_DAYS);
        expect(raidRolled(base, day)).toBe(true);
        expect(raidRolled({ ...base }, day)).toBe(true);
        expect(rollRaids({ base, from: day, to: day + 1, faction: null }).announced?.announcedDay).toBe(day);
    });

    it('is not rolled in a base\'s first weeks, a while after one is won, or while one is on', () => {
        const base = founded();
        expect(raidCanBeRolled(base, base.foundedDay + RAID_GRACE_DAYS - 1)).toBe(false);
        expect(raidCanBeRolled(base, base.foundedDay + RAID_GRACE_DAYS)).toBe(true);
        expect(raidCanBeRolled({ ...base, lastRaidDay: 100 }, 100 + RAID_REST_DAYS - 1)).toBe(false);
        expect(raidCanBeRolled({ ...base, raid: announceRaid(base, 50, null) }, 200)).toBe(false);
    });

    it('rolls the missed days in the catch-up, and none while random encounters are off', () => {
        const base = founded();
        const day = firstRaidDay(base, base.foundedDay + RAID_GRACE_DAYS);
        const away = catchUp({ base, today: day + 3, people: new Map(), items: ALL_ITEMS });
        expect(away.base.raid?.announcedDay).toBe(day);
        expect(away.report?.announced?.dueDay).toBe(day + RAID_WARNING_DAYS);
        const off = catchUp({ base, today: day + 3, people: new Map(), items: ALL_ITEMS, encountersOff: true });
        expect(off.base.raid).toBeUndefined();
    });
});

describe('an announced raid', () => {
    it('is due a week on, waits past it for the party, and holds while random encounters are off', () => {
        const base = { ...founded(), raid: announceRaid(founded(), 40, null) };
        expect(base.raid.dueDay).toBe(40 + RAID_WARNING_DAYS);
        expect(raidIsDue(base, 40 + RAID_WARNING_DAYS - 1)).toBe(false);
        expect(raidIsDue(base, 40 + RAID_WARNING_DAYS)).toBe(true);
        expect(raidIsDue(base, 400)).toBe(true);
        expect(raidIsDue(base, 400, true)).toBe(false);
        /* Without a Watch, only that raiders are coming; with one, what and from where (`Defenders.test.ts`). */
        expect(raidAlert(base, 42)?.text).toMatch(/^Raid in 5 days: raiders, how many unknown/);
        expect(raidAlert(base, 42, false, true)?.text).toMatch(/^Raid in 5 days: a band of raiders, \d strong, from the (north|south|east|west)/);
        expect(raidAlert(base, 60)?.text).toMatch(/waiting for the party/);
        expect(raidAlert(base, 60, true)?.text).toMatch(/held off while random encounters are off/);
        expect(announcement(base, base.raid)).toMatch(/due in 7 days/);
    });

    it('is the forces of the region\'s holder when the party is Hostile with it, and monsters otherwise', () => {
        const base = founded();
        const holder = holderOf(base);
        expect(raidingFaction({ base, standings: {} })).toBeNull();
        expect(raidingFaction({ base, standings: { [holder]: -10 } })).toBeNull();
        expect(raidingFaction({ base, standings: { [holder]: -30 } })).toBe(holder);
        const soldiers = announceRaid(base, 40, holder);
        expect(soldiers.force).toEqual({ kind: 'faction', faction: holder });
        expect(soldiers.depth).toBe(0);
        const raiders = raidersFor(base, soldiers, 40);
        expect(raiders.every(one => factionSoldiers(holder).some(race => race.id === one.race.id))).toBe(true);
        const monsters = raidersFor(base, announceRaid(base, 40, null), 40);
        expect(monsters.some(one => one.race.id && allMonsterRaces().find(race => race.id === one.race.id)?.faction)).toBe(false);
    });

    it('grows with the base: more raiders, and stronger, the more ground it has cleared', () => {
        const small = founded();
        expect(raidStrength(small).size).toBe(RAID_FEWEST);
        const grown = clearSquare(small, 0, { x: 16, y: 0 }, 16);
        expect(raidStrength(grown).size).toBe(Math.min(RAID_MOST, RAID_FEWEST + Math.floor(256 / TILES_PER_RAIDER)));
        expect(raidStrength(grown).danger).toBeGreaterThan(raidStrength(small).danger);
        expect(raidStrength(clearSquare(small, 0, { x: 16, y: 0 }, 20)).size).toBe(RAID_MOST);
    });

    it('may come up the tunnels to a layer underground with ground enough, monsters only, at its depth\'s danger', () => {
        let base = openLayerBelow(founded(), 0, { x: 4, y: 4 }, 'stairs');
        const smallBelow = Array.from({ length: 200 }, (_, day) => announceRaid(base, day, null));
        expect(smallBelow.every(one => one.depth === 0)).toBe(true);
        base = clearSquare(base, 1, { x: 6, y: 2 }, 6);
        expect(clearedTiles(layerOf(base, 1)!).length).toBeGreaterThanOrEqual(UNDERGROUND_RAID_MIN_TILES);
        const raids = Array.from({ length: 200 }, (_, day) => announceRaid(base, day, null));
        const below = raids.filter(one => one.depth === 1);
        expect(below.length).toBeGreaterThan(20);
        expect(below[0].danger).toBeGreaterThan(raids.find(one => one.depth === 0)!.danger);
        expect(Array.from({ length: 200 }, (_, day) => announceRaid(base, day, FactionId.Crown)).every(one => one.depth === 0)).toBe(true);
        expect(layerCore(base, 1)).toEqual({ x: 4, y: 4 });
    });
});

describe('a raid that comes', () => {
    const mapOf = (base: Base, depth = 0) => {
        const built = buildBaseMap(base, depth);
        return buildMapGrid(built.instance, new Map(built.rooms.map(room => [room.id, room])));
    };

    it('comes in at the edge of the cleared ground, on open tiles, well away from the party', () => {
        const base = founded();
        const party = [{ x: 8, y: 10 }];
        const spots = raidEntrances({ base, depth: 0, grid: mapOf(base), count: 4, rng: createRng('raid-test'), party });
        expect(spots).toHaveLength(4);
        const layer = layerOf(base, 0)!;
        expect(new Set(spots.map(tileKey)).size).toBe(4);
        spots.forEach(at => {
            expect(isCleared(layer, at)).toBe(true);
            expect(Math.max(Math.abs(at.x - 8), Math.abs(at.y - 10))).toBeGreaterThanOrEqual(RAID_ARRIVAL_DISTANCE);
        });
        const edge = (at: Position) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
            .some(([dx, dy]) => !isCleared(layer, { x: at.x + dx, y: at.y + dy }));
        expect(edge(spots[0])).toBe(true);
    });

    it('is under way once brought, its raiders named on it', () => {
        const base: Base = { ...founded(), raid: announceRaid(founded(), 40, null) };
        const started = startRaid(base, 47)!;
        expect(started.raiders).toHaveLength(base.raid!.size);
        expect(started.base.raid?.status).toBe('under_way');
        expect(started.base.raid?.raiders).toEqual(started.raiders.map(one => one.id));
        expect(startRaid(started.base, 47)).toBeNull();
    });

    /* The smallest raid put a lone ranger down twice (the Raids and Phase 3 gate playtests). */
    it('sends only its leader against one fighter alone, and the whole band against two', () => {
        const base: Base = { ...founded(), raid: announceRaid(founded(), 40, null) };
        expect(base.raid!.size).toBeGreaterThan(LONE_RAIDERS);
        const alone = startRaid(base, 47, undefined, 1)!;
        expect(alone.raiders).toHaveLength(LONE_RAIDERS);
        expect(alone.base.raid?.raiders).toEqual(alone.raiders.map(one => one.id));
        expect(startRaid(base, 47, undefined, 2)!.raiders).toHaveLength(base.raid!.size);
    });

    /* Left beside the way out, they started a fight the moment the party came back (the Raids playtest). */
    it('falls back to the edge, clear of the way in, when the party leaves with raiders standing', () => {
        const base: Base = { ...founded(), raid: announceRaid(founded(), 40, null) };
        const started = startRaid(base, 47, undefined, 2)!;
        const built = buildBaseMap(started.base, 0);
        const grid = buildMapGrid(built.instance, new Map(built.rooms.map(room => [room.id, room])));
        const exit = startingLayout().exit;
        const near = [{ x: exit.x - 1, y: exit.y }, { x: exit.x + 1, y: exit.y }, { x: exit.x, y: exit.y - 1 }, { x: exit.x - 1, y: exit.y - 1 }];
        const raiders = started.raiders.map((one, index) => ({
            id: `entity_${one.id}`, characterId: one.id, position: near[index % near.length], roomInstanceId: `${built.instance.id}_c0_0`, faction: 'hostile' as const
        }));
        const map = { ...built.instance, entities: [...built.instance.entities, ...raiders] };
        const withdrawn = withdrawRaiders({ base: started.base, map, grid });
        withdrawn.entities.filter(one => one.faction === 'hostile').forEach(one =>
            expect(Math.max(Math.abs(one.position.x - exit.x), Math.abs(one.position.y - exit.y))).toBeGreaterThan(2));
        /* Nobody else moved. */
        expect(withdrawn.entities.filter(one => one.faction !== 'hostile')).toEqual(map.entities.filter(one => one.faction !== 'hostile'));
    });

    it('is won once none of its raiders stands: what they carried goes into the store, and nothing is taken', () => {
        let base: Base = { ...founded(), raid: announceRaid(founded(), 40, null) };
        base = storeItems(base, ALL_ITEMS.find(item => item.name === 'Stone')!.id, 12);
        const started = startRaid(base, 47)!;
        const ids = started.raiders.map(one => one.id);
        expect(settleRaid({ base: started.base, standing: new Set([ids[0]]), items: ALL_ITEMS, today: 47 })).toBeNull();
        const won = settleRaid({ base: started.base, standing: new Set(['someone-else']), items: ALL_ITEMS, today: 47 })!;
        expect(won.base.raid).toBeNull();
        expect(won.base.lastRaidDay).toBe(47);
        expect(won.base.raidsWon).toBe(1);
        /* And the note that stopped the work goes with it. */
        const paused = settleRaid({ base: { ...started.base, workNote: PAUSED_NOTE }, standing: new Set(), items: ALL_ITEMS, today: 47 })!;
        expect(paused.base.workNote).toBeNull();
        const before = goodsOf(started.base).items;
        const after = goodsOf(won.base).items;
        Object.entries(before).forEach(([id, count]) => expect(after[id] ?? 0).toBeGreaterThanOrEqual(count));
        expect(won.found.length).toBeGreaterThan(0);
        expect(won.base.id).toBe(base.id);
    });

    it('left with raiders standing, they stay; the work stops, and the healers still tend', () => {
        let base: Base = staffed(infirmary(founded(), { x: 10, y: 10 }, { x: 14, y: 14 }), ['bo', 'builder'], ['cy', 'healer'], ['di', 'miner']);
        base = setTile(base, 0, { x: 3, y: 3 }, { state: 'built', built: 'quarry', recipe: 'quarry', variant: tileRecipe('quarry')!.materials[0].id } as BaseTile);
        const road = tileRecipe('road')!;
        base = planTile({ base, depth: 0, position: { x: 5, y: 5 }, recipe: road, choice: materialChoice(road, 'dirt')! });
        base = { ...base, raid: announceRaid(base, 40, null) };
        const started = startRaid(base, 47)!;
        const left = leaveRaid(started.base);
        expect(left.raid?.status).toBe('left_over');
        expect(workPaused(left)).toBe(true);
        expect(leaveRaid(base)).toBe(base);

        const people = new Map([['bo', person('bo')], ['cy', person('cy')], ['di', person('di', 5)]]);
        const away = catchUp({ base: { ...left, workedDay: 47 }, today: 57, people, items: ALL_ITEMS });
        expect(away.report?.paused).toBe(true);
        expect(away.report?.built).toEqual([]);
        expect(away.report?.made.size).toBe(0);
        expect(away.report?.tended).toEqual(['Di']);
        expect(away.base.workNote).toBe(PAUSED_NOTE);
        expect(away.base.raid?.status).toBe('left_over');

        const alerts = baseAlerts(away.base, people, ALL_ITEMS, { today: 57 });
        expect(alerts[0].text).toMatch(/^Raiders still hold ground at the base/);
        expect(alerts.some(one => one.text.startsWith('Builders:'))).toBe(false);
    });
});
