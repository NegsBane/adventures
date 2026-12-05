/**
 * The item catalogue, as the code sees it.
 *
 * ## One source: `public/assets/items.json`
 *
 * The catalogue used to exist three times — five TypeScript tables here, the game's asset file
 * generated from them by `npm run assets`, and the editor's own working copy synced back over
 * the asset file by `npm run sync`. A build regenerated the asset from the tables, so anything
 * the editor had written was one build from being lost.
 *
 * Now the asset file **is** the catalogue. The editor reads and writes it in place, the game
 * fetches it at runtime, and this module imports the same file for everything that needs the
 * list without a fetch — tests, the fallback when a fetch fails, and the editor's lookups.
 *
 * ## The groups
 *
 * Views, by what an item is — not by which file it was once written in. That moved a handful:
 * two shields that were filed under weapons, a sling and two pieces of armour filed under
 * gear, and a ration filed under gear, all now sit where their category says.
 *
 * Ammunition is its own group even though every piece of it is a weapon by category: it is
 * the one kind of thing that is **worn** in a slot rather than wielded. See
 * `items/utils/Ammunition.ts`.
 */

import { Item } from '../types/Item';
import catalogue from '../../../../public/assets/items.json';

/** Every piece of gear the game ships with, in the file's order. */
export const ALL_ITEMS: Item[] = catalogue as Item[];

export const AMMUNITION: Item[] = ALL_ITEMS.filter(item => item.slot === 'ammunition');

export const WEAPONS: Item[] = ALL_ITEMS.filter(item =>
    item.category === 'Weapon' && item.slot !== 'ammunition');

export const ARMOUR: Item[] = ALL_ITEMS.filter(item => item.category === 'Armor');

export const PROVISIONS: Item[] = ALL_ITEMS.filter(item => item.category === 'Food');

/** Everything else a party carries: rope, lanterns, tools, potions, wands, rings. */
export const GEAR: Item[] = ALL_ITEMS.filter(item =>
    !AMMUNITION.includes(item) && !WEAPONS.includes(item)
    && !ARMOUR.includes(item) && !PROVISIONS.includes(item));
