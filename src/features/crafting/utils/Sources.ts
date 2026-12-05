/**
 * Where an ingredient comes from: a recipe on one of the benches, a node on the overland map,
 * or both.
 *
 * Asked for: the recipe area should mark what has to be **gathered**, and offer a way to the
 * recipe for what has to be **crafted**. Both are read off the same tables the benches and the
 * map already use — `Recipes.ts`, `smithyFor`, and `NODE_KINDS` — by item name, the hook every
 * one of those is written against. Something that is neither is bought or found.
 */

import { Item } from '../../items/types/Item';
import { NODE_KINDS } from '../../gathering/data/Nodes';
import { RECIPES } from '../data/Recipes';
import { Discipline, smithyFor } from '../data/Smithy';

/** A bench on the Crafting tab: the kitchen, or one of the smithy's lists. */
export type Craft = 'food' | Discipline;

/** A recipe, by the bench it is on and the name of what it makes. */
export interface RecipeRef {
    craft: Craft;
    name: string;
}

/**
 * Which bench makes each thing, by the thing's name. The kitchen first: a name both made is
 * cooked rather than forged — though none is, today.
 */
export const benchesFor = (items: Item[]): Map<string, Craft> => {
    const benches = new Map<string, Craft>();
    smithyFor(items).forEach(one => benches.set(one.name, one.discipline));
    RECIPES.forEach(one => benches.set(one.name, 'food'));
    return benches;
};

/** The kinds of node that yield each thing, by its name, in the order the nodes are listed. */
const GATHERED = new Map<string, string[]>();
NODE_KINDS.forEach(kind => kind.yields.forEach(({ item }) =>
    GATHERED.set(item, [...(GATHERED.get(item) ?? []), kind.name])));

/** The nodes it is harvested from, by name. Empty when it is not gathered anywhere. */
export const gatheredFrom = (name: string): string[] => GATHERED.get(name) ?? [];
