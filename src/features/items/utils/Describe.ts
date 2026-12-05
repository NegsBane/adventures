/**
 * An item, in words.
 *
 * The twin of `magic/utils/Describe.ts`, and written for the same reason it was: there was no
 * single place that said what an item *is*, so every screen showing one picked two or three
 * fields and left the rest invisible. A player comparing two breastplates could see the weight
 * on one screen and the armour value on none.
 *
 * Built from the record rather than written per item, so an item authored in the Items screen
 * describes itself the moment it is saved — and cannot describe itself wrongly, because there
 * is nothing to keep in step.
 */

import { Item, formatPrice } from '../types/Item';
import { TIER_NAMES } from './Tiers';

/** The short line: what it is and what it weighs. */
export const summariseItem = (item: Item): string => {
    const parts: string[] = [item.category];
    /* The tier, where it is not the ordinary one — see `Tiers.ts`. */
    if (item.tier && item.tier !== 'common') parts.push(TIER_NAMES[item.tier]);

    if (item.damage) parts.push(`${item.damage} damage`);
    if (item.damageBonus) parts.push(`+${item.damageBonus} bound`);
    if (item.armorValue) parts.push(`${item.armorValue} armour`);

    parts.push(`${item.weight} lb`);
    if (item.price) parts.push(formatPrice(item.price));

    return parts.join(' · ');
};

/**
 * Everything worth knowing, as sentences.
 *
 * `describeMagic` is passed in rather than imported, because the magic feature reads the item
 * catalogue and an item module that read back would be a cycle — the same trap `TownVoices` and
 * `TownNpcs` fell into, where whichever module the bundler evaluated second saw the other half
 * as `undefined` and threw at import time.
 */
export const describeItem = (
    item: Item,
    describeMagic?: (item: Item) => string | null
): string => {
    /*
     * The summary is a run of facts with no full stop, and the sentences after it start with a
     * capital, so joined bare it read *6 lb On the belt…*. A full stop makes it the first of them.
     */
    const lines: string[] = [`${summariseItem(item)}.`];

    if (item.damage) {
        lines.push(`Swung, it rolls ${item.damage}`
            + (item.damageBonus ? ` and ${item.damageBonus} more from what is bound into it` : '')
            + '.');
    }

    if (item.armorValue) {
        lines.push(
            `Worn, it adds ${item.armorValue} to how hard you are to hit — and takes `
            + `${item.armorValue} off what gets through. It buys nothing against a blast you `
            + 'were meant to dodge.'
        );
    }

    const magic = describeMagic?.(item);
    if (magic) lines.push(magic);

    return lines.join(' ');
};
