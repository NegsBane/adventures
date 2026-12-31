/**
 * A base's store, standing in as one more pack for the Crafting tab.
 *
 * The plan asks that the Crafting tab draw from base storage while the party is at the base.
 * Every recipe there already draws from the whole party's packs, holder by holder, and hands
 * back whoever it changed (`crafting/utils/Workshop.ts`, `Kitchen.ts`). So the store joins the
 * party as one more holder — a stand-in whose pack is what the base holds — and when the
 * Crafting tab hands it back, what is left in that pack is written back to the base. Nothing in
 * the Crafting tab had to learn what a base is.
 *
 * The stand-in is never a party member: it is passed only to the Crafting tab, it never rolls
 * (the crafter does), and it never holds equipment.
 */

import { Character } from '../../character-builder/types/Character';
import { Base } from '../types/Base';
import { goodsOf } from './Goods';
import { ToolRole, Workplaces } from '../../crafting/data/Smithy';
import { StationId } from '../data/TileRecipes';
import { builtOf } from './Animals';

/**
 * What a station of the base is for whoever crafts there. The stations were for building alone, so a
 * party with a forge two steps away hammered its breastplates on a crude stone anvil until it broke.
 */
const WORK_AT: Array<[recipe: StationId, name: string, roles: ToolRole[]]> = [
    ['forge', 'Forge', ['hearth', 'anvil', 'hammer', 'tongs', 'mallet']],
    ['workbench', 'Workbench', ['carpentry', 'chisel', 'mallet', 'saw', 'awl', 'leatherwork']],
    ['sawmill', 'Sawmill', ['saw']],
    ['kiln', 'Kiln', ['hearth', 'boiling']],
    ['loom', 'Loom', ['sewing']],
    ['alchemy_table', 'Alchemy table', ['alchemy', 'mortar', 'boiling']]
];

/** The tools that the base's own stations stand in for, each by the first station that does. */
export const stationsOf = (base: Base): Partial<Record<ToolRole, string>> => {
    const has: Partial<Record<ToolRole, string>> = {};
    WORK_AT.filter(([recipe]) => builtOf(base, recipe).length > 0)
        .forEach(([, name, roles]) => roles.forEach(role => { has[role] ??= name; }));
    return has;
};

/** The id the stand-in carries, so its change can be told from a member's. */
export const STORE_HOLDER_ID = 'base_store';

export const isStoreHolder = (character: Character): boolean => character.id === STORE_HOLDER_ID;

/** The base's store, as a holder with a pack. `template` is any member, for the shape. */
export const storeHolder = (base: Base, template: Character): Character & Workplaces => ({
    ...template,
    stations: stationsOf(base),
    id: STORE_HOLDER_ID,
    name: `${base.name}'s store`,
    inventory: {
        capacity: 0,
        items: Object.entries(goodsOf(base).items)
            .filter(([, quantity]) => quantity > 0)
            .map(([itemId, quantity]) => ({ itemId, quantity }))
    },
    equipment: {}
});

/** The base with its stored items set to what the stand-in's pack holds now. Loads are kept. */
export const withStoreFrom = (base: Base, holder: Character): Base => ({
    ...base,
    goods: {
        ...goodsOf(base),
        items: Object.fromEntries(holder.inventory.items
            .filter(entry => entry.quantity > 0)
            .map(entry => [entry.itemId, entry.quantity]))
    }
});
