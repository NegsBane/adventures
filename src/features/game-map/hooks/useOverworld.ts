/**
 * Overworld travel.
 *
 * The party occupies one tile of an unbounded world (ADR-010). The viewport follows them,
 * and chunks are generated on demand as they walk — so the world extends indefinitely in
 * every direction without ever being generated in full.
 *
 * Travel cost comes from the biome, so crossing mountains genuinely costs more than
 * crossing grassland. Cost also accumulates toward random-encounter checks, which means
 * slow terrain is dangerous terrain without needing a separate rule for it.
 */

import { useCallback, useMemo } from 'react';
import { Position } from '../../room-editor/types/Room';
import { World, WorldLocation } from '../../world/types/World';
import { Biome, BIOMES } from '../../world/types/Biome';
import { RIVER_CROSSING } from '../../world/utils/Rivers';
import { ROAD_TRAVEL } from '../../world/utils/Roads';
import {
    Season, WeatherDefinition, weatherAt, seasonForDay,
    travelCostWithWeather, visibilityWithWeather, encounterTagsWithWeather, describeConditions
} from '../../world/types/Weather';
import { createChunkManager, boundsAround, ViewportBounds } from '../../world/utils/ChunkManager';
import { TerrainTile, findSpawnTile, chunkCoordFor, chunkKey, CHUNK_SIZE, locationById } from '../../world/utils/ChunkGeneration';
import { Base } from '../../bases/types/Base';
import { baseLocationAt, baseLocationsIn } from '../../bases/utils/BaseLocation';

/** Stable empty list, so a caller with no bases does not change every memo each render. */
const NO_BASES: Base[] = [];
import { LARGE_SPAN, MiniMapSource, chunksCovering, windowAround } from '../utils/MiniMap';
import { GameSession } from '../types/GameSession';
import { DEFAULT_COLS, DEFAULT_ROWS } from '../utils/Viewport';
import { advanceTrail, conformTrail } from '../utils/PartyFormation';
import { liveNodeAt, ResourceNode, withRemoved } from '../../gathering/utils/Nodes';
import {
    bestOfKind, paceFor, whyNoBoat
} from '../../party/types/Conveyance';
import { quarryNear } from '../../quests/utils/Quarry';

/**
 * Fallback viewport size in tiles, used until the container has been measured.
 *
 * The real size now comes from how much room the map has on screen — see `Viewport.ts`.
 * Odd numbers keep the party exactly centred.
 */
export const OVERWORLD_VIEW_WIDTH = DEFAULT_COLS;
export const OVERWORLD_VIEW_HEIGHT = DEFAULT_ROWS;

/**
 * Accumulated travel cost that triggers one random-encounter *check*.
 *
 * A check, not an encounter — see `Danger.encounterChance`. This was 12, and crossing it
 * was a guaranteed ambush, which at a cost of 3 for mountains and 1.5x for a diagonal step
 * meant a fight every three or four paces across high ground. Raised here and made a
 * probability there: the two together are what turn ambushes back into an event.
 */
export const ENCOUNTER_THRESHOLD = 26;

/** The same, where the party is after something that is about there. */
export const HUNT_THRESHOLD = 8;

/** Accumulated travel cost that advances the calendar by one day. */
export const DAY_TRAVEL_COST = 8;

/**
 * Read a counter off a session, tolerating a save written before the field existed.
 *
 * `?? 0` is not enough on its own: a legacy save has `undefined` for the field, and
 * `undefined + 1` is NaN, so one tick of arithmetic turns a missing value into a *present*
 * one that `??` will never catch again. Guarding on finiteness stops that from spreading.
 */
const counter = (value: number | undefined): number =>
    Number.isFinite(value) ? (value as number) : 0;

export interface OverworldTile extends TerrainTile {
    location: WorldLocation | null;
    /**
     * Something to harvest here, if there is and it is not used up — see `features/gathering`.
     * Never on a tile with a location: a town or a dungeon is what that tile is.
     */
    node: ResourceNode | null;
    /** Tile is adjacent to the party and can be entered. */
    reachable: boolean;
}

export interface OverworldState {
    /** Rows of tiles covering the viewport, party-centred. */
    rows: OverworldTile[][];
    bounds: ViewportBounds;
    /**
     * How the party is crossing the country, for the view to draw.
     *
     * `null` is the ordinary case — a file of people walking. The other two replace the
     * file with **one** token, which is the point: six riders is a column of horses and
     * a boat is a boat, and drawing a single-file queue of characters behind either
     * would say the party is walking alongside their own transport.
     */
    /* Carried by a boat or ridden — a cart is never what the party travels as. */
    travellingAs: { id: string; kind: 'boat' | 'mount'; name: string } | null;

    /** The leader's tile. The rest of the party walk behind. */
    partyPosition: Position;
    /** Tiles the followers occupy, nearest-first. Always `followerCount` long. */
    followers: Position[];
    /** Terrain the party is standing on. */
    currentTile: TerrainTile | null;
    /** Location on the party's tile, if any. */
    locationHere: WorldLocation | null;
    /** Something to harvest on the party's tile, if any. */
    nodeHere: ResourceNode | null;
    /**
     * Every seeded location in the bounds, found or not — for founding a base, which must
     * keep its distance from all of them (`bases/utils/Founding.ts`).
     */
    locationsInBounds: (bounds: ViewportBounds) => WorldLocation[];
    /** The biome of any overland tile. */
    biomeAt: (position: Position) => Biome;
    residentChunks: number;
    /**
     * Everything the minimap needs, and nothing it does not.
     *
     * Assembled here because only this hook has the chunk manager and the session. Handed
     * over as three narrow questions rather than as the manager itself, so the minimap
     * cannot accidentally ask about ground the party has never seen — which would generate
     * the chunk, and quietly turn an unbounded world into a memory leak with a view.
     */
    miniMap: MiniMapSource;
    /** Current season, driven by `session.dayNumber`. */
    season: Season;
    /** Weather where the party stands. */
    weather: WeatherDefinition;
    /** One-line summary, e.g. "Winter · Snow". */
    conditions: string;
    /** Tiles the party can see, after weather. */
    visibility: number;
    travelTo: (position: Position) => void;
    travelBy: (dx: number, dy: number) => void;
    /** Step one tile towards anywhere on screen. See the note on the implementation. */
    travelToward: (position: Position) => void;
    canTravelTo: (position: Position) => boolean;
    /** The live world: the party has walked onto a tile, by whatever way. Time passes as for any other. */
    arriveAt: (position: Position) => void;
    /** What a tile is, and what stands on it. A new function whenever something on the land has changed. */
    landAt: (position: Position) => { tile: TerrainTile; location: WorldLocation | null; node: ResourceNode | null };
    /** What the party owns to go by, whether or not it is any use here. */
    boat: { id: string; name: string } | null;
    /** Why the party cannot put to sea, or null. */
    noBoat: string | null;
    mount: { id: string; name: string } | null;
    /** No passable neighbour — the run would otherwise be stuck. */
    stranded: boolean;
    /** False while the party has encounters switched off. */
    encountersOn: boolean;
    /** Arm or disarm random encounters for this run. */
    toggleEncounters: () => void;
    rescue: () => void;
}

/** Adjacent in any of eight directions — Chebyshev distance of exactly 1. */
const isAdjacentTile = (a: Position, b: Position): boolean =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1 && !(a.x === b.x && a.y === b.y);

const isDiagonal = (a: Position, b: Position): boolean =>
    a.x !== b.x && a.y !== b.y;

/**
 * Diagonal travel covers ~1.41 tiles of ground for one step, so charging the flat tile cost
 * would make diagonal routes strictly better than straight ones. Rounding up 1.5x keeps the
 * cost in whole numbers while removing the incentive to zig-zag everywhere.
 */
const DIAGONAL_COST_MULTIPLIER = 1.5;

export const useOverworld = (options: {
    world: World | null;
    session: GameSession | null;
    onSessionChange: (session: GameSession) => void;
    onDiscover: (location: WorldLocation) => void;
    /**
     * Receives the session *after* the travel update. Passing it explicitly matters: both
     * this and the travel update run in one tick, and a handler that spread its own
     * `session` closure would be working from a pre-move snapshot and silently undo the move.
     */
    onEncounter?: (
        biome: Biome,
        position: Position,
        session: GameSession,
        extraTags: string[]
    ) => void;
    /** Viewport size in tiles, measured from the space the map has. */
    viewWidth?: number;
    viewHeight?: number;
    /** Party members other than the leader — the length of the single file behind them. */
    followerCount?: number;
    /**
     * Boats and mounts the party owns, by id — see `party/types/Conveyance.ts`.
     *
     * Passed in rather than read, because this hook has a world and a session and no
     * party: a conveyance is the one possession that belongs to the group rather than to
     * a character, and the group lives a level up.
     */
    conveyances?: string[];
    /**
     * Called once for each tile walked — what focus comes back on (`focusAfterStep`).
     * A callback because this hook has no party; the characters live a level up.
     */
    onStep?: () => void;
    /**
     * The party's bases — see `features/bases`. Not seeded, so the chunk manager cannot know
     * them; each is shown on its tile as a location of kind `base`.
     */
    bases?: Base[];
}): OverworldState => {
    const {
        world, session, onSessionChange, onDiscover, onEncounter,
        viewWidth = OVERWORLD_VIEW_WIDTH,
        viewHeight = OVERWORLD_VIEW_HEIGHT,
        followerCount = 0,
        conveyances,
        onStep,
        bases = NO_BASES
    } = options;

    /**
     * One chunk manager per world, rebuilt when the seed changes.
     *
     * This was `useState(() => createChunkManager(world?.seed ?? 0))`, whose initializer
     * runs only on the *first* render — at which point `world` is still null while storage
     * loads. The manager was therefore pinned to seed 0 forever, so the terrain on screen
     * belonged to a different world than the spawn tile was computed from: parties spawned
     * in open ocean with no passable neighbour and could not move at all.
     */
    const manager = useMemo(
        () => createChunkManager(world?.seed ?? 0, { maxChunks: 512 }),
        [world?.seed]
    );

    /* A seeded place first, then a base: founding keeps the two from ever sharing a tile. */
    const placeAt = useCallback(
        (position: Position): WorldLocation | null =>
            manager.locationAt(position) ?? baseLocationAt(bases, position),
        [manager, bases]
    );

    // Depend on the coordinates, not the object: `session.worldPosition` is a fresh object
    // on every session update, which would invalidate the viewport memo each render and
    // regenerate every visible tile.
    const partyX = session?.worldPosition.x ?? 0;
    const partyY = session?.worldPosition.y ?? 0;
    const partyPosition = useMemo(() => ({ x: partyX, y: partyY }), [partyX, partyY]);

    /**
     * The boat the party would sail, and the mount they would ride.
     *
     * The fastest of each, because that is the only axis they differ on — a party owning
     * two boats sails the good one rather than being asked every time they reach water.
     */
    const people = followerCount + 1;
    /* At sea with one more than there are seats, somebody hired in a harbor: they squeeze in. Nobody is stranded. */
    const atSea = manager.biomeAt(partyPosition) === Biome.Ocean;
    const boat = useMemo(
        () => bestOfKind(conveyances, 'boat', people) ?? (atSea ? bestOfKind(conveyances, 'boat') : null),
        [conveyances, people, atSea]
    );
    const noBoat = useMemo(() => whyNoBoat(conveyances, people), [conveyances, people]);
    const mount = useMemo(() => bestOfKind(conveyances, 'mount'), [conveyances]);

    /* What has been taken from the nodes, so a used-up one is not drawn. */
    /* What has been taken from the nodes, and the nodes gone for good (`World.removedNodes`). */
    const harvests = useMemo(() => withRemoved(session?.harvests, world?.removedNodes), [session?.harvests, world?.removedNodes]);

    const bounds = useMemo(
        () => boundsAround(partyPosition, viewWidth, viewHeight),
        [partyPosition, viewWidth, viewHeight]
    );

    const rows = useMemo(() => {
        if (!world) return [];
        // Generate every chunk the viewport touches before reading tiles from it.
        manager.ensureBounds(bounds);

        const result: OverworldTile[][] = [];
        for (let y = bounds.minY; y <= bounds.maxY; y++) {
            const row: OverworldTile[] = [];
            for (let x = bounds.minX; x <= bounds.maxX; x++) {
                const position = { x, y };
                const tile = manager.tileAt(position);
                const location = placeAt(position);
                row.push({
                    ...tile,
                    location,
                    /* A base's absorbed tile keeps its node, drawn over the marker. */
                    node: location && location.kind !== 'base' ? null : liveNodeAt(position, world.seed, harvests),
                    /*
                     * Passable ground, **or** water with something to cross it in.
                     *
                     * The same two clauses as `canTravelTo` and for the same reason, but
                     * they have to be here too: this is what the view draws as reachable
                     * and what `stranded` counts. Left alone, a party three tiles out to
                     * sea had no reachable neighbour in any direction — every one of them
                     * ocean — and the run offered to rescue them from their own boat.
                     */
                    reachable: isAdjacentTile(partyPosition, position)
                        && (manager.isPassable(position)
                            || (boat !== null && tile.biome === Biome.Ocean))
                });
            }
            result.push(row);
        }
        return result;
    }, [world, manager, placeAt, bounds, partyPosition, boat, harvests]);

    const currentTile = world ? manager.tileAt(partyPosition) : null;
    const locationHere = world ? placeAt(partyPosition) : null;
    const nodeHere = world && (!locationHere || locationHere.kind === 'base') ? liveNodeAt(partyPosition, world.seed, harvests) : null;

    /*
     * What the party has seen: what the save remembers, plus what is on screen right now.
     *
     * The union is what lets a save written before the minimap existed — or a brand new
     * run that has not taken a step — open with something other than a black square. The
     * viewport is not fogged, so a tile on screen has been seen by definition, and saying
     * so here means no effect has to write to the session just to make the map look right.
     */
    const exploredChunks = useMemo(() => {
        const seen = new Set(session?.exploredChunks ?? []);
        chunksCovering(bounds).forEach(key => seen.add(key));
        return seen;
    }, [session?.exploredChunks, bounds]);

    const miniMap = useMemo<MiniMapSource>(() => {
        /* For the map in large, which shows more of the country than the corner does. */
        const view = windowAround(partyPosition, LARGE_SPAN);
        const first = chunkCoordFor({ x: view.minX, y: view.minY });
        const last = chunkCoordFor({ x: view.maxX, y: view.maxY });

        /*
         * Only explored chunks are asked for, and that is load-bearing rather than tidy.
         *
         * `getChunk` generates on miss, so walking the whole window would generate every
         * chunk the minimap can see — about seventy of them — on every step, and would
         * put towns on the map in country the party has never visited.
         */
        const locations: WorldLocation[] = [];
        if (world) {
            for (let cy = first.cy; cy <= last.cy; cy++) {
                for (let cx = first.cx; cx <= last.cx; cx++) {
                    if (!exploredChunks.has(chunkKey(cx, cy))) continue;
                    locations.push(...manager.getChunk(cx, cy).locations);
                    locations.push(...baseLocationsIn(bases, {
                        minX: cx * CHUNK_SIZE, minY: cy * CHUNK_SIZE,
                        maxX: cx * CHUNK_SIZE + CHUNK_SIZE - 1, maxY: cy * CHUNK_SIZE + CHUNK_SIZE - 1
                    }));
                }
            }
        }

        return {
            explored: position => {
                const { cx, cy } = chunkCoordFor(position);
                return exploredChunks.has(chunkKey(cx, cy));
            },
            biomeAt: position => manager.tileAt(position).biome,
            waterwaysAt: position => {
                const tile = manager.tileAt(position);
                return { river: !!tile.river, road: !!tile.road };
            },
            locations,
            nodeKindAt: position => (world ? liveNodeAt(position, world.seed, harvests)?.kind.id ?? null : null)
        };
    }, [world, manager, exploredChunks, partyPosition, harvests, bases]);

    // Reconciled against the roster on read rather than on every recruit or bench, so a
    // party that changed size still renders a line of the right length.
    const followers = useMemo(
        () => conformTrail(session?.partyTrail ?? [], partyPosition, followerCount),
        [session?.partyTrail, partyPosition, followerCount]
    );

    const dayNumber = counter(session?.dayNumber);
    const season = seasonForDay(dayNumber);

    const weather = useMemo(
        () => weatherAt({
            worldSeed: world?.seed ?? 0,
            day: dayNumber,
            biome: currentTile?.biome ?? Biome.Grassland,
            position: partyPosition
        }),
        [world?.seed, dayNumber, currentTile?.biome, partyPosition]
    );

    const visibility = currentTile
        ? visibilityWithWeather(currentTile.biome, weather, season)
        : 1;

    /** Whether the party is standing on water right now: at sea, or on a river with a boat. */
    const afloat = manager.biomeAt(partyPosition) === Biome.Ocean
        || (boat !== null && !!manager.tileAt(partyPosition).river);

    /*
     * Deep water stops being a wall the moment the party owns something that floats.
     *
     * `isPassable` is a fact about the **terrain** and stays one — the ocean is still
     * impassable, and what changed is that the party can cross impassable water. That
     * distinction is why this is a second clause here rather than an argument threaded
     * into the chunk manager: nothing else in the game should have to know about boats.
     */
    const canTravelTo = useCallback((position: Position): boolean => {
        if (!isAdjacentTile(partyPosition, position)) return false;
        if (manager.isPassable(position)) return true;

        return boat !== null && manager.biomeAt(position) === Biome.Ocean;
    }, [partyPosition, manager, boat]);

    const arriveAt = useCallback((position: Position) => {
        if (!session || !world || (position.x === partyPosition.x && position.y === partyPosition.y)) return;

        // Weather is sampled at the destination, so walking into a storm costs what the
        // storm costs rather than what the tile you are leaving did.
        const destinationBiome = manager.biomeAt(position);
        /*
         * Rivers and roads (`world/utils/Rivers.ts`, `Roads.ts`). With a boat, a river is sailed
         * from water (the sea or the river) as the sea is: the water's cost and the boat's pace.
         * On foot, fording one costs extra, unless a road crosses it there. From one road tile
         * to the next costs a share of the land's.
         */
        const fromTile = manager.tileAt(partyPosition);
        const toTile = manager.tileAt(position);
        const riverSailing = boat !== null && !!toTile.river
            && (!!fromTile.river || fromTile.biome === Biome.Ocean);
        const fording = !!toTile.river && !toTile.road && !riverSailing;
        const alongRoad = !!toTile.road && !!fromTile.road;
        const destinationWeather = weatherAt({
            worldSeed: world.seed,
            day: dayNumber,
            biome: destinationBiome,
            position
        });

        // And the season, sampled at the same day — see `Weather.SEASONS`.
        const weathered = travelCostWithWeather(
            riverSailing ? Biome.Ocean : destinationBiome, destinationWeather, seasonForDay(dayNumber));
        const baseCost = isDiagonal(partyPosition, position)
            ? Math.ceil(weathered * DIAGONAL_COST_MULTIPLIER)
            : weathered;

        /*
         * What you are travelling on, applied to the **cost of the tile**.
         *
         * Never to the number of tiles. A mount halves what a day’s ground costs and is
         * still walked through every square between here and there — skipping tiles
         * would turn the overworld into a menu, and the encounter clock counts tiles
         * crossed rather than progress accrued.
         *
         * **Not rounded**, which is the whole of whether a mount is worth buying.
         *
         * Rounding to whole units per tile was measured over a hundred tiles: on
         * grassland (base 1) `round(1 × 0.5)` is 1, so a horse changed nothing at all,
         * and on hills (base 2) horses and mules both came to 1 — the two mounts in the
         * game were arithmetically identical on every terrain in the game. A fraction
         * accumulates correctly over a journey, which is where the halving is supposed
         * to be felt; a single tile is too small a unit to hold half a day in.
         */
        const sailing = destinationBiome === Biome.Ocean || riverSailing;
        const cost = Math.max(0.5, baseCost * (alongRoad ? ROAD_TRAVEL : 1) * paceFor(conveyances, sailing, people))
            + (fording ? RIVER_CROSSING : 0);
        const progress = counter(session.travelProgress) + cost;

        /*
         * Sunset comes every `DAY_TRAVEL_COST` of ground, not every step after the first
         * eight.
         *
         * The old line read `dayNumber + (progress >= DAY_TRAVEL_COST ? 1 : 0)` against
         * the **encounter** counter, so once a party had walked eight units every
         * single tile advanced the calendar by a day until the next check reset it.
         * Measured at a hundred tiles of grassland: 72 days, and 72 again on a horse —
         * travel time barely depended on travel cost, so no mount could reduce it. The
         * same hundred tiles now take 12 days on foot and 6 on horseback.
         */
        const banked = counter(session.dayProgress) + cost;
        const daysPassed = Math.floor(banked / DAY_TRAVEL_COST);

        // Discovering a location is permanent (charter: permanent milestones).
        const arrived = manager.locationAt(position);
        if (arrived && !world.discoveredLocationIds.includes(arrived.id)) {
            onDiscover(arrived);
        }

        /* What somebody pays to be rid of roams this country: it does not take long to come upon it (`Quarry.ts`). */
        const hunting = destinationBiome !== Biome.Ocean
            && quarryNear(session.quests ?? [], position, id => locationById(world.seed, id)?.position ?? null) !== null;
        const crossedThreshold = progress >= (hunting ? HUNT_THRESHOLD : ENCOUNTER_THRESHOLD);
        const travelled: GameSession = {
            ...session,
            worldPosition: position,
            /*
             * What the step puts on screen is what the step reveals.
             *
             * Recorded against the *destination's* viewport rather than the tile itself,
             * because the overworld has no fog within the viewport: a step east shows a
             * new column of country, and the minimap would be lying if it did not say so.
             */
            exploredChunks: [...new Set([
                ...(session.exploredChunks ?? []),
                ...chunksCovering(boundsAround(position, viewWidth, viewHeight))
            ])],
            cameFrom: partyPosition,
            // The rest of the party close up behind, each taking the tile ahead of them.
            partyTrail: advanceTrail(
                partyPosition,
                conformTrail(session.partyTrail ?? [], partyPosition, followerCount)
            ),
            travelProgress: crossedThreshold ? 0 : progress,
            // Time passes because the party moves. Slow terrain in bad weather therefore
            // also advances the calendar faster, which is the right relationship.
            dayProgress: banked - daysPassed * DAY_TRAVEL_COST,
            dayNumber: dayNumber + daysPassed
        };

        /*
         * The switch is read here rather than at the threshold.
         *
         * Travel progress still accumulates and still resets while encounters are
         * off, so switching them back on does not immediately cash in a walk that
         * happened while they were off — and the calendar keeps moving either way.
         */
        /* A tile walked, whatever it leads to — the step was taken out of a fight. */
        onStep?.();

        /* At sea and on a river, nobody comes aboard where there is no deck to fight on. */
        const unnoticed = sailing && boat?.noDeck === true;
        if (crossedThreshold && onEncounter && session.encountersOff !== true && !unnoticed) {
            // The encounter handler owns the commit, building on the travelled session so
            // the move and the encounter compose into one update instead of racing.
            onEncounter(
                destinationBiome,
                position,
                travelled,
                encounterTagsWithWeather(destinationBiome, destinationWeather)
            );
        } else {
            onSessionChange(travelled);
        }
    }, [session, world, dayNumber, followerCount, manager, onSessionChange,
        onDiscover, onEncounter, onStep, partyPosition, viewWidth, viewHeight, conveyances, boat, people]);

    const travelTo = useCallback((position: Position) => {
        if (canTravelTo(position)) arriveAt(position);
    }, [canTravelTo, arriveAt]);

    const landAt = useCallback((position: Position) => {
        const location = placeAt(position);
        return {
            tile: manager.tileAt(position),
            location,
            node: world && (!location || location.kind === 'base') ? liveNodeAt(position, world.seed, harvests) : null
        };
    }, [manager, placeAt, world?.seed, harvests]); // eslint-disable-line react-hooks/exhaustive-deps -- of the world, only its seed

    /** Move one tile in a direction. Used by the keyboard bindings. */
    const travelBy = useCallback((dx: number, dy: number) => {
        travelTo({ x: partyPosition.x + dx, y: partyPosition.y + dy });
    }, [travelTo, partyPosition]);

    /**
     * Take one step towards somewhere, wherever it is.
     *
     * Only the eight neighbouring tiles used to answer a click, so a named settlement
     * four tiles off was drawn, labelled and **inert** — and every player’s first
     * instinct is to click where they want to go. The answer was silence, which is the
     * one thing the charter will not have a control do.
     *
     * A step rather than a journey, and that is not a compromise. The overworld is
     * walked through every square between here and there on purpose: the encounter
     * clock counts **tiles crossed**, the calendar counts the ground under them, and a
     * click that skipped four tiles would turn the map into a menu and quietly skip four
     * tiles of both. See `travelTo`, which says the same thing about mounts.
     *
     * So a distant click means *that way*, which is what the player meant by it.
     */
    const travelToward = useCallback((position: Position) => {
        if (canTravelTo(position)) {
            travelTo(position);
            return;
        }

        const dx = Math.sign(position.x - partyPosition.x);
        const dy = Math.sign(position.y - partyPosition.y);
        if (dx === 0 && dy === 0) return;

        /*
         * The diagonal first, then either half of it.
         *
         * A coastline or a cliff corner blocks the diagonal and leaves one of the two
         * cardinals open; trying only the diagonal would make the party refuse to
         * follow a shore they can plainly walk along.
         */
        const tries: Position[] = [
            { x: partyPosition.x + dx, y: partyPosition.y + dy },
            { x: partyPosition.x + dx, y: partyPosition.y },
            { x: partyPosition.x, y: partyPosition.y + dy }
        ];

        const step = tries.find(one => canTravelTo(one));
        if (step) travelTo(step);
    }, [canTravelTo, travelTo, partyPosition]);

    /**
     * True when the party has no passable neighbour at all.
     *
     * Should be unreachable now that the chunk manager uses the right seed, but a stranded
     * party is unrecoverable and the charter forbids hard-fail states — so the UI offers a
     * way out rather than leaving the run bricked.
     */
    const stranded = useMemo(() => {
        if (!world || !session) return false;
        return rows.flat().every(tile => !tile.reachable);
    }, [world, session, rows]);

    /*
     * Afloat wins over mounted.
     *
     * A party on the water is in the boat whatever else they own — the horses are
     * aboard with them, and a tile of ocean is not a tile anybody is riding across.
     */
    const travellingAs = useMemo(() => {
        if (afloat && boat) return { id: boat.id, kind: 'boat' as const, name: boat.name };
        if (!afloat && mount) return { id: mount.id, kind: 'mount' as const, name: mount.name };
        return null;
    }, [afloat, boat, mount]);

    const toggleEncounters = useCallback(() => {
        if (!session) return;
        onSessionChange({ ...session, encountersOff: session.encountersOff !== true });
    }, [session, onSessionChange]);

    /** Relocate to the nearest habitable tile. The escape hatch for a stranded party. */
    const rescue = useCallback(() => {
        if (!session || !world) return;
        const safe = findSpawnTile(world.seed);
        // A rescue is a teleport, so the line collapses onto the leader and unspools again
        // from the new tile rather than trailing back to open ocean.
        onSessionChange({ ...session, worldPosition: safe, travelProgress: 0, partyTrail: [] });
    }, [session, world, onSessionChange]);

    return {
        rows,
        bounds,
        partyPosition,
        followers,
        travellingAs,
        travelBy,
        travelToward,
        stranded,
        rescue,
        encountersOn: session?.encountersOff !== true,
        toggleEncounters,
        currentTile,
        locationHere,
        nodeHere,
        locationsInBounds: manager.locationsInBounds,
        biomeAt: manager.biomeAt,
        residentChunks: manager.residentChunkCount(),
        miniMap,
        season,
        weather,
        conditions: describeConditions(season, weather),
        visibility,
        travelTo,
        canTravelTo,
        arriveAt,
        landAt,
        boat,
        noBoat,
        mount
    };
};

/** Display helpers shared with the view. */
export const biomeLabel = (biome: Biome): string => BIOMES[biome].name;
