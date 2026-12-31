/**
 * World model — the two layers the previous roadmap was missing.
 *
 *     World                  seeded, procedural, persistent
 *      └── Location          node on the overworld: city | dungeon | POI
 *           └── MapInstance  the zoom-in map (RUNTIME state — ADR-004)
 *                └── Room    authored template from RoomStorage (existing, unchanged)
 *
 * ## ADR-004: authored content vs runtime state
 *
 * An authored `Room` is a TEMPLATE and must never be mutated during play. A room being
 * played is a `MapInstanceRoom` — a placement of that template plus mutable state (which
 * monsters are alive, which chests are opened, who is standing where).
 *
 * This split is required by three separate vision features: factions changing city maps,
 * saving a run, and reproducing a map from a seed. Blur it and authored rooms start
 * leaking into save games.
 *
 * Types only at this stage. Generation arrives in Slice 3; Slice 1 hand-authors one city
 * and one dungeon.
 */

import { SettlementTraits } from '../utils/SettlementTraits';
import { Position } from '../../room-editor/types/Room';

// ---------------------------------------------------------------------------
// Connections
// ---------------------------------------------------------------------------

/**
 * An explicit link between two cells, in either direction unless `oneWay` is set.
 *
 * Deliberately explicit rather than inferred from adjacency: room design is freeform,
 * so rooms do not tile predictably, and inferred doorways would fight the author. A
 * design can already paint `door`, `stairs_up`, `entrance` and so on — those cells
 * become the endpoints referenced here.
 */
export interface Connection {
    id: string;
    fromRoomId: string;
    fromCell: Position;
    toRoomId: string;
    toCell: Position;
    kind: ConnectionKind;
    /** If true, traversal is only possible from -> to. */
    oneWay?: boolean;
    /**
     * Usable from the `to` side only once the party has been to the `from` side.
     *
     * For a dungeon's shortcut home (`DungeonGeneration.ts`, §3.3): a lift from a deep floor up to
     * the entrance. Up it always works; down it waits until the party has reached that floor on
     * foot, because it is a way to skip what has been cleared, not a way past all of it. Absent
     * on every other connection, and on shortcuts in saves made before it existed.
     */
    returnOnly?: boolean;
    /** Locked connections need `keyItemId` or a successful check to open. */
    locked?: boolean;
    keyItemId?: string;
    /** Secret connections are hidden until discovered (a perception check). */
    hidden?: boolean;
}

export type ConnectionKind =
    /** Same map, between rooms — a door or opening. */
    | 'door'
    /** Between levels of the same location — stairs, hatch, elevator, pit. */
    | 'level'
    /**
     * Between quarters of one settlement — a street that carries on into the next map.
     *
     * Traversal does not care which of these it is; the kind is what tells the player, and
     * a city is not a staircase.
     */
    | 'district'
    /** Leaves the location entirely, back to the overworld. */
    | 'exit'
    /**
     * Two cells of **one** map that are the same place.
     *
     * Expressible since Slice 1 without being sayable: `traverseConnection` never asked
     * whether the far side was somewhere else, so a portal worked the moment one was
     * generated — and read as a `door`, which told the player it led off the floor when
     * it does not. The kind is what the interface speaks from (`utils/Portals.ts`), and
     * a way across a floor is not a way off it.
     */
    | 'portal';

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

/**
 * `base` is the odd one out: not seeded, but a party's own record (`features/bases`), shown
 * on the overland as a location so it is drawn, entered and travelled to like one.
 */
export type LocationKind = 'city' | 'dungeon' | 'poi' | 'base';

/**
 * Where a settlement stands against the water: **on** the coast (its own tile is shore or sea)
 * or **beside** it (one of the eight tiles round it is). Absent inland.
 */
export type Shore = 'on' | 'beside';

/** A node on the overworld the party can travel to and enter. */
export interface WorldLocation {
    id: string;
    name: string;
    kind: LocationKind;
    /** Position on the overworld grid. */
    position: Position;
    /** Seed for everything generated inside this location (ADR-005). */
    seed: number;
    /** Scales encounters and loot. Mirrors `Room.difficulty`. */
    difficulty: number;
    /** Set once the party has entered; drives overworld labelling. */
    discovered: boolean;
    description?: string;
    /** Owning faction, if any. Changing this must change the rendered map (Slice 6). */
    factionId?: string;
    /** Biome/terrain tag, used by generation and weather. */
    biome?: string;
    /**
     * What kind of place this is, as opposed to how big — see `SettlementTraits.ts`.
     *
     * Optional, and derivable from the rest of this record, so an older saved world still
     * loads and a caller that has not got one can compute it. It is carried here because
     * the chunk generator is the only thing that knows the *surrounding* terrain, and a
     * settlement's situation is most of its character.
     */
    traits?: SettlementTraits;
    /**
     * How many people live here, for a settlement.
     *
     * The number a town's extent, plot count and *name* are all derived from — see
     * `game-map/data/TownSizes.ts`. Carried rather than recomputed so the map rebuilds
     * identically, for the same reason the holder and the biome are.
     */
    population?: number;
    /**
     * Whether it stands on the coast or beside it — see `Shore`. Decides whether somebody in
     * the town builds boats, and whether a boat can be bought there at all.
     *
     * Worked out by the chunk generator, the only thing holding the tiles round it. Optional:
     * a save written before this loads as inland until the town is next entered.
     */
    shore?: Shore;
    /**
     * Whether it stands on a river or beside one: a river town (`world/utils/RiverTowns.ts`).
     * Only in a world made with river towns (`World.waterways`). Decides, as `shore` does,
     * whether somebody in the town builds boats.
     */
    river?: 'on' | 'beside';
    /**
     * For a base (`kind: 'base'`): whether this tile is its founding tile, the keep, or one it
     * has grown into, and how built up the base is — see `bases/utils/BaseLocation.ts`. `joins`
     * says which of the eight tiles round it are the same base's, so its marker meets theirs.
     */
    baseTile?: { keep: boolean; stage: number; joins?: BaseJoins };
}

/** Which tiles round one of a base's tiles are the same base's: the four sides and the four corners. */
export interface BaseJoins {
    n: boolean; e: boolean; s: boolean; w: boolean;
    ne: boolean; se: boolean; sw: boolean; nw: boolean;
}

// ---------------------------------------------------------------------------
// Map instances (runtime)
// ---------------------------------------------------------------------------

/** A placement of an authored Room template inside a map, plus its mutable state. */
export interface MapInstanceRoom {
    /** Unique within the map instance. Not the template id. */
    instanceId: string;
    /** The authored template in RoomStorage. Never mutated. */
    roomTemplateId: string;
    /** Top-left offset of this room in map space. */
    origin: Position;
    /** Cells the party has seen, as "x,y" keys. Drives fog of war. */
    exploredCells: string[];
    /** Placement markers already resolved, so chests do not refill on re-entry. */
    consumedPlacements: string[];
    /**
     * Markers whose occupant is no longer there at all.
     *
     * Separate from `consumedPlacements` because the two answer different questions, and
     * conflating them is what made **talking to a townsperson delete them**. Consumed means
     * *there is nothing further to get here*, which for a person means they have said their
     * piece — they are still standing in the street. Departed means the cell is genuinely
     * empty now, which happens exactly once: when the person joined the party and walked
     * off with it.
     *
     * Optional, so a world saved before the distinction existed loads unchanged and simply
     * has nobody recorded as having left.
     */
    departedPlacements?: string[];
    /**
     * Secret doors this party has noticed, as `"x,y"` keys in **map space**.
     *
     * Runtime state beside the cells they have explored and the chests they have
     * opened, because it is the same kind of fact: this map, this run, this party. The
     * authored template is read-only (ADR-004) and the door is drawn there whether or
     * not anybody has seen it — see `utils/Secrets.ts`.
     *
     * Optional, so a map saved before secrets existed loads unchanged with none found.
     */
    foundSecrets?: string[];
    /**
     * Traps whose mechanism has been stilled, by the id of their marker. They are in `consumedPlacements` as well, as the ones
     * are that have gone off: what differs is what one sees there, wedges or spikes. Absent on every map saved before.
     */
    disarmedTraps?: string[];
}

/** An entity occupying a cell: a party member, a monster, or an NPC. */
export interface MapEntity {
    id: string;
    characterId: string;
    position: Position;
    /** Which room instance the entity currently stands in. */
    roomInstanceId: string;
    faction: 'party' | 'hostile' | 'neutral';
    /** Incapacitated entities stay on the map (soft-setback death, per the charter). */
    incapacitated?: boolean;
    /**
     * Cells a side, for a creature bigger than one: 2 for the Gargantuan size, which covers four
     * with `position` at the top-left. Absent is one. See `game-map/utils/Footprint.ts`.
     */
    span?: number;
    /** How many came with it, itself included, once the live world has said (`live-world/utils/Packs.ts`). */
    pack?: number;
    /** The first foe of a run (`game-map/utils/Spawning.firstFoe`): the live world lets it strike seldom. */
    gentle?: boolean;
}

/**
 * One playable zoom-in map: a dungeon level, or a city district.
 * This is runtime state and belongs to a saved session, never to authored content.
 */
/**
 * A light somebody is carrying — see `game-map/utils/Light.ts`.
 *
 * Here rather than in the game-map feature for the reason `GroundPatch` is: it is written
 * into a `MapInstance`, and a type a saved record holds belongs with the record.
 */
export interface Glow {
    /** Whose it is. It goes where they go. */
    entityId: string;
    radius: number;
    /** Rounds remaining. Counted down with everything else that burns. */
    rounds: number;
}

/**
 * Ground a spell left burning, frozen or fouled.
 *
 * The one piece of **runtime terrain** in the game. Everything else about a map comes
 * from an authored template (ADR-004) and is read-only; this is written during play and
 * saved with the instance, which is why it lives on `MapInstance` beside the entities
 * rather than on a room.
 *
 * Declared here rather than in the magic feature so that `MapInstance` does not have to
 * know what a spell is. `element` is a plain string for the same reason — the magic
 * feature narrows it to `Element` when it reads it back.
 */
export interface GroundPatch {
    /** Map-space cell, as "x,y". */
    cell: string;
    /** Fire, frost, acid — what it is, and what a creature might resist. */
    element: string;
    /** What it deals to whatever is standing in it, each time it burns. */
    dice: string;
    /**
     * Burns left.
     *
     * Counted down by the map’s own clock — once per round in a fight, once per party
     * step outside one — rather than by anybody’s turn. A fire does not wait to be
     * somebody’s problem, which is the whole difference between terrain and a condition.
     */
    rounds: number;
    /** What made it, for the log: *the flames* rather than *ground patch 3*. */
    name: string;
    /**
     * It is not burning yet.
     *
     * A puddle of oil: harmless, and one spark from not being. It deals nothing and
     * counts down like anything else, and if a burning patch is ever laid beside it, it
     * catches. That is the literal *ignite a puddle of oil* the vision asked for, and it
     * is the reason a flask of oil is worth carrying when nobody in the party casts.
     */
    fuel?: boolean;
    /**
     * Nothing walks through it.
     *
     * Read by `MapGrid.isEnterable`, so it stops the party exactly as it stops a goblin —
     * a wall you can walk through is a wall for one side only, which is worse than no
     * wall. Every blocking patch is short-lived by construction, because a permanent one
     * could seal a party in a corridor, and the charter has no room for a state a run
     * cannot get out of.
     */
    blocks?: boolean;
}

export interface MapInstance {
    id: string;
    locationId: string;
    name: string;
    /** Depth within the location. 0 is the entry level. */
    level: number;
    /**
     * For a town or a dungeon's floor: which version of the layout it was first made with
     * (`CityGeneration.TOWN_LAYOUT`, `DungeonGeneration.DUNGEON_LAYOUT`). It is made again from its
     * seed with the same one, so a place somebody has been in stays as it was. Absent on every map
     * saved before there was more than the first.
     */
    layout?: number;
    seed: number;
    rooms: MapInstanceRoom[];
    connections: Connection[];
    entities: MapEntity[];
    /**
     * Ground currently burning, if any.
     *
     * Optional, so every map saved before fire could be left behind loads unchanged and
     * simply has none — the same migration-free shape `departedPlacements` uses.
     */
    ground?: GroundPatch[];
    /**
     * Circuits somebody has worked — see `game-map/utils/Mechanisms.ts`.
     *
     * On the map rather than on a room, because that is what a circuit is: a lever in
     * one room lifting a gate in another is the entire point of it, and hanging the
     * record on either room would make it a fact about the wrong thing.
     *
     * Optional, for the reason `ground` is.
     */
    workedCircuits?: string[];
    /**
     * Cells raiders have broken through on a base's map, as `"x,y"` (`bases/utils/Breaking.ts`):
     * walkable from the moment the wall goes, in the middle of a fight, before the map is drawn
     * again from the base. A repair takes the cell off.
     */
    breached?: string[];
    /**
     * What a step onto a cell costs, as `"x,y"` to a share of a cell, where it is not 1: a base's
     * roads (`bases/utils/Haulage.ts`). Read by the movement budget in a fight and by the base
     * clock. Every other cell, and every town and dungeon map, costs 1.
     */
    stepCosts?: Record<string, number>;
    /**
     * Lights somebody is carrying, from a spell — see `game-map/utils/Light.ts`.
     *
     * Carried rather than placed, because that is what a light is: it goes where the
     * character goes, so a cell never has to hold one. Optional, for the reason
     * `ground` is — a map saved before this loads unchanged and is lit by whatever the
     * party happens to be carrying.
     */
    glows?: Glow[];
    /**
     * Whether this map is below ground, said by the map itself.
     *
     * Set by a base's layers, each of which records whether it is underground (see
     * `features/bases`). Absent on every other map, which `Light.isUnderground` then answers
     * from the location id, as it always has.
     */
    underground?: boolean;
}

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------

/**
 * The world.
 *
 * Deliberately has **no dimensions**. Terrain is generated in chunks on demand from the
 * seed (see `utils/ChunkGeneration.ts`), so the world is unbounded in every direction and
 * the practical limit is memory for resident chunks, not an authored extent.
 *
 * Nor does it hold a location list: locations are a pure function of position and seed, so
 * enumerating them all would mean generating an infinite world. Ask the `ChunkManager` for
 * the locations in a region instead. Only what the player has *discovered* is stored, since
 * that is genuine state and cannot be regenerated.
 */
export interface World {
    id: string;
    name: string;
    /** The root seed. Everything else derives from this (ADR-005). */
    seed: number;
    /** Where a new party starts. Guaranteed to be on passable land. */
    origin: Position;
    /** Ids of locations the party has found. Real state, unlike the locations themselves. */
    discoveredLocationIds: string[];
    /**
     * Locations whose control has changed hands, keyed by location id.
     *
     * Territory is otherwise a pure function of position and seed, exactly like the
     * locations themselves — so only what the *player* changed is stored. See
     * `features/factions/utils/Territory.ts`.
     */
    territoryOverrides?: Record<string, string>;
    /**
     * Made with river towns (`world/utils/RiverTowns.ts`): settlements by a real river are
     * river towns, and take their `river` and `road` traits from real rivers and roads.
     * Absent in a world made before, whose towns stay exactly as they were.
     */
    waterways?: number;
    /**
     * Overland nodes gone for good, by id: wild animals tamed, or run off from a taming
     * (`bases/utils/Taming.ts`). Real state, as discoveries are.
     */
    removedNodes?: string[];
    createdAt: Date;
    updatedAt: Date;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export const cellKey = (position: Position): string => `${position.x},${position.y}`;

export const parseCellKey = (key: string): Position => {
    const [x, y] = key.split(',').map(Number);
    return { x, y };
};

export const samePosition = (a: Position, b: Position): boolean => a.x === b.x && a.y === b.y;

/**
 * Find a connection reachable from a cell in a given room.
 * Respects `oneWay`, so a one-way link is only found from its origin side.
 */
export const findConnectionAt = (
    connections: Connection[],
    roomId: string,
    cell: Position
): Connection | undefined =>
    connections.find(connection => {
        const matchesFrom =
            connection.fromRoomId === roomId && samePosition(connection.fromCell, cell);
        const matchesTo =
            !connection.oneWay &&
            connection.toRoomId === roomId &&
            samePosition(connection.toCell, cell);
        return matchesFrom || matchesTo;
    });

/** Resolve the far side of a connection, given the side you are standing on. */
export const traverseConnection = (
    connection: Connection,
    fromRoomId: string,
    fromCell: Position
): { roomId: string; cell: Position } => {
    const standingOnFrom =
        connection.fromRoomId === fromRoomId && samePosition(connection.fromCell, fromCell);

    if (standingOnFrom) {
        return { roomId: connection.toRoomId, cell: connection.toCell };
    }
    if (connection.oneWay) {
        throw new Error(`Connection ${connection.id} cannot be traversed in reverse`);
    }
    return { roomId: connection.fromRoomId, cell: connection.fromCell };
};
