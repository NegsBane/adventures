/**
 * The monster races the game ships with, as **a seed rather than a source of truth**.
 *
 * The same arrangement `BuiltInElements` uses for floor plans, and for the same reason. Ninety
 * races are authored in `MonsterRaces.ts` because that is a sane way to write ninety records by
 * hand; a record in a source file is not something a player can tweak, and "add a monster
 * without changing code" is impossible while the monsters are code.
 *
 * So on first run they are written into storage, and from then on the roster the game draws
 * from is whatever is in storage. What you edit in the Character Builder is exactly what the
 * next dungeon fields against you.
 *
 * ## Re-seeding is additive, never destructive
 *
 * `missingBuiltInRaces` returns only what storage does not already have, matched by id. A race
 * a player has edited keeps its id, so it counts as present and is left exactly as they left
 * it. That is what makes it safe to run on every startup — which it must be, because a race
 * added to the shipped list in a later version has to reach an existing save somehow.
 *
 * It also means a **deleted** shipped race comes back. That is the deliberate trade: the
 * alternative is a tombstone list, and the cost of accidentally restoring a goblin is very
 * much lower than the cost of a save that can never see a race added next month.
 *
 * ## Why the code list stays
 *
 * It is the seed, and it is also the fallback. `pickByThreat` and `spawnHostiles` are pure,
 * synchronous functions called from deep inside map generation, where there is no opportunity
 * to await a database. They take a roster and default to this one — exactly as the dungeon
 * generator takes an `ElementLibrary` and defaults to `BUILT_IN_DUNGEON_LIBRARY`.
 */

import { Race } from '../types/Character';
import { MONSTER_RACES } from './MonsterRaces';

export const BUILT_IN_RACES: Race[] = MONSTER_RACES;

export const BUILT_IN_RACE_IDS = new Set(BUILT_IN_RACES.map(race => race.id));

/**
 * Which shipped races storage is missing.
 *
 * Matched on id alone, for the reason in the header: an edited race has the same id and must
 * not be overwritten by the version it was edited from.
 */
export const missingBuiltInRaces = (existing: Race[]): Race[] => {
    const have = new Set(existing.map(race => race.id));
    return BUILT_IN_RACES.filter(race => !have.has(race.id));
};

/** The shipped version of a race, for "put it back the way it was". */
export const shippedRace = (id: string): Race | undefined =>
    BUILT_IN_RACES.find(race => race.id === id);
