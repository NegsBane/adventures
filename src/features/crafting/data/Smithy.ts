/**
 * What weapons, armour and the materials they are made of are made from.
 *
 * ## Written as rules, not as two hundred recipes
 *
 * The catalogue has about a hundred plain weapons and ninety plain pieces of armour, and the
 * player can author more. A table naming each would be two hundred entries that drift from the
 * catalogue the first time anybody edits it. So a recipe is **worked out from the item**: what
 * its name says it is (a bow, a mail shirt, a shield), how heavy it is, and what its name says
 * it is made of (bronze, steel, leather). A Longsword is iron and a leather grip because it is
 * a sword and weighs eight pounds; an item authored tomorrow called *Bronze Falchion* gets
 * bronze. The only hand-written recipes are the few materials in `REFINING`.
 *
 * ## What cannot be made
 *
 * Magic, which was asked for. In this catalogue the magic weapons and armour carry it as a tier
 * above Common (a Vorpal Sword is authored Mythical) or as an element (fire arrows, frost
 * arrows); either keeps an item out of the smithy. Two alchemical weapons — Exploding Potion
 * and Greek Fire — are left for the potion step.
 *
 * ## Tools are roles
 *
 * A recipe needs *an anvil*, not *the* Anvil. The catalogue's Anvil weighs fifty pounds, and a
 * party that had to carry one to mend a sword would never mend one — so the travelling forge
 * kit is an anvil too, and a hammer, and tongs and a hearth. A tool is never used up, but for a
 * crude one, made from raw materials when there is nothing better, which wears out
 * (`items/utils/Wear.ts`).
 */

import { Item } from '../../items/types/Item';
import { GEAR } from './Gear';
import { APOTHECARY } from './Apothecary';

export type Discipline = 'weapons' | 'armour' | 'materials' | 'gear' | 'medicine';

/** Something a recipe needs to have to hand, and never uses up. */
export type ToolRole =
    | 'hearth' | 'anvil' | 'hammer' | 'tongs' | 'whetstone'
    | 'carpentry' | 'leatherwork' | 'pliers' | 'sewing' | 'chisel'
    | 'mallet' | 'saw' | 'awl' | 'tinkering' | 'glassblowing' | 'alchemy' | 'mortar' | 'boiling'
    | 'wagonwright';

/**
 * What fills each role, by item name, in the order they are taken. The first is the one a recipe
 * names when it is missing. A crude tool (`items/utils/Wear.ts`) is last, so it is used, and
 * worn, only when nothing better is to hand.
 */
export const TOOL_ROLES: Record<ToolRole, { label: string; items: string[] }> = {
    hearth: { label: 'A hearth', items: ['Bellows', 'Smithing tools', 'Crude clay forge'] },
    anvil: { label: 'An anvil', items: ['Anvil', 'Smithing tools', 'Crude stone anvil'] },
    hammer: { label: 'A hammer', items: ['Hammer', 'Smithing tools', 'Crude stone hammer'] },
    tongs: { label: 'Tongs', items: ['Forge tongs', 'Tongs', 'Smithing tools', 'Crude wooden tongs'] },
    whetstone: { label: 'A whetstone', items: ['Whetstone / Grindwheel', 'Whetstone', 'Files / Rasps', 'Crude rubbing stone'] },
    carpentry: { label: 'Carpenter’s tools', items: ['Carpenter\'s tools', 'Crude stone adze'] },
    leatherwork: { label: 'Leatherworking tools', items: ['Leatherworking tools', 'Crude hide scraper'] },
    pliers: { label: 'Pliers', items: ['Pliers'] },
    sewing: { label: 'Needle and thread', items: ['Sewing kit', 'Needle & thread', 'Crude thorn needle'] },
    chisel: { label: 'A chisel', items: ['Chisel', 'Crude stone chisel'] },
    mallet: { label: 'A mallet', items: ['Mallet', 'Hammer', 'Smithing tools', 'Crude stone hammer'] },
    saw: { label: 'A saw', items: ['Handsaw', "Carpenter's tools", 'Crude flint saw'] },
    awl: { label: 'An awl', items: ['Awl', 'Leatherworking tools', 'Crude stone awl'] },
    tinkering: { label: 'Tinker’s tools', items: ["Tinker's tools"] },
    glassblowing: { label: 'A glassblower’s pipe', items: ["Glassblower's pipe", 'Crude reed blowpipe'] },
    alchemy: { label: 'Alchemist’s tools', items: ["Alchemist's tools"] },
    mortar: { label: 'A mortar', items: ['Mortar & pestle', 'Herb grinder', 'Crude stone mortar'] },
    boiling: { label: 'A pot to boil in', items: ['Water boiling pot', 'Cooking pot / Kettle', 'Crude stone pot'] },
    wagonwright: { label: 'Wagon tools', items: ['Wagon tools'] }
};

/**
 * Somebody with a workplace beside what they carry: the stand-in for a base's store
 * (`bases/utils/StoreHolder.ts`). What a station does the work of, by the station's name.
 */
export interface Workplaces { stations?: Partial<Record<ToolRole, string>> }

export interface Blueprint {
    /** The item it makes, by name. */
    name: string;
    discipline: Discipline;
    /** The skill that rolls for it, by id. */
    skill: string;
    /** What is used up, by item name and how many. */
    consumes: Array<{ item: string; count: number }>;
    /** What has to be to hand and is kept. */
    tools: ToolRole[];
    /**
     * Set when what it makes is not an item but something the **party** owns — a cart
     * (`party/types/Conveyance.ts`), by conveyance id. Nothing goes in a pack; the party has it.
     */
    conveyance?: string;
}

const IRON = 'Iron ingots / Bars';

/*
 * The refined stuff everything else is made of. Hand-written, because there are few of them
 * and they are the only recipes whose inputs come straight off a node.
 */
export const REFINING: Blueprint[] = [
    { name: 'Copper Ingot', discipline: 'materials', skill: 'smithing', consumes: [{ item: 'Copper Ore', count: 2 }, { item: 'Coal', count: 1 }], tools: ['hearth', 'tongs'] },
    { name: 'Bronze Ingot', discipline: 'materials', skill: 'smithing', consumes: [{ item: 'Copper Ingot', count: 1 }, { item: 'Tin Ore', count: 1 }, { item: 'Coal', count: 1 }], tools: ['hearth', 'tongs'] },
    { name: IRON, discipline: 'materials', skill: 'smithing', consumes: [{ item: 'Iron Ore', count: 2 }, { item: 'Coal', count: 1 }], tools: ['hearth', 'tongs'] },
    { name: 'Steel Ingot', discipline: 'materials', skill: 'smithing', consumes: [{ item: IRON, count: 1 }, { item: 'Coal', count: 2 }], tools: ['hearth', 'tongs', 'anvil', 'hammer'] },
    { name: 'Silver Ingot', discipline: 'materials', skill: 'smithing', consumes: [{ item: 'Silver Ore', count: 2 }, { item: 'Coal', count: 1 }], tools: ['hearth', 'tongs'] },
    { name: 'Leather', discipline: 'materials', skill: 'crafting', consumes: [{ item: 'Raw Hide', count: 1 }, { item: 'Curing salt', count: 1 }], tools: ['leatherwork'] },
    { name: 'Bowstring', discipline: 'materials', skill: 'crafting', consumes: [{ item: 'Raw Hide', count: 1 }], tools: ['leatherwork'] },
    /* Glass, for lanterns and marbles, and the vials every potion is bottled in. */
    { name: 'Glass', discipline: 'materials', skill: 'crafting', consumes: [{ item: 'Stone', count: 2 }, { item: 'Coal', count: 1 }], tools: ['hearth', 'glassblowing'] },
    { name: 'Glass Vial', discipline: 'materials', skill: 'crafting', consumes: [{ item: 'Glass', count: 1 }], tools: ['hearth', 'glassblowing'] }
];

/** Whether the smithy will make this at all. See *What cannot be made*. */
export const isForgeable = (item: Item): boolean =>
    (item.category === 'Weapon' || item.category === 'Armor')
    && !item.id.includes('~')
    && (item.tier ?? 'common') === 'common'
    && !item.magic
    && !item.element
    && !item.id.startsWith('crafted_')
    /* Alchemy rather than smithing: they are made on the medicine bench (`Apothecary.ts`). */
    && !/exploding potion|greek fire/i.test(item.name);

/** How many units of metal or hide a piece of this weight takes: one a `per` pounds, 1 to `most`. */
const unitsFor = (weight: number, per: number, most: number): number =>
    Math.max(1, Math.min(most, Math.round(weight / per)));

/** The metal a name asks for. Iron unless it says otherwise. */
const metalOf = (name: string): string => {
    if (/bronze|brass|hoplon|aspis|greek/i.test(name)) return 'Bronze Ingot';
    if (/silver/i.test(name)) return 'Silver Ingot';
    if (/steel|katana|tachi|plate|lorica|samurai|cataphract|armet|great helm|close helm|visored/i.test(name)) return 'Steel Ingot';
    return IRON;
};

const blueprint = (
    item: Item,
    discipline: Discipline,
    skill: string,
    consumes: Array<[string, number]>,
    tools: ToolRole[]
): Blueprint => ({
    name: item.name,
    discipline,
    skill,
    consumes: consumes.filter(([, count]) => count > 0).map(([name, count]) => ({ item: name, count })),
    tools
});

/*
 * Weapons, most specific shape first. Each rule is the name it answers to and what it is made
 * of; `twin` doubles the metal for the paired weapons (Twin Blades, Dual Daggers).
 */
const weaponBlueprint = (item: Item): Blueprint => {
    const name = item.name;
    const w = item.weight;
    const twin = /twin|dual|paired|double scimitars/i.test(name) ? 2 : 1;
    const metal = metalOf(name);
    const make = (consumes: Array<[string, number]>, tools: ToolRole[]) =>
        blueprint(item, 'weapons', 'weaponsmith', consumes, tools);

    if (/broken bottle/i.test(name)) return make([['Flask', 1]], []);
    if (/catapult stone/i.test(name)) return make([['Stone', 4]], ['chisel']);
    if (/riverworn stones/i.test(name)) return make([['Stone', 2], ['Leather', 1]], ['leatherwork']);
    if (/lead shot/i.test(name)) return make([['Tin Ore', 2], ['Leather', 1]], ['hearth', 'leatherwork']);
    if (/arrows|bolts|quarrels|ballista bolt/i.test(name)) {
        return make([['Timber', 1], [metal, 1], ['Feathers', 2]], ['carpentry', 'anvil', 'hammer']);
    }
    if (/crossbow/i.test(name)) {
        return make([['Timber', 1], [metal, unitsFor(w, 6, 3)], ['Bowstring', 1], ['Nails / Rivets', /repeating/i.test(name) ? 1 : 0]],
            ['carpentry', 'anvil', 'hammer']);
    }
    if (/bow\b/i.test(name)) {
        return make([['Timber', unitsFor(w, 1.5, 2)], ['Bowstring', 1], ['Leather', w > 2.5 ? 1 : 0]], ['carpentry']);
    }
    if (/lute|lyre|harp/i.test(name)) {
        return make([['Timber', 2], ['Bowstring', 2]], ['carpentry']);
    }
    if (/blowgun|boomerang|chair leg|club|nunchaku|tonfa|staff/i.test(name)) {
        return make([['Timber', unitsFor(w, 4, 2)], ['Leather', /nunchaku/i.test(name) ? 1 : 0]], ['carpentry']);
    }
    if (/net\b/i.test(name)) return make([['Wool', 3]], ['sewing']);
    if (/bolas/i.test(name)) return make([['Stone', 2], ['Leather', 1]], ['leatherwork']);
    if (/sling/i.test(name)) return make([['Leather', 1]], ['leatherwork']);
    if (/whip|cat-o/i.test(name) && !/chain/i.test(name)) {
        return make([['Leather', 2], ['Nails / Rivets', /cat-o/i.test(name) ? 1 : 0]], ['leatherwork']);
    }
    if (/chain/i.test(name)) return make([[metal, unitsFor(w, 3, 4)]], ['hearth', 'anvil', 'hammer', 'pliers']);
    if (/knuckles|gauntlets|claws|katars/i.test(name)) {
        return make([[metal, unitsFor(w, 2, 3) * twin], ['Leather', 1]], ['hearth', 'anvil', 'hammer', 'whetstone']);
    }
    if (/siege hammer/i.test(name)) return make([[metal, 6], ['Timber', 2]], ['hearth', 'anvil', 'hammer', 'tongs']);
    if (/frying pan|crowbar/i.test(name)) return make([[metal, unitsFor(w, 3, 2)]], ['hearth', 'anvil', 'hammer']);
    if (/spear|javelin|pike|halberd|glaive|naginata|bardiche|trident|lance|pitchfork|shovel|scepter|kama/i.test(name)) {
        return make([[metal, unitsFor(w, 6, 3)], ['Timber', unitsFor(w, 6, 2)]], ['hearth', 'anvil', 'hammer', ...(w >= 10 ? ['tongs' as const] : [])]);
    }
    if (/axe|hatchet|mace|morningstar|flail|hammer|maul|bonecrusher/i.test(name)) {
        return make([[metal, unitsFor(w, 5, 5) * twin], ['Timber', 1]],
            ['hearth', 'anvil', 'hammer', ...(w >= 10 ? ['tongs' as const] : []), ...(/axe|hatchet/i.test(name) ? ['whetstone' as const] : [])]);
    }
    /* Everything with an edge: swords, daggers, knives, throwing stars. */
    const grip = /shuriken|chakram|throwing knives|bandolier/i.test(name) ? 0 : 1;
    return make([[metal, unitsFor(w, 4, 5) * twin], ['Leather', grip * twin]],
        ['hearth', 'anvil', 'hammer', 'whetstone', ...(w >= 8 ? ['tongs' as const] : [])]);
};

/* Armour, by what it is made of first and where it is worn second. */
const armourBlueprint = (item: Item): Blueprint => {
    const name = item.name;
    const w = item.weight;
    const metal = metalOf(name);
    const make = (consumes: Array<[string, number]>, tools: ToolRole[]) =>
        blueprint(item, 'armour', 'armorer', consumes, tools);
    const forge: ToolRole[] = ['hearth', 'anvil', 'hammer', ...(w >= 20 ? ['tongs' as const] : [])];

    if (/shield|buckler|pavise|scutum|targe|aspis|hoplon|adarga/i.test(name)) {
        if (/wicker/i.test(name)) return make([['Timber', 1]], ['carpentry']);
        if (/rawhide/i.test(name)) return make([['Raw Hide', 2], ['Timber', 1]], ['carpentry', 'leatherwork']);
        if (/wooden|targe|adarga|round/i.test(name)) return make([['Timber', unitsFor(w, 4, 3)], ['Leather', 1]], ['carpentry']);
        return make([['Timber', unitsFor(w, 6, 3)], [metal, unitsFor(w, 5, 3)], ['Leather', 1], ['Nails / Rivets', 1]],
            ['carpentry', 'anvil', 'hammer']);
    }
    /* The class hats: felt and cloth, and a crown of leaves on a twist of wood. */
    if (/leaf crown/i.test(name)) return make([['Timber', 1], ['Wild Greens', 2]], ['carpentry']);
    if (/wizard.s hat|headband/i.test(name)) return make([['Wool', /hat/i.test(name) ? 2 : 1]], ['sewing']);
    /* Leather soles, wool inside, and the buckles greased so nothing clinks. */
    if (/muffled/i.test(name)) {
        return make([['Leather', 2], ['Wool', 1], ['Grease / Oil for squeaky hinges', 1]], ['leatherwork', 'sewing']);
    }
    if (/robe|uniform|cloak|hood|padded|ballistic|slipper/i.test(name)) {
        return make([['Wool', unitsFor(w, 2, 4)], ['Leather', /ballistic/i.test(name) ? 1 : 0]], ['sewing']);
    }
    if (/fur-lined/i.test(name)) return make([['Raw Hide', 1], ['Wool', 1]], ['leatherwork', 'sewing']);
    if (/hide armor|mongol|celtic/i.test(name)) return make([['Raw Hide', unitsFor(w, 4, 4)], ['Leather', 1]], ['leatherwork']);
    if (/studded/i.test(name)) return make([['Leather', unitsFor(w, 4, 4)], ['Nails / Rivets', 1]], ['leatherwork', 'hammer']);
    if (/leather|^cap$|bracers/i.test(name)) return make([['Leather', unitsFor(w, 4, 4)]], ['leatherwork']);
    if (/coif|chain|ring mail|byrnie|arabian mail/i.test(name)) {
        return make([[metal, unitsFor(w, 5, 5)], ['Leather', 1]], ['hearth', 'anvil', 'pliers']);
    }
    if (/scale|lamellar|splint|banded|brigandine|jack of plates|coat of plates|tactical|gladiator/i.test(name)) {
        return make([[metal, unitsFor(w, 6, 5)], ['Leather', 2], ['Nails / Rivets', 1]], [...forge, 'leatherwork']);
    }
    /* Plate, helmets and the pieces for arms and legs. */
    return make([[metal, unitsFor(w, 7, 6)], ['Leather', 1], ['Nails / Rivets', w >= 15 ? 1 : 0]], forge);
};

/** The recipe for a weapon or a piece of armour, worked out from it. `null` if it cannot be made. */
export const blueprintFor = (item: Item): Blueprint | null => {
    if (!isForgeable(item)) return null;
    return item.category === 'Weapon' ? weaponBlueprint(item) : armourBlueprint(item);
};

/**
 * Every recipe outside the kitchen for this catalogue: the materials, the weapons and armour
 * worked out from it, and the hand-written gear (`Gear.ts`) and medicine (`Apothecary.ts`).
 */
export const smithyFor = (items: Item[]): Blueprint[] => {
    const seen = new Set<string>();
    const made = items
        .map(blueprintFor)
        .filter((one): one is Blueprint => one !== null);
    /*
     * One recipe a name. The catalogue has two Chakrams, and a Crowbar filed as a weapon beside
     * one filed as a tool; a recipe makes things by name, so one of each is all there can be.
     */
    return [...REFINING, ...made, ...GEAR, ...APOTHECARY]
        .filter(one => (seen.has(one.name) ? false : (seen.add(one.name), true)));
};
