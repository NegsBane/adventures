/**
 * Starting Equipment Assignment System
 * Maps class/profession starting equipment to actual item IDs and assigns them to characters
 */

import { Character, CharacterClass, Profession, Background, Equipment } from '../types/Character';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { containerCapacity } from '../../items/utils/Containers';
import { getValidSlotsForItem, equipItem } from './EquipmentManager';
import { isMadeForRange } from '../../items/utils/RangedWeapons';
import { handsOf } from './Hands';

// Mapping of common item names to actual item IDs from our items system
const ITEM_NAME_TO_ID_MAP: Record<string, string> = {
    // Weapons
    'longsword': '1',
    'shortsword': '2',
    'dagger': '24',
    'quarterstaff': '61',
    'mace': '43',
    'longbow': '72',
    'shortbow': '71',
    'crossbow': '83',
    'handaxe': '33',
    'battleaxe': '35',
    'warhammer': '46',
    'spear': '50',
    'javelin': '51',
    'sling': '116',
    'club': '61', // Using wooden staff as club
    /* The class weapons the sprites drew before there was an item for them. */
    'lute': '652',
    'druid_staff': '653',
    'witch_flame': '654',

    // Armor & Shields
    'chainmail': '195',
    'leather_armor': '189',
    'studded_leather': '190',
    'padded_armor': '188',
    'shield': '149', // Using buckler
    'round_shield': '150',
    'helmet': '172', // Using kettle hat
    'robes': '235', // Warded Robes
    /* The three class hats, so a new wizard, monk or druid sets out looking like one. */
    'wizard_hat': '649',
    'monk_headband': '650',
    'leaf_crown': '651',

    // Adventuring Gear (using our new items)
    'backpack': '385',
    'bedroll': '386',
    'rope': '414',
    'torch': '400',
    'rations': '391',
    'waterskin': '390',
    'thieves_tools': '466', // Lockpicks
    'healers_kit': '479', // Bandages
    'spellbook': '655',
    'component_pouch': '412', // Empty sacks / Pouches
    'holy_symbol': '502', // Signet ring
    'arrows': '400', // Using torches as placeholder (need arrow items)

    // Tools & Professional Equipment
    'smithing_hammer': '418',
    'tongs': '421',
    'anvil': '515',
    'forge_tools': '517', // Forge tongs
    'merchant_scales': '520', // Files / Rasps (placeholder)
    'ledger': '406', // Notebook
    'fine_clothes': '408', // Traveler's cloak
    'signet_ring': '502',
    'books': '406', // Notebook
    'ink_and_quill': '407',
    'parchment': '504', // Paper sheets
    'magnifying_glass': '396', // Small mirror
    'military_uniform': '408', // Traveler's cloak
    'rank_insignia': '502', // Signet ring
    'dice_set': '507',
    'playing_cards': '507', // Dice / Playing cards
    'crowbar': '454',
    'dark_cloak': '474', // Black cloth / Hood
    'small_knife': '24', // Dagger
    'bandages': '479',
    'herbs': '444', // Herbal pouch
    'medical_bag': '412', // Empty sacks

    // Misc items
    'lantern': '398',
    'oil_flask': '399',
    'flint_and_steel': '394',
    'mess_kit': '392',
    'blanket': '387',
    'tent': '388',
    'shovel': '456',
    'pickaxe': '455',
    'grappling_hook': '415',
    'compass': '402',
    'map_case': '403',
    'scroll_case': '404',
    'chalk': '405',
    'fishing_kit': '416',
    'cooking_pot': '393',
    'whetstone': '395'
};

/**
 * Convert starting equipment item names to actual item IDs
 */
export function mapStartingEquipmentToIds(itemNames: string[]): string[] {
    return itemNames
        .map(name => ITEM_NAME_TO_ID_MAP[name])
        .filter(id => id !== undefined); // Remove items we couldn't map
}

/**
 * Assign starting equipment to a character based on their class, profession, and background
 */
export function assignStartingEquipment(
    character: Character,
    characterClass: CharacterClass,
    profession: Profession,
    background: Background
): Character {
    const updatedCharacter = { ...character };

    // Collect all starting equipment
    const allStartingEquipment: string[] = [
        ...mapStartingEquipmentToIds(characterClass.startingEquipment),
        ...mapStartingEquipmentToIds(profession.startingEquipment),
        ...(background.startingEquipment ? mapStartingEquipmentToIds(background.startingEquipment) : [])
    ];

    // Separate equipment into wearable items and inventory items
    const { equipment, inventoryItems } = categorizeStartingItems(allStartingEquipment);

    /*
     * Set out wearing the best thing in the kit to carry the rest in.
     *
     * A backpack in the pack does nothing — it only helps worn (`items/utils/Containers.ts`)
     * — and a new player has no reason to suspect the paperdoll has a slot for it. The rest
     * of the kit is left where it was put; this is the one slot whose whole point is to be
     * filled before the first step.
     */
    const roomIn = (itemId: string): number =>
        containerCapacity(ALL_ITEMS.find(item => item.id === itemId));
    const best = inventoryItems
        .filter(itemId => roomIn(itemId) > 0)
        .sort((a, b) => roomIn(b) - roomIn(a))[0];
    if (best) {
        equipment.container = best;
        inventoryItems.splice(inventoryItems.indexOf(best), 1);
    }

    /*
     * And in whatever else there is to wear, where nothing is worn yet. A traveler's cloak lay in
     * the pack of everybody who came with one, and a companion never put it on.
     */
    [...inventoryItems].forEach(itemId => {
        const item = ALL_ITEMS.find(one => one.id === itemId);
        const slot = item?.category === 'Armor' ? getValidSlotsForItem(item)[0] : undefined;
        if (!slot || equipment[slot]) return;
        equipment[slot] = itemId;
        inventoryItems.splice(inventoryItems.indexOf(itemId), 1);
    });

    // Assign equipment to appropriate slots
    updatedCharacter.equipment = equipment;
    /* What they are known for is in their hand: a ranger sets out with the bow, and the sword at the belt. */
    const first = allStartingEquipment.map(id => ALL_ITEMS.find(item => item.id === id)).find(item => item?.category === 'Weapon');
    if (equipment.ranged && isMadeForRange(first)) updatedCharacter.drawn = 'ranged';

    /*
     * Add the rest to the pack — one entry per item, counted.
     *
     * The kit is three lists joined (class, profession, background), and they overlap: a
     * ranger who was a local hero packed two ropes, a fighter two rations. Those went in as two
     * entries with the same id, so the pack drew two `×1` rows that React could not tell apart
     * (a duplicate key) rather than one `×2`.
     */
    const counted = new Map<string, number>();
    inventoryItems.forEach(itemId => counted.set(itemId, (counted.get(itemId) ?? 0) + 1));

    updatedCharacter.inventory = {
        ...updatedCharacter.inventory,
        items: [...counted.entries()].map(([itemId, quantity], index) => ({
            itemId,
            quantity,
            position: index
        }))
    };

    return updatedCharacter;
}

/** The most a weapon deals with one blow: "1d8" is eight, "2d6+1" thirteen. */
const mostOf = (itemId: string | undefined): number => {
    const item = ALL_ITEMS.find(one => one.id === itemId);
    const [, dice, sides, more] = (item?.category === 'Weapon' ? item.damage : undefined)?.match(/(\d+)d(\d+)(?:\s*\+\s*(\d+))?/) ?? [];
    return sides ? Number(dice) * Number(sides) + Number(more ?? 0) : 0;
};

/** And the best of the other kind beside it, a bow or a blade, where they carry one: it is a key away then. */
const withSecondWeapon = (character: Character): Character => {
    const slot = character.equipment.ranged ? 'main_hand' : 'ranged';
    if (character.equipment[slot]) return character;
    const item = character.inventory.items
        .map(entry => ALL_ITEMS.find(one => one.id === entry.itemId))
        .filter((one): one is Item => one?.category === 'Weapon' && one.slot !== 'ammunition' && isMadeForRange(one) === (slot === 'ranged'))
        .sort((one, other) => mostOf(other.id) - mostOf(one.id))[0];
    if (!item) return character;
    const { equipment, inventory } = equipItem(character, item, slot).character;
    /* What was in hand stays there. */
    return Object.assign(character, { equipment, inventory, drawn: slot === 'ranged' ? 'melee' : 'ranged' });
};

/**
 * Somebody who joins the party has their best weapon out.
 *
 * A player's bard sets out with the lute in hand, which is theirs to change. A companion never
 * changed it: two of three fell in a fight that took twelve seconds once they had drawn the swords
 * they carried.
 */
export const withBestWeapon = (character: Character): Character => {
    const held = handsOf(character).main;
    const best = character.inventory.items
        .filter(entry => mostOf(entry.itemId) > mostOf(held))
        .sort((one, other) => mostOf(other.itemId) - mostOf(one.itemId))[0];
    const item = best && ALL_ITEMS.find(one => one.id === best.itemId);
    if (!item) return withSecondWeapon(character);
    const drawn = equipItem(character, item, isMadeForRange(item) ? 'ranged' : 'main_hand').character;
    character.equipment = drawn.equipment;
    character.drawn = drawn.drawn;
    character.inventory = drawn.inventory;
    return withSecondWeapon(character);
};

/**
 * Categorize starting items into equipment slots and inventory items
 */
function categorizeStartingItems(itemIds: string[]): {
    equipment: Equipment;
    inventoryItems: string[];
} {
    const equipment: Equipment = {};
    const inventoryItems: string[] = [];

    // Define item categories for auto-equipping
    const weaponIds = ['1', '2', '24', '43', '61', '72', '71', '83', '33', '35', '46', '50', '51', '116', '652', '653', '654'];
    const armorIds = ['195', '189', '190', '188', '235'];
    /* What goes in the other hand: a shield or a spellbook, and a second blade if it is a dagger. */
    const shieldIds = ['149', '150', '655'];
    const sideArmIds = ['24'];
    const helmetIds = ['172', '649', '650', '651'];

    for (const itemId of itemIds) {
        let equipped = false;

        // Try to equip weapons
        if (weaponIds.includes(itemId)) {
            if (isMadeForRange(ALL_ITEMS.find(one => one.id === itemId))) {
                if (!equipment.ranged) {
                    equipment.ranged = itemId;
                    equipped = true;
                }
            } else if (!equipment.main_hand) {
                equipment.main_hand = itemId;
                equipped = true;
            } else if (!equipment.off_hand && sideArmIds.includes(itemId)) {
                equipment.off_hand = itemId;
                equipped = true;
            }
        }

        // Try to equip shields
        else if (shieldIds.includes(itemId)) {
            if (!equipment.off_hand) {
                equipment.off_hand = itemId;
                equipped = true;
            }
        }

        // Try to equip armor
        else if (armorIds.includes(itemId)) {
            if (!equipment.chest) {
                equipment.chest = itemId;
                equipped = true;
            }
        }

        // Try to equip helmets
        else if (helmetIds.includes(itemId)) {
            if (!equipment.head) {
                equipment.head = itemId;
                equipped = true;
            }
        }

        // If item couldn't be equipped, add to inventory
        if (!equipped) {
            inventoryItems.push(itemId);
        }
    }

    return { equipment, inventoryItems };
}

/**
 * Get a human-readable description of starting equipment for preview
 */
export function getStartingEquipmentDescription(
    characterClass: CharacterClass,
    profession: Profession,
    background: Background
): string[] {
    const descriptions: string[] = [];

    if (characterClass.startingEquipment.length > 0) {
        descriptions.push(`Class Equipment: ${characterClass.startingEquipment.join(', ')}`);
    }

    if (profession.startingEquipment.length > 0) {
        descriptions.push(`Profession Equipment: ${profession.startingEquipment.join(', ')}`);
    }

    if (background.startingEquipment && background.startingEquipment.length > 0) {
        descriptions.push(`Background Equipment: ${background.startingEquipment.join(', ')}`);
    }

    if (profession.startingGold > 0) {
        descriptions.push(`Starting Gold: ${profession.startingGold} coins`);
    }

    return descriptions;
}

/**
 * Add starting gold to character (placeholder for future currency system)
 */
/**
 * The coin a profession sends somebody out with.
 *
 * This was a stub that logged the number and returned the character unchanged — *"we
 * don't have a currency system implemented yet"* — and the currency system has existed for
 * a long time since. So a Healer's sheet said `Starting gold: 90` and the party had none,
 * which is the game telling a plain untruth about itself.
 *
 * Held on the **character** rather than paid straight into a purse, because a character is
 * created before there is a party to pay: the Character Builder makes people who may never
 * join one. `absorbStartingGold` moves it into the shared purse when they do, and clears it
 * here so it cannot be counted twice.
 */
export function addStartingGold(character: Character, profession: Profession): Character {
    if (!profession.startingGold) return character;

    return {
        ...character,
        gold: { gold: profession.startingGold, silver: 0, copper: 0 }
    };
}
