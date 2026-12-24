/**
 * Learning a spell.
 *
 * The charter's **deterministic acquisition** line applies here more sharply than anywhere
 * else: a spell is the most durable thing a character can gain, and the one a player will
 * reload a save to get. So there is no roll. A scroll is scribed, the spell is known, and the
 * scroll is gone — you know what you are spending and what you get before you spend it.
 *
 * ## Why scribing rather than "casting it enough times"
 *
 * Use-based learning is already what skills do, and doing it twice would mean a character who
 * cast Flame Dart four hundred times slowly acquiring Fireball for no reason anyone could state.
 * A scroll is a thing you find, carry, choose to spend, and could have sold instead — which is
 * a decision, where a counter ticking up is not.
 *
 * ## It does not make a caster of everybody
 *
 * Knowing a spell and being able to land it are different. Casting rolls against the caster's
 * `arcana`, `religion` or `alchemy`, so a fighter who scribes Fireball can cast Fireball and
 * will be bad at it — which is the charter's *creative builds are viable* line honoured
 * honestly, rather than by a class check that says no.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { Spell } from '../types/Spell';
import { spellById, spellsFor } from '../data/Spellbook';
import { consumeOne } from './Gear';

/** Whether this item is a scroll — something whose spell can be copied out rather than used. */
export const isScribable = (item: Item): boolean =>
    item.magic?.use === 'consumed'
    && item.magic.spellId !== undefined
    && /scroll|grimoire|tome|codex/i.test(item.name);

/**
 * Why this character cannot scribe this scroll, in the words to show them.
 *
 * A sentence rather than a boolean, for the reason every refusal in this feature is: a greyed
 * control with no explanation reads as broken.
 */
export const refusalToScribe = (who: Character, item: Item): string | null => {
    if (!isScribable(item)) return `${item.name} is not something you can copy out.`;

    const spell = spellById(item.magic!.spellId!);
    if (!spell) return `Whatever was written in ${item.name} is no longer in the book.`;

    if (spellsFor(who).some(known => known.id === spell.id)) {
        return `${who.name} already knows ${spell.name}.`;
    }

    return null;
};

export interface ScribeResult {
    ok: boolean;
    /** Why not, when it did not happen. */
    refusal?: string;
    /** What they learned. */
    learned?: string;
    entry: string;
}

/**
 * Write a spell into a character's memory.
 *
 * **Mutates**, and leaves persistence to the caller.
 *
 * The write is to `knownSpells`, which turns an absent field into a present one — and that
 * is the moment a character stops inheriting their class list and starts carrying their own.
 * So the class list is copied in first, or a wizard who learned one spell any way at all
 * would forget the three they started with.
 *
 * Pulled out of `scribe` when lessons arrived (`Teaching.ts`). Two roads to knowing a
 * spell, one place it is written down: the alternative was two copies of the paragraph above
 * and a bug waiting for whichever one somebody forgot to fix.
 */
export const remember = (who: Character, spell: Spell): void => {
    who.knownSpells = [...spellsFor(who).map(known => known.id), spell.id];
};

/**
 * Copy a scroll into a character's memory, destroying the scroll.
 *
 * **Mutates**, like the rest of this feature, and leaves persistence to the caller.
 *
 * The write is to `knownSpells`, which turns an absent field into a present one — and that is
 * the moment a character stops inheriting their class list and starts carrying their own. So
 * the class list is copied in first, or a wizard who scribed one scroll would forget the three
 * spells they started with.
 */
export const scribe = (who: Character, item: Item): ScribeResult => {
    const refusal = refusalToScribe(who, item);
    if (refusal) return { ok: false, refusal, entry: refusal };

    const spell = spellById(item.magic!.spellId!)!;

    remember(who, spell);

    consumeOne(who, item);

    return {
        ok: true,
        learned: spell.id,
        entry: `${who.name} copies out ${spell.name}. The scroll is used up.`
    };
};
