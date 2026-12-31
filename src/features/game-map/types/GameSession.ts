/**
 * A run in progress.
 *
 * ADR-004: this is RUNTIME state. It holds map instances and positions, never authored
 * Room templates — those stay in RoomStorage and are referenced by id.
 *
 * Slice 6 extends this with world position and faction state; the `rngState` field is here
 * from the start so a resumed run continues its seeded stream rather than restarting it.
 */

import type { PlayLogEntry } from '../hooks/usePlaySession';
import { SettlementTraits } from '../../world/utils/SettlementTraits';
import { StoredEntity } from '../../../shared/utils/EntityStore';
import { Position } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { TurnState } from '../utils/TurnManager';
import { Quest, DispositionRecord, migrateQuest } from '../../quests/types/Quest';
import { QuestStep } from '../../quests/types/Step';

/** What happens when the whole party falls — see `GameSession.onDefeat`. */
export type DefeatRule = 'end' | 'gaol';

/** The rule a run is played under, reading absent as the default. */
export const defeatRuleOf = (session: Pick<GameSession, 'onDefeat'> | null | undefined): DefeatRule =>
    session?.onDefeat ?? 'end';

export interface GameSession extends StoredEntity {
    id: string;
    partyId: string;
    /** Root seed for this run; every generated thing derives from it (ADR-005). */
    seed: number;
    /** Position within the seeded stream, so a reload does not replay the same draws. */
    rngState?: number;

    /** The world this run takes place in. */
    worldId: string;
    /** Party's tile on the unbounded overworld (ADR-010). This is the *leader's* tile. */
    worldPosition: Position;
    /**
     * Tiles the rest of the party occupy, nearest-follower first.
     *
     * The overworld has no entities, only the one party position — so the single file the
     * party walks in is carried here as a trail of recently-vacated leader tiles. See
     * `utils/PartyFormation.ts`.
     */
    partyTrail?: Position[];
    /**
     * The tile the party last stepped from on the road, so a town can be entered on the side
     * the party walked up to — see `MapEntry.findEntryCell`. The trail says the same thing,
     * but only when somebody is following; a party of one has no trail.
     */
    cameFrom?: Position;
    /**
     * Chunks the party has had on screen, as `cx,cy` keys. Drives the overworld minimap.
     *
     * Per *chunk* rather than per tile, and the reason is ADR-010: a world with no edges
     * cannot afford tile-level fog. Ten thousand tiles of walking is a hundred thousand keys
     * at tile granularity and a few hundred at chunk granularity, and a chunk is sixteen
     * tiles square — so this is the one place the game trades precision for a save that does
     * not grow without limit.
     *
     * Session state rather than world state, because it is a record of what this *party*
     * did. A second run in the same world starts with a black map, which is right.
     *
     * Optional: a save written before the minimap existed has none, and starts from what is
     * on screen.
     */
    exploredChunks?: string[];
    /**
     * Random encounters disarmed, for this run.
     *
     * A switch rather than a difficulty setting, and deliberately stored per run so it
     * survives a reload: it exists so that walking a long way to look at something is
     * not forty fights, and so that a bug two hundred tiles from home can be reproduced
     * without fighting the way back.
     *
     * Named for the *off* state so that absent means armed, which is what every save
     * written before it existed should mean.
     */
    encountersOff?: boolean;
    /**
     * What a wipe costs, for this run — a setting, in `SettingsDialog`.
     *
     * - `'end'` — the run is over. The tally is shown, the run goes into the hall of fame
     *   (`party/utils/HallOfFame.ts`), and the next thing is a new game.
     * - `'gaol'` — the party wakes in a cell with everything they carried and has to get out
     *   (`recoverFromDefeat`). What every defeat did before this setting existed.
     *
     * Per run, like `encountersOff`, because it is a rule of the game being played rather
     * than a preference about how it is shown. Absent means `'end'`.
     */
    onDefeat?: DefeatRule;
    /**
     * The run is over: the party fell with `onDefeat` at `'end'`, and the player has seen
     * how it went. A save in this state opens on the hall of fame rather than on the map.
     *
     * Only ever set, never cleared — see `keepGrowOnly`, which is what stops a save the play
     * session built a moment earlier from standing the party back up.
     */
    ended?: boolean;
    /**
     * The last lines of the log (`utils/LogLines.LOG_KEPT` of them), so that a reload does not begin
     * on an empty one. Written with whatever else is saved; absent in saves from before.
     */
    log?: PlayLogEntry[];
    /**
     * Every enemy the party has put down, by character id.
     *
     * Ids rather than a count, for the reason `keepGrowOnly` gives: a kill is credited by a
     * small save from the copy of the session the render had, while the fight saves its own
     * from another. Two counts written from two copies keep only one of the kills; two lists
     * of ids are joined and keep both.
     */
    defeated?: string[];
    /**
     * How many harvests have been taken from each node on the overland map, by node id — see
     * `gathering/utils/Nodes.ts`. Nodes are placed by the world seed and never stored; this is
     * the only thing about them that is. A node at its limit is gone for the rest of the run.
     *
     * Merged by the larger count in `keepGrowOnly`, so a save built from an older copy cannot
     * put back what was taken.
     */
    harvests?: Record<string, number>;
    /**
     * Location the party is currently inside, or null when out on the overworld.
     * This is what decides whether the game shows the overworld or a zoom-in map.
     */
    currentLocationId: string | null;
    /**
     * Snapshot of the location being visited. Locations are position-addressed and
     * regenerated from the seed (ADR-010), so looking one up by id alone would mean
     * searching the world; the few fields the UI needs are carried here instead.
     */
    currentLocation?: {
        id: string;
        name: string;
        kind: string;
        seed: number;
        difficulty: number;
        /** For a dungeon: the level of the monsters on the land over it, which those below go by (`utils/FloorLevels.ts`). */
        landLevel?: number;
        /**
         * Who held it when its map was built.
         *
         * Carried rather than recomputed because the map must regenerate *identically* on
         * reload, and control depends on the world seed and the conquest overrides — none
         * of which this snapshot otherwise has. Storing the answer keeps the restore path
         * honest.
         */
        factionId?: string;
        /**
         * What kind of place it is — road, ore, danger, and the rest.
         *
         * Carried for exactly the reason the holder and the biome are: the traits decide
         * what gets built, only the chunk generator knows the surrounding terrain that
         * produced them, and a reload that had to guess would rebuild a different town.
         */
        traits?: SettlementTraits;
        /** How many people live here. Decides the extent, so it must survive a reload. */
        population?: number;
        /**
         * The land it stands on.
         *
         * Carried for the same reason as the holder. A town's ground, its planting and what
         * gets built in it all come from the biome, so a restore without it would rebuild a
         * meadow village where a desert one used to be.
         */
        biome?: string;
        /**
         * Where on the overworld it stands.
         *
         * Carried for the same reason the biome and the holder are, and needed for the
         * same kind of thing: weather is a function of the world seed, the day and a
         * sixty-four tile region, so a settlement that did not know where it was could
         * not tell whether it was raining on it. Optional, so a save written before
         * this loads unchanged and simply has no weather in its streets.
         */
        position?: { x: number; y: number };
        /**
         * On the coast or beside it (`WorldLocation.shore`). Carried for the reason the biome
         * is: it decides whether a boatwright stands in the town, so a reload has to know.
         */
        shore?: 'on' | 'beside';
        /** On a river or beside one (`WorldLocation.river`), for the same reason. */
        river?: 'on' | 'beside';
    } | null;
    /**
     * Accumulated travel cost since the last random encounter check. Biome `travelCost`
     * feeds this, so crossing a swamp draws more checks than crossing grassland.
     */
    travelProgress: number;
    /**
     * Travel cost banked toward the next sunset, kept apart from `travelProgress`.
     *
     * A second accumulator rather than a second reading of the first, because they reset
     * on different things: the encounter counter is wiped every time a check fires, and
     * the calendar must not lose the part-day that was standing in it when that happened.
     *
     * Optional by history — an older save simply starts the current day fresh.
     */
    dayProgress?: number;
    /**
     * Days elapsed since the run began. Drives season and weather.
     * Advanced by travel, so time passes because the party moves rather than in real time.
     */
    dayNumber: number;

    /**
     * Actions taken in settlements, which is what turns a town's day to night and back —
     * see `Light.isNightInTown`, a hundred to each.
     *
     * Its own count rather than the calendar's, which moves by days on the road: a party can
     * spend a long evening in one market without a day passing. Optional by history, and
     * absent reads as nought, which is morning.
     */
    townClock?: number;
    /**
     * How far the road's own day is turned, in days of the calendar, so that the sun goes on from
     * where it stood when the party came out onto it — see `utils/RoadClock.ts`. Absent: not at all.
     */
    roadTurn?: number;

    /**
     * Dungeons this party has finished, by location id.
     *
     * The one fact about a dungeon goal that cannot be derived — `goalFor` is pure in
     * the location seed, so *what* a place asks needs no storage, and only *whether you
     * did it* does.
     *
     * On the **session** rather than the world, because it is a record of what this
     * party did: a second run in the same world finds the same dungeons uncleared, which
     * is right. The same reading `exploredChunks` uses.
     */
    clearedLocationIds?: string[];
    /**
     * Bosses already placed, by `locationId:level`.
     *
     * A boss is spawned when the party first reaches the lowest floor, and must not be
     * spawned again when they leave and come back — otherwise a party that fled would
     * find two of it, and a party that killed it would find a fresh one.
     */
    bossesPlaced?: string[];
    /**
     * Guild offers already taken, by `HireOffer.key` (town, week and slot).
     *
     * The guild remembered a hire in the panel's own state, which was gone the moment the
     * panel closed — and the roster was rebuilt whenever the party changed, minting the same
     * person under a new id, so the Hire button came straight back for a second copy. Saved
     * here, and only ever added to, so a hired person stays hired across visits and reloads.
     */
    hiredOffers?: string[];
    /**
     * Which creature holds which quarter, by character id.
     *
     * Written when a captain is placed and read when one falls. Matching on the **id**
     * rather than on the name, which is how the dungeon boss is recognised: a boss is
     * named by the goal and so its name can be rebuilt from the seed, and a captain’s
     * name is drawn at placement time and exists nowhere else.
     */
    captains?: Record<string, string>;
    /**
     * Quarters the party has taken, as `quarterKey`s.
     *
     * The floor-scale twin of `clearedLocationIds`, and stored for the same reason: what
     * a quarter *is* falls out of the generator, and only whether it has fallen needs
     * remembering.
     */
    clearedQuarters?: string[];

    /** Quests offered, taken and resolved. Never expire (charter: accumulated tasks). */
    quests?: Quest[];
    /** How each quest giver feels about the party. Only changes when something happens. */
    dispositions?: DispositionRecord;
    /** True while the party is escaping after a defeat. */
    captured?: boolean;

    /**
     * Whether the opening story has been shown for this run.
     *
     * On the session rather than in a browser setting, because it is a fact about *this
     * run*: a second game is a second arrival and deserves its own telling, and a player
     * keeping two saves should not have one of them silently skip the only thing that says
     * why they are there.
     *
     * Optional, so a save written before the prologue existed loads unchanged — and reads as
     * *not yet told*, which is the right way round. A repeat is a smaller cost than never
     * seeing it at all.
     */
    prologueRead?: boolean;
    /**
     * What each faction makes of the party.
     *
     * Distinct from `dispositions`, which is per quest-giver. A giver can like you
     * personally while the power they answer to does not.
     */
    standings?: Record<string, number>;
    /**
     * Essences drawn from melted-down loot, waiting to be bound into gear.
     *
     * Held on the run rather than on a character: the forge is the party's, and an essence
     * should not be stranded on whoever happened to be carrying the axe.
     */
    essences?: Record<string, number>;
    /**
     * Pieces of the overarching story the party has found (§7.8).
     *
     * Ids only — the text lives in `features/lore`, so the save carries what was discovered
     * rather than a copy of the writing.
     */
    archive?: string[];
    /**
     * Whose colours were over the gate the **last time the party left** a settlement.
     *
     * The one thing needed to make a change of hands visible, and it has to be stored
     * because it is memory rather than fact: who holds a place now is derivable from the
     * seed and the override table (ADR-010), but *who the party thinks holds it* is not
     * derivable from anything. It is the difference between a town being Consortium and a
     * town having **become** Consortium, and only the second is a thing that happened.
     *
     * Written on leaving rather than on arriving, which is what keeps the comparison stable
     * for the whole of a visit — record it at the door and the news would be over before
     * the arrival line was written.
     */
    knownHolders?: Record<string, string>;
    /**
     * Bulk commodities the party is carrying, in loads, keyed by trade tag.
     *
     * Held on the run rather than in a character's inventory, and deliberately so. A load of
     * grain is not a thing one person puts in a pack; it is what the party is hauling, and
     * splitting it across six inventories would make the only interesting question about it
     * — where to sell it — into bookkeeping. See `features/trade/utils/Cargo.ts`.
     */
    cargo?: Record<string, number>;

    /** Zoom-in maps the party has entered, keyed by id. */
    mapInstances: MapInstance[];
    /** Which zoom-in map the party is currently on. */
    currentMapInstanceId: string | null;
    /** Present only during an encounter. */
    turnState: TurnState | null;
    createdAt: Date;
    updatedAt: Date;
}

export const createGameSession = (options: {
    partyId: string;
    seed: number;
    worldId: string;
    worldPosition: Position;
    mapInstances?: MapInstance[];
    currentMapInstanceId?: string | null;
    currentLocationId?: string | null;
    /**
     * The snapshot that goes with `currentLocationId`, where a run begins inside one.
     *
     * The two are one fact and were settable separately, which is a way for them to
     * disagree: naming a location without the snapshot leaves the interface with an id
     * it cannot put a name, a difficulty or a position to.
     */
    currentLocation?: GameSession['currentLocation'];
}): GameSession => {
    const now = new Date();
    const mapInstances = options.mapInstances ?? [];
    return {
        id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
        partyId: options.partyId,
        seed: options.seed,
        worldId: options.worldId,
        worldPosition: options.worldPosition,
        // A run begins out on the overworld unless a location is named.
        currentLocationId: options.currentLocationId ?? null,
        currentLocation: options.currentLocation ?? null,
        travelProgress: 0,
        dayProgress: 0,
        dayNumber: 0,
        // The party start together; the line forms as they walk.
        partyTrail: [],
        // A new party knows nothing of the world. The minimap fills in behind them.
        exploredChunks: [],
        quests: [],
        dispositions: {},
        captured: false,
        prologueRead: false,
        standings: {},
        essences: {},
        archive: [],
        cargo: {},
        mapInstances,
        currentMapInstanceId: options.currentMapInstanceId ?? mapInstances[0]?.id ?? null,
        turnState: null,
        createdAt: now,
        updatedAt: now
    };
};

/** True when the party is travelling the overworld rather than inside a location. */
export const isOnOverworld = (session: GameSession): boolean =>
    session.currentLocationId === null;

export const getCurrentMap = (session: GameSession): MapInstance | null =>
    session.mapInstances.find(map => map.id === session.currentMapInstanceId) ?? null;

/** Replace one map instance, leaving the rest untouched. */
export const updateMapInstance = (session: GameSession, updated: MapInstance): GameSession => ({
    ...session,
    mapInstances: session.mapInstances.map(map => (map.id === updated.id ? updated : map)),
    updatedAt: new Date()
});

/**
 * Bring a stored session up to the current shape.
 *
 * Fields have been added to this type as slices landed, and a save written before a field
 * existed deserialises with that field `undefined`. For counters that is actively
 * dangerous rather than merely untidy: `undefined + 1` is `NaN`, and once `NaN` is written
 * back, `?? 0` will never catch it again because `??` only tests for null and undefined. A
 * missing `dayNumber` reached `seasonForDay`, indexed the season array with `NaN`, and the
 * resulting `undefined` season took the whole Game Map down.
 *
 * So every optional-by-history field is normalised on the way in, at the one seam every
 * read path shares. Runs saved by older builds load and keep playing.
 */
export const migrateSession = (session: GameSession): GameSession => ({
    ...session,
    travelProgress: Number.isFinite(session.travelProgress) ? session.travelProgress : 0,
    dayProgress: Number.isFinite(session.dayProgress) ? session.dayProgress : 0,
    dayNumber: Number.isFinite(session.dayNumber) ? session.dayNumber : 0,
    worldPosition: session.worldPosition ?? { x: 0, y: 0 },
    // An older save has no trail; the party falls into line as soon as it moves.
    partyTrail: session.partyTrail ?? [],
    // Nor a map. It fills in from what is on screen, and grows from the next step onward.
    exploredChunks: session.exploredChunks ?? [],
    currentLocationId: session.currentLocationId ?? null,
    /*
     * Quests were `{ task, stages, stage }` until the steps model landed, and a run in
     * progress must not lose the work behind it — see `migrateQuest`. Done at the same
     * seam every other optional-by-history field is done at, which is the whole reason
     * that seam exists.
     */
    quests: (session.quests ?? []).map(migrateQuest),
    dispositions: session.dispositions ?? {},
    captured: session.captured ?? false,
    standings: session.standings ?? {},
    essences: session.essences ?? {},
    archive: session.archive ?? [],
    cargo: session.cargo ?? {},
    mapInstances: session.mapInstances ?? [],
    currentMapInstanceId: session.currentMapInstanceId ?? null,
    turnState: session.turnState ?? null
});

/**
 * `next`, keeping everything `previous` had already recorded that only ever grows.
 *
 * Bosses placed, captains, quarters taken and places cleared are written by small `record…`
 * calls — while the play session, in the same moment, saves a whole new session it built from
 * the copy it was handed *before* those calls. The second save won, and took the records with
 * it: a boss was never remembered as placed, so it was placed again on every arrival — stacked
 * on the one already standing there, full health over the one the party had nearly killed, and
 * back again at the entrance of a one-floor dungeon. Reported as exactly that.
 *
 * These only ever grow — the lore archive with them, since the 2026-10-07 playtest found a
 * fragment twice — so the union is always right, and a save built from a stale copy can no
 * longer undo one. Different sessions — a switched game — are not merged.
 */
export const keepGrowOnly = (previous: GameSession | null, next: GameSession): GameSession => {
    if (!previous || previous.id !== next.id) return next;

    const union = (a?: string[], b?: string[]): string[] | undefined =>
        a === undefined && b === undefined ? undefined : [...new Set([...(a ?? []), ...(b ?? [])])];

    return {
        ...next,
        bossesPlaced: union(previous.bossesPlaced, next.bossesPlaced),
        clearedLocationIds: union(previous.clearedLocationIds, next.clearedLocationIds),
        clearedQuarters: union(previous.clearedQuarters, next.clearedQuarters),
        hiredOffers: union(previous.hiredOffers, next.hiredOffers),
        /*
         * The fragments found, which only ever grow. Missing from this list, a fragment found
         * by a search was saved by `recordFragmentFound` and then dropped by the map commit the
         * same search made from an older copy of the session — so it was found again, as new,
         * on another floor. Seen in the 2026-10-07 playtest.
         */
        archive: union(previous.archive, next.archive),
        /* The fallen, for the tally at the end — see `defeated`. */
        defeated: union(previous.defeated, next.defeated),
        /* What has been taken from each node only grows: the larger count wins. */
        harvests: previous.harvests || next.harvests
            ? Object.fromEntries(
                [...new Set([...Object.keys(previous.harvests ?? {}), ...Object.keys(next.harvests ?? {})])]
                    .map(id => [id, Math.max(previous.harvests?.[id] ?? 0, next.harvests?.[id] ?? 0)]))
            : undefined,
        /* A run that has ended stays ended, whatever the last fight's own save says. */
        ended: previous.ended || next.ended || undefined,
        captains: previous.captains || next.captains
            ? { ...(previous.captains ?? {}), ...(next.captains ?? {}) }
            : undefined,
        quests: furthestQuests(previous.quests, next.quests)
    };
};

/** Steps recounted from the world each time, which go down as well as up. */
const RECOUNTED: ReadonlyArray<QuestStep['kind']> = ['collect', 'standing'];

/**
 * How far along a quest is: offered, then active and by progress, then settled. Compared as
 * a tuple, first difference wins.
 *
 * Progress counts only the steps that are banked. A `collect` step is recounted from the pack
 * and falls when the thing is dropped, and a `standing` step falls with the standing. A save
 * showing less of either is the world, not a stale copy. For the same reason `at` is not
 * compared: a recount can move it back.
 */
const standing = (quest: Quest): number[] => [
    quest.status === 'offered' ? 0 : quest.status === 'active' ? 1 : 2,
    quest.steps
        .filter(step => !RECOUNTED.includes(step.kind))
        .reduce((sum, step) => sum + step.progress, 0)
];

const isFurther = (a: Quest, b: Quest): boolean => {
    const [x, y] = [standing(a), standing(b)];
    const at = x.findIndex((value, i) => value !== y[i]);
    return at >= 0 && x[at] > y[at];
};

/**
 * Quests, each at the furthest either save has it.
 *
 * Not grow-only the way the lists above are, but nearly: a quest only moves forward, from
 * offered through its steps to completed or failed. And it was lost by the same race.
 * `recordLocationCleared` saved the dungeon finished **and** the job's step done, then the play
 * session saved the floor from its older copy. The cleared list survived, because it is joined
 * above, but the quest went back to not done. Reported as *I cleared the dungeon and the quest
 * did not update.* After that the place was already recorded as cleared, so nothing ever asked
 * again.
 *
 * The incoming list stands. Each quest in it is swapped for the earlier save's copy only when
 * that copy is further along, and a quest the earlier save had taken up that the incoming copy
 * never saw is kept. Offers the incoming copy dropped stay dropped; offers come and go.
 */
const furthestQuests = (previous?: Quest[], next?: Quest[]): Quest[] | undefined => {
    if (!previous || !next) return next ?? previous;

    const before = new Map(previous.map(quest => [quest.id, quest]));
    const merged = next.map(quest => {
        const earlier = before.get(quest.id);
        return earlier && isFurther(earlier, quest) ? earlier : quest;
    });

    const seen = new Set(next.map(quest => quest.id));
    const missed = previous.filter(quest => !seen.has(quest.id) && quest.status !== 'offered');

    const changed = missed.length > 0 || merged.some((quest, i) => quest !== next[i]);
    return changed ? [...merged, ...missed] : next;
};
