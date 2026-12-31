/**
 * Placing the party when they enter a map.
 *
 * Entering a location used to just switch `currentMapInstanceId`, which left the party with
 * **no entity on the destination map at all** — so there was no active entity, and movement
 * silently did nothing. This owns the placement instead.
 *
 * Party entities are replaced rather than appended, so re-entering a location does not
 * accumulate duplicate tokens.
 */

import { Position, Room, RoomCell } from '../../room-editor/types/Room';
import { isCellWalkable } from '../../room-editor/utils/cellAppearance';
import { MapInstance, MapEntity } from '../../world/types/World';
import { Character } from '../../character-builder/types/Character';
import { isDefender } from '../../bases/utils/Defenders';

/**
 * Cell types that read as a way in, in the order we prefer them.
 *
 * `entrance` first: a town has one just inside the gate, and the party should arrive inside
 * rather than standing in the gateway. Stairways next, because a dungeon floor below the first
 * is entered by them.
 *
 * **`exit` before `door`**, which it was not, and the ordering matters now that dungeons are
 * assembled from elements. A level used to have a handful of doors if any; it now has one at
 * every slot boundary, and the mouth of the dungeon — an `exit` — was being beaten to the
 * answer by whichever internal doorway happened to come first in reading order. The party
 * arrived three chambers in, and walking back out meant finding a cell they had never seen.
 *
 * **And `exit` before `stairs_down`**, which it also was not, and the same sentence describes
 * the failure: the party arrived somewhere they had not come in by. The entrance floor of a
 * dungeon has no `stairs_up` — it is entered from the overworld, so its own entry cell is an
 * `exit` — which left `stairs_down` as the first type in this list that the floor actually
 * had. The party was put on the way **deeper in**, nine times out of ten. Reported exactly as
 * it looks from the outside: *"they are on a stairs down tile that does nothing"*. It does
 * nothing because a connection fires when you step *onto* it, and being placed there is not
 * stepping.
 *
 * A party should never have to go looking for the door they just came through.
 *
 * **And before all of them, the cell a map says the party wakes on** (`wakes`). The gaol has a door
 * they have to reach to escape through, and it is the only way in or out it has: arriving on that would
 * be the prison break with the prison taken out.
 */
const ENTRY_CELL_TYPES: RoomCell['type'][] = ['entrance', 'stairs_up', 'exit', 'stairs_down', 'door'];

const cellsOf = (room: Room): Array<{ cell: RoomCell; position: Position }> =>
    room.cells.flatMap((row, y) => row.map((cell, x) => ({ cell, position: { x, y } })));

/**
 * Where the party appears on arrival.
 *
 * Prefers an authored entry cell, then the walkable cell nearest the middle of the room, so
 * a map with no explicit entrance still puts the party somewhere sensible rather than in a
 * corner.
 *
 * @param approach the side the party is arriving from, as a step: `{ x: 0, y: 1 }` is from
 *   the south. Given, the party arrives **on a way out on that side** — see `exitFacing`.
 */
export const findEntryCell = (room: Room, approach?: Position): Position | null => {
    const all = cellsOf(room).filter(entry => isCellWalkable(entry.cell));
    if (all.length === 0) return null;

    if (approach) {
        const facing = exitFacing(room, all, approach);
        if (facing) return facing;
    }

    const wakes = all.find(entry => entry.cell.properties?.wakes === true);
    if (wakes) return wakes.position;

    for (const type of ENTRY_CELL_TYPES) {
        const match = all.find(entry => entry.cell.type === type);
        if (match) return match.position;
    }

    const centre = {
        x: Math.floor((room.cells[0]?.length ?? 1) / 2),
        y: Math.floor(room.cells.length / 2)
    };
    return all.reduce((best, entry) => {
        const distance = Math.abs(entry.position.x - centre.x) + Math.abs(entry.position.y - centre.y);
        const bestDistance = Math.abs(best.position.x - centre.x) + Math.abs(best.position.y - centre.y);
        return distance < bestDistance ? entry : best;
    }).position;
};

/**
 * The way out on the side the party is coming from.
 *
 * A town used to be entered on an `entrance` cell one step inside its main gate, which was a
 * tile with a picture on it that did nothing — reported as serving no purpose, with the ask to
 * arrive on a way out instead. So the party arrives on the exit that lies furthest toward
 * where they walked up from: the edge of a hamlet on the side they approached, or the gate in
 * that wall of a walled town. The way in is the way out, which is how a gate works.
 *
 * Furthest along the approach, measured from the middle of the map; among exits equally far,
 * the one nearest the line through the middle, so a party coming from the south arrives at the
 * middle of the south side rather than its corner. Null when the map has no exit.
 */
const exitFacing = (
    room: Room,
    all: Array<{ cell: RoomCell; position: Position }>,
    approach: Position
): Position | null => {
    const exits = all.filter(entry => entry.cell.type === 'exit');
    if (exits.length === 0) return null;

    const centre = {
        x: ((room.cells[0]?.length ?? 1) - 1) / 2,
        y: (room.cells.length - 1) / 2
    };
    const along = (at: Position) => (at.x - centre.x) * approach.x + (at.y - centre.y) * approach.y;
    const across = (at: Position) => Math.abs((at.x - centre.x) * approach.y - (at.y - centre.y) * approach.x);

    return exits.reduce((best, entry) => {
        const ahead = along(entry.position) - along(best.position);
        if (ahead > 0.5) return entry;
        if (ahead < -0.5) return best;
        return across(entry.position) < across(best.position) ? entry : best;
    }).position;
};

/**
 * The side a party is arriving from, as a step, given where they stood before.
 *
 * Diagonals are kept: a party coming in from the north-east arrives at the north-east of town.
 * From nowhere in particular — a first arrival, a rescue — it is the south, where a town's
 * main gate is always cut (`CityGeneration`).
 */
export const approachFrom = (here: Position, before?: Position | null): Position => {
    if (!before) return { x: 0, y: 1 };
    const step = { x: Math.sign(before.x - here.x), y: Math.sign(before.y - here.y) };
    return step.x === 0 && step.y === 0 ? { x: 0, y: 1 } : step;
};

/**
 * Walkable, unoccupied cells near `origin`, nearest first.
 *
 * ## Over ground, not through walls
 *
 * The search used to expand into every cell the room has, walls included, and only asked of the
 * cell it landed on whether it could be stood on. So a party of five arriving in a small room
 * put four in it and the fifth on the nearest floor on the far side of the wall — in the
 * corridor outside, cut off from the others. Reported from a screenshot of exactly that.
 *
 * So it walks: only through cells that can be stood on, and only orthogonally, so it cannot slip
 * between two walls that meet at a corner. Somebody placed is somebody who could have walked
 * there from the way in.
 *
 * The old search through anything is kept as the fallback, for a way in with less room round it
 * than there are people. Better somebody a wall away than left off the map.
 */
const spreadFrom = (
    room: Room,
    origin: Position,
    taken: Set<string>,
    count: number,
    offset: Position
): Position[] => {
    const key = (position: Position) => `${position.x},${position.y}`;
    const found: Position[] = [];

    const ORTHOGONAL = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
    const ANY_WAY = [...ORTHOGONAL,
        { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: -1, y: -1 }];

    const search = (steps: Position[], through: (cell: RoomCell) => boolean): void => {
        const queue: Position[] = [origin];
        const seen = new Set<string>([key(origin)]);

        while (queue.length > 0 && found.length < count) {
            const current = queue.shift()!;
            const cell = room.cells[current.y]?.[current.x];
            const mapSpace = { x: current.x + offset.x, y: current.y + offset.y };

            if (isCellWalkable(cell) && !taken.has(key(mapSpace))) {
                found.push(mapSpace);
                taken.add(key(mapSpace));
            }

            for (const step of steps) {
                const next = { x: current.x + step.x, y: current.y + step.y };
                if (seen.has(key(next))) continue;
                const nextCell = room.cells[next.y]?.[next.x];
                if (!nextCell || !through(nextCell)) continue;
                seen.add(key(next));
                queue.push(next);
            }
        }
    };

    search(ORTHOGONAL, isCellWalkable);
    if (found.length < count) search(ANY_WAY, () => true);

    return found;
};

/**
 * Move anybody standing inside rock back onto ground — party and hostiles alike.
 *
 * ## Why this has to exist at all
 *
 * A generated map is **pure in its seed** (ADR-005) and is therefore not stored — it is
 * rebuilt on every visit. What *is* stored is the `MapInstance`: where everyone is standing,
 * what has been opened, what has been killed.
 *
 * Those two facts are fine together right up until the generator changes. Then the same seed
 * produces a different map, the saved positions do not move with it, and a party that was
 * standing in a corridor is standing in the rock that replaced it — unable to move, because
 * every neighbouring cell is a wall too.
 *
 * That is not a bug in any one change; it is the cost of regenerating rather than storing,
 * and it will happen again on the next change to either generator. So the repair is
 * permanent and automatic rather than a migration written once.
 *
 * ## What it does
 *
 * Moves each of them to the nearest walkable cell. Nearest, so somebody trapped in a one-cell
 * alcove steps out of it rather than being teleported to the entrance — the point is to
 * unstick a party, not to undo their exploration.
 *
 * ## Nearest by distance, and it used to be nearest by flood
 *
 * The first version walked breadth-first out from where the entity stood, expanding only into
 * cells the room actually has. That reads as the careful choice and it has a hole in it: **an
 * entity stored outside the new room's bounds has no neighbour that exists**, so the search
 * empties its queue on the first step and reports that there is nowhere to go.
 *
 * Which is exactly the case this function exists for. A floor's extent is derived from how many
 * rooms it holds, so a catalogue change does not merely rearrange a floor, it can *shrink* it —
 * and everything that was standing in the part that no longer exists is unrescuable by a search
 * that can only move through cells that do exist.
 *
 * Measured against a save loaded onto a changed layout: of 545 stranded entities the flood
 * rescued 351 and left **194** standing in rock, which is what a player then reports as monsters
 * in the walls. Scanning the floor for the nearest walkable cell has no such hole: if the map
 * has anywhere to stand, everybody gets somewhere.
 *
 * Nothing is lost by dropping the flood. It expanded through walls anyway, so it was already
 * "nearest ignoring topology" — just with an unnecessary way to fail.
 *
 * ## Everyone, not only the party
 *
 * The first version moved party members and left hostiles where they were, on the reasoning
 * that a monster in the rock is a curiosity while a party in the rock is a run that cannot
 * continue. That was wrong twice over, and looking at one settled it:
 *
 * - It is **visible**. Three goblins standing in solid rock at the edge of the map, and two
 *   more in the middle of a pool, is not a curiosity; it is the seams showing.
 * - It is **unfinishable**. A hostile nothing can reach cannot be fought, so a floor can
 *   never be cleared and any task that depends on clearing it is stuck — which is the same
 *   hard-fail the rule was invoked to prevent, arriving by a different door.
 */
export const freeStranded = (
    instance: MapInstance,
    templates: Map<string, Room>
): MapInstance => {
    const roomInstance = instance.rooms[0];
    const room = roomInstance ? templates.get(roomInstance.roomTemplateId) : undefined;
    if (!roomInstance || !room) return instance;

    const offset = roomInstance.origin;
    const standable = (at: Position): boolean =>
        isCellWalkable(room.cells[at.y - offset.y]?.[at.x - offset.x]);

    const stuck = instance.entities.filter(entity => !standable(entity.position));

    if (stuck.length === 0) return instance;

    /*
     * Cells already spoken for, so the rescued do not all land on the same tile. Includes
     * everybody who was *not* stuck, because they are standing somewhere real already.
     */
    const key = (at: Position) => `${at.x},${at.y}`;
    const taken = new Set(instance.entities
        .filter(entity => !stuck.includes(entity))
        .map(entity => key(entity.position)));

    /*
     * Every cell anybody could stand on, gathered once.
     *
     * Once rather than per entity: a floor can strand dozens at a time, and this runs for every
     * map in the save on every load. In map coordinates, so the caller never has to think about
     * the room's origin again.
     */
    const ground: Position[] = [];
    room.cells.forEach((row, y) => row.forEach((cell, x) => {
        if (isCellWalkable(cell)) ground.push({ x: x + offset.x, y: y + offset.y });
    }));

    const nearestGround = (from: Position): Position | null => {
        let best: Position | null = null;
        let bestReach = Infinity;

        for (const at of ground) {
            if (taken.has(key(at))) continue;

            /*
             * Squared, so no square root and no precision to argue about. Ties break toward
             * whichever the scan met first, which is stable for a given room — the same save
             * repairs the same way every time (ADR-005).
             */
            const dx = at.x - from.x;
            const dy = at.y - from.y;
            const reach = dx * dx + dy * dy;

            if (reach < bestReach) {
                bestReach = reach;
                best = at;
            }
        }

        /* A map with no free walkable cell at all. Nothing to do but leave them be. */
        return best;
    };

    const moved = new Map<string, Position>();
    stuck.forEach(entity => {
        const spot = nearestGround(entity.position);
        if (!spot) return;
        taken.add(key(spot));
        moved.set(entity.id, spot);
    });

    if (moved.size === 0) return instance;

    return {
        ...instance,
        entities: instance.entities.map(entity => {
            const spot = moved.get(entity.id);
            return spot ? { ...entity, position: spot } : entity;
        })
    };
};

/**
 * Put the party on a map, replacing any party entities already there.
 *
 * Returns the instance unchanged when the map has no usable room, rather than producing a
 * map the party cannot stand on.
 *
 * @param approach the side they are arriving from, for a town — see `findEntryCell`.
 */
export const placePartyOnMap = (
    instance: MapInstance,
    templates: Map<string, Room>,
    memberIds: string[],
    approach?: Position
): MapInstance => {
    const roomInstance = instance.rooms[0];
    const room = roomInstance ? templates.get(roomInstance.roomTemplateId) : undefined;
    if (!roomInstance || !room || memberIds.length === 0) return instance;

    const entry = findEntryCell(room, approach);
    if (!entry) return instance;

    // Hostiles already standing here keep their cells.
    const taken = new Set(
        instance.entities
            .filter(entity => entity.faction !== 'party' && !entity.incapacitated)
            .map(entity => `${entity.position.x},${entity.position.y}`)
    );

    const spots = spreadFrom(room, entry, taken, memberIds.length, roomInstance.origin);

    const partyEntities: MapEntity[] = memberIds
        .map((characterId, index): MapEntity | null => {
            const position = spots[index];
            if (!position) return null;
            return {
                id: `entity_${characterId}`,
                characterId,
                position,
                roomInstanceId: roomInstance.instanceId,
                faction: 'party'
            };
        })
        .filter((entity): entity is MapEntity => entity !== null);

    return {
        ...instance,
        entities: [
            ...instance.entities.filter(entity => entity.faction !== 'party'),
            ...partyEntities
        ]
    };
};

/**
 * Whether a token is one of the party's own. A defender of a base fights on its side and is stationed
 * there, not in it (`bases/utils/Defenders.ts`): no roster and no marching order speaks of them.
 */
const ofTheParty = (entity: MapEntity): boolean => entity.faction === 'party' && !isDefender(entity.id);

/**
 * Put a newly joined member onto the map the party is standing on.
 *
 * Recruiting or hiring added someone to the roster but never gave them an entity, so a new
 * companion had no token at all: absent from the map, and absent from the single file the
 * party walks in. They showed up only in the party card.
 *
 * They arrive on the leader's own tile and unspool into the queue on the next step, which is
 * exactly how the overworld handles a new follower (`conformTrail` pads with the leader's
 * position). Sharing a tile for one step is deliberate — it reads as falling in, and the
 * formation rule separates them immediately. Nobody is recruited mid-combat, so the overlap
 * never matters tactically.
 */
export const addPartyMemberToMap = (
    instance: MapInstance,
    characterId: string
): MapInstance => {
    const entityId = `entity_${characterId}`;
    if (instance.entities.some(entity => entity.id === entityId)) return instance;

    // Follow whoever is in front. With no party on the map there is nothing to join, so the
    // member is left off rather than dropped at an arbitrary cell.
    const leader = instance.entities.find(entity => ofTheParty(entity) && !entity.incapacitated);
    if (!leader) return instance;

    return {
        ...instance,
        entities: [
            ...instance.entities,
            {
                id: entityId,
                characterId,
                position: { ...leader.position },
                roomInstanceId: leader.roomInstanceId,
                faction: 'party'
            }
        ]
    };
};

/**
 * Make the party on a map agree with the party on the roster.
 *
 * `addPartyMemberToMap` had no counterpart, and a one-way seam is a seam that goes out
 * of step. Benching somebody at the guild took them off the roster and out of `members`,
 * and left their **entity** standing on the town map: the panel said five and the line
 * on the ground still walked six, the sixth being somebody the player had just sent
 * away. Reported from a screenshot of exactly that.
 *
 * Written as *conform* rather than *remove* because the roster can move either way —
 * a bench takes one off, a recall puts one back, a swap does both at once — and one
 * function that reads the marching order and makes the map match cannot leave the two
 * disagreeing in the way two functions can.
 *
 * The order is the roster's too. Who leads, and who follows whom, is read from the order of
 * the party's tokens on the map, and moving somebody up the list on the left changed the
 * list and left the line walking as it was — reported from a screenshot. So the tokens are
 * put in marching order, and, out of a fight, the cells the line stands on are handed down
 * it in that order: whoever is now first stands where the first stood. In a fight nobody is
 * moved, as no turn was spent; the new order is the one they fall in by afterwards. Anybody
 * down stays where they fell either way.
 *
 * Hostiles and neutrals are not touched: this is about who is in the party, and a
 * roster has nothing to say about anybody else on the floor. Nor are the defenders of a base,
 * except one who is taken back into the party: they become one of it where they stand or lie.
 * Counted as being there already, they had no token of their own, and were gone from the map,
 * and from everybody who can act, as soon as the defenders disbanded.
 */
export const conformPartyOnMap = (
    instance: MapInstance,
    marchingOrder: string[],
    inFight = false
): MapInstance => {
    const roster = new Set(marchingOrder);

    const own = new Set(instance.entities.filter(ofTheParty).map(entity => entity.characterId));
    const kept = instance.entities.flatMap((entity): MapEntity[] => {
        if (ofTheParty(entity)) return roster.has(entity.characterId) ? [entity] : [];
        if (entity.faction !== 'party' || !roster.has(entity.characterId)) return [entity];
        return own.has(entity.characterId) ? [] : [{ ...entity, id: `entity_${entity.characterId}` }];
    });

    const standing = kept.length === instance.entities.length && kept.every((entity, index) => entity === instance.entities[index])
        ? instance
        : { ...instance, entities: kept };

    // Whoever is on the roster without a token joins on the leader’s tile and unspools
    // into the queue on the next step, which is what `addPartyMemberToMap` is for.
    const joined = marchingOrder
        .filter(id => !kept.some(entity => entity.characterId === id))
        .reduce(addPartyMemberToMap, standing);

    return fallInByOrder(joined, marchingOrder, inFight);
};

/**
 * The party on a map as its people are now, out of a fight: everybody who marches has a token, and
 * whoever is on their feet again is not still marked as lying there. After a night's rest, and for
 * a save in which the two had parted.
 */
export const partyAsItIs = (
    instance: MapInstance, marchingOrder: string[], people: Map<string, Character>
): MapInstance => {
    const own = new Set(instance.entities.filter(ofTheParty).map(entity => entity.characterId));
    const all = own.size > 0 && marchingOrder.some(id => !own.has(id)) ? conformPartyOnMap(instance, marchingOrder) : instance;
    const up = (entity: MapEntity) => entity.faction === 'party' && !!entity.incapacitated
        && (people.get(entity.characterId)?.currentHealth ?? 0) > 0;
    return all.entities.some(up)
        ? { ...all, entities: all.entities.map(entity => (up(entity) ? { ...entity, incapacitated: false } : entity)) }
        : all;
};

/** The party's tokens in marching order, and out of a fight, its places handed down the line. */
const fallInByOrder = (instance: MapInstance, marchingOrder: string[], inFight: boolean): MapInstance => {
    const rank = (entity: MapEntity) => marchingOrder.indexOf(entity.characterId);
    const party = instance.entities.filter(ofTheParty);
    const ordered = [...party].sort((a, b) => rank(a) - rank(b));
    if (ordered.every((entity, index) => entity === party[index])) return instance;

    /* The places on the line, front first, as it stood — and who takes each now. */
    const standing = party.filter(entity => !entity.incapacitated);
    const places = new Map(inFight ? [] : ordered
        .filter(entity => !entity.incapacitated)
        .map((entity, index) => [entity.id, standing[index]] as const));

    let next = 0;
    return {
        ...instance,
        entities: instance.entities.map(entity => {
            if (!ofTheParty(entity)) return entity;
            const one = ordered[next++];
            const place = places.get(one.id);
            return place ? { ...one, position: { ...place.position }, roomInstanceId: place.roomInstanceId } : one;
        })
    };
};

/**
 * Take the lateral link off a cell that already has a stairway on it.
 *
 * A repair for saves written before the fix, and the reason one is needed at all: a
 * `MapInstance` is **runtime state and is persisted** (ADR-004), so a dungeon already in a save
 * keeps whatever connections it was generated with. Fixing the generator fixes every dungeon
 * built from now on and not one that already exists — and a player mid-run has the broken one.
 *
 * What was broken: a floor's sibling link was placed at its **entry**, which on any floor below
 * the first is also its stairway up. One cell, two connections; `findConnectionAt` matches on
 * position and returns the first it finds, so a tile drawn as stairs could take the party
 * sideways instead. Measured across forty freshly generated dungeons before the fix: 388 cells.
 *
 * **Only the lateral link is ever dropped**, never a stairway. That asymmetry is the whole
 * safety argument: the two floors a sibling link joins are both children of the same floor above
 * and are each reachable by their own stairway, so removing it costs the shortcut between them
 * and nothing else. Removing a stairway could strand a floor, so this would rather leave a
 * shared cell alone than risk that — in practice there are none, because every collision found
 * was exactly one stairway and one lateral link.
 *
 * Dropped from **every** instance by id, because both maps a connection joins hold their own
 * copy of it, and half a connection is worse than none.
 */
export const unshareConnections = (instances: MapInstance[]): MapInstance[] => {
    const doomed = new Set<string>();

    instances.forEach(instance => {
        const roomId = instance.rooms[0]?.roomTemplateId;
        if (!roomId) return;

        const firstAt = new Map<string, string>();

        instance.connections.forEach(connection => {
            const mine = connection.fromRoomId === roomId
                ? connection.fromCell
                : (connection.toRoomId === roomId ? connection.toCell : null);
            if (!mine) return;

            const key = `${mine.x},${mine.y}`;
            const first = firstAt.get(key);

            if (first === undefined) {
                firstAt.set(key, connection.id);
                return;
            }

            // Whichever of the two is the lateral one goes; if neither is, both stay.
            const lateral = [first, connection.id].find(id => id.includes('_across_'));
            if (lateral) doomed.add(lateral);
        });
    });

    if (doomed.size === 0) return instances;

    return instances.map(instance => ({
        ...instance,
        connections: instance.connections.filter(connection => !doomed.has(connection.id))
    }));
};

/**
 * Point a saved map's connections back at the geometry it is actually being drawn from.
 *
 * The third of the load-time repairs, and the one the other two were quietly standing in for.
 *
 * ## The disagreement
 *
 * A dungeon is **regenerated from its seed on every load** — `restoreTemplates` rebuilds the
 * rooms — while its `MapInstance` is **persisted**, connections and all. Those two facts are
 * fine together only while the generator does not change. Once it does, the floor plan moves
 * and the stairway coordinates do not move with it.
 *
 * What that looks like from inside the game is precise and baffling: the stairway you can see
 * does nothing, and a plain patch of floor a few tiles away takes you down. Both halves are
 * working exactly as written — the `▼` is where the *new* generator put it, and the connection
 * is where the *old* one did. Reported as "the stairs do nothing; there is a tile four to the
 * right that sends you down", which is as clear a description of two sources of truth as one
 * could ask for.
 *
 * It also explains the marker rash: the amber rings are drawn from `instance.connections`, so
 * a floor showed six ways out scattered over ordinary floor tiles — every one of them a
 * stairway that used to be there.
 *
 * ## The repair
 *
 * The freshly generated instances are right about connections by construction, so the stored
 * ones take theirs. Matched on the **room template id**, which is derived from the seed and so
 * survives a change of catalogue — the floor is a different shape, but it is still that floor.
 *
 * Only the connections are taken. Everything a save legitimately owns — who is standing where,
 * what has been explored, which markers are spent — stays exactly as it was; those are the
 * record of what the player did, and nothing about regenerating geometry makes them wrong.
 *
 * A floor with no fresh counterpart keeps what it has. That happens when a change moves the
 * *depth* of a dungeon rather than the shape of its floors, and there is nothing better to be
 * done for a floor that no longer exists than to leave it alone.
 */
export const refreshConnections = (
    instances: MapInstance[],
    fresh: MapInstance[]
): MapInstance[] => {
    if (fresh.length === 0) return instances;

    const byRoom = new Map<string, MapInstance>();
    fresh.forEach(instance => {
        const roomId = instance.rooms[0]?.roomTemplateId;
        if (roomId) byRoom.set(roomId, instance);
    });

    let changed = false;

    const next = instances.map(instance => {
        const roomId = instance.rooms[0]?.roomTemplateId;
        const rebuilt = roomId ? byRoom.get(roomId) : undefined;
        if (!rebuilt) return instance;

        /*
         * The name as well, for a town's quarters: which quarter a map is depends on how the
         * town is divided, so a save kept calling a map *the East Quarter* after the division
         * moved and that map became the north-west of town. Reported from the town map, where
         * every label sat on the wrong quarter.
         */
        const same =
            rebuilt.name === instance.name
            && (rebuilt.layout === undefined || rebuilt.layout === instance.layout)
            && rebuilt.connections.length === instance.connections.length &&
            rebuilt.connections.every((connection, at) => {
                const had = instance.connections[at];
                return had
                    && had.id === connection.id
                    && had.fromCell.x === connection.fromCell.x
                    && had.fromCell.y === connection.fromCell.y
                    && had.toCell.x === connection.toCell.x
                    && had.toCell.y === connection.toCell.y;
            });

        if (same) return instance;

        changed = true;
        /* And which version of the layout that was: from now on this map is drawn by the same one. */
        return {
            ...instance, name: rebuilt.name, connections: rebuilt.connections,
            ...(rebuilt.layout !== undefined ? { layout: rebuilt.layout } : {})
        };
    });

    return changed ? next : instances;
};

/**
 * Forget the quarters a town no longer has.
 *
 * A large town is several maps, and how many depends on how it is divided — which changed on
 * 2026-10-09, leaving some saves remembering eight quarters of a town that is now four. The
 * stale ones have no map under them and nothing leads to them, but they were still counted:
 * the town map said *"8 quarters"* and drew four. Every town map in `fresh` is the town as it
 * is now, so a stored map of the same town that is not among them is dropped.
 *
 * Towns only. A dungeon floor with no rebuilt counterpart is kept on purpose (see
 * `refreshConnections`), and never the map the party is standing on — the load repair moves a
 * party out of a lost quarter first.
 */
export const dropLostQuarters = (
    instances: MapInstance[],
    fresh: MapInstance[],
    currentMapId: string | null
): MapInstance[] => {
    const towns = new Set(fresh
        .filter(map => map.locationId.startsWith('loc_city'))
        .map(map => map.locationId));
    if (towns.size === 0) return instances;

    const rooms = new Set(fresh.map(map => map.rooms[0]?.roomTemplateId));
    const kept = instances.filter(map =>
        map.id === currentMapId
        || !towns.has(map.locationId)
        || rooms.has(map.rooms[0]?.roomTemplateId));

    return kept.length === instances.length ? instances : kept;
};
