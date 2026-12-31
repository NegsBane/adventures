/**
 * Which weapons are for shooting and throwing, and how far each kind carries.
 *
 * Beside the items and not beside the map, because what somebody wears depends on it too: a bow has a
 * slot of its own (`ranged`), and a sword and a shield stay in the hands under it.
 */

import { Item } from '../types/Item';

/**
 * What each kind of ranged weapon reaches, by the word in its name.
 *
 * Ordered, because names overlap: a "crossbow" contains "bow" and a "throwing axe" contains
 * "axe". First match wins, so the longer and more specific words come first.
 */
export const REACH_BY_NAME: Array<[RegExp, number]> = [
    [/crossbow|arbalest/i, 9],
    [/longbow/i, 9],
    /*
     * `bow\b` rather than `\bbow\b`, which is the whole of a real bug.
     *
     * A leading word boundary means a **compound** name never matches: `Moonbow` and
     * `Starbow` fell through every row in this table and came out as melee, so two
     * of the catalogue's bows were weapons you had to stand next to somebody to use — reach
     * 1 where every other bow is 8.
     *
     * Found by asking whether every weapon a quiver fits is actually ranged, which is a
     * question about ammunition that turned out to be about this table.
     *
     * The trailing boundary stays, so a `bowyer` is not a bow. Crossbows are caught by the
     * row above and never reach this one, which is what lets this be loose.
     */
    [/shortbow|bow\b/i, 8],
    [/sling/i, 6],
    [/javelin|throwing|dart|boomerang|blowgun|blowpipe/i, 4],
    // A dagger or a hand axe can be thrown, and a player who wants to will try it.
    [/dagger|knife|hatchet|handaxe/i, 3],
    // Something you can hold at arm's length and still not throw.
    [/spear|pike|halberd|lance|glaive|polearm/i, 2]
];

/** What a dagger reaches when thrown — the short end of the table above. */
export const THROWN_REACH = 3;

/** Made to be shot or thrown, and not only thrown when it has to be: it goes in the ranged slot. A dagger does not. */
export const isMadeForRange = (item: Item | undefined): boolean => {
    if (item?.category !== 'Weapon' || item.slot === 'ammunition') return false;
    const declared = (item as Item & { range?: number }).range;
    return (typeof declared === 'number' ? declared : REACH_BY_NAME.find(([pattern]) => pattern.test(item.name))?.[1] ?? 1) > THROWN_REACH;
};

/** Something with a string that has to be drawn, a bow or a crossbow: with a foe at arm's length there is no room for it. */
export const isBow = (item: Item | undefined): boolean => item?.category === 'Weapon' && item.slot !== 'ammunition' && /bow\b|arbalest/i.test(item.name);
