/**
 * Which monster races the world is currently drawing from.
 *
 * The one piece of mutable module state in the character-builder feature, and it is worth
 * explaining rather than apologising for.
 *
 * ## Why it cannot be a parameter
 *
 * Every other authored asset is passed in explicitly — a dungeon takes an `ElementLibrary`, a
 * town takes its traits. That works because those have one entry point each. The monster
 * roster does not: it is read by `pickByThreat`, by `spawnHostiles`, by `CharacterStorage`
 * when it decides whether a saved character is a monster, and by the race-modifier migration.
 * Those are **pure, synchronous functions called from deep inside generation**, where there is
 * no opportunity to await a database and no caller in a position to supply one.
 *
 * Threading a roster through all of them would put an argument on twenty functions to serve
 * one fact that is constant for the lifetime of the page. So there is one seam instead, set
 * once at startup after storage has been read.
 *
 * ## It does not threaten determinism
 *
 * ADR-005 requires that a seed produce the same world every time. It still does: the roster is
 * fixed before the first map is generated and does not change while the app is running.
 *
 * What *does* change a world is a player **editing** a race — and that is the feature, not a
 * bug in it. It is the same class of change as adding a room design, and the game already
 * repairs saves against a changed generator on load (`refreshConnections`, `freeStranded`).
 *
 * ## The order is canonical, and that matters more than it looks
 *
 * A draw is `rng.pick(pool)` — an index into a list. Two runs that hold the same races in a
 * different order pick different monsters from the same seed. So `setRoster` sorts by id,
 * which is stable across a code list, a storage read and a player's edits alike. Sorting for
 * *display* is a different question, answered where the list is shown.
 */

import { Race } from '../types/Character';
import { MONSTER_RACES } from './MonsterRaces';

const byId = (races: Race[]): Race[] => [...races].sort((a, b) => a.id.localeCompare(b.id));

/** A faction's soldier: met only as its forces (`Race.faction`). */
const isSoldier = (race: Race): boolean => race.faction !== undefined;

let roster: Race[] = byId(MONSTER_RACES);
let drawable: Race[] = roster.filter(race => !isSoldier(race));

/**
 * Replace the roster. Called once, at startup, with whatever storage holds.
 *
 * An empty list is ignored rather than honoured. A storage read that comes back with nothing
 * is far likelier to be a failure than a player who deleted every race there is, and a world with
 * no monsters in it is a worse answer to that than the shipped list.
 */
export const setRoster = (races: Race[]): void => {
    if (races.length === 0) return;
    roster = byId(races);
    drawable = roster.filter(race => !isSoldier(race));
};

/**
 * Every monster race the world may draw from, in canonical order.
 *
 * Not a faction's soldiers: they come only as its forces, raiding a base (`factionSoldiers`), so
 * nothing that draws from this list (the road, a dungeon, a summoning, a bounty) ever meets one.
 * Leaving them out changes no draw made before they existed: the list is what it was.
 */
export const monsterRoster = (): Race[] => drawable;

/** Every monster race there is, soldiers too, in canonical order: for finding one by id. */
export const allMonsterRaces = (): Race[] => roster;

/** One faction's soldiers, in canonical order (`Race.faction`). */
export const factionSoldiers = (faction: NonNullable<Race['faction']>): Race[] =>
    roster.filter(race => race.faction === faction);

/** Whether an id names a monster race, as opposed to a player one. */
export const isMonsterRace = (id: string): boolean => roster.some(race => race.id === id);

/** A race by id, or undefined. */
export const rosterRace = (id: string): Race | undefined =>
    roster.find(race => race.id === id);

/**
 * Whether a race is of the Gargantuan size: four cells big, and met only in a lair.
 *
 * Nothing that draws a monster at random may draw one of these — a wandering colossus on the road
 * is a creature that cannot fit the map it was sent to. `world/utils/Threat.racesUpTo` (and so
 * every draw by threat), the wilderness tables and summoning all leave them out; the one way in
 * is a lair's heart (`game-map/utils/Spawning`), which asks for them by name.
 */
export const isGargantuan = (race: Pick<Race, 'size'> | undefined): boolean => race?.size === 'gargantuan';

/** The gargantuan races, in canonical order: what a lair's heart is drawn from. */
export const gargantuanRoster = (): Race[] => roster.filter(isGargantuan);
