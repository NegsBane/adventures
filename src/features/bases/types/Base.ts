/**
 * A base: somewhere the party has made its own.
 *
 * ## Not a location
 *
 * Towns and dungeons are worked out from position and seed, and the world stores only which
 * of them have been found. A base is something the player *made*, so it cannot be
 * regenerated: it is a record of its own, kept in its own store (`BaseStorage.ts`), and
 * overland lookups check these records alongside the seeded locations.
 *
 * ## What is kept: seed, biome, and a sparse diff
 *
 * Only what cannot be worked out again. Every tile of a base map is generated from the base's
 * `seed` and `biome`, its layer and its chunk (`bases/data/BaseMap.ts`), so an untouched tile
 * costs nothing. What is stored is what the player changed, chunk by chunk: which chunks have
 * been discovered, and the tiles in them that are no longer as generated. That is what makes a
 * save grow with the player's effort rather than with the size of the map.
 *
 * See `docs/Base Building Feature Plan.md`.
 */

import { Position } from '../../room-editor/types/Room';
import { Biome } from '../../world/types/Biome';
import type { Animal } from '../data/Animals';

/**
 * What a stored tile is. Hidden and Uncleared are never stored: they are worked out from what
 * has been cleared round them. A tile partly worked keeps its progress with no state.
 */
export type BaseTileState = 'cleared' | 'built' | 'broken';

/** One tile that is no longer as it was generated. */
export interface BaseTile {
    state?: BaseTileState;
    /** For a built or broken tile: what was built on it, as a cell type. */
    built?: string;
    /** For a built or broken tile: the tile recipe it was built from (`TileRecipes.ts`). */
    recipe?: string;
    /** What was built under it, as its foundation: comes back when this is taken down. */
    under?: { built: string; variant?: string; recipe?: string };
    /**
     * A tile planned or being built here, not finished yet: its recipe and material. `progress`
     * is its work; with none, it is a ghost (`utils/Blueprints.ts`). `next` is what is planned
     * on top of it once it is done: a stamped stone wall waiting on its gravel.
     */
    plan?: { recipe: string; variant: string; next?: { recipe: string; variant: string } };
    /** For a tile of something wider than one tile — a two-tile forge — where it was placed, `"x,y"`. */
    anchor?: string;
    /** The material variant of what was built, where it has one. */
    variant?: string;
    /** Work done so far on a clear or a build that is not finished. */
    progress?: number;
    /**
     * Ground a hazard has filled again (`utils/Hazards.ts`): uncleared, and of this tile kind —
     * a cave-in's rubble, floodwater, fresh lava. `until` is the day it drains or cools, into
     * `then` (another kind) or, without one, back to cleared ground.
     */
    refill?: { kind: string; until?: number; then?: string };
    /**
     * Blows raiders have landed on a built tile, toward breaking it (`utils/Breaking.ts`). At the
     * tile's toughness it is broken; cleared when it breaks or is repaired.
     */
    damage?: number;
    /** A trap that has caught a raider this raid (`utils/Traps.ts`); it re-arms when the raid is over. */
    sprung?: boolean;
}

/** One tile of a template: where it is from the template's corner, and what is built there. */
export interface BlueprintTile {
    dx: number;
    dy: number;
    recipe: string;
    variant: string;
    /** The floor it stands on, where it needs one: a stone wall's gravel. */
    under?: { recipe: string; variant: string };
}

/**
 * A design saved from a finished building, to be stamped down as ghosts at any base
 * (`utils/Blueprints.ts`). Kept on the party, since it belongs to no one base.
 */
export interface BaseBlueprint {
    id: string;
    name: string;
    width: number;
    height: number;
    tiles: BlueprintTile[];
}

/** One chunk the party knows about. Chunks never discovered are not stored at all. */
export interface BaseChunk {
    /**
     * The generator that made this chunk. Kept so that a change to the generator does not
     * scramble ground the party has already seen: a chunk is always rebuilt by the version
     * that first made it.
     */
    generatorVersion: number;
    discovered: boolean;
    /** Tiles that differ from what was generated, by `"x,y"` within the chunk (0 to 15). */
    tiles?: Record<string, BaseTile>;
    /**
     * Tiles whose ground somebody has dug down or filled up, by `"x,y"` within the chunk: the level
     * they have now (`utils/Levels.ts`). Apart from `tiles`, because it stays whatever is built there
     * or taken away.
     */
    levels?: Record<string, number>;
}

/** One layer of a base: the surface, or a level underground. */
export interface BaseLayer {
    /** 0 is the surface; 1 and down are underground. */
    depth: number;
    /** Whether this layer is below ground. This, not the map's id, decides how it is lit. */
    underground: boolean;
    /** The chunks the party knows, by `"cx,cy"`. */
    chunks: Record<string, BaseChunk>;
}

/**
 * A member stationed at a base: benched there, rather than at a guild (`bases/utils/Stationing.ts`).
 * The plan's *member station* record; the base it is on is its base.
 */
export interface BaseStation {
    characterId: string;
    /** The calendar day they were left here. */
    since: number;
    /**
     * Where they stand on the surface, in base coordinates: where they were when the party left
     * them. If that ground is built over, they stand at the nearest free tile instead
     * (`Stationing.standingSpots`).
     */
    at: Position;
    /** Their role at the base. None yet: roles come with the *Roles* section. */
    role?: string | null;
    /** Their morale, 0 to 10, from what the base has for them (`bases/utils/Morale.ts`). Unremarkable until worked out. */
    morale?: number;
    /** Where it comes from, in a few words each. */
    moraleNotes?: string[];
}

/**
 * A den the party has found (`bases/data/Dens.ts`). Where it is and what ground it covers are
 * generated, so only what has happened to it is kept.
 */
export interface BaseDen {
    type: 'den' | 'lair' | 'guardian' | 'mini_dungeon' | 'event';
    /** Held while any of its creatures still stands; cleared once none does. */
    state: 'held' | 'cleared';
    /** Its creatures, as character ids. */
    monsters: string[];
}

/**
 * Who comes on a raid (`bases/utils/Raids.ts`): a band of monsters, or the forces of the faction
 * that holds the region, when the party's standing with it is Hostile.
 */
export type RaidForce = { kind: 'monsters' } | { kind: 'faction'; faction: 'crown' | 'covenant' | 'consortium' | 'freeholders' };

/**
 * A raid on a base, from its announcement until its raiders are gone (`bases/utils/Raids.ts`).
 *
 * - **announced:** word has come; it is due on `dueDay`, and waits past it until the party is
 *   at the base (and random encounters are on).
 * - **under_way:** its raiders are on the base's map, and the party is there.
 * - **left_over:** the party went while raiders still stood. They stay where they are, idle, and
 *   the base's work stops until they are cleared.
 *
 * Once none of its raiders stands, it is won and the record goes.
 */
export interface BaseRaid {
    announcedDay: number;
    dueDay: number;
    /** The layer it comes to: 0 is the surface; underground ones come by the tunnels. */
    depth: number;
    force: RaidForce;
    /** How many raiders come, and the danger they are drawn at. */
    size: number;
    danger: number;
    status: 'announced' | 'under_way' | 'left_over';
    /** Its raiders, as character ids, once they have come. */
    raiders: string[];
}

/**
 * A courier route (`utils/Couriers.ts`): from this base to another of the party's, these goods,
 * keeping at least so many of each here.
 */
/** What a vehicle given to a base works at (`bases/utils/Vehicles.ts`). */
export type VehicleTask = 'couriers' | 'hauling' | 'shipping';

/** A conveyance the party has given to a base: out of the party's set, kept here, on one task. */
export interface VehicleAssignment {
    /** A `party/types/Conveyance.ts` id. */
    conveyanceId: string;
    task: VehicleTask;
    /** A boat's shipping route, by id (`bases/utils/Shipping.ts`). */
    routeId?: string;
    /** The day it was given. */
    since: number;
}

export interface CourierRoute {
    id: string;
    /** Sailed by a boat given to it (`bases/utils/Shipping.ts`), rather than carried by the Couriers. Absent, the Couriers. */
    by?: 'couriers' | 'ship';
    /** A shipping route's part of a voyage left over, in days. */
    voyageDays?: number;
    toBaseId: string;
    goods: Array<{ itemId: string; keep: number }>;
    /** The last trip that carried anything on it: the day, and what went. */
    lastTrip?: { day: number; carried: Record<string, number> };
    /** Why it waits, if it does: no waypoint, no Courier. */
    note?: string | null;
}

/** A base's storage: items by catalogue id, and trade loads by commodity tag. */
export interface BaseGoods {
    items: Record<string, number>;
    loads: Record<string, number>;
}

export interface Base {
    /** The party and the tile: `base_<partyId>_12_-4`. See `Founding.baseIdAt`. */
    id: string;
    /** The party that founded it. A party is a save, so a base belongs to one. */
    partyId: string;
    name: string;
    /** The overland tile it stands on. */
    position: Position;
    /** Read off the overland tile at founding. Drives everything generated inside. */
    biome: Biome;
    /** Seed for everything generated inside the base (ADR-005). */
    seed: number;
    /**
     * The world's seed, so the base's land past its founding tile can follow the overland tiles
     * round it (`bases/utils/Overland.ts`). Absent on a base founded before that: its land is
     * its own biome all the way out.
     */
    worldSeed?: number;
    /**
     * Whether its ground rises and falls, and by which rule (`data/BaseRelief.ts`). Absent on a base
     * founded before that: its ground is level, and stays so.
     */
    relief?: number;
    /**
     * Surface chunks, as `"cx,cy"`, drawn before the base knew its world (`Overland.adoptWorld`):
     * kept as they were drawn, the founding tile's ground all the way, rather than redrawn as the
     * overland tiles they lie in. Everything uncovered since follows the overland.
     */
    pinnedLand?: string[];
    /**
     * Overland tiles the base has grown into, beyond its founding tile, by absolute overland
     * position. Read on the overland without generating the base, so it is stored.
     */
    absorbed?: Position[];
    /**
     * What the base's buildings are for, by building id (`utils/Buildings.ts`). The buildings
     * themselves are worked out from the walls and doors and never stored.
     */
    purposes?: Record<string, 'storehouse' | 'smithy' | 'barracks' | 'kitchen' | 'infirmary' | 'tavern'>;
    /**
     * The dens the party has found, by den id (`"depth:cx,cy"`). A den not found yet is not
     * here: it is still hidden in the ground.
     */
    dens?: Record<string, BaseDen>;
    /**
     * The members left here, in the order they were left (`utils/Stationing.ts`). They are out
     * of the party: not active, and not on the guild's bench. Absent reads as nobody.
     */
    stationed?: BaseStation[];
    /**
     * The calendar day its workers were last worked out to (`utils/CatchUp.ts`). Absent, the day
     * it was founded.
     */
    workedDay?: number;
    /** Why its Builders have stopped, if they have: shown at the base until work can go on. */
    workNote?: string | null;
    /**
     * The order its Builders work the planned tiles in, by `"depth:x,y"`. A planned tile not
     * listed comes after those that are (`utils/Blueprints.ts`).
     */
    queue?: string[];
    /** What each production tile remembers between days, by `"depth:x,y"` (`utils/Production.ts`). */
    production?: Record<string, { carry?: number; loadCarry?: Record<string, number>; deposit?: number; stock?: number; growth?: number; note?: string | null }>;
    /** How much of each material, by name, the workshops leave in the store (`utils/Production.ts`). */
    keep?: Record<string, number>;
    /** What its workers did while the party was away, said when the party next comes in. */
    news?: string[];
    /** The hazards that have sprung, by hazard id (`"depth:x,y"`): each springs once. */
    hazards?: Record<string, 'sprung'>;
    /** The calendar day it was founded. */
    foundedDay: number;
    /** The raid announced or under way, if any (`bases/utils/Raids.ts`). One at a time. */
    raid?: BaseRaid | null;
    /** The day the last raid ended, won: the next is not rolled for a while after. */
    lastRaidDay?: number;
    /** Raids won here, all told: for prestige, with Prestige and levels. */
    raidsWon?: number;
    /**
     * Who has the watchtower's bow for this raid, and what they held before, by character id
     * (`utils/Defenders.armForTower`): given back when the defenders disband.
     */
    towerLoans?: Record<string, string | null>;
    /** What its Couriers carry where (`utils/Couriers.ts`), in the order they are served. */
    routes?: CourierRoute[];
    /** Days toward the Couriers' next trip, carried over from the last catch-up. */
    courierDays?: number;
    /** Vehicles given to the base, each on a task (`bases/utils/Vehicles.ts`). */
    vehicles?: VehicleAssignment[];
    /** Visitors waiting at the base, until the party deals with them (`bases/utils/Visitors.ts`). */
    visitors?: Array<{
        id: string; kind: 'trader' | 'specialist' | 'envoy' | 'wanderer' | 'recruit'; arrivedDay: number; faction?: string;
        /** A recruit's answer, fixed when they come (`utils/Recruits.ts`): whether they will join. */
        joins?: boolean;
    }>;
    /** Good cheer from an evening at the tavern, for some days (`utils/Tavern.ts`): morale to the stationed. */
    cheer?: { points: number; until: number; why: string };
    /** The tavern's evenings (`utils/Tavern.ts`): the last day one was drawn, the last day one was held, and the festivals held, by `year:season`. */
    tavern?: { drawnDay?: number; heldDay?: number; festivals?: string[]; raidsSeen?: number };
    /** Places wanderers have told of here, which the party has still to find (`bases/utils/Visitors.hearWanderer`). */
    rumours?: Array<{ locationId: string; name: string; kind: string; at: Position; heardDay: number }>;
    /** The specializations the base holds, in the order it earned them (`bases/utils/Specializations.ts`). */
    specializations?: Array<'mining' | 'lumber' | 'farmstead' | 'forge' | 'fortress' | 'trading'>;
    /** The most prestige the base has reached (`bases/utils/Prestige.ts`): its level comes of it, and never falls. */
    prestige?: number;
    /** Farm animals penned here (`bases/utils/Animals.ts`): the animal record. */
    animals?: Animal[];
    /** The part of each kind's next good not yet whole. */
    animalCarry?: Record<string, number>;
    /** Why the animals gave less, or nothing, the last time it was worked out. */
    animalNote?: string | null;
    /**
     * The layers: exactly one surface layer, and any number underground once a stairway or a
     * shaft is built. Optional only so a base saved before layers existed still loads; read
     * them through `BaseTiles.layersOf`, which fills in the surface.
     */
    layers?: BaseLayer[];
    /**
     * What the base holds, apart from any pack: catalogue items, and trade loads. Optional, so
     * a base saved before storage existed loads with an empty store. See `bases/utils/Goods.ts`.
     */
    goods?: BaseGoods;
    createdAt: Date;
    updatedAt: Date;
}
