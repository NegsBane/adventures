/**
 * How far a weapon can strike, and whether a shot is possible from here.
 *
 * ## Why reach is inferred rather than stored
 *
 * `Item` has no range field, and adding one would mean a migration: items are seeded into
 * storage from `DEFAULT_ITEMS` and a player's catalogue is already written. So a weapon's reach
 * is **read off what it is**, exactly as its damage already is — `EnhancedItemStorage` infers
 * `1d8` for anything called a bow by the same reasoning.
 *
 * `Item.range` is honoured when present, so a player who adds the field to a weapon in the Items
 * screen gets what they asked for and nothing has to be rewritten for it to work.
 *
 * ## The ranges, and why they are short
 *
 * A bow outranges a dungeon. Eight cells is not a claim about archery; it is the distance at
 * which a fight is still one fight — past `SIGHT_RANGE` a monster cannot see you to be shot at,
 * and a weapon that outranges sight would let the party kill things that never get a turn. The
 * charter's rule against a weak link cuts both ways: a bow should be a real choice, not a way to
 * opt out of the encounter system.
 */

import { Item } from '../../items/types/Item';
import { Position } from '../../room-editor/types/Room';
import { MapGrid } from './MapGrid';
import { hasLineOfSight, SIGHT_RANGE } from './Awareness';

/** Anything without a weapon, and anything that has to be swung. */
export const MELEE_REACH = 1;

/**
 * What each kind of ranged weapon reaches, by the word in its name.
 *
 * Ordered, because names overlap: a "crossbow" contains "bow" and a "throwing axe" contains
 * "axe". First match wins, so the longer and more specific words come first.
 */
const REACH_BY_NAME: Array<[RegExp, number]> = [
    [/crossbow|arbalest/i, 9],
    [/longbow/i, 9],
    /*
     * `bow\b` rather than `\bbow\b`, which is the whole of a real bug.
     *
     * A leading word boundary means a **compound** name never matches: `Moonbow` and
     * `Starbow` fell through every row in this table and came out at `MELEE_REACH`, so two
     * of the catalogue's bows were weapons you had to stand next to somebody to use — reach
     * 1 where every other bow is 8.
     *
     * Found by asking whether every weapon a quiver fits is actually ranged, which is a
     * question about ammunition that turned out to be about this table.
     *
     * The trailing boundary stays, so a `bowyer` is not a bow. Crossbows are caught by the
     * row above and never reach this one, which is what lets this be loose.
     */
    [/shortbow|bow\b/i, 8],
    [/sling/i, 6],
    [/javelin|throwing|dart|boomerang|blowgun|blowpipe/i, 4],
    // A dagger or a hand axe can be thrown, and a player who wants to will try it.
    [/dagger|knife|hatchet|handaxe/i, 3],
    // Something you can hold at arm's length and still not throw.
    [/spear|pike|halberd|lance|glaive|polearm/i, 2]
];

/**
 * How far this weapon can strike.
 *
 * One when there is no weapon at all: a fist has reach, and a creature with no equipment is
 * still dangerous next to you. Never beyond sight — see the header.
 */
export const reachOf = (weapon?: Item): number => {
    if (!weapon) return MELEE_REACH;

    const declared = (weapon as Item & { range?: number }).range;
    if (typeof declared === 'number' && declared >= MELEE_REACH) {
        return Math.min(declared, SIGHT_RANGE);
    }

    const found = REACH_BY_NAME.find(([pattern]) => pattern.test(weapon.name));
    return found ? Math.min(found[1], SIGHT_RANGE) : MELEE_REACH;
};

/** Whether this weapon is used at a distance rather than swung. */
export const isRanged = (weapon?: Item): boolean => reachOf(weapon) > MELEE_REACH;

/** What a dagger reaches when thrown — the short end of the table above. */
const THROWN_REACH = 3;

/**
 * Which weapon skill an attack is rolled with.
 *
 * Every blow used to be Strength and `melee_weapons`, bow or no bow, so an archer trained
 * their sword arm by shooting and `ranged_weapons` — in the catalogue since the beginning —
 * was never rolled by anything.
 *
 * Three kinds of weapon, by reach:
 *
 * - **Made to be shot or thrown** (a sling and up): always `ranged_weapons`, even at point-
 *   blank range. Loosing an arrow at someone beside you is still archery.
 * - **Thrown when they have to be** (a dagger, a hatchet): `ranged_weapons` across a gap,
 *   `melee_weapons` hand to hand.
 * - **Held** (a spear's two cells, a sword, a fist): always `melee_weapons`. A pike reaching
 *   past a shoulder is still a pike.
 *
 * `distance` defaults to adjacent, the honest guess for a caller that has no map.
 */
export const attackSkillOf = (
    weapon: Item | undefined,
    distance = MELEE_REACH
): 'melee_weapons' | 'ranged_weapons' => {
    const reach = reachOf(weapon);
    if (reach > THROWN_REACH) return 'ranged_weapons';
    if (reach === THROWN_REACH && distance > MELEE_REACH) return 'ranged_weapons';
    return 'melee_weapons';
};

/** Chebyshev, which is how everything moves here. */
export const stride = (a: Position, b: Position): number =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * Whether an attack from `from` to `to` is possible with this reach.
 *
 * A melee blow only needs adjacency — it is not blocked by anything, because there is nothing
 * between two cells that touch. A shot needs **an unobstructed line**, which is the same test
 * that decides what a monster can see, so a wall that hides you also stops an arrow. One rule,
 * and a player who has learned where they are safe from being seen has learned where they are
 * safe from being shot.
 */
export const canStrike = (
    grid: MapGrid,
    from: Position,
    to: Position,
    reach: number
): boolean => {
    const apart = stride(from, to);
    if (apart === 0 || apart > reach) return false;
    if (apart <= MELEE_REACH) return true;

    return hasLineOfSight(grid, from, to, reach);
};

/**
 * The cells an attack passes through, for drawing it.
 *
 * The supercover walk `hasLineOfSight` uses, kept as a separate function returning the path
 * rather than a verdict. Endpoints are excluded: the attacker's own cell is not in flight, and
 * the target's gets the impact flash instead — a tracer drawn on top of it would hide the thing
 * it is telling you about.
 */
/**
 * How many of `faction` are standing next to `at`, not counting `except`.
 *
 * The whole of what `Pack Tactics` needs to know. Adjacency rather than reach: a bow
 * across the room is not what makes being surrounded dangerous, and letting an archer
 * grant the bonus would mean a pack that never has to close.
 *
 * Downed entities do not count, which is the difference between an ally and a body.
 */
export const engagedWith = (
    entities: Array<{ id: string; faction: string; position: Position; incapacitated?: boolean }>,
    at: Position,
    faction: string,
    except?: string
): number => entities.filter(entity =>
    entity.faction === faction
    && entity.id !== except
    && !entity.incapacitated
    && stride(entity.position, at) === MELEE_REACH
).length;

/**
 * Is somebody of `faction` standing on the far side of `at`?
 *
 * Flanking, in the narrow sense: not *an ally is also in this fight* but **the target is
 * between the two of us**. The cell tested is the one reflection of the attacker through
 * the target — north of it if the attacker is south, north-east if the attacker is
 * south-west — so exactly one cell qualifies per attacker, and taking it is a decision
 * about where to stand rather than a number that accrues.
 *
 * Melee only, by the same argument `engagedWith` makes: an archer across the room has not
 * put the target between anything, and letting a bow flank would mean the bonus was never
 * worth walking for.
 *
 * This is deliberately *not* `engagedWith(...) > 0`. Two allies shoulder to shoulder on
 * the same side of a goblin are pack tactics, which the roster already pays for by trait;
 * flanking is the thing you have to manoeuvre into.
 */
export const flankedFrom = (
    entities: Array<{ id: string; faction: string; position: Position; incapacitated?: boolean }>,
    from: Position,
    at: Position,
    faction: string,
    except?: string
): boolean => {
    if (stride(from, at) !== MELEE_REACH) return false;

    const opposite = { x: at.x + (at.x - from.x), y: at.y + (at.y - from.y) };

    return entities.some(entity =>
        entity.faction === faction
        && entity.id !== except
        && !entity.incapacitated
        && entity.position.x === opposite.x
        && entity.position.y === opposite.y);
};

export const flightPath = (from: Position, to: Position): Position[] => {
    const cells: Position[] = [];

    const dx = Math.abs(to.x - from.x);
    const dy = Math.abs(to.y - from.y);
    const stepX = from.x < to.x ? 1 : -1;
    const stepY = from.y < to.y ? 1 : -1;

    let x = from.x;
    let y = from.y;
    let error = dx - dy;

    for (let guard = 0; guard < SIGHT_RANGE * 4 + 4; guard++) {
        const doubled = error * 2;
        if (doubled > -dy) { error -= dy; x += stepX; }
        if (doubled < dx) { error += dx; y += stepY; }

        if (x === to.x && y === to.y) break;
        cells.push({ x, y });
    }

    return cells;
};

/**
 * Which stroke to draw on a cell, from the direction the shot is travelling.
 *
 * `-` and `|` for the straight runs, `/` and `\` for the diagonals. Screen coordinates put y
 * downward, so a shot going down-and-right leans the way a backslash does.
 */
export const tracerGlyph = (from: Position, to: Position): string => {
    const dx = Math.sign(to.x - from.x);
    const dy = Math.sign(to.y - from.y);

    if (dy === 0) return '-';
    if (dx === 0) return '|';
    return dx === dy ? '\\' : '/';
};

/**
 * The tracer for one shot: a glyph per cell, keyed by position.
 *
 * Returned as a map rather than a list because that is what the view wants — it draws cells and
 * asks each one whether anything is passing through it.
 */
export const tracerFor = (from: Position, to: Position): Record<string, string> => {
    const glyph = tracerGlyph(from, to);
    const marks: Record<string, string> = {};

    flightPath(from, to).forEach(at => { marks[`${at.x},${at.y}`] = glyph; });
    return marks;
};
