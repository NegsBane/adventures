/**
 * What the party has seen of a floor, and what they can see of it now.
 *
 * ## Why this exists at all
 *
 * `MapInstanceRoom.exploredCells` has been in the world types since the beginning, with the
 * comment *drives fog of war*, and nothing has ever written to it — so every dungeon was
 * drawn whole from the moment the party set foot on the stair. That is a worse bug than it
 * sounds, because it does not read as a missing feature. It reads as **the generator being
 * broken**: two rooms in the corner of the screen with no corridor to them, and a chamber
 * walled in dressed stone that cannot be entered.
 *
 * Measured, that is exactly what those are. Across 282 generated floors, 132 of them read as
 * being in more than one piece at play time, and every single one of the 132 was cut by a
 * portcullis that has not been lifted (64), a secret door that has not been noticed (50), or
 * both (18). Nought were cut by anything else; the generator's own flood pass never fired at
 * all in 800 floors. The rooms behind those are *meant* to be unreachable until the party
 * does something about it — showing them anyway turns a secret into a defect.
 *
 * ## The rule
 *
 * A cell is seen when a party member has an unobstructed line to it within what they can see
 * by. What they can see by is what they are carrying — a lantern is five cells, a torch four,
 * a candle two — with a floor of `DARK_REACH` for somebody carrying nothing, because a party
 * that cannot find the corridor they are standing in is the hard fail the charter rules out,
 * and the dark already has a cost of its own (`Light.isDark`, and every check made by feel).
 *
 * Seen ground stays seen. That is the difference between fog of war and darkness, and the
 * two are deliberately separate things here: `unlit` says *you cannot work by this*, and
 * unexplored says *you have not been here*. A cell can be both, and each has its own look.
 *
 * ## Dungeons only
 *
 * Asked for that way, and right for a second reason: a town is a place the party can see
 * across, and fogging one would mean the map of a settlement they live in had to be walked
 * before it could be read. `fogApplies` below is where that line is drawn, and it is drawn
 * more finely than the light's — see the note on it.
 */

import { Position, Room, RoomCell } from '../../room-editor/types/Room';
import { MapInstance, MapInstanceRoom } from '../../world/types/World';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { MapGrid } from './MapGrid';
import { hasLineOfSight, SIGHT_RANGE } from './Awareness';
import { carriedRadius, isUnderground } from './Light';
import { traitsOf } from '../../character-builder/utils/Abilities';

/**
 * How far somebody with no light can make out a floor.
 *
 * Two cells: the one they are standing on, the ones they could touch, and the one after
 * that. Enough to follow a wall and find a doorway, not enough to read a room — which is
 * the distinction the number has to carry, since a party with no torch should be slowed
 * down by it rather than stopped.
 */
export const DARK_REACH = 2;

/**
 * Whether this map is fogged at all.
 *
 * Not simply `isUnderground`, which the light uses: a gaol is dark, and it is no place to get
 * lost in, so it is lit by what one carries and shown whole.
 *
 * A dungeon, or anything below the entry level of anywhere else. Those are the two ways
 * a map in this game is somewhere you have to walk to find out about.
 *
 * **Not a city's other quarters**, which carry a `level` too: a settlement too big for one
 * map is several, joined at their edges, and they are numbered on the machinery that numbers
 * a dungeon's floors (`CityGeneration.buildCityInstance`). So every quarter but the first was
 * read as a lower floor and fogged — reported with a screenshot of a South Quarter mostly
 * black. A quarter is under the same sky as the square, and `isUnderground` is what tells
 * the two apart.
 */
export const fogApplies = (map: MapInstance, kind?: string): boolean =>
    kind === 'dungeon' || (map.level > 0 && isUnderground(map));

const key = (at: Position): string => `${at.x},${at.y}`;

/**
 * How far each standing party member can see, in map space.
 *
 * The best of four things, because seeing in a dungeon has four sources and the party
 * should get whichever of them is doing them the most good:
 *
 * * what they are **carrying** — a lantern is five cells, a torch four, a candle two;
 * * a **light laid on them** by a spell, which `map.glows` records;
 * * their own **eyes**, if their kind has any business in the dark — `seesInDark` is a
 *   torch's worth for plain night vision and better for something that hunts by echo;
 * * and `DARK_REACH` for anybody with none of the three, because a party that cannot
 *   find the corridor they are standing in is the hard fail the charter rules out.
 *
 * The best rather than the sum. A dwarf holding a torch does not see eight cells: their
 * eyes and the torch are two answers to one question, and adding them up would make the
 * cheapest light in the game worth more to the races that need it least.
 *
 * Capped at `SIGHT_RANGE`, which is how far anything in this game sees at all.
 */
export const sightRadii = (
    map: MapInstance,
    charactersById: Map<string, Character>,
    items: Item[]
): Array<{ at: Position; radius: number }> => {
    const glows = new Map((map.glows ?? []).map(glow => [glow.entityId, glow.radius]));

    return map.entities
        .filter(entity => entity.faction === 'party' && !entity.incapacitated)
        .map(entity => {
            const who = charactersById.get(entity.characterId);
            const carried = who ? carriedRadius(who, items) : 0;
            const eyes = who ? traitsOf(who).seesInDark : 0;
            const best = Math.max(carried, eyes, glows.get(entity.id) ?? 0);

            return {
                at: entity.position,
                radius: Math.min(SIGHT_RANGE, Math.max(DARK_REACH, best))
            };
        });
};

/**
 * Everywhere the party can see from where they are standing, keyed `"x,y"`.
 *
 * Chebyshev for the reach and a line of sight for the rest, which is the pair every other
 * seeing question in the game uses — `isDark` measures the same way and `canStrike` draws
 * the same line, so a cell the party can shoot into is a cell they have seen.
 *
 * The walls of a lit room come back as seen, which is what makes a room look like a room.
 * `hasLineOfSight` never tests the target's own cell — only what lies between — so a wall
 * one step past the last open floor is visible while everything behind it is not. Without
 * that a chamber would read as a floating patch of floor with no edges.
 */
export const inSight = (
    map: MapInstance,
    grid: MapGrid,
    charactersById: Map<string, Character>,
    items: Item[]
): Set<string> => {
    const seen = new Set<string>();

    sightRadii(map, charactersById, items).forEach(({ at, radius }) => {
        for (let y = at.y - radius; y <= at.y + radius; y++) {
            for (let x = at.x - radius; x <= at.x + radius; x++) {
                const cell = { x, y };
                if (seen.has(key(cell))) continue;
                if (!grid.cellAt(cell)) continue;
                if (!hasLineOfSight(grid, at, cell, radius)) continue;
                seen.add(key(cell));
            }
        }
    });

    return seen;
};

/** What a room ends at: its walls, and whatever stands in a way out of it. Not the water or the tables in it. */
const ENDS = /^(void|wall|rock|masonry|warped|timber_wall|iron_wall|glass_wall|crystal_wall)$|door$|^gate$|^portcullis$/;

/**
 * All of the room or the hall that somebody of the party stands in, with its walls and doors, keyed `"x,y"`.
 *
 * Whoever walks into a room knows how large it is. By sight alone a corner that nobody had come near stayed dark,
 * and a door in it was missed: a floor looked finished whose stairs lay behind that door. In a doorway it is
 * neither yet. A secret door that nobody has noticed is a wall, and `disguised` draws it as one.
 */
export const roomAround = (map: MapInstance, grid: MapGrid): Set<string> => {
    const seen = new Set<string>();
    const inside = new Set<string>();
    map.entities.filter(one => one.faction === 'party' && !one.incapacitated).forEach(({ position }) => {
        const start = grid.cellAt(position);
        if (!start || ENDS.test(start.type) || inside.has(key(position))) return;
        const left = [position];
        inside.add(key(position));
        while (left.length > 0) {
            const at = left.pop()!;
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const next = { x: at.x + dx, y: at.y + dy };
                    const cell = grid.cellAt(next);
                    if (!cell) continue;
                    seen.add(key(next));
                    /* On through the open, and not around the corner of two walls. */
                    if ((dx !== 0 && dy !== 0) || inside.has(key(next)) || ENDS.test(cell.type)) continue;
                    inside.add(key(next));
                    left.push(next);
                }
            }
        }
    });
    return seen;
};

/** The cells as the party knows them: a secret door that nobody has noticed is a piece of the wall it is in. */
export const disguised = (cells: RoomCell[][], found: (at: Position) => boolean): RoomCell[][] => {
    const secret = (x: number, y: number): boolean => cells[y]?.[x]?.type === 'secret_door' && !found({ x, y });
    if (!cells.some((row, y) => row.some((_, x) => secret(x, y)))) return cells;
    return cells.map((row, y) => row.map((cell, x) => {
        if (!secret(x, y)) return cell;
        const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => cells[y + dy]?.[x + dx]).find(one => one && !one.walkable && ENDS.test(one.type));
        return { ...cell, type: beside?.type ?? 'wall', walkable: false };
    }));
};

/** Every cell this party has ever seen on this map. */
export const explored = (map: MapInstance): Set<string> =>
    new Set(map.rooms.flatMap(room => room.exploredCells ?? []));

/**
 * Write what the party can see onto the map, so it is still theirs tomorrow.
 *
 * Recorded against the room whose footprint holds the cell, exactly as `recordFound` does
 * for secret doors — same reason, same shape, and a map saved before this loads with
 * nothing explored rather than needing a migration.
 *
 * Returns the instance unchanged when nothing is new, which matters more here than it
 * looks: this runs on every commit, and a fresh object every time would re-render the
 * whole map on a turn where nobody moved.
 */
export const recordSeen = (
    map: MapInstance,
    templates: Map<string, Room>,
    seen: Set<string>
): MapInstance => {
    if (seen.size === 0) return map;

    const holds = (room: MapInstanceRoom, at: Position): boolean => {
        const template = templates.get(room.roomTemplateId);
        if (!template) return false;

        const local = { x: at.x - room.origin.x, y: at.y - room.origin.y };
        return local.x >= 0 && local.y >= 0
            && local.y < template.cells.length
            && local.x < (template.cells[local.y]?.length ?? 0);
    };

    let changed = false;

    const rooms = map.rooms.map(room => {
        const already = new Set(room.exploredCells ?? []);
        const added: string[] = [];

        seen.forEach(one => {
            if (already.has(one)) return;
            const [x, y] = one.split(',').map(Number);
            if (!holds(room, { x, y })) return;
            added.push(one);
        });

        if (added.length === 0) return room;
        changed = true;
        return { ...room, exploredCells: [...already, ...added] };
    });

    return changed ? { ...map, rooms } : map;
};
