/**
 * Specialty ammunition, and what it fits.
 *
 * ## Worn, not spent
 *
 * Asked for in exactly those terms, and it is the right call for reasons beyond convenience.
 * Ammunition as a consumable is two systems: a count to track, a place to buy more, a
 * failure state when it runs out — and that failure state is *the party cannot fight at
 * range any more*, in a dungeon, which is the hard fail the charter rules out. The
 * bookkeeping buys nothing the game wants.
 *
 * So a quiver of broadheads is **equipment**. It occupies its own slot, it never runs down,
 * and on its own it does nothing at all. What it does is make the right weapon better — the
 * same shape as a ring, and the same decision: one quiver, several weapons, and you have to
 * choose which of them you were planning to use.
 *
 * And it is a bonus to a **ranged** attack, only. Nothing here touches a swing or a spell:
 * every `fits` pattern below names a weapon this game already treats as shot or thrown, and
 * where one did not — a spear, which `Reach.ts` puts at arm's length — that was a fault and
 * is fixed.
 *
 * ## Which is right depends on what is in your hand
 *
 * That is the whole mechanic. Broadheads do nothing for a crossbow and nothing whatever for
 * a sword. A party that finds Frost Bolts has found a reason to carry the crossbow; a party
 * that has bought Bodkin Arrows has a reason to keep the longbow strung. The bonus is not
 * large — this is a *fit*, not a tier — and it is free the moment the two match.
 *
 * ## A vocabulary, matched on names
 *
 * The same arrangement every open list in this codebase uses, and for the same reason: the
 * catalogue is the player's to edit. A rule keyed to the twenty bows that shipped would stop
 * working the moment somebody drew a twenty-first, and a `switch` cannot be authored as data.
 *
 * Order matters here and so does the weapon pattern, which is a trap worth naming: *Heavy
 * Crossbow* contains *bow*. Asking about bolts first decides what the **ammunition** is and
 * does nothing about what the **weapon** is, so the arrow rule carries its own exclusion. See
 * the note on it.
 */

import { Item } from '../types/Item';

export interface AmmunitionKind {
    id: string;
    /** What the ammunition is called. */
    words: RegExp;
    /** What it fits, by name. */
    fits: RegExp;
    /** For the tooltip: what this kind is for. */
    label: string;
}

export const AMMUNITION_KINDS: AmmunitionKind[] = [
    {
        id: 'bolt',
        words: /bolt|quarrel/i,
        /*
         * `ballista` was here and matched exactly one thing: a weapon in the catalogue
         * called **Ballista Bolt**, which is itself a piece of ammunition filed as a
         * weapon. So a case of bolts improved a bolt. There is no plain `Ballista` to
         * match, so the word bought nothing and cost that.
         */
        fits: /crossbow|arbalest/i,
        label: 'bolts, for a crossbow'
    },
    {
        id: 'arrow',
        words: /arrow|shaft|broadhead|bodkin/i,
        /*
         * A bow, and deliberately **not** a crossbow.
         *
         * `/bow/` matches *Heavy Crossbow*, which is how the first version had broadheads
         * improving a crossbow — measured, not guessed at. Ordering the list bolts-first
         * does not help: that decides what the *ammunition* is, and this decides what the
         * *weapon* is, which are two different questions asked of two different strings.
         */
        fits: /(?<!cross)bow/i,
        label: 'arrows, for a bow'
    },
    {
        id: 'shot',
        words: /bullet|shot|pellet|stone/i,
        fits: /sling|staff sling/i,
        label: 'shot, for a sling'
    },
    {
        id: 'needle',
        words: /needle|blowdart|blow dart/i,
        fits: /blowpipe|blowgun/i,
        label: 'needles, for a blowpipe'
    },
    {
        id: 'throwing',
        words: /throwing (knife|knives|axe|star)|shuriken/i,
        /*
         * What this game already counts as thrown, and nothing else.
         *
         * `spear` was in this list and should not have been: `Reach.REACH_BY_NAME` puts a
         * spear on the row it describes as *something you can hold at arm's length and still
         * not throw*, at reach 2. A quiver that improved a spear would have been ammunition
         * improving a melee weapon, which is not what any of this is for — these are bonuses
         * to **ranged** attacks.
         *
         * The four words here are the reach-4 row of that same table, which is the game's
         * existing answer to *what is thrown*. Two answers to one question is how they come
         * to disagree.
         */
        fits: /javelin|throwing|dart|boomerang/i,
        label: 'throwing blades, for anything thrown'
    }
];

/** What kind of ammunition this is, if it is any. */
export const ammunitionKind = (item: Item): AmmunitionKind | null =>
    AMMUNITION_KINDS.find(kind => kind.words.test(item.name)) ?? null;

/** Whether this item is ammunition at all. */
export const isAmmunition = (item: Item): boolean =>
    item.slot === 'ammunition' || ammunitionKind(item) !== null;

/**
 * Whether this ammunition does anything for that weapon.
 *
 * Both halves have to hold: the thing has to *be* ammunition of some kind, and the weapon
 * has to be the kind that kind goes in. A bodkin arrow and a longsword is two pieces of
 * equipment that have nothing to say to each other, and that is a real answer rather than
 * an oversight — it is the decision the slot exists to pose.
 */
export const fitsWeapon = (ammunition: Item, weapon: Item | undefined): boolean => {
    if (!weapon) return false;
    const kind = ammunitionKind(ammunition);
    return kind !== null && kind.fits.test(weapon.name);
};

/**
 * What the pairing is worth, and what it says.
 *
 * `null` when the two do not go together, which is what the caller shows the player: *these
 * broadheads do nothing for a crossbow* is a sentence worth printing, and a silent zero is
 * indistinguishable from the rules not existing.
 */
export const ammunitionEffect = (
    ammunition: Item,
    weapon: Item | undefined
): { damage: number; element?: string; reading: string } | null => {
    if (!fitsWeapon(ammunition, weapon)) return null;

    const damage = Math.max(0, ammunition.damageBonus ?? 0);
    const element = ammunition.element;

    return {
        damage,
        element,
        reading: [
            `${ammunition.name} fits the ${weapon!.name}`,
            damage > 0 ? `+${damage} damage` : null,
            element ? `${element} on every shot` : null
        ].filter(Boolean).join(' — ')
    };
};
