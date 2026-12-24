/**
 * Learning a spell by levelling, rather than by finding one.
 *
 * Scribing a scroll was the *only* way a character ever gained a spell after creation, which
 * made a caster's repertoire entirely a function of what the dungeon happened to drop. A
 * wizard who found no scrolls cast their three starting spells for twenty levels.
 *
 * ## An offer, not a grant
 *
 * The plan asked for "a spell or two at level-up per class" and the obvious reading — hand
 * them one — is the weaker one. A spell that arrives unbidden is a number going up; a spell
 * *chosen* from three is the 90/10 decisions-to-watching line the charter asks for, and it is
 * the same shape as the attribute point that already waits at a level.
 *
 * So `awardExperience` records an offer and nothing else. The choice is made on whichever
 * sheet the player happens to have open, and until it is made the offer simply waits.
 *
 * ## Under `awardExperience`, deliberately
 *
 * There are two doors to a level now — the Character Builder and the member sheet on the map —
 * and a grant that lived in either screen would be a grant the other one did not make. This
 * sits under the one function both of them call.
 *
 * ## It deepens what you already do
 *
 * Candidates come from the disciplines the character **already casts in**. A fighter who has
 * never cast anything is offered nothing, because a level is not the moment to become a
 * different character — the charter's no-class-silos rule is about what you may *choose*, and
 * choosing to learn magic is what the guild and a scroll are for.
 */

import { Character } from '../../character-builder/types/Character';
import { Spell } from '../types/Spell';
import { spellbook, spellsFor, spellById } from '../data/Spellbook';
import { maxFocusOf } from './Casting';
import { refusalToRaise, raiseSpell, powerOf } from './Power';
import { createRng, deriveSeed } from '../../../shared/utils/Rng';

/** How many are put in front of the player. */
export const OFFER_SIZE = 3;

export interface SpellOffer {
    /** The level that earned it, so a stale offer is recognisable. */
    level: number;
    spellIds: string[];
}

/**
 * What this character could plausibly learn next.
 *
 * Two filters and no more. **Their own disciplines**, so a priest is offered prayers rather
 * than alchemy; and **within their reach**, so nobody is shown a spell they could not cast if
 * they took it — an offer you cannot use is a choice that is not one.
 */
export const candidatesFor = (character: Character): Spell[] => {
    const known = spellsFor(character);
    if (known.length === 0) return [];

    const disciplines = new Set(known.map(spell => spell.skillId));
    const have = new Set(known.map(spell => spell.id));
    const reach = maxFocusOf(character);

    return spellbook().filter(spell =>
        !have.has(spell.id)
        && disciplines.has(spell.skillId)
        && spell.focus <= reach);
};

/**
 * Three of them, the same three every time.
 *
 * Seeded from the character and the level, so reloading the save does not re-roll the offer.
 * That is the charter's deterministic-acquisition rule, and here it is also what stops the
 * decision from being *quit and try again* instead of *pick one*.
 */
export const offerFor = (character: Character, level: number): SpellOffer | undefined => {
    const candidates = candidatesFor(character);
    /*
     * Nothing new to learn is still a choice when something known can be raised — the offer
     * stands with no new spells in it, and the sheet offers the raises beside it.
     */
    if (candidates.length === 0) {
        return raisableFor(character).length > 0 ? { level, spellIds: [] } : undefined;
    }

    const rng = createRng(deriveSeed(level, `spell-offer:${character.id}:${level}`));

    /* Shuffle a copy rather than picking with replacement — the same spell twice is not a choice. */
    const pool = [...candidates];
    const picked: Spell[] = [];

    while (picked.length < Math.min(OFFER_SIZE, candidates.length)) {
        const index = Math.floor(rng.next() * pool.length);
        picked.push(...pool.splice(index, 1));
    }

    return { level, spellIds: picked.map(spell => spell.id) };
};

/**
 * The spells this character knows that can still be raised — the other half of a level's
 * choice. *"When a character levels up they may choose a new spell or increase the power
 * level of an existing spell."* See `magic/utils/Power.ts`.
 */
export const raisableFor = (character: Character): Spell[] =>
    spellsFor(character).filter(spell => refusalToRaise(character, spell) === null);

/** Whether a spell is waiting to be chosen — a new one, or one to raise. */
export const hasOffer = (character: Character): boolean =>
    character.spellOffer !== undefined
    && (character.spellOffer.spellIds.length > 0 || raisableFor(character).length > 0);

/**
 * Take the level's choice as a raise rather than a new spell.
 *
 * Mutates, as `learnOffered` does, because both are called on the character the sheet is
 * about to save — and it spends the same offer, so a level buys one or the other, not both.
 */
export const raiseOffered = (character: Character, spellId: string): LearnResult => {
    if (!character.spellOffer) return { ok: false, entry: 'There is no choice waiting.' };

    const spell = spellsFor(character).find(known => known.id === spellId);
    if (!spell) return { ok: false, entry: 'That is not a spell they know.' };

    const refusal = refusalToRaise(character, spell);
    if (refusal) return { ok: false, entry: refusal };

    character.spellPower = raiseSpell(character, spellId).spellPower;
    delete character.spellOffer;

    return {
        ok: true,
        entry: `${character.name} raises ${spell.name} to power ${powerOf(character, spellId)}.`
    };
};

export interface LearnResult {
    ok: boolean;
    entry: string;
}

/**
 * Take one of them. **Mutates**, like everything else on this path.
 *
 * Reads the existing list through `spellsFor`, for the reason `scribe` does: `knownSpells`
 * absent means *whatever your class starts with*, so writing a bare array would silently erase
 * a starting repertoire the first time anybody levelled.
 */
export const learnOffered = (character: Character, spellId: string): LearnResult => {
    const offer = character.spellOffer;
    if (!offer || !offer.spellIds.includes(spellId)) {
        return { ok: false, entry: 'That is not one of the choices.' };
    }

    const spell = spellById(spellId);
    if (!spell) {
        /* The catalogue is editable: a player may have deleted the spell since it was offered. */
        delete character.spellOffer;
        return { ok: false, entry: 'That spell is no longer in the book.' };
    }

    character.knownSpells = [...spellsFor(character).map(known => known.id), spell.id];
    delete character.spellOffer;

    return { ok: true, entry: `${character.name} learns ${spell.name}.` };
};

/**
 * Turn all three down.
 *
 * Offered because the alternative is a modal the player cannot dismiss, and because declining
 * is occasionally right — none of the three is worth the focus, and a fourth will come. It
 * does **not** bank the choice: an offer kept for later would be a resource to hoard, and the
 * next level makes a fresh one anyway.
 */
export const declineOffer = (character: Character): void => {
    delete character.spellOffer;
};
