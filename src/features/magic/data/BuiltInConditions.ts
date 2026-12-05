/**
 * The conditions that ship with the game — burning, poisoned, entangled and the rest.
 *
 * ## One source: `public/assets/conditions.json`
 *
 * Imported from the asset file the editor writes in place, rather than kept as a TypeScript
 * table the file was generated from. The notes that used to sit beside each condition are in
 * `docs/Catalogue-Notes.md`.
 */

import { ConditionDefinition } from '../types/Condition';
import conditions from '../../../../public/assets/conditions.json';

export const BUILT_IN_CONDITIONS: ConditionDefinition[] = conditions as ConditionDefinition[];

export const BUILT_IN_CONDITION_IDS = new Set(BUILT_IN_CONDITIONS.map(one => one.id));

/** Which shipped conditions a list is missing. Matched on id, so an edit is never undone. */
export const missingBuiltInConditions = (
    existing: ConditionDefinition[]
): ConditionDefinition[] => {
    const have = new Set(existing.map(one => one.id));
    return BUILT_IN_CONDITIONS.filter(one => !have.has(one.id));
};

/** The condition as the file held it when this module loaded — *as last saved*. */
export const shippedCondition = (id: string): ConditionDefinition | undefined =>
    BUILT_IN_CONDITIONS.find(one => one.id === id);
