/**
 * Doors that are not doors, caches that are not floor, and traps, until somebody notices them.
 *
 * `secret_door` has been a cell type since rooms were first designed, and it has always been an
 * ordinary door painted a different colour: walkable, drawn, and obvious. This is the half
 * that was missing — a secret door reads as **wall** and cannot be walked through until the
 * party has found it.
 *
 * ## Found is runtime state, on the instance
 *
 * ADR-004: the authored `Room` is read-only, so nothing here rewrites a template. What a party
 * has noticed is recorded on the `MapInstanceRoom` beside the cells they have explored and the
 * chests they have opened, which is exactly the same kind of fact — *this map, this run, this
 * party*. A second party in the same dungeon finds its own.
 *
 * ## Noticed rather than searched for
 *
 * There is no Search button. The party's best pair of eyes tests against the door as they walk
 * past it, once per door per day, and the charter's reasons are the ones that decide this:
 *
 * - **No spec-check walls.** A door that could only be found by standing on the right cell and
 *   pressing the right button is a wall made of knowing the interface.
 * - **No hard fail.** A missed check is not spent. The rock is still there tomorrow, and the
 *   party that walks back past it gets another look — so a secret is a *reward for thorough
 *   play* rather than a punishment for an unlucky roll.
 * - **Never the only way.** Nothing behind a secret door may be load-bearing; the generator
 *   hangs them off leaves of the spanning tree, never across it. A party that never finds one
 *   finishes the dungeon.
 *
 * The check is Perception against the door's own difficulty, which rises with depth: what was
 * hidden further down was hidden by somebody with more to lose.
 */

import { rollAgainst, DifficultyRoll } from '../../character-builder/utils/SkillCheckSystem';
import { Position, Room, RoomCell } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { MapInstance, MapInstanceRoom } from '../../world/types/World';
import { createRng, deriveSeed } from '../../../shared/utils/Rng';
import { Item } from '../../items/types/Item';
import { toolBonusFor } from '../../items/utils/Tools';

/** How far away a door can be noticed from. Adjacent, or the cell you are standing on. */
export const NOTICE_REACH = 1;

/**
 * The hardest a hidden door gets, and the easiest.
 *
 * Bounded at both ends on purpose. A floor-one door a starting party can never see is a room
 * they are told about and cannot have; a floor-nine door anybody spots is not hidden.
 */
export const EASIEST = 10;
export const HARDEST = 20;

/** What it takes to notice a door on a given floor. */
export const difficultyAt = (depth: number): number =>
    Math.max(EASIEST, Math.min(HARDEST, EASIEST + Math.round(depth * 1.2)));

const key = (at: Position): string => `${at.x},${at.y}`;

/** The authored cell under a map-space position. */
const cellAt = (
    instance: MapInstance,
    templates: Map<string, Room>,
    at: Position
): RoomCell | null => {
    for (const room of instance.rooms) {
        const template = templates.get(room.roomTemplateId);
        if (!template) continue;

        const local = { x: at.x - room.origin.x, y: at.y - room.origin.y };
        const cell = template.cells[local.y]?.[local.x];
        if (cell) return cell;
    }
    return null;
};

/** Every secret door the party has already found on this map. */
export const foundSecrets = (instance: MapInstance): Set<string> =>
    new Set(instance.rooms.flatMap(room => room.foundSecrets ?? []));

/** Whether this particular cell has been found. */
export const isFound = (instance: MapInstance, at: Position): boolean =>
    foundSecrets(instance).has(key(at));

/**
 * Whether a cell is something that has to be noticed before it is anything.
 *
 * Two kinds, and they are the same kind of fact. A `secret_door` is a way through that
 * reads as wall; a `hidden_cache` is treasure that reads as bare floor. §11 asks for both
 * and the door already carried the whole mechanism — who looks, how hard it is, what is
 * written down when they find it — so the second is a word in the vocabulary rather than
 * a second system.
 */
export const isSecret = (cell: RoomCell): boolean =>
    cell.type === 'secret_door'
    || cell.placementType === 'hidden_cache'
    /*
     * And a trap, which is the third thing on a floor that is not what it looks like.
     *
     * It was drawn with a dashed ring from the moment the party could see the cell, on the
     * reasoning — still right — that *a hazard you cannot see is a gotcha*. What was wrong
     * is that it made every trap in the game free: you walked round it, and the only thing
     * it ever cost was a step. A trap that is always visible is scenery.
     *
     * So it is **hidden until noticed**, by the same rule and the same roll as a door, and
     * then marked exactly as loudly as before. The clarity argument is kept where it counts:
     * once the party knows, the map says so, and nothing is ever sprung on somebody who had
     * been told.
     *
     * Unlike a door, being unnoticed does not make the cell impassable — `MapGrid.hidden`
     * asks about `secret_door` specifically. Which is the whole point: you can walk onto a
     * trap you have not seen. That is what a trap is.
     */
    || cell.placementType === 'trap';

/**
 * Everything on a map that has to be found, in map space.
 *
 * Read off the templates rather than stored, for the reason every derived thing in this
 * codebase is: a stored copy is a copy that can go stale, and the drawing is the truth
 * about where the door is.
 */
export const secretsOn = (
    instance: MapInstance,
    templates: Map<string, Room>
): Position[] => {
    const found: Position[] = [];

    instance.rooms.forEach(room => {
        const template = templates.get(room.roomTemplateId);
        if (!template) return;

        template.cells.forEach((row, y) => row.forEach((cell, x) => {
            if (!isSecret(cell)) return;
            found.push({ x: room.origin.x + x, y: room.origin.y + y });
        }));
    });

    return found;
};

/** The best pair of eyes in the party, and what they are worth. */
export const keenestOf = (party: Character[]): { who: Character; at: number } | null => {
    /*
     * Training plus wits, as every other check in the game adds them: the attribute as it is.
     *
     * This read `Math.floor((intuition - 10) / 2)`, a modifier for a scale of 3 to 18. This
     * game's attributes run about 0 to 4, so it was a penalty for everybody: Intuition 1 came to
     * −5, and a starting party saw a floor-1 trap one time in four. The 2026-10-07 playtest
     * walked onto two. Chosen on the total for the same reason, rather than on training alone.
     */
    const total = (member: Character): number =>
        (member.skills?.perception?.level ?? 0)
        + (member.skills?.perception?.bonus ?? 0)
        + (member.attributes?.intuition ?? 0);

    const best = party.reduce<Character | null>(
        (leader, member) => (leader === null || total(member) > total(leader) ? member : leader),
        null);

    return best ? { who: best, at: total(best) } : null;
};

/**
 * What the party's belts add to spotting a **trap**, and only a trap: a ten-foot pole, ball
 * bearings, marbles rolled ahead (`items/utils/Tools.ts`, the `traps` kind).
 *
 * The best one in the party rather than the keenest member's, because it is whoever walks in
 * front prodding the floor who finds the plate — not necessarily whoever has the sharpest eyes.
 */
export const trapSenseOf = (party: Character[], items: Item[] = []): number =>
    party.reduce((best, member) => Math.max(
        best, toolBonusFor(items.find(item => item.id === member.equipment?.utility), 'traps')), 0);

export interface Noticed {
    /** Where it is. */
    at: Position;
    /** What it turned out to be, so the log can say which. */
    what: 'door' | 'cache' | 'trap';
    /** Who spotted it. */
    who: string;
    /** The die and the eyes, and what they had to reach — see `rollAgainst`. */
    rolled: number;
    needed: number;
    /** The whole roll, for saying it out loud (`describeRoll`). */
    check: DifficultyRoll;
}

/**
 * Look around from where the party is standing.
 *
 * Returns the doors noticed this time, which may be none and usually is. The caller records
 * them — this module decides *what happened*, never what is saved, which is the division every
 * other rule in the game keeps.
 *
 * ## Why the roll is seeded on the day
 *
 * So that walking back and forth over the same cell is not a re-roll. A party who wants
 * another look at a stretch of wall has to come back another day, which is the same currency
 * healing and guild rosters are priced in — and it is what makes *thorough* mean something
 * other than *patient with the mouse*.
 */
export const noticeSecrets = (options: {
    instance: MapInstance;
    templates: Map<string, Room>;
    party: Character[];
    from: Position;
    /** How far down. Decides how well hidden the doors are. */
    depth: number;
    /** The run's seed and the day, so a look is one look. */
    seed: number;
    day: number;
    /** The catalogue, so a trap tool on somebody's belt can count — see `trapSenseOf`. */
    items?: Item[];
}): Noticed[] => {
    const { instance, templates, party, from, depth, seed, day } = options;
    const trapSense = trapSenseOf(party, options.items);

    const eyes = keenestOf(party);
    if (!eyes) return [];

    const already = foundSecrets(instance);

    return secretsOn(instance, templates)
        .filter(at => !already.has(key(at)))
        .filter(at =>
            Math.abs(at.x - from.x) <= NOTICE_REACH && Math.abs(at.y - from.y) <= NOTICE_REACH)
        .map(at => {
            const roll = createRng(deriveSeed(seed, `notice:${key(at)}:${day}`));
            const cell = cellAt(instance, templates, at);
            const trap = cell?.placementType === 'trap';
            const check = rollAgainst(eyes.at + (trap ? trapSense : 0), difficultyAt(depth), () => roll.next());

            return {
                at,
                who: eyes.who.name,
                rolled: check.total,
                needed: check.needed,
                check,
                what: cell?.placementType === 'hidden_cache'
                    ? 'cache' as const
                    : cell?.placementType === 'trap'
                        ? 'trap' as const
                        : 'door' as const
            };
        })
        .filter(attempt => attempt.rolled >= attempt.needed);
};

/**
 * One last look, as somebody steps onto a trap nobody has seen.
 *
 * The look from the cell beside it is seeded on the day, so a trap missed once was missed
 * until tomorrow, and in a dungeon tomorrow means leaving. This is a second chance on the
 * step itself, rolled once per trap per day like the first, so walking back and forth still
 * buys nothing. Asked for after the 2026-10-07 playtest: noticing before the step lands.
 *
 * Returns what was noticed, which the caller records before refusing the step, or null when
 * the cell is not an unseen trap or the look failed.
 */
export const noticeUnderfoot = (options: {
    instance: MapInstance;
    templates: Map<string, Room>;
    party: Character[];
    at: Position;
    depth: number;
    seed: number;
    day: number;
    /** The catalogue, so a trap tool on somebody's belt can count — see `trapSenseOf`. */
    items?: Item[];
}): Noticed | null => {
    const { instance, templates, party, at, depth, seed, day } = options;

    if (cellAt(instance, templates, at)?.placementType !== 'trap') return null;
    if (foundSecrets(instance).has(key(at))) return null;

    const eyes = keenestOf(party);
    if (!eyes) return null;

    const roll = createRng(deriveSeed(seed, `underfoot:${key(at)}:${day}`));
    const check = rollAgainst(eyes.at + trapSenseOf(party, options.items), difficultyAt(depth), () => roll.next());

    return check.passed
        ? { at, what: 'trap', who: eyes.who.name, rolled: check.total, needed: check.needed, check }
        : null;
};

/**
 * Write what was noticed onto the map.
 *
 * Recorded against the room the door is in, so it travels with that room's other runtime
 * state — and a map instance saved before secrets existed simply has none, which is the
 * migration-free shape `departedPlacements` already uses.
 */
export const recordFound = (
    instance: MapInstance,
    templates: Map<string, Room>,
    at: Position[]
): MapInstance => {
    if (at.length === 0) return instance;

    /*
     * Each door goes on the room whose footprint actually holds it.
     *
     * Comparing against the origin alone would have matched every room laid out above
     * and to the left of the door and written it onto all of them. Harmless, because
     * `foundSecrets` unions across the rooms — and exactly the sort of harmless that
     * stops being harmless the first time somebody counts them.
     */
    const holds = (room: MapInstanceRoom, one: Position): boolean => {
        const template = templates.get(room.roomTemplateId);
        if (!template) return false;

        const local = { x: one.x - room.origin.x, y: one.y - room.origin.y };
        return local.x >= 0 && local.y >= 0
            && local.y < template.cells.length
            && local.x < (template.cells[local.y]?.length ?? 0);
    };

    const rooms: MapInstanceRoom[] = instance.rooms.map(room => {
        const mine = at.filter(one => holds(room, one));
        if (mine.length === 0) return room;

        return {
            ...room,
            foundSecrets: [...new Set([...(room.foundSecrets ?? []), ...mine.map(key)])]
        };
    });

    return { ...instance, rooms };
};

/**
 * Whether the party knows of the trap on a cell: somebody has noticed it, or it is an open pit of stakes, which hides nothing.
 * Asked before anything is offered at it or drawn of it: "Disarm it" was offered at bare floor, and gave the trap away.
 */
export const knowsTrap = (instance: MapInstance, at: Position, cell: RoomCell | null): boolean =>
    cell?.type === 'spike_pit' || isFound(instance, at);
