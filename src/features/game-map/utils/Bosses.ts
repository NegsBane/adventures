/**
 * The thing at the bottom.
 *
 * `world/utils/DungeonGoals.ts` decides *what* a dungeon asks of the party; this puts it on
 * the floor. The two are separate because the goal is a fact about the world — derivable from
 * a seed, the same on every visit, knowable before the party has dug a single floor — and the
 * boss is a `Character` and a `MapEntity`, which only exist once somebody is standing there.
 *
 * ## Only on the deepest floor
 *
 * `buildDungeonInstance` builds every floor of a place at once, so the bottom is known
 * from the moment the dungeon exists — it is the instance with the highest `level`. The
 * first draft asked the *stairways* instead, which was wrong twice: a `Connection`
 * records where it comes out and not whether that is downhill, and a floor can lead to
 * two below it (§3.1), so "has a way down" is not the negation of "is the bottom".
 *
 * ## Placed once, and remembered
 *
 * `GameSession.bossesPlaced` is the whole of the bookkeeping. Without it a party who fled the
 * bottom floor would come back to two of them, and a party who killed it would find it alive
 * again — which would make the one fight in the dungeon that is supposed to matter the one
 * that does not.
 */

import { Character, Race } from '../../character-builder/types/Character';
import { MapEntity, MapInstance } from '../../world/types/World';
import { Room, CellType } from '../../room-editor/types/Room';
import { Rng } from '../../../shared/utils/Rng';
import { DungeonGoal } from '../../world/utils/DungeonGoals';
import { buildMonster, createMonster, findPlacements, PlacementMarker } from './Spawning';
import { monsterRoster, gargantuanRoster } from '../../character-builder/data/Roster';
import { personName } from '../data/Names';
import { fitFor, hasWater } from '../../world/utils/Habitat';

/** How much tougher a boss is than the floor it stands on. */
export const BOSS_LEVELS = 2;

/**
 * How much more of everything it has.
 *
 * Health rather than damage, deliberately. A boss that hits twice as hard can remove a party
 * member before they act, which is the closest thing to a hard fail the combat system can
 * produce; a boss that takes twice as long to put down is a fight with decisions in it —
 * whether to spend the focus, whether to retreat and come back, whether it is worth it.
 */
export const BOSS_HEALTH = 2.2;

export const bossKey = (locationId: string, level: number): string =>
    `${locationId}:${level}`;

/**
 * Whether this floor is the bottom.
 *
 * Asked of the **other floors** rather than of this one’s stairways, because a
 * `Connection` records where it comes out and not whether that is downhill —
 * `buildDungeonInstance` builds every floor of a dungeon at once, so the question
 * "is anything deeper" has an answer the moment the place exists.
 */
export const isDeepestFloor = (
    instance: MapInstance,
    siblings: MapInstance[]
): boolean => !siblings.some(other =>
    other.locationId === instance.locationId && other.level > instance.level);

/**
 * How much tougher a quarter’s captain is than the floor around it.
 *
 * Half of what the dungeon boss gets, and deliberately: a floor with four captains on it
 * must not be four boss fights. What makes a captain worth finding is that it is the one
 * named thing in its part of the map, not that it is hard.
 */
export const CAPTAIN_LEVELS = 1;
export const CAPTAIN_HEALTH = 1.5;

/**
 * What a captain is called, after its name.
 *
 * A **rank** rather than the word "captain" appended to a race name. The first version
 * did that and the roster caught it out: several races are already called things like
 * `Skeleton Captain`, so it produced *Orri, Skeleton Captain captain*. A rank drawn from
 * a list cannot stutter against a name it has never seen.
 */
const RANKS = [
    'the Elder', 'First Blade', 'the Keeper', 'the Warden', 'the Loud',
    'the Scarred', 'Bannerbearer', 'the Old One'
];

/** Identifies a quarter: a floor, and whose it is. */
export const quarterKey = (mapInstanceId: string, resident: string): string =>
    `${mapInstanceId}/${resident}`;

export interface QuarterCaptain extends BossPlacement {
    /** The resident whose quarter this is. */
    resident: string;
}

/**
 * A named defender for each quarter of a floor.
 *
 * A dungeon floor is carved into up to four **territories**, each with its own resident
 * (§6) — and until now that was invisible in play: the generator changed what got *built*
 * in each one, and every creature standing in them was an anonymous draw. A floor read as
 * a corridor with monsters rather than as a place with parts.
 *
 * ## Grouped by resident, not by territory id
 *
 * The territory list is generation-time and does not survive onto the `MapInstance`;
 * what does survive is `resident` written onto every owned cell, and so onto every spawn
 * marker standing in one. Grouping by that is the same partition in every case that
 * matters — two territories sharing a resident are one quarter as far as a player is
 * concerned, because the thing they would call it is the same word.
 *
 * ## Not on the floor the dungeon boss is on
 *
 * The bottom floor already has the fight the place is about. Adding captains to it would
 * bury the thing the Travel card promised under three lesser ones.
 */
export const placeCaptains = (options: {
    instance: MapInstance;
    templates: Map<string, Room>;
    rng: Rng;
    difficulty: number;
    siblings: MapInstance[];
    /** Quarters already given a captain, as `quarterKey`s. */
    alreadyPlaced?: string[];
}): QuarterCaptain[] => {
    const { instance, templates, rng, difficulty, siblings, alreadyPlaced = [] } = options;

    if (isDeepestFloor(instance, siblings)) return [];

    const markers = findPlacements(instance, templates)
        /* Never a lair's heart: that is the lair's master's (`Spawning`), not a captain's. */
        .filter(marker => marker.placement === 'spawn_point' && marker.properties?.lair !== true);

    /* Whose quarter each marker stands in, if the generator said. */
    const byResident = new Map<string, typeof markers>();
    markers.forEach(marker => {
        const resident = marker.properties?.resident;
        if (typeof resident !== 'string') return;
        byResident.set(resident, [...(byResident.get(resident) ?? []), marker]);
    });

    /* No leech holds a dry quarter (`world/utils/Habitat.ts`). */
    const wet = hasWater(instance, templates);
    const captains: QuarterCaptain[] = [];

    [...byResident.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .forEach(([resident, own]) => {
            const key = quarterKey(instance.id, resident);
            if (alreadyPlaced.includes(key)) return;

            /*
             * A quarter of one room is not a quarter.
             *
             * Without this, a corner of a floor that happens to carry one spawn point
             * gets a named captain, and a floor ends up with four of them in four
             * cupboards — which reads as the game labelling noise.
             */
            if (own.length < 2) return;

            const stream = rng.derive(`captain:${resident}`);
            const spot = stream.pick(own);

            /*
             * Drawn from **this quarter’s own races**, which the marker carries for the
             * same reason the ordinary spawner reads them: a captain of the goblin
             * quarter has to be a goblin, or the quarter means nothing.
             */
            const named = Array.isArray(spot.properties?.races)
                ? (spot.properties?.races as unknown[]).filter(
                    (id): id is string => typeof id === 'string')
                : [];

            const roster: Race[] = fitFor(named
                .map(id => monsterRoster().find(race => race.id === id))
                .filter((race): race is Race => race !== undefined), wet);

            /*
             * No resolvable races, no captain.
             *
             * `createMonster` falls back to the **whole roster** when handed an empty
             * one, which is right for an ordinary spawn and wrong here: it would put a
             * cynocephalus in charge of the undead quarter, and a quarter whose captain is not
             * of its own kind is worse than a quarter with no captain. Happens when a
             * race id on the marker no longer exists — an editable roster makes that a
             * question of when rather than whether.
             */
            if (roster.length === 0) return;

            const monster = createMonster(stream, difficulty + CAPTAIN_LEVELS, roster);

            monster.name = `${personName(stream.derive('name'))}, ${stream.pick(RANKS)}`;
            monster.maxHealth = Math.max(1, Math.round(monster.maxHealth * CAPTAIN_HEALTH));
            monster.currentHealth = monster.maxHealth;

            captains.push({
                key,
                resident,
                monster,
                markerId: spot.id,
                entity: {
                    id: `entity_${monster.id}`,
                    characterId: monster.id,
                    position: spot.position,
                    roomInstanceId: spot.roomInstanceId,
                    faction: 'hostile'
                }
            });
        });

    return captains;
};

/**
 * Cell types that already do something when stood on, so nothing may be put on one.
 *
 * A copy of `DungeonGeneration.MEANS_SOMETHING` by necessity rather than by choice: this
 * module may not import the generator, which imports the roster, which would close a cycle.
 * A test holds the two lists to each other.
 */
const MEANINGFUL: CellType[] = [
    'door', 'secret_door', 'stairs_up', 'stairs_down', 'hatch_up', 'hatch_down',
    'elevator_up', 'elevator_down', 'pit_down', 'entrance', 'exit', 'tunnel'
];

/**
 * The cell the party arrives on: the stairway up, or the mouth on the entrance level.
 *
 * Read off the template rather than remembered, because it is a fact about the drawing and
 * the drawing is rebuilt from the seed on every reload (ADR-004).
 */
const wayIn = (
    instance: MapInstance,
    templates: Map<string, Room>
): { x: number; y: number } | null => {
    for (const room of instance.rooms) {
        const template = templates.get(room.roomTemplateId);
        if (!template) continue;

        for (let y = 0; y < template.cells.length; y++) {
            for (let x = 0; x < template.cells[y].length; x++) {
                const type = template.cells[y][x].type;
                if (type === 'stairs_up' || type === 'entrance') {
                    return { x: x + room.origin.x, y: y + room.origin.y };
                }
            }
        }
    }

    return null;
};

/**
 * The walkable cell furthest from the party, dressed as a marker.
 *
 * Shaped like a `PlacementMarker` so the caller does not have to care which kind of answer
 * it got — the difference between *an author put a spawn point here* and *this is the far
 * end of the floor* matters to the generator and to nothing downstream of it.
 *
 * The id is derived from the position rather than drawn, so a floor that falls back gets the
 * same id every time and `bossesPlaced` still recognises it after a reload.
 */
const furthestFloor = (
    instance: MapInstance,
    templates: Map<string, Room>,
    arrival: { x: number; y: number },
    taken: (at: { x: number; y: number }) => boolean = () => false
): PlacementMarker | null => {
    let best: PlacementMarker | null = null;
    let bestAway = -1;

    instance.rooms.forEach(room => {
        const template = templates.get(room.roomTemplateId);
        if (!template) return;

        template.cells.forEach((row, y) => row.forEach((cell, x) => {
            if (!cell.walkable || cell.placementType) return;
            /*
             * Never on a stair, a gate or anything else that already does something — but
             * **not** by asking for `floor`, which most walkable ground is not: the
             * construction pass rewrites it as silt or mosaic and the environment pass as
             * fungus or roots, and all of those are floors wearing a material.
             */
            if (MEANINGFUL.includes(cell.type)) return;

            const position = { x: x + room.origin.x, y: y + room.origin.y };
            if (taken(position)) return;
            const away = Math.abs(position.x - arrival.x) + Math.abs(position.y - arrival.y);
            if (away <= bestAway) return;

            bestAway = away;
            best = {
                id: `boss_floor_${position.x}_${position.y}`,
                placement: 'spawn_point',
                position,
                roomInstanceId: room.instanceId
            };
        }));
    });

    return best;
};

export interface BossPlacement {
    entity: MapEntity;
    monster: Character;
    /** For `GameSession.bossesPlaced`. */
    key: string;
    /**
     * The spawn point it took, so the ordinary spawner can be kept off it.
     *
     * Measured before this field existed: **27 of 27 bosses and 829 of 829 captains stood
     * on the same cell as an anonymous monster**, because `spawnHostiles` fills every spawn
     * point on the floor and the named creatures then chose from the same list. Two
     * entities on one cell, and whichever the lookup found first is who the party met —
     * reported as *the room I believe he should have been in had a rat swarm instead*.
     *
     * The named one claims its marker first and the draws fill what is left, which is both
     * the fix and the right order in the fiction.
     */
    markerId: string;
}

/**
 * Put the boss on this floor, if this is the floor it belongs on.
 *
 * Returns null for every case that is not *the bottom of a dungeon with a boss, not yet
 * placed* — which is most calls, so the caller can ask unconditionally.
 */
export const placeBoss = (options: {
    /** The same four-field shape `goalFor` takes; see `GoalSubject`. */
    location: { id: string; kind: string };
    goal: DungeonGoal | null;
    instance: MapInstance;
    templates: Map<string, Room>;
    rng: Rng;
    /** Difficulty of the floor itself, which the boss is raised above. */
    difficulty: number;
    alreadyPlaced?: string[];
    /** Every floor of every place, so the bottom can be recognised. */
    siblings: MapInstance[];
    /**
     * Cells somebody is already standing on, to keep off.
     *
     * Empty on a stair arrival, which places the boss before anything else on the floor.
     * Not empty when the floor was filled first: the bottom of a one-floor dungeon, entered
     * rather than descended to, or a save that missed its boss. See `settleGoal`.
     */
    occupied?: Array<{ x: number; y: number }>;
}): BossPlacement | null => {
    const {
        location, goal, instance, templates, rng, difficulty, alreadyPlaced = [], siblings,
        occupied = []
    } = options;
    const taken = (at: { x: number; y: number }): boolean =>
        occupied.some(one => one.x === at.x && one.y === at.y);

    if (location.kind !== 'dungeon' || !goal?.boss) return null;
    if (!isDeepestFloor(instance, siblings)) return null;

    const key = bossKey(location.id, instance.level);
    if (alreadyPlaced.includes(key)) return null;

    /*
     * The furthest spawn point from where the party arrives.
     *
     * A boss standing on the stair is a boss you meet before you have seen the floor, which
     * wastes the floor. Furthest is a cheap way to say *at the far end of it*, and it needs
     * nothing the runtime does not already have.
     */
    /*
     * Where the party comes in.
     *
     * The fallback used to be `rooms[0].origin`, which is the **top-left corner of the
     * map** and not a place anybody stands. A boss is chosen as the spawn point furthest
     * from the arrival, so measuring from the corner put it furthest from the corner —
     * which is a different cell, and on a floor whose stairway is anywhere but the corner
     * it is the wrong one.
     *
     * It matters more since the generator started laying a way out beside the far end of
     * the bottom floor: the two were measuring from different anchors, so the exit and the
     * boss ended up 33 to 39 steps apart instead of adjacent. Asking the map for its
     * stairway is the same question the generator asked.
     */
    /*
     * The way in before the party: a boss placed on a later look is placed while the party stands
     * somewhere in the middle, and furthest from *there* was the hall by the entrance.
     */
    const arrival = wayIn(instance, templates)
        ?? instance.entities.find(entity => entity.faction === 'party')?.position
        ?? { x: 0, y: 0 };

    const markers = findPlacements(instance, templates)
        .filter(marker => marker.placement === 'spawn_point' && !taken(marker.position));

    const away = (at: { x: number; y: number }) =>
        Math.abs(at.x - arrival.x) + Math.abs(at.y - arrival.y);

    /*
     * A lair's heart first, when the floor has one.
     *
     * A lair is the floor's boss room — the generator puts it as far from the way in as it
     * can, and marks the one spot in it with room enough for something enormous. So the boss
     * stands where the room was built for it to stand, rather than at whichever spawn point
     * happened to be furthest, which on a floor with a lair could be a cupboard next door.
     */
    const heart = markers.find(marker => marker.properties?.lair === true);

    /*
     * Unless something gargantuan holds the heart, which it does whenever the roster has one
     * (`Spawning`): then the boss stands at its side — the lair's nearest other spawn point —
     * and the bottom of the dungeon is the two of them together. The creature the world named
     * is still the one the dungeon is about; the lair is what it lives in.
     */
    const besideHeart = heart && gargantuanRoster().length > 0
        ? markers
            .filter(marker => marker.id !== heart.id)
            .reduce<typeof markers[number] | null>((nearest, marker) => {
                const gap = (at: { x: number; y: number }) =>
                    Math.max(Math.abs(at.x - heart.position.x), Math.abs(at.y - heart.position.y));
                return !nearest || gap(marker.position) < gap(nearest.position) ? marker : nearest;
            }, null)
        : null;

    const marked = (heart && gargantuanRoster().length > 0 ? besideHeart : heart)
        ?? markers.reduce<typeof markers[number] | null>((furthest, marker) => {
            if (!furthest) return marker;
            return away(marker.position) > away(furthest.position) ? marker : furthest;
        }, null);

    /*
     * And somewhere to stand when the floor has no spawn point at all.
     *
     * Measured: **13 of 40 bottom floors had none**, so a third of the dungeons in the world
     * promised a named creature on the Travel card and had nothing behind the promise. The
     * player clears the place, never meets it, and the card goes on naming somebody who was
     * never generated — which is exactly how this was reported.
     *
     * The furthest walkable cell from the arrival is a weaker answer than an authored marker
     * — it knows nothing about rooms, so the boss may end up in a corridor — and it is a far
     * better answer than nothing. A promise the world cannot keep is the worst of the three.
     */
    const spot = marked ?? furthestFloor(instance, templates, arrival, taken);

    if (!spot) return null;

    /*
     * Built from the **named race** rather than drawn by threat.
     *
     * Everything else on the floor is a draw against a ceiling; this one is a specific
     * creature the world has already told the player about by name. Passing a roster of one
     * is how `createMonster` is asked for a particular thing without a second code path.
     */
    /* And never through the ceiling of what a floor may send: the world has named it, so it comes. */
    const race = monsterRoster().find(one => one.id === goal.boss?.raceId);
    const monster = race
        ? buildMonster(rng, difficulty + BOSS_LEVELS, race)
        : createMonster(rng, difficulty + BOSS_LEVELS);
    monster.dungeonBoss = true;

    monster.name = `${goal.boss.name}, ${goal.boss.epithet}`;
    monster.maxHealth = Math.max(1, Math.round(monster.maxHealth * BOSS_HEALTH));
    monster.currentHealth = monster.maxHealth;

    return {
        key,
        monster,
        markerId: spot.id,
        entity: {
            id: `entity_${monster.id}`,
            characterId: monster.id,
            position: spot.position,
            roomInstanceId: spot.roomInstanceId,
            faction: 'hostile'
        }
    };
};
