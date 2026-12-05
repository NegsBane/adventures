/**
 * What magical gear does while you are wearing it, and what it does when you use it.
 *
 * ## A passive item is read, never applied
 *
 * A ring of giant strength does not *write* +5 into `attributes`. It is summed at the point of
 * use, exactly as injuries and conditions are, for the reason `Injuries.ts` records: a bonus
 * written into the record has to be un-written precisely, by whatever removes it, or a
 * character who takes the ring off is quietly wrong for ever. Three systems now stack this way
 * and none of them can leave a residue.
 *
 * ## Charges belong to the copy, not the catalogue
 *
 * An item id is shared by every copy of that item in the world, so charges on the `Item` would
 * mean one wand and everybody holding it spending the same seven shots. They live on the
 * inventory entry, and **absent means full** — the same reading `focus` and `knownSpells` use,
 * which keeps a wand picked up before the field existed a working wand rather than a spent one.
 */

import { Character } from '../../character-builder/types/Character';
import { Item, Attribute } from '../../items/types/Item';
import { Element } from '../types/Spell';

const findItem = (items: Item[], id?: string): Item | undefined =>
    id ? items.find(item => item.id === id) : undefined;

/**
 * Everything currently worn or held that carries magic, **counted once each**.
 *
 * The decision that needs stating, because measuring turned it up: a ring id in both ring
 * slots was worth +10. Equipment stores ids, and an id cannot tell "the player found two of
 * these" from "the same object is listed twice", so there is no reading of that number that
 * is reliably right.
 *
 * **Counted once** is the answer, for two reasons. It can never be wrong in the player’s
 * favour by accident, which matters more than the reverse; and stacking duplicates of one
 * item is the classic degenerate strategy, which the charter’s *horizontal, not vertical*
 * line rules out anyway — new gear should be different, not more of the same.
 *
 * Two **different** rings both count, which is the interesting case and is untouched.
 */
export const wornMagic = (character: Character, items: Item[]): Item[] => {
    const seen = new Set<string>();

    return Object.values(character.equipment ?? {})
        .map(id => findItem(items, id as string | undefined))
        .filter((item): item is Item => item?.magic !== undefined)
        .filter(item => {
            if (seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
        });
};

/**
 * The attribute bonus from worn gear.
 *
 * `passive` only. A wand that casts fire bolts does not make you stronger for holding it, and
 * letting `consumed` or `charges` items contribute here would make a full quiver of scrolls a
 * stat stick.
 */
export const gearAttributeBonus = (
    character: Character,
    attribute: Attribute,
    items: Item[]
): number =>
    wornMagic(character, items)
        .filter(item => item.magic?.use === 'passive')
        .reduce((total, item) => total + (item.magic?.attributeBonuses?.[attribute] ?? 0), 0);

/** The save bonus from worn gear, for saves rolled on this attribute. */
export const gearSaveBonus = (
    character: Character,
    attribute: Attribute,
    items: Item[]
): number =>
    wornMagic(character, items)
        .filter(item => item.magic?.use === 'passive')
        .reduce((total, item) => total + (item.magic?.saveBonuses?.[attribute] ?? 0), 0);

/**
 * Whether worn gear resists an element.
 *
 * Resistance, never immunity — the same rule `elementMultiplier` applies to a creature's own
 * traits, and for the same reason: a party member who simply could not be hurt by fire would be
 * the spec-check wall read from the other side.
 */
export const gearResists = (
    character: Character,
    element: Element,
    items: Item[]
): boolean =>
    wornMagic(character, items).some(item =>
        item.magic?.use === 'passive'
        && (item.magic.resistances ?? []).includes(element));

/** The pack entry holding this item, if the character has one. */
const entryFor = (character: Character, itemId: string) =>
    character.inventory?.items.find(entry => entry.itemId === itemId);

/** Charges left in the copy this character is carrying. Absent means full. */
export const chargesOf = (character: Character, item: Item): number => {
    const most = item.magic?.maxCharges ?? 0;
    const entry = entryFor(character, item.id);
    return entry?.charges ?? most;
};

/**
 * Spend one charge. **Mutates**, like everything else on this path.
 *
 * Writes `0` rather than dropping to absent, because absent means *full* here — a wand that
 * forgot it was empty would refill itself by being saved and loaded.
 */
export const spendCharge = (character: Character, item: Item): void => {
    const left = Math.max(0, chargesOf(character, item) - 1);

    character.inventory = {
        ...character.inventory,
        items: character.inventory.items.map(entry =>
            entry.itemId === item.id ? { ...entry, charges: left } : entry)
    };
};

/** Take one copy out of the pack, for a consumed item. */
export const consumeOne = (character: Character, item: Item): void => {
    character.inventory = {
        ...character.inventory,
        items: character.inventory.items
            .map(entry => (entry.itemId === item.id
                ? { ...entry, quantity: entry.quantity - 1 }
                : entry))
            /*
             * Removed entirely at zero rather than left sitting at quantity 0, which would show
             * in the pack as an item you have none of and cannot use.
             */
            .filter(entry => entry.quantity > 0)
    };
};

/**
 * A night's rest puts one charge back into everything that takes charges.
 *
 * One, not all of them: a staff that refilled every night would make charges a formality, and
 * the interesting question — *is this worth spending now* — needs the answer to be scarce.
 * Bulk recharging is what crafting essences are for (Step 8).
 *
 * Free, because the charter is firm that gold is never the price of surviving. A wand you had
 * to pay a merchant to refill would be a travel tax with a hat on.
 */
export const rechargeOvernight = (character: Character, items: Item[]): number => {
    let restored = 0;

    character.inventory = {
        ...character.inventory,
        items: character.inventory.items.map(entry => {
            const item = findItem(items, entry.itemId);
            const most = item?.magic?.maxCharges;
            if (!most || item?.magic?.use !== 'charges') return entry;

            const now = entry.charges ?? most;
            if (now >= most) return entry;

            restored += 1;
            return { ...entry, charges: now + 1 };
        })
    };

    return restored;
};
