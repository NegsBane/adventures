/**
 * Raids — the plan's *Raids & defense*: how a raid is rolled, announced, brought and won.
 *
 * ## Rolled from the seed
 *
 * Each calendar day, each base rolls a small chance of a raid (`RAID_CHANCE_PER_DAY`), from its
 * seed and the day, so it cannot be rolled again by reloading. Days the party is away are rolled
 * in the catch-up (`CatchUp.catchUp`), the same as the workers' days. None is rolled:
 *
 * - while the run's random encounters are off (`GameSession.encountersOff`);
 * - in a base's first `RAID_GRACE_DAYS`, or for `RAID_REST_DAYS` after one is won;
 * - while one is already announced or under way: one at a time.
 *
 * ## Announced a week ahead, then held for the party
 *
 * A raid rolled on a day is due `RAID_WARNING_DAYS` later. Past that it waits until the party is
 * at the base, and starts the moment it is (`raidIsDue`): when the party arrives, or at once if it
 * is there. While encounters are off, an announced raid holds, however long it is past due.
 *
 * ## Who comes, and how many
 *
 * - **Who:** the forces of the faction that holds the region (`Territory.baseFactionAt`) when the
 *   party's standing with it is Hostile (`raidingFaction`): its soldiers, `Roster.factionSoldiers`.
 *   Otherwise a band of monsters from the encounter tables, by the base's biome, the season and
 *   the danger (`EncounterTables.racesForBiome`, `Spawning.createMonster`). Soldiers come
 *   overland, to the surface.
 * - **Where:** the surface, at the edge of the cleared ground. A monster band may come up the
 *   tunnels to an underground layer instead (`UNDERGROUND_RAID_SHARE`), drawn from what lives
 *   down there (`UNDERGROUND_RAID_TAGS`), at that layer's danger.
 * - **How many and how strong:** with the base's size, its cleared ground on every layer
 *   (`raidStrength`). Prestige joins this with Prestige and levels.
 *
 * ## Won, or left over
 *
 * Its raiders are ordinary hostiles on the base's map, fought with the ordinary combat. Once
 * none of them stands it is won (`settleRaid`): what they brought goes into the store, and the
 * base rests a while. If the party leaves while any stand, they stay where they are, idle
 * (`leaveRaid`), and the base's work stops until they are cleared (`workPaused`); role bonuses
 * carry on. Raiders never take anything from the store, and a raid never takes a base away:
 * nothing here removes a base, a tile or a good.
 *
 * Pure, apart from the raiders' character ids.
 */

import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { createRng, Rng } from '../../../shared/utils/Rng';
import { createMonster } from '../../game-map/utils/Spawning';
import { rollChestContents } from '../../game-map/utils/Loot';
import { MapGrid } from '../../game-map/utils/MapGrid';
import { MapInstance } from '../../world/types/World';
import { standingSpots } from './Stationing';
import { racesForBiome } from '../../world/utils/EncounterTables';
import { seasonForDay } from '../../world/types/Weather';
import { MAX_DANGER } from '../../world/utils/Danger';
import { factionSoldiers } from '../../character-builder/data/Roster';
import { FACTIONS, FactionId, StandingRecord, standingLabel, standingWith } from '../../factions/types/Faction';
import { baseFactionAt } from '../../factions/utils/Territory';
import { Base, BaseRaid, RaidForce } from '../types/Base';
import { clearedTiles, layersOf, layerOf, startingLayout, storedTile, tileKey } from './BaseTiles';
import { DANGER_PER_LAYER, landLevelOver, LISTED_LOOT } from './BaseDanger';
import { UP_CELLS, layerName } from './Layers';
import { storeItems } from './Goods';
import { prestigeOf } from './Prestige';
import { raidRelief } from './Specializations';

/** The chance of a raid each day, at each base. A placeholder for balancing: about one a month. */
export const RAID_CHANCE_PER_DAY = 0.03;

/** Days of warning before a raid is due. */
export const RAID_WARNING_DAYS = 7;

/** Days after founding before the first raid can be rolled. */
export const RAID_GRACE_DAYS = 14;

/** Days after a raid is won before the next can be rolled. */
export const RAID_REST_DAYS = 14;

/** The share of monster raids that come up the tunnels, at a base with layers underground. */
export const UNDERGROUND_RAID_SHARE = 0.25;

/** An underground layer is raided only once it has this much cleared ground: tunnels to come up. */
export const UNDERGROUND_RAID_MIN_TILES = 30;

/** What comes up the tunnels: the warren's creatures (`data/Dens.ts`), with the biome's own. */
export const UNDERGROUND_RAID_TAGS = ['undead', 'aberration', 'beast'];

/** The fewest raiders, and the most. */
export const RAID_FEWEST = 2;
export const RAID_MOST = 8;

/** Cleared tiles past the starting ground for each raider more, and for each step of danger. */
export const TILES_PER_RAIDER = 60;
export const TILES_PER_DANGER = 200;

/** Raiders keep at least this far from the party when they come, eight ways. */
export const RAID_ARRIVAL_DISTANCE = 6;

/** The faction that would raid a base: the region's holder, if the party is Hostile with it. */
export const raidingFaction = (options: {
    base: Pick<Base, 'position' | 'worldSeed'>;
    worldSeed?: number;
    standings: StandingRecord;
}): FactionId | null => {
    const seed = options.base.worldSeed ?? options.worldSeed;
    if (seed === undefined) return null;
    const holder = baseFactionAt(seed, options.base.position);
    return standingLabel(standingWith(options.standings, holder)) === 'hostile' ? holder : null;
};

/** How big a base has grown: its cleared tiles past the starting ground, on every layer. */
export const grownTiles = (base: Base): number => {
    const { cleared } = startingLayout();
    const start = (cleared.maxX - cleared.minX + 1) * (cleared.maxY - cleared.minY + 1);
    const all = layersOf(base).reduce((sum, layer) => sum + clearedTiles(layer).length, 0);
    return Math.max(0, all - start);
};

/** How many raiders come to a base, and the danger they are drawn at, on a layer. */
/** Prestige that brings one more raider. A placeholder. */
export const PRESTIGE_PER_RAIDER = 40;

export const raidStrength = (base: Base, depth = 0): { size: number; danger: number } => {
    const grown = grownTiles(base);
    return {
        /* Bigger with more ground, and with more prestige (`Prestige.ts`): growth and defense go together. */
        size: Math.max(RAID_FEWEST, Math.min(RAID_MOST, RAID_FEWEST + Math.floor(grown / TILES_PER_RAIDER) + Math.floor(prestigeOf(base) / PRESTIGE_PER_RAIDER)) - raidRelief(base)),
        danger: Math.min(Math.max(MAX_DANGER, landLevelOver(base)), landLevelOver(base) + Math.floor(grown / TILES_PER_DANGER) + Math.max(0, depth) * DANGER_PER_LAYER)
    };
};

/** Whether the raid roll for a base comes up on a day: from the seed, so never rolled again. */
export const raidRolled = (base: Pick<Base, 'seed'>, day: number): boolean =>
    createRng(base.seed).derive(`raid:${day}`).bool(RAID_CHANCE_PER_DAY);

/** Whether a raid can be rolled for a base on a day, before the roll: not too soon, not two. */
export const raidCanBeRolled = (base: Base, day: number): boolean =>
    !base.raid
    && day >= Math.floor(base.foundedDay) + RAID_GRACE_DAYS
    && (base.lastRaidDay === undefined || day >= base.lastRaidDay + RAID_REST_DAYS);

/** The raid a roll on a day announces: who comes, where, how many. */
export const announceRaid = (base: Base, day: number, faction: FactionId | null): BaseRaid => {
    const rng = createRng(base.seed).derive(`raid:${day}:shape`);
    const force: RaidForce = faction ? { kind: 'faction', faction } : { kind: 'monsters' };
    const below = layersOf(base)
        .filter(layer => layer.depth > 0 && clearedTiles(layer).length >= UNDERGROUND_RAID_MIN_TILES)
        .map(layer => layer.depth);
    const depth = force.kind === 'monsters' && below.length > 0 && rng.bool(UNDERGROUND_RAID_SHARE) ? rng.pick(below) : 0;
    const { size, danger } = raidStrength(base, depth);
    return { announcedDay: day, dueDay: day + RAID_WARNING_DAYS, depth, force, size, danger, status: 'announced', raiders: [] };
};

/**
 * Roll the days from `from` up to `to` (not including it), and announce the first raid that comes
 * up. Nothing while encounters are off, or while a raid is already on.
 */
export const rollRaids = (options: {
    base: Base;
    from: number;
    to: number;
    encountersOff?: boolean;
    /** The faction that would raid, if any (`raidingFaction`): asked on the day it comes up. */
    faction: FactionId | null;
}): { base: Base; announced: BaseRaid | null } => {
    const { base, from, to, encountersOff, faction } = options;
    if (encountersOff || base.raid) return { base, announced: null };
    for (let day = Math.floor(from); day < Math.floor(to); day++) {
        if (!raidCanBeRolled(base, day) || !raidRolled(base, day)) continue;
        const announced = announceRaid(base, day, faction);
        return { base: { ...base, raid: announced }, announced };
    }
    return { base, announced: null };
};

/** Whether an announced raid starts now: it is due, and encounters are on. The party must be there. */
export const raidIsDue = (base: Base, today: number, encountersOff?: boolean): boolean =>
    base.raid?.status === 'announced' && !encountersOff && today >= base.raid.dueDay;

/** Whether the base's work is stopped: raiders stand on its ground. */
export const workPaused = (base: Base): boolean =>
    base.raid?.status === 'under_way' || base.raid?.status === 'left_over';

/** Said when the work is stopped. */
export const PAUSED_NOTE = 'Raiders hold ground at the base: nobody works until they are cleared.';

/** Who is coming, in a few words: *a band of raiders*, *Crown soldiers*. */
export const forceName = (force: RaidForce): string =>
    force.kind === 'faction' ? `${FACTIONS[force.faction as FactionId].adjective} soldiers` : 'a band of raiders';

/** Where they come in: *at the edge of the cleared ground*, *up the tunnels on the first layer down*. */
export const raidWhere = (raid: Pick<BaseRaid, 'depth'>): string =>
    raid.depth > 0 ? `up the tunnels on ${layerName(raid.depth)}` : 'at the edge of the cleared ground';

/**
 * The draw that sets which side a raid comes in from (`raidEntrances`): the same for the warning
 * a Watch gives and for where the raiders appear.
 */
export const entranceRng = (base: Pick<Base, 'seed'>, raid: Pick<BaseRaid, 'announcedDay'>): Rng =>
    createRng(base.seed).derive(`raid:${raid.announcedDay}:entrance`);

const COMPASS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];

/** The side of the base a raid comes in from, as a Watch would see it: *the south-east*, or *the tunnels below*. */
export const raidSide = (base: Pick<Base, 'seed'>, raid: Pick<BaseRaid, 'announcedDay' | 'depth'>): string => {
    if (raid.depth > 0) return 'the tunnels below';
    const angle = entranceRng(base, raid).next() * Math.PI * 2;
    return `the ${COMPASS[Math.round(angle / (Math.PI / 4)) % 8]}`;
};

/** What a raid is made of, as a Watch counts it: *Consortium Guard ×2, Consortium Bowman*. */
export const raidMakeup = (base: Base, raid: BaseRaid): string => {
    const counts = new Map<string, number>();
    raidersFor(base, raid, raid.dueDay).forEach(one => {
        const name = one.race?.name ?? one.name;
        counts.set(name, (counts.get(name) ?? 0) + 1);
    });
    return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(', ');
};

/**
 * The words that announce a raid. Without a Watch keeping a watchtower (`Roles.ts`) only that
 * raiders are coming and when; with one, who, how many, what they are and from which side.
 */
export const announcement = (base: Base, raid: BaseRaid, watched = false): string =>
    !watched
        ? `Word comes to ${base.name}: raiders are gathering, due in ${RAID_WARNING_DAYS} days. `
            + 'How many, and from where, a Watch in a watchtower would tell.'
        : `Word comes to ${base.name}, from the watchtower: ${forceName(raid.force).replace(/^a band of raiders$/, 'raiders')}, `
            + `${raid.size} strong (${raidMakeup(base, raid)}), coming from ${raidSide(base, raid)}, due in ${RAID_WARNING_DAYS} days.`;

/** The raiders a raid brings, built from its seed: soldiers of the faction, or monsters. */
export const raidersFor = (base: Base, raid: BaseRaid, today: number, hour?: 'day' | 'night'): Character[] => {
    const rng = createRng(base.seed).derive(`raid:${raid.announcedDay}:raiders`);
    const roster = raid.force.kind === 'faction'
        ? factionSoldiers(raid.force.faction)
        : raid.depth > 0
            /* Underground there is no season (`Race.seasons`). */
            ? racesForBiome(base.biome, UNDERGROUND_RAID_TAGS)
            /* On the surface, the season's, and the hour's: the night's creatures after dark (`Race.nocturnal`). */
            : racesForBiome(base.biome, [], seasonForDay(today), hour);
    return Array.from({ length: raid.size }, (_, index) =>
        /* The first leads them, a little stronger. */
        createMonster(rng.derive(`raider:${index}`), raid.danger + (index === 0 ? 1 : 0), roster));
};

/** The heart of a layer, that raiders come in furthest from: the camp's fire, or the way up. */
export const layerCore = (base: Base, depth: number): Position => {
    if (depth === 0) return startingLayout().campfire;
    const layer = layerOf(base, depth);
    const tiles = layer ? clearedTiles(layer) : [];
    const ups: string[] = UP_CELLS;
    const up = layer ? tiles.find(at => ups.includes(storedTile(layer, at)?.built ?? '')) : undefined;
    return up ?? tiles[0] ?? { x: 0, y: 0 };
};

const EIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const far = (a: Position, b: Position) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * Where raiders come in: on cleared ground at the edge of what is known (a cleared tile beside
 * one that is not), on the side a seeded draw picks, as far from the layer's heart as that side
 * goes, and the rest gathered on open ground round the first. Never within
 * `RAID_ARRIVAL_DISTANCE` of the party. Fewer places than raiders if the ground is short.
 */
export const raidEntrances = (options: {
    base: Base;
    depth: number;
    grid: MapGrid;
    count: number;
    rng: Rng;
    /** Where the party stands, to keep clear of. */
    party: Position[];
}): Position[] => {
    const { base, depth, grid, count, rng, party } = options;
    const layer = layerOf(base, depth);
    if (!layer || count <= 0) return [];
    const cleared = clearedTiles(layer);
    const known = new Set(cleared.map(tileKey));
    const core = layerCore(base, depth);
    const clearOfParty = (at: Position) => party.every(one => far(one, at) >= RAID_ARRIVAL_DISTANCE);
    const open = (at: Position) => grid.isEnterable(at) && clearOfParty(at);

    const edge = cleared.filter(at => open(at) && EIGHT.some(([dx, dy]) => !known.has(tileKey({ x: at.x + dx, y: at.y + dy }))));
    /* Where the ground breaks off they come from a side that leads to the heart, whatever is built on the way. */
    const leads = new Set([tileKey(core)]);
    if (grid.climbs) {
        const walk = [core];
        while (walk.length > 0) {
            const here = walk.pop()!;
            EIGHT.forEach(([dx, dy]) => {
                const next = { x: here.x + dx, y: here.y + dy };
                if (leads.has(tileKey(next)) || !known.has(tileKey(next)) || !grid.climbs!(here, next)) return;
                leads.add(tileKey(next));
                walk.push(next);
            });
        }
    }
    const reaching = (cells: Position[]) => {
        const found = grid.climbs ? cells.filter(at => leads.has(tileKey(at))) : cells;
        return found.length > 0 ? found : cells;
    };
    const pool = reaching(edge.length > 0 ? edge : cleared.filter(open));
    if (pool.length === 0) return [];

    /* The side they come from, and the place on it furthest out from the heart. */
    const angle = rng.next() * Math.PI * 2;
    const toward = { x: Math.cos(angle), y: Math.sin(angle) };
    const score = (at: Position) => (at.x - core.x) * toward.x + (at.y - core.y) * toward.y;
    const first = [...pool].sort((a, b) => score(b) - score(a) || a.y - b.y || a.x - b.x)[0];

    /* The rest on open ground round it, nearest first. */
    const spots: Position[] = [];
    const seen = new Set<string>([tileKey(first)]);
    const queue: Position[] = [first];
    while (queue.length > 0 && spots.length < count) {
        const here = queue.shift()!;
        if (open(here)) spots.push(here);
        EIGHT.forEach(([dx, dy]) => {
            const next = { x: here.x + dx, y: here.y + dy };
            const key = tileKey(next);
            if (seen.has(key) || !grid.isWalkable(next) || !known.has(key) || grid.climbs?.(here, next) === false) return;
            seen.add(key);
            queue.push(next);
        });
    }
    return spots;
};

/** What a won raid leaves for the store: what the raiders carried, by catalogue item. */
export const raidReward = (raid: BaseRaid, items: Item[], rng: Rng): Item[] => {
    const chests = 1 + Math.floor(raid.size / 4) + (raid.force.kind === 'faction' ? 1 : 0);
    return Array.from({ length: chests }, (_, index) =>
        rollChestContents({ rng: rng.derive(`spoils:${index}`), catalog: items, difficulty: Math.min(LISTED_LOOT, raid.danger) })).flat();
};

/**
 * Bring an announced raid: its raiders, and the base with it under way. The caller puts them on
 * the layer's map, at `raidEntrances`.
 */
/** The raiders that come on against a base with one fighter: the leader alone. */
export const LONE_RAIDERS = 1;

/**
 * The raid begins: its raiders made. Met by one fighter alone (`fighters`: the party's and the
 * stationed who are up), only the leader comes on. The smallest raid, two at danger 1, put a lone
 * level-2 ranger down twice (the Raids and Phase 3 gate playtests), and nothing at a base of one
 * could change that.
 */
export const startRaid = (base: Base, today: number, hour?: 'day' | 'night', fighters?: number): { base: Base; raiders: Character[] } | null => {
    const raid = base.raid;
    if (!raid || raid.status !== 'announced') return null;
    const band = raidersFor(base, raid, today, hour);
    const raiders = fighters !== undefined && fighters <= 1 ? band.slice(0, LONE_RAIDERS) : band;
    return { base: { ...base, raid: { ...raid, status: 'under_way', raiders: raiders.map(one => one.id) } }, raiders };
};

/**
 * Raiders left standing as the party goes fall back to the edge they came in by, clear of the
 * way in: they had waited where the last fight ended, beside the way out, and coming back
 * started a fight on the spot (the Raids playtest). They march on the core again from there.
 */
export const withdrawRaiders = (options: { base: Base; map: MapInstance; grid: MapGrid }): MapInstance => {
    const { base, map, grid } = options;
    const raid = base.raid;
    if (!raid) return map;
    const standing = map.entities.filter(one => raid.raiders.includes(one.characterId) && !one.incapacitated);
    if (standing.length === 0) return map;
    const spots = raidEntrances({
        base, depth: raid.depth, grid, count: standing.length, rng: entranceRng(base, raid),
        /* Nor on a member stationed here, who is a figure on the map, not a combatant, while the party is away. */
        party: [startingLayout().exit, ...map.entities.filter(one => one.faction === 'party').map(one => one.position), ...standingSpots(base).values()]
    });
    if (spots.length === 0) return map;
    const to = new Map(standing.slice(0, spots.length).map((one, index) => [one.id, spots[index]]));
    return {
        ...map,
        entities: map.entities.map(one => {
            const at = to.get(one.id);
            return at ? { ...one, position: at, roomInstanceId: grid.roomAt(at)?.instanceId ?? one.roomInstanceId } : one;
        })
    };
};

/** The party has gone with raiders still standing: they stay, idle, and the work stops. */
export const leaveRaid = (base: Base): Base =>
    base.raid?.status === 'under_way' ? { ...base, raid: { ...base.raid, status: 'left_over' } } : base;

/**
 * Settle a raid none of whose raiders stands any more (`standing` is the ids of every hostile on
 * its feet on the raid's layer): it is won, what they carried goes into the store, and the base
 * rests. `null` if it is not won yet.
 */
export const settleRaid = (options: {
    base: Base;
    standing: Set<string>;
    items: Item[];
    today: number;
}): { base: Base; found: Array<{ item: Item; quantity: number }> } | null => {
    const { standing, items, today } = options;
    const raid = options.base.raid;
    if (!raid || raid.status === 'announced' || raid.raiders.some(one => standing.has(one))) return null;

    const spoils = raidReward(raid, items, createRng(options.base.seed).derive(`raid:${raid.announcedDay}:spoils`));
    const counted = new Map<string, { item: Item; quantity: number }>();
    spoils.forEach(item => counted.set(item.id, { item, quantity: (counted.get(item.id)?.quantity ?? 0) + 1 }));
    let base = options.base;
    counted.forEach(one => { base = storeItems(base, one.item.id, one.quantity); });
    return {
        base: {
            ...base, raid: null, lastRaidDay: Math.floor(today), raidsWon: (base.raidsWon ?? 0) + 1,
            /* The work goes on: the note that stopped it goes too (found in play). */
            workNote: base.workNote === PAUSED_NOTE ? null : base.workNote
        },
        found: [...counted.values()]
    };
};

/** What the overview says of a raid, if there is one: its weight, and the words. */
export const raidAlert = (
    base: Base,
    today: number,
    encountersOff?: boolean,
    /** A Watch keeps a watchtower here: the alert says what is coming (`Roles.ts`). */
    watched = false
): { weight: 1 | 2 | 3; text: string } | null => {
    const raid = base.raid;
    if (!raid) return null;
    const who = watched || raid.status !== 'announced' ? forceName(raid.force) : 'raiders';
    const strong = watched || raid.status !== 'announced' ? `${raid.size} strong` : 'how many unknown';
    if (raid.status === 'left_over') {
        return { weight: 3, text: `Raiders still hold ground ${raid.depth > 0 ? `on ${layerName(raid.depth)}` : 'at the base'}: work is stopped until they are cleared.` };
    }
    if (raid.status === 'under_way') return { weight: 3, text: `Under attack: ${who}, ${strong}.` };
    if (encountersOff) return { weight: 2, text: `A raid is announced (${who}, ${strong}), and held off while random encounters are off.` };
    const left = raid.dueDay - Math.floor(today);
    return left > 0
        ? { weight: 3, text: `Raid in ${left} day${left === 1 ? '' : 's'}: ${who}, ${strong}, ${watched ? `from ${raidSide(base, raid)}` : raidWhere(raid)}.` }
        : { weight: 3, text: `Raid due: ${who}, ${strong}, waiting for the party to come back.` };
};
