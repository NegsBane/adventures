/**
 * Hand-authored starting content for Slice 1.
 *
 * Two rooms — a walled town square and a dungeon chamber below it — joined by a single
 * `Connection`. Deliberately hand-built rather than generated: Slice 1 proves that the map
 * pipeline works, and generation arrives in Slice 3.
 *
 * These are authored TEMPLATES (ADR-004). They are never mutated during play; the runtime
 * copy is a `MapInstance` built by `buildStarterSession`.
 *
 * The charter's "contextual learning" rule says a player should start somewhere safe and be
 * taught on demand, so the town square is empty of hostiles and the dungeon holds one.
 */

import { Room, RoomCell, CellType, Position } from '../../room-editor/types/Room';
import { MapInstance, Connection } from '../../world/types/World';
import { GameSession, createGameSession } from '../types/GameSession';

export const STARTER_TOWN_ID = 'starter_town_square';
export const STARTER_DUNGEON_ID = 'starter_dungeon_chamber';

/**
 * Build a room from an ASCII sketch.
 *   #  wall        .  floor       +  door         E  the way out
 *   >  stairs down <  stairs up   S  spawn point   M  npc location
 *   F  the first foe of a run: one weak creature, always, and nobody with it (`Spawning.firstFoe`)
 *   W  the woman with the basket — the one person who has already seen you
 */
const CHAR_TO_CELL: Record<string, {
    type: CellType;
    placement?: RoomCell['placementType'];
    role?: string;
    /** The kind of the first foe. */
    foe?: string;
}> = {
    '#': { type: 'wall' },
    '.': { type: 'floor' },
    '+': { type: 'door' },
    '>': { type: 'stairs_down' },
    '<': { type: 'stairs_up' },
    'E': { type: 'exit' },
    'S': { type: 'floor', placement: 'spawn_point' },
    'F': { type: 'floor', placement: 'spawn_point', foe: 'kobold' },
    'M': { type: 'floor', placement: 'npc_location' },
    /*
     * The only marker in the game with a role written into the sketch.
     *
     * A generated town reads its roles off the building a marker stands in; a square
     * with no buildings has nothing to read, so every person in it came out a generic
     * townsperson saying *cold one, is it not*. She is the hook the prologue plants —
     * the woman who recognises you — and a hook nobody can find is not planted.
     */
    'W': { type: 'floor', placement: 'npc_location', role: 'witness' },
    'T': { type: 'floor', placement: 'treasure_chest' }
};

export const roomFromSketch = (id: string, name: string, description: string, sketch: string[]): Room => {
    const cells: RoomCell[][] = sketch.map(row =>
        [...row].map(char => {
            const mapping = CHAR_TO_CELL[char] ?? CHAR_TO_CELL['.'];
            return {
                type: mapping.type,
                walkable: mapping.type !== 'wall',
                ...(mapping.placement ? { placementType: mapping.placement } : {}),
                /* What they do, where the sketch says. Read by `describeNpc`. */
                ...(mapping.role ? { properties: { role: mapping.role } } : {}),
                ...(mapping.foe ? { properties: { races: [mapping.foe], firstFoe: true } } : {})
            };
        })
    );

    return {
        id,
        name,
        description,
        dimensions: { width: sketch[0].length, height: sketch.length },
        cells,
        createdAt: new Date('2026-09-11'),
        updatedAt: new Date('2026-09-11'),
        tags: ['starter'],
        difficulty: 1
    };
};

/**
 * A safe town square. The stairs at the centre-south lead down, the road out runs north.
 *
 * The gate is here because a run now **begins** here. Before that it did not need one:
 * the party started out on the overworld and this map was somewhere they arrived at from
 * outside, so *leaving* it was never a thing anybody did from the inside.
 *
 * Playing it from a cold start found it at once. The Leave button was refused with the
 * words a **dungeon** uses — *no way out on this floor, the way out is above, take the
 * stairs up* — in a town square with no stairs up, which is the hard-fail state the
 * charter has no room for: a place the player cannot leave.
 */
export const STARTER_TOWN: Room = roomFromSketch(
    STARTER_TOWN_ID,
    'Town Square',
    'Wet cobbles and shuttered windows. A road runs north. Somewhere below, something stirs.',
    [
        '######E######',
        '#...........#',
        '#....W......#',
        '#...........#',
        '#........M..#',
        '#.....>.....#',
        '#############'
    ]
);

/** The first dungeon chamber. One weak foe, one chest. */
export const STARTER_DUNGEON: Room = roomFromSketch(
    STARTER_DUNGEON_ID,
    'Undercroft',
    'A low vaulted chamber. The air is colder than it should be.',
    [
        '#############',
        '#.....<.....#',
        '#...........#',
        '#......F....#',
        '#...........#',
        '#.T.........#',
        '#############'
    ]
);

export const STARTER_ROOMS: Room[] = [STARTER_TOWN, STARTER_DUNGEON];

/** Where the party stands when a run begins. */
export const STARTER_SPAWN = { x: 6, y: 3 };

/** Stairs down in the town square, matching the '>' above. */
const TOWN_STAIRS = { x: 6, y: 5 };
/** Stairs up in the undercroft, matching the '<'. */
const DUNGEON_STAIRS = { x: 6, y: 1 };

export const STARTER_CONNECTION: Connection = {
    id: 'conn_town_undercroft',
    fromRoomId: STARTER_TOWN_ID,
    fromCell: TOWN_STAIRS,
    toRoomId: STARTER_DUNGEON_ID,
    toCell: DUNGEON_STAIRS,
    kind: 'level'
};

const makeMapInstance = (options: {
    id: string;
    locationId: string;
    name: string;
    level: number;
    roomTemplateId: string;
    seed: number;
}): MapInstance => ({
    id: options.id,
    locationId: options.locationId,
    name: options.name,
    level: options.level,
    seed: options.seed,
    rooms: [{
        instanceId: `${options.id}_r0`,
        roomTemplateId: options.roomTemplateId,
        origin: { x: 0, y: 0 },
        exploredCells: [],
        consumedPlacements: []
    }],
    connections: [STARTER_CONNECTION],
    entities: []
});

/**
 * Build the opening run.
 *
 * The party begins **on the overworld** at the world's spawn tile (ADR-010). These two maps
 * are what a `city` and a `dungeon` location load when entered, standing in until city and
 * dungeon generation arrive (§7.4, §7.5).
 */
export const buildStarterSession = (options: {
    partyId: string;
    seed: number;
    memberIds: string[];
    worldId: string;
    worldPosition: Position;
}): GameSession => {
    const town = makeMapInstance({
        id: 'map_town',
        locationId: 'loc_starter_town',
        name: STARTER_TOWN.name,
        level: 0,
        roomTemplateId: STARTER_TOWN_ID,
        seed: options.seed
    });

    const undercroft = makeMapInstance({
        id: 'map_undercroft',
        locationId: 'loc_starter_town',
        name: STARTER_DUNGEON.name,
        level: 1,
        roomTemplateId: STARTER_DUNGEON_ID,
        seed: options.seed + 1
    });

    // Party members are placed in a short line from the spawn point so a full party does
    // not stack on one cell. A run starts solo (ADR-009), so usually only the first is used.
    town.entities = options.memberIds.map((characterId, index) => ({
        id: `entity_${characterId}`,
        characterId,
        position: { x: STARTER_SPAWN.x + (index % 3), y: STARTER_SPAWN.y + Math.floor(index / 3) },
        roomInstanceId: town.rooms[0].instanceId,
        faction: 'party' as const
    }));

    return createGameSession({
        partyId: options.partyId,
        seed: options.seed,
        worldId: options.worldId,
        worldPosition: options.worldPosition,
        mapInstances: [town, undercroft],
        currentMapInstanceId: town.id,
        /*
         * A run begins **in** the town, on the cobbles the prologue leaves you on.
         *
         * It used to begin on the overworld with this set to null, which meant the two
         * maps above were built by every new game and visited by none of them — the one
         * piece of hand-authored content meant to teach the game, skipped. Played from a
         * cold start it read as *pick a direction*: no quest, no destination, no line of
         * narration, and in two runs of four nothing within sixty steps of walking.
         *
         * Leaving is a one-way door, and that is the intended shape rather than an
         * oversight: the starter town is a prologue, the world beyond it is generated,
         * and *stand up and go and find out* is the sentence the story ends on.
         */
        currentLocationId: 'loc_starter_town',
        currentLocation: {
            id: 'loc_starter_town',
            name: STARTER_TOWN.name,
            kind: 'city',
            seed: options.seed,
            difficulty: 1,
            position: options.worldPosition
        }
    });
};

/** Which starter map a location of a given kind loads. */
export const starterMapIdForLocationKind = (kind: string): string =>
    kind === 'dungeon' ? 'map_undercroft' : 'map_town';
