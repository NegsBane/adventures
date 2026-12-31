/**
 * Equipment slot an item occupies. Mirrors EquipmentSlot in the character model; declared
 * here so the item module does not depend on the character module.
 */
export type EquipmentSlotName =
  | 'head' | 'chest' | 'legs' | 'feet' | 'hands'
  | 'main_hand' | 'off_hand' | 'ranged'
  | 'ring_1' | 'ring_2' | 'neck' | 'back'
  | 'ammunition';

export interface Item {
  id: string;
  name: string;
  weight: number; // in pounds
  category: ItemCategory;
  price?: Price; // Optional price in the game's currency system
  image?: string; // Base64 encoded image data or URL
  damage?: string; // Damage dice for weapons (e.g., "1d8", "2d6")
  armorValue?: number; // Armor class bonus for armor items
  slot?: EquipmentSlotName; // Explicit equipment slot; inferred from name when absent
  /**
   * Flat damage added on top of the weapon's dice.
   *
   * Set by crafting (`features/crafting`). Dice notation cannot express "+2" without
   * changing what the weapon fundamentally is, so bound essences live here instead.
   */
  damageBonus?: number;
  /**
   * The element this weapon deals, when it deals one.
   *
   * Absent means plain physical harm, which is what almost everything is. Set by binding
   * an elemental essence in the forge, and read by `resolveAttack` through the same
   * `elementMultiplier` a spell goes through — so a brand bound with cinders burns a
   * walking tree and does rather less to a salamander.
   *
   * A plain string for the reason `GroundPatch.element` is one: the item module does not
   * depend on the magic module, and the magic module narrows it when it reads it back.
   */
  element?: string;
  /**
   * What makes it magical — see `features/magic`.
   *
   * One optional field, so **nothing migrates**: an item saved before magic existed is an
   * ordinary item, which is what it was. The three kinds cover what was asked for:
   *
   * - `consumed` — a potion or a scroll. Casts its spell once and is destroyed.
   * - `charges` — a wand or a staff. Casts its spell and spends a charge; rest restores one.
   * - `passive` — a ring or an amulet. Casts nothing and simply *is* true while worn.
   *
   * `maxCharges` is the catalogue fact: how many a fresh one carries. How many *this* one has
   * left lives on the inventory entry holding it, because an item id is shared by every copy
   * in the world and a spent wand is not a fact about wands.
   */
  magic?: MagicalProperties;
  /**
   * How fine it is — see `items/utils/Tiers.ts`. Absent is Common. Authored on the named
   * items (a Vorpal Sword is Mythical); a plain item is Common, and its finer versions are
   * derived from it when the catalogue loads rather than written out.
   */
  tier?: Tier;
  /**
   * How many uses it gives before it breaks: set on a **crude tool**, made from raw materials
   * alone so a party with nothing can start crafting (`items/utils/Wear.ts`). Each use, a
   * craft attempt or a cleared tile, wears the copy in use (the pack entry's `wear`), and at
   * this count it breaks. Absent: it never wears, which is every proper tool.
   */
  wearsOut?: number;
  /**
   * Set on a record the tier step produced — a derived variant, or a named item with its
   * tier's bonus applied — and names the authored record it came from. Never authored.
   */
  baseId?: string;
}

/** Common to Mythical, in order. */
export type Tier = 'common' | 'uncommon' | 'rare' | 'masterwork' | 'legendary' | 'mythical';

export interface MagicalProperties {
  /** The spell it casts, for `consumed` and `charges`. Absent on a passive item. */
  spellId?: string;
  use: 'consumed' | 'charges' | 'passive';
  /** How many a fresh one carries. See the note above about where the count lives. */
  maxCharges?: number;
  /** Passive only: while equipped. */
  attributeBonuses?: Partial<Record<Attribute, number>>;
  /** Passive only: added to saves rolled on these attributes. Capped by `MAX_SAVE_BONUS`. */
  saveBonuses?: Partial<Record<Attribute, number>>;
  /** Passive only: halves damage of these elements, the way a creature trait does. */
  resistances?: string[];
}

/**
 * Spelled out here rather than imported from the character module.
 *
 * `EquipmentSlotName` at the top of this file does the same thing and says why: the item
 * module does not depend on the character module. A second copy of six words is a smaller
 * cost than a dependency in the wrong direction.
 */
export type Attribute =
  | 'strength' | 'dexterity' | 'constitution'
  | 'intuition' | 'knowledge' | 'charisma';

// Monetary system interface
export interface Price {
  gold: number;
  silver: number;
  copper: number;
}

// Utility functions for currency conversion
export const convertToCopper = (price: Price): number => {
  return price.copper + (price.silver * 10) + (price.gold * 100);
};

export const convertFromCopper = (totalCopper: number): Price => {
  const gold = Math.floor(totalCopper / 100);
  const remaining = totalCopper % 100;
  const silver = Math.floor(remaining / 10);
  const copper = remaining % 10;

  return { gold, silver, copper };
};

export const formatPrice = (price: Price): string => {
  const parts: string[] = [];
  if (price.gold > 0) parts.push(`${price.gold}g`);
  if (price.silver > 0) parts.push(`${price.silver}s`);
  if (price.copper > 0) parts.push(`${price.copper}c`);
  return parts.length > 0 ? parts.join(' ') : '0c';
}

export type ItemCategory =
  | 'Weapon'
  | 'Armor'
  | 'Food'
  | 'General Gear'
  | 'Crafting Tools'
  | 'Survival Gear'
  | 'Exploration Tools'
  | 'Intrusion Tools'
  | 'Medical Supplies'
  | 'Trade Goods'
  | 'Social Items'
  | 'Worker Tools'
  | 'Currency'
  /**
   * Raw stuff that goes into making things: ore, stone, timber, hide, wool, medicinal herbs.
   * Harvested from nodes on the overland map (`features/gathering`), not bought ready-made.
   */
  | 'Materials';

export const ITEM_CATEGORIES: ItemCategory[] = [
  'Weapon',
  'Armor',
  'Food',
  'General Gear',
  'Crafting Tools',
  'Survival Gear',
  'Exploration Tools',
  'Intrusion Tools',
  'Medical Supplies',
  'Trade Goods',
  'Social Items',
  'Worker Tools',
  'Currency',
  'Materials'
];
