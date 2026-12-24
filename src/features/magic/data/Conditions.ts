/**
 * Which conditions the game is currently drawing from.
 *
 * The third seam of this shape, after `Roster.ts` and `Spellbook.ts`, and for the reason those
 * set out: the readers are pure synchronous functions deep inside resolution — a tick at the
 * start of a turn, a movement budget, a skill check — where nothing is in a position to await
 * a database.
 */

import { ConditionDefinition } from '../types/Condition';
import { BUILT_IN_CONDITIONS } from './BuiltInConditions';

const byId = (all: ConditionDefinition[]): ConditionDefinition[] =>
    [...all].sort((a, b) => a.id.localeCompare(b.id));

let catalogue: ConditionDefinition[] = byId(BUILT_IN_CONDITIONS);

/**
 * Replace the catalogue. Called once at startup with whatever storage holds.
 *
 * An empty list is ignored: a read that comes back with nothing is far likelier to be a
 * failure than a player who deleted every condition, and a game where nothing burns is a worse
 * answer to that than the shipped list.
 */
export const setConditions = (all: ConditionDefinition[]): void => {
    if (all.length === 0) return;
    catalogue = byId(all);
};

/** Every condition the game knows, in canonical order. */
export const conditionCatalogue = (): ConditionDefinition[] => catalogue;

/** A condition by id, or undefined — a spell may name one a player has deleted. */
export const conditionById = (id: string): ConditionDefinition | undefined =>
    catalogue.find(one => one.id === id);
