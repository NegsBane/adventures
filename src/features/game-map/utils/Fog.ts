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

import { Position, Room } from '../../room-editor/types/Room';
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
 * Deliberately **not** `isUnderground`, which the light uses. That one asks a coarser
 * question and answers it off the location id, which cannot tell the starter town from
 * the undercroft beneath it — the two share `loc_starter_town` and differ only in their
 * `level`. It also reads the open country as underground, so fogging by it would have
 * put the party in the dark in a field.
 *
 * A dungeon, or anything below the entry level of anywhere else. Those are the two ways
 * a map in this game is somewhere you have to walk to find out about.
 *
 * **Not a city's other quarters**, which carry a `level` too: a settlement too big for one
 * map is several, joined at their edges, and they are numbered on the machinery that numbers
 * a dungeon's floors (`CityGeneration.buildCityInstance`). So every quarter but the first was
 * read as a lower floor and fogged — reported with a screenshot of a South Quarter mostly
 * black. A quarter is under the same sky as the square, and `isUnderground` is what tells
 * the two apart: a city's maps are `loc_city_*`, and anything else at a level is below ground.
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
