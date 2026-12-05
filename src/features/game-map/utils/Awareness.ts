/**
 * What a monster knows about.
 *
 * Every hostile on a dungeon level used to act the moment combat began anywhere on it — a
 * goblin four rooms away would start walking the instant the party met something in the
 * entrance hall. That made a level feel like one big arena rather than a place with rooms
 * in it, and it dragged every fight out while distant creatures trudged across the map.
 *
 * A monster now acts only when it can **see** a party member.
 *
 * ## Why sight rather than "same room"
 *
 * The obvious reading of "only monsters in the same room or hallway" is to tag each cell
 * with a room id. But rooms are a fact of the *generator*, not of the map — a `MapInstance`
 * stores placed room templates and cells, not the rectangles the dungeon carver happened to
 * use, and persisting them would add a second source of truth that hand-authored maps
 * would not have at all.
 *
 * Line of sight gives the same answer without any of that. In a dungeon of rooms joined by
 * corridors, "can see you" *is* "in this room, or along this corridor" — walls do the
 * partitioning for free, and it works identically on a generated level, an authored one, or
 * a town.
 */

import { Position } from '../../room-editor/types/Room';
import { MapEntity } from '../../world/types/World';
import { MapGrid } from './MapGrid';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { noticeRange, inCover } from './Stealth';

/**
 * How far a monster can notice the party.
 *
 * Generous enough to cover a room or a long corridor, short enough that the far side of a
 * level stays asleep.
 */
export const SIGHT_RANGE = 9;

/** Chebyshev distance — matches how everything moves here. */
const distance = (a: Position, b: Position): number =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * Whether an unobstructed line runs between two cells.
 *
 * Supercover line walk: steps through every cell the line touches rather than only the
 * nearest one, so sight cannot leak diagonally through the corner where two walls meet.
 * Endpoints are excluded — a creature can always see the cell it stands in, and a target
 * standing in a doorway is visible even though the doorway itself may be a wall type.
 *
 * **The same both ways.** A stepped line from A to B does not touch the same cells as one from
 * B to A: from (1,3) to (2,1) it passes (1,2), and back it passes (2,2). With a wall on only one
 * of those, a hero could shoot a boss round a corner that the boss could not see round — so the
 * boss never noticed, never took a turn, and stood there being shot. Reported from play. Clear
 * either way is clear both ways now, so whoever can hit you, you can see.
 */
export const hasLineOfSight = (
    grid: MapGrid,
    from: Position,
    to: Position,
    maxRange = SIGHT_RANGE
): boolean => {
    if (distance(from, to) > maxRange) return false;
    if (from.x === to.x && from.y === to.y) return true;

    return clearWalk(grid, from, to, maxRange) || clearWalk(grid, to, from, maxRange);
};

/** One direction of `hasLineOfSight`: the stepped walk from `from` to `to`. */
const clearWalk = (
    grid: MapGrid,
    from: Position,
    to: Position,
    maxRange: number
): boolean => {
    const dx = Math.abs(to.x - from.x);
    const dy = Math.abs(to.y - from.y);
    const stepX = from.x < to.x ? 1 : -1;
    const stepY = from.y < to.y ? 1 : -1;

    let x = from.x;
    let y = from.y;
    let error = dx - dy;

    // Bounded by the range check above; the guard is belt-and-braces against a bad grid.
    for (let guard = 0; guard < maxRange * 4 + 4; guard++) {
        if (x === to.x && y === to.y) return true;

        const doubled = error * 2;
        if (doubled > -dy) { error -= dy; x += stepX; }
        if (doubled < dx) { error += dx; y += stepY; }

        if (x === to.x && y === to.y) return true;
        // A wall between the two ends blocks sight. The target's own cell is never tested.
        if (!grid.isWalkable({ x, y })) return false;
    }

    return false;
};

/**
 * What the awareness rules need to know about the people involved.
 *
 * A map and a catalogue rather than the characters themselves, because these functions
 * are handed `MapEntity` lists by every caller and looking a character up is the cheapest
 * way to let sight depend on who is being looked at.
 */
export interface Seeing {
    charactersById: Map<string, Character>;
    items?: Item[];
    /**
     * The grid, so cover can be read off the cell somebody is standing on.
     *
     * Separate from the `grid` argument these functions already take, because that one
     * is the observer’s line of sight and this is a question about the target’s feet.
     * They happen to be the same grid today; naming them apart is what stops the next
     * person assuming they must be.
     */
    cover?: MapGrid;
    /**
     * Whether the party is picking its way rather than walking.
     *
     * A property of *the party*, not of a character, which is why it rides here rather
     * than on the record: it is a stance the player is holding, and it ends the moment
     * they stop holding it.
     */
    careful?: boolean;
}

/**
 * How far `self` notices `other`, given what each of them is.
 *
 * Capped by whatever range the caller asked for, so a caller that wanted a short look
 * — `ESCAPE_RANGE` wants a long one — still gets what it asked for. Stealth can only
 * ever shorten it; nothing here makes anybody see further than the caller intended.
 */
const noticeAt = (
    self: MapEntity,
    other: MapEntity,
    range: number,
    seen?: Seeing
): number => {
    if (!seen) return range;

    const observer = seen.charactersById.get(self.characterId);
    const target = seen.charactersById.get(other.characterId);

    /*
     * The stance applies to the party and not to what is looking for them.
     *
     * Without this check, a monster creeping about would be harder for the party to
     * notice — which sounds fair and is not what the toggle is: it is the player
     * choosing to move slowly, and nothing on the other side chose anything.
     */
    const careful = seen.careful === true && other.faction === 'party';

    /*
     * And whether they have anything at their back.
     *
     * Applies to **everyone**, not only the party: a goblin pressed into a doorway is
     * harder to spot for the same reason a scout is, and a rule that only worked one way
     * would be the game quietly helping. That also gives the party something to look for
     * — the corridor a monster is probably waiting in is the one with corners in it.
     */
    const covered = seen.cover ? inCover(seen.cover, other.position) : false;

    return Math.min(
        range, noticeRange(observer, target, seen.items ?? [], careful, covered)
    );
};

/**
 * Party members this hostile can see.
 *
 * Downed members are not counted: a monster has no reason to cross a level for someone
 * already on the floor, and counting them would keep a fight alive after the party has been
 * beaten in one corner of the map.
 */
export const visibleOpponents = (
    self: MapEntity,
    entities: MapEntity[],
    grid: MapGrid,
    range = SIGHT_RANGE,
    /**
     * Who these entities are, so sight can depend on them.
     *
     * Optional, and absent means the old behaviour: everybody is noticed at the full
     * range. Every caller that has a character map passes it, and the handful of tests
     * that build bare entities keep working unchanged.
     */
    seen?: Seeing
): MapEntity[] =>
    entities.filter(entity =>
        entity.faction !== self.faction &&
        !entity.incapacitated &&
        hasLineOfSight(
            grid, self.position, entity.position, noticeAt(self, entity, range, seen)
        )
    );

/** True when this hostile has noticed anyone and should take its turn. */
export const isAwareOfParty = (
    self: MapEntity,
    entities: MapEntity[],
    grid: MapGrid,
    range = SIGHT_RANGE,
    seen?: Seeing
): boolean => visibleOpponents(self, entities, grid, range, seen).length > 0;

/**
 * Whether anything has actually engaged the party.
 *
 * This is what starts a fight, and it has been wrong twice in opposite directions.
 *
 * It began as "any hostile is on this level", which put the party in a turn loop before
 * they had seen anything. That was replaced by **adjacency** — something has to reach you —
 * which fixed the arena problem and introduced a stranger one: a creature could stand six
 * cells away in an open room, in plain view, and the game would insist nothing was
 * happening. Worse once things could shoot: an archer could put arrows into the party and
 * combat would not have started, because it never closed.
 *
 * So: **a fight starts when something can see the party leader, or when anything reaches
 * anyone.**
 *
 * ## Why the leader rather than any member
 *
 * The party walks in single file, so a follower is often round a corner the leader has
 * already turned. Starting on any member means a fight can begin because the rearmost
 * companion is visible from a room the player has not entered and cannot see into — which
 * reads as the game starting fights at random. The leader is the one the player is steering
 * and the one whose situation they can actually judge.
 *
 * Adjacency stays as the second half, and is not redundant: something that grabs a
 * straggler from behind has engaged the party whether or not it can see the front of the
 * line.
 */
export const isEngaged = (
    entities: MapEntity[],
    grid?: MapGrid,
    /**
     * Absent means the old rule, which several callers still want.
     *
     * This is the half of stealth a player actually feels: a fight starts when
     * something *notices* the leader, so a quiet party walks past a room a loud one
     * would have woken.
     */
    seen?: Seeing
): boolean => {
    const party = entities.filter(e => e.faction === 'party' && !e.incapacitated);
    const hostiles = entities.filter(e => e.faction === 'hostile' && !e.incapacitated);

    const reached = hostiles.some(hostile =>
        party.some(member => distance(hostile.position, member.position) <= 1));
    if (reached) return true;

    /* No grid, no line of sight to test — the old behaviour, which is still correct. */
    const leader = party[0];
    if (!grid || !leader) return false;

    return hostiles.some(hostile =>
        hasLineOfSight(
            grid, hostile.position, leader.position,
            noticeAt(hostile, leader, SIGHT_RANGE, seen)
        ));
};

/**
 * How far the party has to get before a fight is over.
 *
 * Deliberately further than `SIGHT_RANGE`. Breaking away has to mean *out of sight and
 * then some*, or a fight would end and restart on alternate turns every time the leader
 * stepped behind a pillar — which is worse than not being able to run at all, because the
 * tactical view would flicker in and out while the player is trying to leave.
 */
export const ESCAPE_RANGE = SIGHT_RANGE + 4;

/**
 * Whether the party has got away from everything still in the fight.
 *
 * The charter rules out a hard fail, and until now a fight could only end by one side
 * being put down — so a party that met something it could not beat had no move except to
 * lose. Running is the move, and it has to be a real one: nothing enrolled can see the
 * party, and nothing enrolled is within `ESCAPE_RANGE` of any of them.
 *
 * Both halves are needed. Sight alone would let a party "escape" by stepping behind a door
 * with a goblin on the other side of it; distance alone would keep a fight alive across a
 * wall in a cramped floor where nothing is ever far from anything.
 */
export const hasBrokenAway = (
    entities: MapEntity[],
    grid: MapGrid,
    enrolled: ReadonlySet<string>
): boolean => {
    const party = entities.filter(e => e.faction === 'party' && !e.incapacitated);
    if (party.length === 0) return false;

    const chasing = entities.filter(e =>
        e.faction === 'hostile' && !e.incapacitated && enrolled.has(e.id));
    if (chasing.length === 0) return false;

    return chasing.every(hostile => party.every(member =>
        distance(hostile.position, member.position) > ESCAPE_RANGE
        && !hasLineOfSight(grid, hostile.position, member.position, ESCAPE_RANGE)));
};

/**
 * The combatants a fight starting *now* should enrol.
 *
 * The party, plus the hostiles that can actually see them. Not everything on the map — which
 * is what it used to be, and is a real bug rather than a tidiness point:
 *
 * A dungeon floor carries a dozen spawn points scattered ninety cells apart. `beginEncounter`
 * enrolled every one of them, so the turn order held eleven monsters the party had never
 * seen. Killing the two that had actually closed left nine still standing, `activeFactions`
 * still counted a hostile side, and **the fight never ended** — the party stayed locked in the
 * turn loop, at combat zoom, with nothing in sight to fight.
 *
 * It never showed up in a wilderness ambush, which has one group and no line of sight to
 * worry about, or in a town, which has no hostiles at all. It was a dungeon bug because only
 * a dungeon has more than one fight on a map.
 *
 * Anything that wanders in afterwards is not stranded: the encounter ends, `turnState`
 * returns to null, and the next thing to close starts a new one. Which is better play as
 * well as a fix — you fight the room you are in.
 *
 * And never the dead. A corpse still "saw" the party, so a fight's order carried a swarm killed
 * a day before, and the fight's opening named it as what had noticed them (the 2026-10-12
 * playtest: *Insect Swarm has seen you*, over an empty cell).
 */
export const combatantsFor = (
    entities: MapEntity[],
    grid: MapGrid,
    range = SIGHT_RANGE,
    seen?: Seeing
): MapEntity[] => entities.filter(entity =>
    entity.faction !== 'hostile'
    || (!entity.incapacitated && isAwareOfParty(entity, entities, grid, range, seen)));
