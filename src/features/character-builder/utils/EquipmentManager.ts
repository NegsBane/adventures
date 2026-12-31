/**
 * Equipping, unequipping and in-play inventory.
 *
 * None of this existed: `StartingEquipment` filled slots once at creation and
 * `CharacterDetail`'s Equipment section was a read-only dump.
 *
 * Two charter rules constrain the design:
 *
 * - **No class silos.** "If a player wants a Heavy Armor Battle-Mage, the math should
 *   support it." Validity depends only on whether an item physically fits the slot —
 *   never on class, race or profession.
 * - **No inventory limits (ADR-006).** Carrying more is always allowed; the only
 *   consequence is encumbrance, which slows and penalises but never blocks.
 */

import { Character, EquipmentSlot } from '../types/Character';
import { Item } from '../../items/types/Item';
import { isTool } from '../../items/utils/Tools';
import { isContainer } from '../../items/utils/Containers';
import { isGatheringTool } from '../../items/utils/GatheringTools';
import { isCampGear } from '../../items/utils/CampGear';
import { isSocialItem } from '../../items/utils/SocialItems';
import { isExplorationGear } from '../../items/utils/ExplorationGear';
import { stealthSlotOf } from '../../items/utils/StealthGear';
import { isMadeForRange } from '../../items/utils/RangedWeapons';
import { isLongWeapon } from '../../items/utils/LongWeapons';

/** Slots a hand can hold a weapon in. */
const WEAPON_SLOTS: EquipmentSlot[] = ['main_hand', 'off_hand'];

/** A blade short enough for the left hand, beside whatever is in the right. */
const SIDE_ARM = /dagger|dirk|stiletto|main-gauche|parrying|\bknife|sai\b/i;

/**
 * Keyword rules mapping armour names to body slots, most specific first.
 *
 * The catalog's 100 armour pieces carry no slot field, so it is inferred from the name.
 * `Item.slot` overrides this whenever it is set, so new items can be explicit.
 */
const ARMOR_SLOT_RULES: Array<{ slot: EquipmentSlot; keywords: string[] }> = [
    { slot: 'off_hand', keywords: ['shield', 'buckler', 'pavise', 'scutum', 'targe', 'aspis', 'hoplon', 'adarga'] },
    { slot: 'head', keywords: ['helm', 'cap', 'coif', 'hat', 'sallet', 'bascinet', 'barbute', 'morion', 'burgonet', 'armet', 'hounskull'] },
    { slot: 'hands', keywords: ['gauntlet', 'glove', 'bracer', 'vambrace', 'rerebrace', 'couter'] },
    { slot: 'feet', keywords: ['sabaton', 'solleret', 'boot', 'slipper'] },
    { slot: 'legs', keywords: ['greave', 'schynbald', 'cuisse', 'poleyn'] },
    { slot: 'back', keywords: ['cloak', 'cape'] },
    { slot: 'neck', keywords: ['amulet', 'necklace', 'pendant', 'torc'] }
];

/** A hand is a hand and a finger is a finger; either ring slot takes either ring. */
const RING_SLOTS: EquipmentSlot[] = ['ring_1', 'ring_2'];

/** Every slot an item may legally occupy. Empty means it cannot be equipped at all. */
export const getValidSlotsForItem = (item: Item): EquipmentSlot[] => {
    /*
     * An explicit slot always wins — except that a ring authored for one hand is still
     * a ring. The catalogue happens to name one `ring_1` and the other `ring_2`, which,
     * read literally, meant the second could never be worn beside the first and half the
     * paperdoll was unreachable. The authored slot is kept **first**, so it remains the
     * preferred one and nothing about which finger it lands on changes by default.
     */
    if (item.slot && !isMadeForRange(item)) {
        return RING_SLOTS.includes(item.slot)
            ? [item.slot, ...RING_SLOTS.filter(slot => slot !== item.slot)]
            : [item.slot];
    }

    /*
     * A tool goes on the belt, whatever else it is filed as.
     *
     * Asked **before** the category rules, because the catalogue files these things all
     * over: lockpicks are `Intrusion Tools`, a crowbar is `Exploration Tools`, and there is
     * a second Crowbar in `Weapons` that is a genuinely usable club. Matching on what the
     * thing *is* rather than on the drawer it was put in is the whole point of the
     * vocabulary — see `items/utils/Tools.ts`.
     *
     * A weapon keeps its hands as well, so the club is still a club; the belt is offered
     * second rather than instead.
     *
     * The same goes for the other two carried slots: a backpack or a scroll case goes in the
     * container slot (`Containers.ts`), and a pick or a sickle in the gathering slot
     * (`GatheringTools.ts`). A thing can be more than one of these — a herbal pouch is a
     * container and a foraging tool, a shovel is a weapon and a spade — and is offered every
     * slot it fits, in that order.
     */
    const carried: EquipmentSlot[] = [
        ...(isTool(item) ? ['utility' as const] : []),
        ...(isContainer(item) ? ['container' as const] : []),
        ...(isGatheringTool(item) ? ['gathering' as const] : []),
        ...(isCampGear(item) ? ['camping' as const] : []),
        ...(isSocialItem(item) ? ['social' as const] : []),
        ...(isExplorationGear(item) ? ['exploration' as const] : []),
        /* Stealth wear nothing else gives a slot to: a bandana on the head. See `StealthGear.ts`. */
        ...(stealthSlotOf(item) && item.category !== 'Armor' ? [stealthSlotOf(item) as EquipmentSlot] : [])
    ];

    /* A bow has a slot of its own, and leaves the hands to a blade and a shield. */
    if (isMadeForRange(item)) return ['ranged', ...carried];
    if (isLongWeapon(item)) return ['main_hand', ...carried];
    if (item.category === 'Weapon') return [...WEAPON_SLOTS, ...carried];
    if (carried.length > 0) return carried;

    if (item.category === 'Armor') {
        const name = item.name.toLowerCase();
        for (const rule of ARMOR_SLOT_RULES) {
            if (rule.keywords.some(keyword => name.includes(keyword))) {
                // A shield occupies the off hand, so it competes with a second weapon.
                return [rule.slot];
            }
        }
        // Body armour is the sensible default for the remainder.
        return ['chest'];
    }

    return [];
};

export interface EquipCheck {
    ok: boolean;
    reason?: string;
}

/**
 * Whether `item` may go in `slot`.
 * Deliberately ignores class, race and profession (charter: no class silos).
 */
export const canEquip = (item: Item, slot: EquipmentSlot): EquipCheck => {
    const validSlots = getValidSlotsForItem(item);

    if (validSlots.length === 0) {
        return { ok: false, reason: `${item.name} cannot be equipped` };
    }
    if (!validSlots.includes(slot)) {
        return {
            ok: false,
            reason: `${item.name} does not fit the ${slot.replace('_', ' ')} slot`
        };
    }
    return { ok: true };
};

/** The slot an item would go to by default. */
export const getPreferredSlot = (item: Item, character: Character): EquipmentSlot | null => {
    const validSlots = getValidSlotsForItem(item);
    if (validSlots.length === 0) return null;
    /*
     * A weapon goes in the hand that strikes, whatever it holds now: "Wear" used to put a sword in
     * the free left hand of a bard, who went on fighting with the lute in the right. Only what is
     * made for the other hand, a dagger, goes there of itself beside a weapon.
     */
    if (isMadeForRange(item)) return 'ranged';
    if (item.category === 'Weapon' && !(character.equipment.main_hand && SIDE_ARM.test(item.name))) return 'main_hand';
    // Prefer an empty slot over displacing something already worn.
    return validSlots.find(slot => !character.equipment[slot]) ?? validSlots[0];
};

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------

/**
 * Add an item to a character's pack.
 *
 * Never refuses (ADR-006): capacity is not enforced, and overloading is expressed purely
 * as encumbrance. Stacks by item id.
 */
export const addToInventory = (character: Character, itemId: string, quantity = 1): Character => {
    if (quantity <= 0) return character;

    const existing = character.inventory.items.find(entry => entry.itemId === itemId);
    const items = existing
        ? character.inventory.items.map(entry =>
            entry.itemId === itemId ? { ...entry, quantity: entry.quantity + quantity } : entry)
        : [...character.inventory.items, { itemId, quantity }];

    return { ...character, inventory: { ...character.inventory, items } };
};

/** Remove up to `quantity` of an item. Entries reaching zero are dropped. */
export const removeFromInventory = (character: Character, itemId: string, quantity = 1): Character => {
    if (quantity <= 0) return character;

    const items = character.inventory.items
        .map(entry =>
            entry.itemId === itemId ? { ...entry, quantity: entry.quantity - quantity } : entry)
        .filter(entry => entry.quantity > 0);

    return { ...character, inventory: { ...character.inventory, items } };
};

export const getInventoryQuantity = (character: Character, itemId: string): number =>
    character.inventory.items.find(entry => entry.itemId === itemId)?.quantity ?? 0;

// ---------------------------------------------------------------------------
// Equip / unequip
// ---------------------------------------------------------------------------

export interface EquipResult {
    character: Character;
    ok: boolean;
    reason?: string;
    /** Item displaced back into the pack, if any. */
    displacedItemId?: string;
}

/**
 * Equip an item from the pack.
 *
 * Anything already in the slot returns to the pack rather than vanishing — losing gear to a
 * swap would be exactly the kind of punitive setback the charter rules out.
 */
export const equipItem = (
    character: Character,
    item: Item,
    slot?: EquipmentSlot
): EquipResult => {
    const targetSlot = slot ?? getPreferredSlot(item, character);
    if (!targetSlot) {
        return { character, ok: false, reason: `${item.name} cannot be equipped` };
    }

    const check = canEquip(item, targetSlot);
    if (!check.ok) return { character, ok: false, reason: check.reason };

    if (getInventoryQuantity(character, item.id) < 1) {
        return { character, ok: false, reason: `${item.name} is not in your pack` };
    }

    let updated = removeFromInventory(character, item.id, 1);

    const displacedItemId = character.equipment[targetSlot];
    if (displacedItemId) {
        updated = addToInventory(updated, displacedItemId, 1);
    }

    updated = {
        ...updated,
        equipment: { ...updated.equipment, [targetSlot]: item.id }
    };
    /* Whoever takes up a weapon means to hold it. */
    if (targetSlot === 'ranged') updated.drawn = 'ranged';
    else if (item.category === 'Weapon' && (targetSlot === 'main_hand' || targetSlot === 'off_hand')) updated.drawn = 'melee';

    return { character: updated, ok: true, displacedItemId };
};

/** Move whatever occupies a slot back into the pack. */
export const unequipSlot = (character: Character, slot: EquipmentSlot): EquipResult => {
    const itemId = character.equipment[slot];
    if (!itemId) {
        return { character, ok: false, reason: 'That slot is already empty' };
    }

    const equipment = { ...character.equipment };
    delete equipment[slot];

    return {
        character: addToInventory({ ...character, equipment }, itemId, 1),
        ok: true,
        displacedItemId: itemId
    };
};

/** Slots currently filled, with their item ids. */
export const getEquippedEntries = (character: Character): Array<[EquipmentSlot, string]> =>
    Object.entries(character.equipment)
        .filter((entry): entry is [EquipmentSlot, string] => Boolean(entry[1]));
