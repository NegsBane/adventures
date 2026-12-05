import { Item } from '../types/Item';

const STORAGE_KEY = 'adventures_items';

// Default items as specified in the requirements
export const DEFAULT_ITEMS: Item[] = [
  // Original items
  {
    id: '1',
    name: 'Longsword',
    weight: 8,
    category: 'Weapon'
  },
  {
    id: '2',
    name: 'Buckler',
    weight: 5,
    category: 'Armor'
  },
  {
    id: '3',
    name: 'Healing Potion',
    weight: 0.5,
    category: 'Food'
  },
  {
    id: '4',
    name: 'Chainmail',
    weight: 25,
    category: 'Armor'
  },
  {
    id: '5',
    name: 'Dagger',
    weight: 2,
    category: 'Weapon'
  },
  {
    id: '6',
    name: 'Bread',
    weight: 1,
    category: 'Food'
  },

  // 🧰 GENERAL ADVENTURING GEAR
  { id: '7', name: 'Backpack', weight: 5, category: 'General Gear' },
  { id: '8', name: 'Bedroll', weight: 7, category: 'General Gear' },
  { id: '9', name: 'Blanket (wool or fur)', weight: 3, category: 'General Gear' },
  { id: '10', name: 'Tent (canvas or hide)', weight: 20, category: 'General Gear' },
  { id: '11', name: 'Bed mat / Sleeping pad', weight: 2, category: 'General Gear' },
  { id: '12', name: 'Waterskin / Canteen', weight: 4, category: 'General Gear' },
  { id: '13', name: 'Rations (dried meat, hardtack, fruit)', weight: 2, category: 'Food' },
  { id: '14', name: 'Mess kit (tin cup, bowl, fork/spoon)', weight: 1, category: 'General Gear' },
  { id: '15', name: 'Cooking pot / Kettle', weight: 4, category: 'General Gear' },
  { id: '16', name: 'Flint and steel / Firestarter', weight: 0.5, category: 'General Gear' },
  { id: '17', name: 'Whetstone (for sharpening)', weight: 1, category: 'General Gear' },
  { id: '18', name: 'Small mirror (steel or polished bronze)', weight: 0.5, category: 'General Gear' },
  { id: '19', name: 'Tinderbox', weight: 1, category: 'General Gear' },
  { id: '20', name: 'Lantern (hooded, bullseye, shuttered)', weight: 2, category: 'General Gear' },
  { id: '21', name: 'Oil flask (lamp fuel or trap use)', weight: 1, category: 'General Gear' },
  { id: '22', name: 'Torches', weight: 1, category: 'General Gear' },
  { id: '23', name: 'Candle stubs', weight: 0.1, category: 'General Gear' },
  { id: '24', name: 'Compass (rare/expensive in low-tech worlds)', weight: 0.5, category: 'General Gear' },
  { id: '25', name: 'Map case', weight: 1, category: 'General Gear' },
  { id: '26', name: 'Scroll case', weight: 1, category: 'General Gear' },
  { id: '27', name: 'Chalk (marking walls or floors)', weight: 0.1, category: 'General Gear' },
  { id: '28', name: 'Notebook or field journal', weight: 1, category: 'General Gear' },
  { id: '29', name: 'Charcoal sticks / Ink and quill', weight: 0.5, category: 'General Gear' },
  { id: '30', name: 'Traveler\'s cloak / Hood', weight: 3, category: 'Armor' },
  { id: '31', name: 'Bandana / Mask / Scarf', weight: 0.5, category: 'General Gear' },
  { id: '32', name: 'Sewing kit', weight: 1, category: 'General Gear' },
  { id: '33', name: 'Signal whistle', weight: 0.1, category: 'General Gear' },
  { id: '34', name: 'Empty sacks / Pouches', weight: 1, category: 'General Gear' },
  { id: '35', name: 'Leather belt (tool loops)', weight: 2, category: 'General Gear' },
  { id: '36', name: 'Rope (silk or hemp, 50 ft)', weight: 10, category: 'General Gear' },
  { id: '37', name: 'Grappling hook', weight: 4, category: 'General Gear' },
  { id: '38', name: 'Fishing kit (line, hooks, sinker)', weight: 2, category: 'Survival Gear' },
  { id: '39', name: 'Folding stool or camp seat', weight: 5, category: 'General Gear' },

  // 🛠️ CRAFTING & MAINTENANCE TOOLS
  { id: '40', name: 'Hammer', weight: 3, category: 'Crafting Tools' },
  { id: '41', name: 'Mallet (wood or stone)', weight: 2, category: 'Crafting Tools' },
  { id: '42', name: 'Chisel', weight: 1, category: 'Crafting Tools' },
  { id: '43', name: 'Tongs', weight: 2, category: 'Crafting Tools' },
  { id: '44', name: 'Pliers', weight: 1, category: 'Crafting Tools' },
  { id: '45', name: 'Awl (hole puncher)', weight: 0.5, category: 'Crafting Tools' },
  { id: '46', name: 'Needle & thread', weight: 0.1, category: 'Crafting Tools' },
  { id: '47', name: 'Nails or iron spikes', weight: 3, category: 'Crafting Tools' },
  { id: '48', name: 'Handsaw', weight: 2, category: 'Crafting Tools' },
  { id: '49', name: 'Wrench (rare, for gnome/dwarf tech)', weight: 2, category: 'Crafting Tools' },
  { id: '50', name: 'Carpenter\'s tools', weight: 8, category: 'Crafting Tools' },
  { id: '51', name: 'Tinker\'s tools', weight: 5, category: 'Crafting Tools' },
  { id: '52', name: 'Smithing tools (miniature forge kit)', weight: 15, category: 'Crafting Tools' },
  { id: '53', name: 'Alchemist\'s tools (non-magical use)', weight: 8, category: 'Crafting Tools' },
  { id: '54', name: 'Leatherworking tools', weight: 6, category: 'Crafting Tools' },
  { id: '55', name: 'Glassblower\'s pipe', weight: 3, category: 'Crafting Tools' },

  // 🏹 HUNTING & SURVIVAL GEAR
  { id: '56', name: 'Hunting knife / Skinning knife', weight: 1, category: 'Survival Gear' },
  { id: '57', name: 'Game snare / Traps', weight: 2, category: 'Survival Gear' },
  { id: '58', name: 'Fishing line and hook', weight: 0.5, category: 'Survival Gear' },
  { id: '59', name: 'Meat hooks', weight: 2, category: 'Survival Gear' },
  { id: '60', name: 'Bait pouch', weight: 1, category: 'Survival Gear' },
  { id: '61', name: 'Salt (for curing meat)', weight: 2, category: 'Survival Gear' },
  { id: '62', name: 'Sling / Pouch for stones', weight: 1, category: 'Weapon' },
  { id: '63', name: 'Water purifier (sand/filter cloth)', weight: 3, category: 'Survival Gear' },
  { id: '64', name: 'Raincatcher', weight: 2, category: 'Survival Gear' },
  { id: '65', name: 'Cooking spit / Tripod', weight: 4, category: 'Survival Gear' },
  { id: '66', name: 'Herbal pouch (foraging use)', weight: 1, category: 'Survival Gear' },
  { id: '67', name: 'Mortar & pestle (grinding herbs)', weight: 3, category: 'Survival Gear' },
  { id: '68', name: 'Camouflage netting', weight: 5, category: 'Survival Gear' },
  { id: '69', name: 'Scent masker (animal dung, mud, herbs)', weight: 1, category: 'Survival Gear' },
  { id: '70', name: 'Animal call (bird, deer, etc.)', weight: 0.5, category: 'Survival Gear' },
  { id: '71', name: 'Fur-lined gloves / boots', weight: 2, category: 'Armor' },
  { id: '72', name: 'Snowshoes / Crampons', weight: 6, category: 'Survival Gear' },
  { id: '73', name: 'Climbing spikes / Pitons', weight: 3, category: 'Exploration Tools' },
  { id: '74', name: 'Ice axe or pick', weight: 5, category: 'Survival Gear' },

  // 🧗 EXPLORATION & DUNGEON TOOLS
  { id: '75', name: '10-foot pole (trap checking)', weight: 8, category: 'Exploration Tools' },
  { id: '76', name: 'Crowbar', weight: 5, category: 'Exploration Tools' },
  { id: '77', name: 'Pickaxe / Mattock', weight: 10, category: 'Exploration Tools' },
  { id: '78', name: 'Shovel (folding or full-sized)', weight: 8, category: 'Exploration Tools' },
  { id: '79', name: 'Chalk or wax pencil', weight: 0.1, category: 'Exploration Tools' },
  { id: '80', name: 'Ball bearings (detect slants/traps)', weight: 2, category: 'Exploration Tools' },
  { id: '81', name: 'Trowel', weight: 2, category: 'Exploration Tools' },
  { id: '82', name: 'Sledgehammer', weight: 15, category: 'Exploration Tools' },
  { id: '83', name: 'Pulley system', weight: 8, category: 'Exploration Tools' },
  { id: '84', name: 'Portable ladder or rope ladder', weight: 25, category: 'Exploration Tools' },
  { id: '85', name: 'Measuring cord or chain', weight: 3, category: 'Exploration Tools' },
  { id: '86', name: 'Plumb line', weight: 1, category: 'Exploration Tools' },
  { id: '87', name: 'Glass marbles (for checking slopes)', weight: 1, category: 'Exploration Tools' },

  // 🔐 THIEVING & INTRUSION TOOLS
  { id: '88', name: 'Lockpicks', weight: 1, category: 'Intrusion Tools' },
  { id: '89', name: 'Glass cutter', weight: 1, category: 'Intrusion Tools' },
  { id: '90', name: 'Wire saw', weight: 0.5, category: 'Intrusion Tools' },
  { id: '91', name: 'Pry bar', weight: 3, category: 'Intrusion Tools' },
  { id: '92', name: 'Small mirror on stick', weight: 1, category: 'Intrusion Tools' },
  { id: '93', name: 'Ear horn (to listen through walls)', weight: 2, category: 'Intrusion Tools' },
  { id: '94', name: 'Tripwire (to detect movement)', weight: 1, category: 'Intrusion Tools' },
  { id: '95', name: 'Smoke sticks (visibility manipulation)', weight: 2, category: 'Intrusion Tools' },
  { id: '96', name: 'Black cloth / Hood (stealth wear)', weight: 1, category: 'Intrusion Tools' },
  { id: '97', name: 'False keys / Skeleton keys', weight: 0.5, category: 'Intrusion Tools' },
  { id: '98', name: 'Grease / Oil for squeaky hinges', weight: 1, category: 'Intrusion Tools' },
  { id: '99', name: 'Dust pouch (detect footprints)', weight: 0.5, category: 'Intrusion Tools' },
  { id: '100', name: 'Fake coin pouch', weight: 1, category: 'Intrusion Tools' },

  // ⚕️ HEALING & MEDICAL GEAR
  { id: '101', name: 'Bandages', weight: 1, category: 'Medical Supplies' },
  { id: '102', name: 'Tourniquet', weight: 1, category: 'Medical Supplies' },
  { id: '103', name: 'Splint', weight: 2, category: 'Medical Supplies' },
  { id: '104', name: 'Sewing needle (for wounds)', weight: 0.1, category: 'Medical Supplies' },
  { id: '105', name: 'Alcohol (cleaning wounds)', weight: 2, category: 'Medical Supplies' },
  { id: '106', name: 'Salves & poultices (herbal only)', weight: 1, category: 'Medical Supplies' },
  { id: '107', name: 'Tweezers / Forceps', weight: 0.5, category: 'Medical Supplies' },
  { id: '108', name: 'Bone saw', weight: 3, category: 'Medical Supplies' },
  { id: '109', name: 'Sling (for arms)', weight: 1, category: 'Medical Supplies' },
  { id: '110', name: 'Herb grinder', weight: 2, category: 'Medical Supplies' },
  { id: '111', name: 'Water boiling pot', weight: 4, category: 'Medical Supplies' },
  { id: '112', name: 'Surgical scalpel / Knife', weight: 0.5, category: 'Medical Supplies' },

  // 🎒 TRADE GOODS & PACK ANIMAL GEAR
  { id: '113', name: 'Saddlebags', weight: 8, category: 'Trade Goods' },
  { id: '114', name: 'Harness / Reins', weight: 6, category: 'Trade Goods' },
  { id: '115', name: 'Pack saddle', weight: 15, category: 'Trade Goods' },
  { id: '116', name: 'Feed bag', weight: 2, category: 'Trade Goods' },
  { id: '117', name: 'Tether rope', weight: 5, category: 'Trade Goods' },
  { id: '118', name: 'Blanket roll', weight: 4, category: 'Trade Goods' },
  { id: '119', name: 'Spare horseshoes', weight: 4, category: 'Trade Goods' },
  { id: '120', name: 'Cart grease', weight: 2, category: 'Trade Goods' },
  { id: '121', name: 'Wagon tools', weight: 10, category: 'Trade Goods' },
  { id: '122', name: 'Animal bell', weight: 1, category: 'Trade Goods' },

  // 🏛️ SOCIAL & UTILITY GEAR
  { id: '123', name: 'Coin pouch', weight: 1, category: 'Social Items' },
  { id: '124', name: 'Signet ring (non-magical)', weight: 0.1, category: 'Social Items' },
  { id: '125', name: 'Wax seal + candle', weight: 1, category: 'Social Items' },
  { id: '126', name: 'Paper sheets / Scrolls', weight: 1, category: 'Social Items' },
  { id: '127', name: 'Official writs / Charters', weight: 1, category: 'Social Items' },
  { id: '128', name: 'Musical instrument (lute, flute, etc.)', weight: 3, category: 'Social Items' },
  { id: '129', name: 'Dice / Playing cards', weight: 0.5, category: 'Social Items' },
  { id: '130', name: 'Flask (for alcohol)', weight: 1, category: 'Social Items' },
  { id: '131', name: 'Pipe & tobacco pouch', weight: 1, category: 'Social Items' },
  { id: '132', name: 'Soap / Sand', weight: 1, category: 'Social Items' },
  { id: '133', name: 'Comb / Brush', weight: 0.5, category: 'Social Items' },
  { id: '134', name: 'Perfume vial (rare)', weight: 0.5, category: 'Social Items' },
  { id: '135', name: 'Handkerchief', weight: 0.1, category: 'Social Items' },
  { id: '136', name: 'Disguise materials (face paint, wigs)', weight: 3, category: 'Social Items' },

  // 🪓 BLACKSMITH OR WORKER'S TOOLS
  { id: '137', name: 'Anvil (miniature or travel)', weight: 50, category: 'Worker Tools' },
  { id: '138', name: 'Bellows', weight: 10, category: 'Worker Tools' },
  { id: '139', name: 'Forge tongs', weight: 3, category: 'Worker Tools' },
  { id: '140', name: 'Coal pouch', weight: 5, category: 'Worker Tools' },
  { id: '141', name: 'Nails / Rivets', weight: 2, category: 'Worker Tools' },
  { id: '142', name: 'Files / Rasps', weight: 2, category: 'Worker Tools' },
  { id: '143', name: 'Whetstone / Grindwheel', weight: 8, category: 'Worker Tools' },
  { id: '144', name: 'Bucket of sand or water', weight: 12, category: 'Worker Tools' },
  { id: '145', name: 'Iron ingots / Bars', weight: 20, category: 'Worker Tools' }
];

export class ItemStorage {
  static loadItems(): Item[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
      // If no items stored, initialize with default items
      this.saveItems(DEFAULT_ITEMS);
      return DEFAULT_ITEMS;
    } catch (error) {
      console.error('Error loading items from storage:', error);
      return DEFAULT_ITEMS;
    }
  }

  static saveItems(items: Item[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
      console.error('Error saving items to storage:', error);
    }
  }

  static addItem(item: Omit<Item, 'id'>): Item {
    const items = this.loadItems();
    const newItem: Item = {
      ...item,
      id: this.generateId()
    };
    items.push(newItem);
    this.saveItems(items);
    return newItem;
  }

  static updateItem(updatedItem: Item): void {
    const items = this.loadItems();
    const index = items.findIndex(item => item.id === updatedItem.id);
    if (index !== -1) {
      items[index] = updatedItem;
      this.saveItems(items);
    }
  }

  static deleteItem(id: string): void {
    const items = this.loadItems();
    const filteredItems = items.filter(item => item.id !== id);
    this.saveItems(filteredItems);
  }

  private static generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}
