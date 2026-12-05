/**
 * The smithy — weapons, armour and the materials they are made from.
 *
 * Recipes are worked out from the catalogue by rule, so the first block checks the rules
 * against the whole real catalogue: everything that should be makeable is, nothing magic is,
 * and every recipe names things that exist.
 */

import { smithyFor, blueprintFor, isForgeable, REFINING, TOOL_ROLES, Blueprint } from '../data/Smithy';
import {
    make, canMake, shortfallFor, toolFor, blueprintTier, craftDifficulty, craftChance, stockOf, countOf
} from '../utils/Workshop';
import { ALL_ITEMS } from '../../items/data';
import { Item } from '../../items/types/Item';
import { withTiers } from '../../items/utils/Tiers';
import { makeCharacter } from '../../../test/characterFactory';
import { conveyanceById } from '../../party/types/Conveyance';
import { BASE_CHARTER } from '../../bases/utils/Founding';

const ITEMS = withTiers(ALL_ITEMS);
const RECIPES = smithyFor(ITEMS);

const named = (name: string): Item => {
    const item = ITEMS.find(one => one.name === name && !one.id.includes('~'));
    if (!item) throw new Error(`No item called ${name}`);
    return item;
};
const recipe = (name: string): Blueprint => {
    const found = RECIPES.find(one => one.name === name);
    if (!found) throw new Error(`No recipe for ${name}`);
    return found;
};
const carrying = (...pairs: Array<[string, number]>) =>
    pairs.map(([name, quantity]) => ({ itemId: named(name).id, quantity }));

afterEach(() => jest.restoreAllMocks());

describe('what the smithy makes', () => {
    it('has a recipe for every plain weapon and piece of armour', () => {
        const without = ALL_ITEMS.filter(isForgeable).filter(item => !RECIPES.some(one => one.name === item.name));
        expect(without.map(item => item.name)).toEqual([]);
        expect(RECIPES.filter(one => one.discipline === 'weapons').length).toBeGreaterThan(90);
        expect(RECIPES.filter(one => one.discipline === 'armour').length).toBeGreaterThan(85);
    });

    /** Asked for: magic cannot be made. Here that is a tier above Common, or an element. */
    it('makes nothing magic', () => {
        ['Vorpal Sword', 'Flame-tongue Sword', 'Elven Chain', 'Quiver of Fire Arrows', 'Dragon Scale Mail']
            .forEach(name => expect(blueprintFor(named(name))).toBeNull());
        expect(ALL_ITEMS.filter(item => item.tier && item.tier !== 'common')
            .some(item => RECIPES.some(one => one.name === item.name))).toBe(false);
    });

    it('names only things the catalogue has, as materials and as tools', () => {
        const names = new Set(ALL_ITEMS.map(item => item.name));
        /* A cart is the party's rather than an item, so it is named by its conveyance instead. */
        const asked = RECIPES.flatMap(one => [...(one.conveyance ? [] : [one.name]), ...one.consumes.map(c => c.item)]);
        RECIPES.filter(one => one.conveyance)
            .forEach(one => expect(conveyanceById(one.conveyance as string)?.name).toBe(one.name));
        expect([...new Set(asked)].filter(name => !names.has(name))).toEqual([]);
        expect(Object.values(TOOL_ROLES).flatMap(role => role.items).filter(name => !names.has(name))).toEqual([]);
        RECIPES.forEach(one => one.consumes.forEach(c => expect(c.count).toBeGreaterThan(0)));
    });

    it('works recipes out from what a thing is', () => {
        const sword = recipe('Longsword');
        expect(sword.skill).toBe('weaponsmith');
        expect(sword.consumes).toEqual(expect.arrayContaining([{ item: 'Iron ingots / Bars', count: 2 }, { item: 'Leather', count: 1 }]));
        expect(sword.tools).toEqual(expect.arrayContaining(['anvil', 'hammer']));

        expect(recipe('Greatsword').consumes[0].count).toBeGreaterThan(sword.consumes[0].count);
        expect(recipe('Longbow').consumes.map(c => c.item)).toEqual(expect.arrayContaining(['Timber', 'Bowstring']));
        expect(recipe('Full Plate').skill).toBe('armorer');
        expect(recipe('Full Plate').consumes[0].item).toBe('Steel Ingot');
        expect(recipe('Hoplon').consumes.map(c => c.item)).toContain('Bronze Ingot');
        expect(recipe('Leather Armor').tools).toEqual(['leatherwork']);
    });

    it('refines ore into the ingots everything else uses', () => {
        expect(REFINING.map(one => one.name)).toEqual(expect.arrayContaining(['Iron ingots / Bars', 'Steel Ingot', 'Leather']));
        expect(recipe('Iron ingots / Bars').consumes.map(c => c.item)).toContain('Iron Ore');
    });

    it('counts tools in the tier, and is harder the higher it is', () => {
        expect(blueprintTier(recipe('Leather Armor'))).toBe(2);
        expect(craftDifficulty(blueprintTier(recipe('Full Plate'))))
            .toBeGreaterThan(craftDifficulty(blueprintTier(recipe('Leather Armor'))));
    });
});

describe('tools', () => {
    it('lets the travelling forge kit stand in for the anvil, the hammer, the tongs and the hearth', () => {
        const smith = makeCharacter({ inventoryItems: carrying(['Smithing tools (miniature forge kit)', 1]) });
        (['hearth', 'anvil', 'hammer', 'tongs'] as const)
            .forEach(role => expect(toolFor(role, [smith], ITEMS)?.name).toBe('Smithing tools (miniature forge kit)'));
        expect(toolFor('whetstone', [smith], ITEMS)).toBeNull();
    });

    it('counts a tool in hand as well as one in a pack', () => {
        const smith = makeCharacter({ equipment: { utility: named('Hammer').id } });
        expect(toolFor('hammer', [smith], ITEMS)?.holder.id).toBe(smith.id);
    });
});

describe('making something', () => {
    const leatherArmour = recipe('Leather Armor');

    it('takes materials from the whole party, the crafter first, keeps the tools, and gives the piece to the crafter', () => {
        const wren = makeCharacter({ id: 'wren', name: 'Wren', attributes: { dexterity: 2 }, inventoryItems: carrying(['Leather', 2], ['Leatherworking tools', 1]) });
        const bram = makeCharacter({ id: 'bram', name: 'Bram', inventoryItems: carrying(['Leather', 4]) });

        jest.spyOn(Math, 'random').mockReturnValue(0.999);
        const result = make({ crafter: wren, party: [wren, bram], blueprint: leatherArmour, items: ITEMS, roll: () => 0.3 });

        expect(result.succeeded).toBe(true);
        const [bramAfter, wrenAfter] = result.changed;
        expect(countOf(stockOf([wrenAfter], ITEMS), 'Leather')).toBe(0);
        expect(countOf(stockOf([bramAfter], ITEMS), 'Leather')).toBe(3);
        expect(countOf(stockOf([wrenAfter], ITEMS), 'Leatherworking tools')).toBe(1);
        expect(countOf(stockOf([wrenAfter], ITEMS), 'Leather Armor')).toBe(1);
        /* Nothing passed in was changed. */
        expect(countOf(stockOf([wren, bram], ITEMS), 'Leather')).toBe(6);
    });

    it('makes a finer piece on a roll well clear of what was needed', () => {
        const wren = makeCharacter({ attributes: { dexterity: 10 }, inventoryItems: carrying(['Leather', 3], ['Leatherworking tools', 1]) });
        const result = make({ crafter: wren, party: [wren], blueprint: leatherArmour, items: ITEMS, roll: () => 0.99 });
        expect(result.made?.name).toBe('Uncommon Leather Armor');
        expect(result.entry).toContain('a fine Uncommon Leather Armor');
    });

    it('ruins one material on a failure and keeps the rest, tools included', () => {
        const wren = makeCharacter({ attributes: { dexterity: 0 }, inventoryItems: carrying(['Leather', 3], ['Leatherworking tools', 1]) });
        const result = make({ crafter: wren, party: [wren], blueprint: leatherArmour, items: ITEMS, roll: () => 0 });
        expect(result.succeeded).toBe(false);
        expect(result.spoiled).toBe('Leather');
        const after = result.changed[0];
        expect(countOf(stockOf([after], ITEMS), 'Leather')).toBe(2);
        expect(countOf(stockOf([after], ITEMS), 'Leatherworking tools')).toBe(1);
    });

    it('refuses before any dice when a material or a tool is missing, and says which', () => {
        const wren = makeCharacter({ inventoryItems: carrying(['Leather', 3]) });
        expect(canMake(leatherArmour, [wren], ITEMS)).toBe(false);
        expect(shortfallFor(leatherArmour, [wren], ITEMS).tools).toEqual(['leatherwork']);
        const result = make({ crafter: wren, party: [wren], blueprint: leatherArmour, items: ITEMS, roll: () => 0.99 });
        expect(result.ok).toBe(false);
        expect(result.entry).toBe('Still needed: leatherworking tools.');
    });

    it('trains the skill the recipe names, and is likelier for a better crafter', () => {
        jest.spyOn(Math, 'random').mockReturnValue(0);
        const wren = makeCharacter({ inventoryItems: carrying(['Leather', 3], ['Leatherworking tools', 1]) });
        const result = make({ crafter: wren, party: [wren], blueprint: leatherArmour, items: ITEMS, roll: () => 0.6 });
        expect(result.changed[0].skills.armorer?.level).toBe(1);

        const trained = makeCharacter();
        trained.skills.armorer = { level: 8, bonus: 0, experience: 0 };
        expect(craftChance(trained, recipe('Full Plate'), ITEMS)).toBeGreaterThan(craftChance(makeCharacter(), recipe('Full Plate'), ITEMS));
    });
});

describe('tools, gear and medicine', () => {
    const GEAR_CATEGORIES = new Set(['General Gear', 'Survival Gear', 'Exploration Tools', 'Intrusion Tools',
        'Medical Supplies', 'Crafting Tools', 'Worker Tools', 'Trade Goods', 'Social Items']);

    /**
     * Papers a town issues, which nobody can make for themselves. The Base Charter is bought
     * from a reeve or a clerk so that founding a base is a decision (see the base plan).
     */
    const ISSUED = new Set([BASE_CHARTER]);

    /** Asked for: everything that is not raw and not magic can be made. */
    it('has a recipe for every piece of gear that is not magic', () => {
        const without = ALL_ITEMS
            .filter(item => GEAR_CATEGORIES.has(item.category) && !item.magic && !ISSUED.has(item.name))
            .filter(item => !RECIPES.some(one => one.name === item.name));
        expect(without.map(item => item.name)).toEqual([]);
    });

    /** And the one exception to *no magic*: simple potions. */
    it('makes simple potions and no other magic', () => {
        const magic = RECIPES.filter(one => ALL_ITEMS.find(item => item.name === one.name)?.magic).map(one => one.name);
        expect(magic.sort()).toEqual([
            'Antidote', 'Cleansing Draught', 'Draught of Mending', 'Flask of Lamp Oil', 'Potion of Healing', 'Vial of Venom'
        ]);
        expect(RECIPES.some(one => one.name === 'Flask of Fire')).toBe(false);
    });

    it('puts each on its own bench, with the skill that suits it', () => {
        expect(recipe('Tent (canvas or hide)').discipline).toBe('gear');
        expect(recipe('Lockpicks').skill).toBe('smithing');
        expect(recipe('Rope (silk or hemp, 50 ft)').skill).toBe('crafting');
        expect(recipe('Potion of Healing')).toEqual(expect.objectContaining({ discipline: 'medicine', skill: 'alchemy' }));
        expect(recipe('Salves & poultices (herbal only)').skill).toBe('herbalism');
        expect(recipe('Bandages').skill).toBe('medicine');
        expect(recipe('Exploding Potion').discipline).toBe('medicine');
    });

    it('names each recipe once', () => {
        const names = RECIPES.map(one => one.name);
        expect(new Set(names).size).toBe(names.length);
    });

    /** A party starting from ore and timber can work its way up: nothing needs itself to be made. */
    it('never needs the thing it makes', () => {
        RECIPES.forEach(one => {
            expect(one.consumes.map(c => c.item)).not.toContain(one.name);
            one.tools.forEach(role => expect(TOOL_ROLES[role].items.filter(name => name !== one.name)).not.toEqual([]));
        });
    });

    it('bottles a potion from herbs, in glass, with an alchemist’s tools to hand', () => {
        const brewer = makeCharacter({
            attributes: { knowledge: 6 },
            inventoryItems: carrying(['Healing Moss', 2], ['Fresh Water', 1], ['Glass Vial', 1],
                ["Alchemist's tools (non-magical use)", 1], ['Water boiling pot', 1])
        });
        const result = make({ crafter: brewer, party: [brewer], blueprint: recipe('Potion of Healing'), items: ITEMS, roll: () => 0.5 });
        expect(result.succeeded).toBe(true);
        expect(result.made?.name).toBe('Potion of Healing');
        expect(countOf(stockOf(result.changed, ITEMS), 'Glass Vial')).toBe(0);
        expect(countOf(stockOf(result.changed, ITEMS), "Alchemist's tools (non-magical use)")).toBe(1);
    });
});

describe('medical kits and stealth gear', () => {
    /** Asked for: the loose medical and stealth items get a use, as parts of something better. */
    it('uses every loose medical instrument and both stealth sundries as an ingredient', () => {
        const used = new Set(RECIPES.flatMap(one => one.consumes.map(c => c.item)));
        ['Tourniquet', 'Splint', 'Sewing needle (for wounds)', 'Alcohol (cleaning wounds)',
            'Salves & poultices (herbal only)', 'Tweezers / Forceps', 'Bone saw', 'Sling (for arms)',
            'Surgical scalpel / Knife', 'Smoke sticks (visibility manipulation)', 'Grease / Oil for squeaky hinges']
            .forEach(name => expect(used).toContain(name));
    });

    it('builds each medical kit from the one below it', () => {
        expect(recipe("Physician's Kit").consumes.map(c => c.item)).toContain('Field Dressing Kit');
        expect(recipe("Surgeon's Kit").consumes.map(c => c.item)).toContain("Physician's Kit");
        expect(recipe('Field Dressing Kit').skill).toBe('medicine');
    });

    it('makes the muffled boots and the nightrunner’s kit from the stealth sundries', () => {
        expect(recipe('Muffled Boots').consumes.map(c => c.item)).toContain('Grease / Oil for squeaky hinges');
        expect(recipe("Nightrunner's Kit").consumes.map(c => c.item))
            .toEqual(expect.arrayContaining(['Smoke sticks (visibility manipulation)', 'Grease / Oil for squeaky hinges']));
    });
});

describe('carts', () => {
    /** Asked for: a cart from the harness, pack saddle, horseshoes, grease, wagon tools and nails. */
    it('builds a hand cart and a wagon from the cart-making goods', () => {
        const used = [...recipe('Hand cart').consumes, ...recipe('Covered wagon').consumes].map(c => c.item);
        ['Harness / Reins', 'Pack saddle', 'Spare horseshoes', 'Cart grease', 'Nails or iron spikes']
            .forEach(name => expect(used).toContain(name));
        expect(recipe('Covered wagon').tools).toContain('wagonwright');
        expect(TOOL_ROLES.wagonwright.items).toEqual(['Wagon tools']);
    });

    it('gives the party the cart, and puts nothing in the crafter’s pack', () => {
        const wright = makeCharacter({
            attributes: { dexterity: 8 },
            inventoryItems: carrying(['Timber', 3], ['Nails or iron spikes', 2], ['Cart grease', 1],
                ["Carpenter's tools", 1], ['Hammer', 1])
        });
        const result = make({ crafter: wright, party: [wright], blueprint: recipe('Hand cart'), items: ITEMS, roll: () => 0.5 });

        expect(result.succeeded).toBe(true);
        expect(result.conveyance).toBe('hand_cart');
        expect(result.made).toBeUndefined();
        const after = result.changed[0];
        expect(countOf(stockOf([after], ITEMS), 'Timber')).toBe(0);
        expect(countOf(stockOf([after], ITEMS), "Carpenter's tools")).toBe(1);
        expect(after.inventory.items.some(entry => ITEMS.find(item => item.id === entry.itemId)?.name === 'Hand cart')).toBe(false);
    });
});
