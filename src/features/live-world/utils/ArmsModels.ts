/**
 * Which model of the engine a weapon or a shield has: one of its own, by its name (`Arms/Katana`, `Arms/KiteShield`).
 *
 * The engine knows fourteen ways to use a weapon (`Looks.weaponWord`), and it used to have one shape for each: a katana
 * and a longsword were the same sword, and every shield was the same round one in another color.
 */

import { Item } from '../../items/types/Item';

/** Two names for the same thing, where the files of some computers cannot tell them apart. */
const SAME: Record<string, string> = { DragonBoneCrossbow: 'DragonboneCrossbow' };

/** "Dragon-slaying Spear" is DragonSlayingSpear, "Druid's Staff" is DruidsStaff. */
export const modelNamed = (name: string): string => {
    const model = name.replace(/['’]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1)).join('');
    return SAME[model] ?? model;
};

/** Things of which there are two, one in each hand, while the other hand is free. */
const PAIRS = /^(Twin|Dual|Paired|Double Scimitars)|Claws$|Knuckles|Gauntlets|^Katars$|^Sai$|^Kama$|^Tonfa$/i;
export const isPair = (item: Item | undefined): boolean => item?.category === 'Weapon' && PAIRS.test(item.name);

export const modelOf = (item: Item | undefined): string | undefined => (item ? modelNamed(item.name) : undefined);
