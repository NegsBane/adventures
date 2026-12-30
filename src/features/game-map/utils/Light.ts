/**
 * What can be seen by, underground — and in a town at night, by its lamps.
 *
 * Two things arrived at this from opposite directions and they are the same thing.
 *
 * The skill work needed **darkness** — a check made by feel is a different check, and it is
 * the most obvious environmental modifier a dungeon has. And the magic system had a `light`
 * payload that did nothing at all: `Guiding Light` is a shipped, at-will, zero-focus spell
 * whose entire resolution was the sentence *the dark gives ground*, read by nobody. A spell
 * that does nothing is worse than a spell that does not exist, because the player spends a
 * turn on it.
 *
 * ## Carried, not placed
 *
 * A light follows whoever has it. That is what a torch is, it is what `Guiding Light`'s own
 * description says it is — *a steady glow at shoulder height; it follows* — and it is the
 * model that needs no cells: a glow is an entity and a radius, and where it falls is
 * arithmetic.
 *
 * ## Gear first, magic second
 *
 * Every party can carry a torch. That matters, because darkness that only a caster could
 * answer would be the weak-link rule broken with a lamp: a party without a cleric would take
 * the penalty on every check in every dungeon for ever. Torches are three copper.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { Position, Room } from '../../room-editor/types/Room';
import { Glow, MapInstance } from '../../world/types/World';
import { LampKind, lampOf } from '../data/town/Lamps';
import { traitsOf } from '../../character-builder/utils/Abilities';

/**
 * What a thing you can carry is worth, as light.
 *
 * A table rather than a switch, and matched on the name rather than the id, because the item
 * catalogue is the player's to edit — somebody who draws a *Miner's Lamp* should get light
 * out of it without touching code, which is the same argument the town parts make.
 *
 * Ordered brightest first, so the brightest thing in the pack is the one that counts.
 */
export const CARRIED_LIGHTS: Array<{ match: RegExp; radius: number }> = [
    { match: /lantern|lamp/i, radius: 5 },
    { match: /torch/i, radius: 4 },
    { match: /candle/i, radius: 2 }
];

/** How far somebody can see by what they are carrying. Nought if they brought nothing. */
export const carriedRadius = (who: Character, items: Item[]): number => {
    const carried = (who.inventory?.items ?? [])
        .map(entry => items.find(candidate => candidate.id === entry.itemId))
        .filter((item): item is Item => item !== undefined);

    return carried.reduce((brightest, item) => {
        const light = CARRIED_LIGHTS.find(one => one.match.test(item.name));
        return Math.max(brightest, light?.radius ?? 0);
    }, 0);
};

/**
 * What a place is, by its map: under the sky, or under the ground.
 *
 * A map may say so itself (`MapInstance.underground`): a base's layer does. Any other is asked what
 * it is. A dungeon and the calling-house go down from their first floor, and a gaol is walls all
 * around. A town's quarters are numbered as a dungeon's floors are and lie side by side under the sky.
 * Everywhere else, the first floor is where one walks in from outside and what is below it is a cellar.
 *
 * Asked the other way round, "anything but a city is dark", every place somebody added was a cave
 * until it was named here: the square where a run begins, a camp by the road and the open country
 * all were, and searching the square in full sun was "in the dark".
 */
const GOES_DOWN = /^loc_dungeon|^loc_poi|^gaol$/;
export const isUnderground = (map: Pick<MapInstance, 'underground' | 'locationId' | 'level'>): boolean =>
    map.underground ?? (GOES_DOWN.test(map.locationId) || (map.level > 0 && !map.locationId.startsWith('loc_city')));

/** Whether the party is only passing through: a camp by the road, or wherever it was waylaid. */
const byTheRoad = (map: Pick<MapInstance, 'locationId'>): boolean => map.locationId === 'camp' || map.locationId === 'wilderness';

/**
 * Whether night falls on a map as its clock goes on: under the sky, where the party stays. On the
 * road the day is the calendar's, a camp has its fire, and the clock of the last town means nothing.
 */
export const keepsHours = (map: Pick<MapInstance, 'underground' | 'locationId' | 'level'>): boolean =>
    !isUnderground(map) && !byTheRoad(map);

/* ---- Night in town -------------------------------------------------------- */

/**
 * How many actions in a settlement or a base from dusk to dawn, and from dawn to dusk.
 *
 * Asked for as a number: *"in town, 100 actions will swap to day or night."* Raised to 120
 * when bases arrived, so that a day and a night at a base make the 240 actions the base plan
 * asked for as a calendar day — towns and bases share the one clock (see `TOWN_DAY`).
 *
 * Counted on the session (`GameSession.townClock`) rather than read off the calendar, because
 * the calendar moves by days on the road and a party can spend a week's worth of steps in one
 * market without a day passing. An action is anything that changes the street — a step, a
 * search, a blow — which is what `usePlaySession.commitMap` counts.
 */
export const TOWN_WATCH = 120;

/** A day and a night on the shared clock: what a calendar day is at a base. */
export const TOWN_DAY = 2 * TOWN_WATCH;

/** Night falls on the second watch, and every other watch after. A new run starts by day. */
export const isNightInTown = (clock: number | undefined): boolean =>
    Math.floor((clock ?? 0) / TOWN_WATCH) % 2 === 1;

/**
 * How many mornings the clock passed going from one count to the next — how many calendar
 * days go by at a base (see the base plan's *Time at a base*). A morning is the start of each
 * `TOWN_DAY`.
 */
export const morningsBetween = (before: number | undefined, after: number | undefined): number =>
    Math.max(0, Math.floor((after ?? 0) / TOWN_DAY) - Math.floor((before ?? 0) / TOWN_DAY));

/**
 * The town clock at the first light after a night's sleep: the start of the next day's hundred.
 *
 * Taking a room said *"One night passes"* and the party came down to the same dark street —
 * the 2026-10-10 playtest slept twenty-eight nights at the guesthouse and every one of them
 * ended at night, because the clock counts steps and sleeping is not one. Asleep by day, the
 * party wakes the morning after next, having slept through that night as well.
 */
export const morningAfter = (clock: number | undefined): number => {
    const watch = Math.floor((clock ?? 0) / TOWN_WATCH);
    return (watch % 2 === 0 ? watch + 2 : watch + 1) * TOWN_WATCH;
};

/** The fixed lights a cell can be by what it is, rather than by a lamp marker. */
export type BurningCell = 'hearth' | 'campfire' | 'wall_torch' | 'lantern_post' | 'brazier' | 'glow_crystal' | 'lantern_string' | 'crystal_lamp';

/**
 * How far each kind of fixed light throws, in cells. A hearth is two and a base's campfire three.
 * A base's own lights (`bases/data/TileRecipes.ts`) run from a wall torch's two to a brazier's
 * four; the crystal that glows deep underground is three. None needs fuel, for the reason a
 * carried torch never burns out.
 */
export const LAMP_REACH: Record<LampKind | BurningCell, number> = {
    post: 3,
    lantern: 2,
    lamp: 2,
    hearth: 2,
    campfire: 3,
    wall_torch: 2,
    lantern_post: 3,
    brazier: 4,
    /* Lighting decor (`bases/data/Decor.ts`). */
    lantern_string: 2,
    crystal_lamp: 3,
    glow_crystal: 3
};

/** The cells that are a fixed light by what they are, rather than by a lamp marker. */
export const BURNING: Partial<Record<string, BurningCell>> = {
    hearth: 'hearth', campfire: 'campfire',
    wall_torch: 'wall_torch', lantern_post: 'lantern_post', brazier: 'brazier', glow_crystal: 'glow_crystal',
    lantern_string: 'lantern_string', crystal_lamp: 'crystal_lamp'
};

/**
 * Every fixed light on a map, in map space: the town's lamps (`town/Lamps.ts`), its hearths,
 * and a base's campfire.
 *
 * Asked of a town or a base's surface at night, and of a base's underground layers always.
 * A hearth in a dungeon is not a light here, and that is on purpose: the dungeon's dark is
 * balanced around what the party carries. Nor is a road camp's fire, whose map is not asked.
 */
export const lampsOn = (
    map: MapInstance,
    templates: Map<string, Room>
): Array<{ at: Position; radius: number; kind: LampKind | BurningCell }> =>
    map.rooms.flatMap(room => {
        const template = templates.get(room.roomTemplateId);
        if (!template) return [];

        return template.cells.flatMap((row, y) => row.flatMap((cell, x) => {
            const kind = lampOf(cell) ?? BURNING[cell.type];
            return kind
                ? [{ at: { x: x + room.origin.x, y: y + room.origin.y }, radius: LAMP_REACH[kind], kind }]
                : [];
        }));
    });

/**
 * Every light on a map right now, in map space.
 *
 * @param atLeast a radius every party member sees by whatever they carry — the party's best
 *   night vision, in a town at night (`partyNightSight`).
 */
export const lightsOn = (
    map: MapInstance,
    charactersById: Map<string, Character>,
    items: Item[],
    atLeast = 0
): Array<{ at: Position; radius: number }> => {
    const glows = new Map((map.glows ?? []).map(glow => [glow.entityId, glow.radius]));

    return map.entities
        .filter(entity => entity.faction === 'party' && !entity.incapacitated)
        .map(entity => {
            const who = charactersById.get(entity.characterId);
            const carried = who ? carriedRadius(who, items) : 0;
            return {
                at: entity.position,
                radius: Math.max(carried, glows.get(entity.id) ?? 0, atLeast)
            };
        })
        .filter(light => light.radius > 0);
};

/**
 * The best night vision in the party, which at night in a town is a light for all of them.
 *
 * Asked for in so many words: the vision of whoever sees best in the dark acts as the party's
 * light, and not only the leader's. A party walks a dark street together, and the one who can
 * see calls out the step. A torch's worth for plain night vision (`seesInDark`), more for a
 * creature that hunts by echo. Nought when nobody standing has any.
 */
export const partyNightSight = (
    map: MapInstance,
    charactersById: Map<string, Character>
): number => map.entities
    .filter(entity => entity.faction === 'party' && !entity.incapacitated)
    .reduce((best, entity) => {
        const who = charactersById.get(entity.characterId);
        return Math.max(best, who ? traitsOf(who).seesInDark : 0);
    }, 0);

/**
 * Whether a cell is in the dark.
 *
 * Chebyshev, because that is how the party moves and a round pool of light on a square grid
 * is a lie the movement rules will contradict.
 *
 * Underground always; in a town, only at night (`isNightInTown`), and then `lights` should
 * hold the lamps as well as what the party carries.
 */
export const isDark = (
    map: MapInstance,
    lights: Array<{ at: Position; radius: number }>,
    at: Position,
    night = false
): boolean => {
    if (!isUnderground(map) && !night) return false;

    return !lights.some(light =>
        Math.max(Math.abs(light.at.x - at.x), Math.abs(light.at.y - at.y)) <= light.radius);
};

/** Put a glow on somebody, replacing a dimmer or shorter one they already had. */
export const layGlow = (
    map: MapInstance,
    entityId: string,
    radius: number,
    rounds: number
): MapInstance => {
    const already = (map.glows ?? []).find(glow => glow.entityId === entityId);

    /*
     * Never dimmed or shortened by a second casting.
     *
     * A lesser light cast over a greater one taking the lesser value would make casting the
     * better spell twice a mistake, which is the sort of rule nobody can be expected to know
     * and everybody would resent finding out.
     */
    const kept: Glow = already
        ? {
            entityId,
            radius: Math.max(already.radius, radius),
            rounds: Math.max(already.rounds, rounds)
        }
        : { entityId, radius, rounds };

    return {
        ...map,
        glows: [...(map.glows ?? []).filter(glow => glow.entityId !== entityId), kept]
    };
};

/**
 * A round passes: lights burn down, and the spent ones go out.
 *
 * Only the magical ones. A torch is a thing in a pack and burns for as long as the fiction
 * needs it to — counting torch-rounds is a bookkeeping game this one is not, and a party
 * that ran out of light in a dungeon would be exactly the hard fail the charter rules out.
 */
export const dimGlows = (map: MapInstance): { instance: MapInstance; guttered: string[] } => {
    const glows = map.glows ?? [];
    if (glows.length === 0) return { instance: map, guttered: [] };

    const burnt = glows
        .map(glow => ({ ...glow, rounds: glow.rounds - 1 }))
        .filter(glow => glow.rounds > 0);

    const guttered = glows
        .filter(glow => !burnt.some(one => one.entityId === glow.entityId))
        .map(glow => glow.entityId);

    return { instance: { ...map, glows: burnt }, guttered };
};

/** Whoever the party can see by, for a sentence. */
export const describeLight = (radius: number): string =>
    radius === 0 ? 'nothing to see by'
        : radius <= 2 ? 'a candle’s worth'
        : radius <= 4 ? 'a torch’s worth'
        : 'a good lamp';
