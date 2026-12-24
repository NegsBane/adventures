/**
 * Using a magical item.
 *
 * The ask, exactly:
 *
 * > *a healing potion would cast a heal spell. Some items would be consumed on use, potions and
 * > scrolls. Other items are permanent, like a ring of giant strength gives +5 strength on a
 * > character equipping it, or a staff of healing that has a number of charges and must be
 * > recharged.*
 *
 * So this file is **a wrapper around `castSpell` and nothing else**. A potion of healing and a
 * cleric casting Mending Touch produce identical results from identical code; the only difference
 * is what was spent to get there — a charge, a bottle, or focus.
 *
 * That is the property the whole plan was ordered around, and it is why items are step six
 * rather than step two. If a potion had needed its own healing code, the facet model would have
 * failed and this would be the place it showed.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { castSpell, CastResult, CastTarget } from './Casting';
import { spellById } from '../data/Spellbook';
import { spellOfItem } from './Power';
import { chargesOf, spendCharge, consumeOne } from './Gear';

/**
 * Why an item cannot be used, in the words to show the player.
 *
 * Separate from using it because the *button* needs the answer first. A greyed control with no
 * explanation reads as broken, which is how "there is no way to leave the dungeon" was reported.
 */
export const refusalForItem = (
    user: Character,
    item: Item
): string | null => {
    const magic = item.magic;
    if (!magic) return `${item.name} is not magical.`;
    if (magic.use === 'passive') return `${item.name} works by being worn.`;
    if (!magic.spellId) return `${item.name} has nothing bound to it.`;

    const spell = spellById(magic.spellId);
    if (!spell) return `Whatever was in ${item.name} is no longer in the book.`;

    if (magic.use === 'charges' && chargesOf(user, item) <= 0) {
        return `${item.name} is spent. A night's rest puts a charge back.`;
    }

    return null;
};

/** Whether an item is one the Use button should offer at all. */
export const isUsable = (item: Item): boolean =>
    item.magic !== undefined && item.magic.use !== 'passive';

export interface UseResult extends CastResult {
    /** True when the item was destroyed by being used. */
    consumed: boolean;
    /** Charges left afterwards, for a charged item. */
    chargesLeft?: number;
}

/**
 * Use it.
 *
 * **Mutates** the user (its charges or its pack) and the targets (their health and conditions),
 * leaving persistence to the caller — the arrangement every other thing on the combat path uses.
 *
 * Nothing is spent when the cast is refused. A potion that vanished because the cast could not
 * happen would be the worst possible version of this feature.
 */
export const applyItem = ({
    user,
    item,
    targets,
    items,
    rollFn,
    checkRollFn
}: {
    user: Character;
    item: Item;
    targets: CastTarget[];
    items: Item[];
    rollFn?: () => number;
    checkRollFn?: () => number;
}): UseResult => {
    const refusal = refusalForItem(user, item);
    if (refusal) {
        return {
            ok: false, refusal, focusSpent: 0, outcomes: [], entries: [], consumed: false
        };
    }

    const spell = spellOfItem(item)!;

    /*
     * Cast at **no focus cost**, whatever the spell normally costs.
     *
     * The item is the cost. A scroll of Fireball that also wanted five focus would be worth
     * less than the spell it contains, and the point of a scroll is that somebody who cannot
     * cast Fireball can use one. Passing a zero-cost copy of the spell is cleaner than teaching
     * `castSpell` about items, which would put item rules inside the resolver.
     */
    const result = castSpell({
        caster: user,
        spell: { ...spell, focus: 0 },
        targets,
        items,
        rollFn,
        checkRollFn
    });

    if (!result.ok) return { ...result, consumed: false };

    if (item.magic!.use === 'consumed') {
        consumeOne(user, item);
        return {
            ...result,
            consumed: true,
            entries: [`${user.name} uses ${item.name}.`, ...result.entries.slice(1)]
        };
    }

    spendCharge(user, item);
    const left = chargesOf(user, item);

    return {
        ...result,
        consumed: false,
        chargesLeft: left,
        entries: [
            `${user.name} uses ${item.name} (${left} left).`,
            ...result.entries.slice(1)
        ]
    };
};
