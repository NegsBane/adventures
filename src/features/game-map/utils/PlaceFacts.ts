/** What a place is, in the few words that fit on a card: on the Travel list (`FastTravelPanel`) and on the world map (`WorldMapDialog`). */

import { Position } from '../../room-editor/types/Room';
import { WorldLocation } from '../../world/types/World';
import { floorLevel, monsterLevelAt } from '../../world/utils/MonsterLevels';
import { describeThreat, tierForDifficulty } from '../../world/utils/Threat';
import { difficultyAtDepth, dungeonScaleFor } from '../data/DungeonGeneration';
import { tierFor } from '../data/TownSizes';

/**
 * What a settlement is, in the two words the player cares about.
 *
 * `population` is the number a town's name, extent and contents are all derived from, so
 * saying it here is saying what the place *is* before the party spends four days walking to
 * it — a hamlet and a small city are the same entry in this list otherwise.
 *
 * Absent for dungeons, and for settlements in worlds saved before populations were drawn;
 * both get nothing rather than a guess, because the number would have to be invented and an
 * invented one would disagree with the town on arrival.
 */
/**
 * The separator between the facts on a card.
 *
 * A **non-breaking space before the dot** and an ordinary one after it. That is the
 * whole trick, and it is what stops a narrow column producing
 *
 * >     Major dungeon
 * >     · 9 floors ·
 * >     Deadly
 *
 * — a line may still break between facts, which it must in a sidebar, but the dot can
 * never start one. Reported as *the values are not formatted well*, and in a wide column
 * it is invisible, which is why it survived this long.
 */
export const DOT = '\u00a0· ';

const sizeOf = (location: WorldLocation): string | null => {
    if (location.kind !== 'city' || location.population === undefined) return null;

    const people = location.population === 1 ? '1 person'
        : `${location.population.toLocaleString()} people`;

    return `${tierFor(location.population).name}${DOT}${people}`;
};

/**
 * How big a ruin is, and how bad it gets.
 *
 * The same promise the town line makes: say what the place *is* before the party spends
 * eleven days walking to it. A ruin showed only the journey, so the only way to tell a
 * one-floor barrow from a four-floor deep was to go.
 *
 * **The threat quoted is the deepest floor, not the door.** A dungeon gets worse as it goes
 * down (`difficultyAtDepth`), and the number worth knowing before setting out is the one at
 * the bottom — quoting the entrance would be true and misleading, which is worse than saying
 * nothing.
 *
 * **Read from the seed, not from the floors.** `dungeonScaleFor` repeats the generator’s three
 * draws and stops, so a ruin eleven days away can be described without generating a cell of
 * it. Quoting the *drawn* depth rather than the number of floors built today is deliberate:
 * the place is that deep, and Step 6 of the dungeon plan is what makes the rest of it
 * walkable.
 */
const scaleOf = (location: WorldLocation, start?: Position): string | null => {
    if (location.kind !== 'dungeon') return null;

    const scale = dungeonScaleFor(location);
    const land = start && monsterLevelAt(location.position, start);
    const [first, last] = land ? [floorLevel(land, 1), floorLevel(land, scale.drawnDepth)] : [0, 0];
    const deepest = tierForDifficulty(land ? last : difficultyAtDepth(location.difficulty, scale.drawnDepth));
    const levels = land ? `${DOT}monsters of level ${first === last ? first : `${first} to ${last}`}` : '';

    /* The number and its unit never split: "9 floors" is one fact. */
    const floors = `${scale.drawnDepth}\u00a0${scale.drawnDepth === 1 ? 'floor' : 'floors'}`;
    return `${scale.tier}${DOT}${floors}${DOT}${describeThreat(deepest)}${levels}`;
};

/** Whichever of the two applies. A location is one or the other. */
export const detailOf = (location: WorldLocation, start?: Position): string | null =>
    sizeOf(location) ?? scaleOf(location, start);

/**
 * Where on the overworld the place actually is.
 *
 * "Six days away" says how far without saying **which way**, so a party wanting to swing
 * past two ruins on one trip had to leave the panel, find each on the map by eye, and come
 * back. The world is unbounded (ADR-010) and a coordinate is the only fixed reference in
 * it — every other description of a location is relative to wherever the party is standing.
 *
 * Written `(x, y)` to match the overworld's own tile tooltip, which is where a player reads
 * a coordinate everywhere else.
 */
export const whereOf = (location: WorldLocation): string =>
    `(${location.position.x}, ${location.position.y})`;
