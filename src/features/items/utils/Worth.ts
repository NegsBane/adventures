/**
 * What a thing is worth that the catalogue gives no price: nearly six hundred of its things.
 *
 * One fallback served them all, so chalk, a sledgehammer and a grappling hook cost the same three
 * silver and six copper, and so did a battle-axe and an egg. The worth is worked out here from what
 * a thing is: weapons by how hard they hit and what they weigh, armor by what it stops, food by
 * weight and kind. Tools and small gear have no number that says it, so they are a list.
 *
 * ## The economy stays about where it is
 *
 * The scale is that of the prices the catalogue has: a longsword is 15 gold, a loaf 2 silver. What
 * a party finds and sells is mostly arms, so a trader gives less for those than the usual share
 * (`secondHand`): what comes out of a ruin has been used, and a purse fills about as it did.
 *
 * Everything is in copper: ten to a silver, a hundred to a gold.
 */

import { Item, Price } from '../types/Item';
import { ALL_ITEMS } from '../data';
import { TIER_PRICE, tierOf } from './Tiers';

const copper = (price: Price): number => price.copper + price.silver * 10 + price.gold * 100;
const toPrice = (worth: number): Price => {
    const all = Math.max(1, Math.round(worth));
    return { gold: Math.floor(all / 100), silver: Math.floor((all % 100) / 10), copper: all % 10 };
};

/** To a number a trader would say: whole coppers under 2 silver, then half silvers, silvers, half golds. */
const round = (worth: number): number => {
    const step = worth < 20 ? 1 : worth < 60 ? 5 : worth < 300 ? 10 : 50;
    return Math.max(1, Math.round(worth / step) * step);
};

/** Things by their names: what each is, how it is made, and what it is made of, as one price. */
const BY_NAME: Array<[RegExp, number]> = [
    /* What a party makes when it has nothing: nobody pays for that */
    [/^crude /i, 8],
    /* Small and cheap */
    [/^chalk$/i, 2], [/^chalk or wax/i, 4], [/candle stubs/i, 3], [/charcoal sticks/i, 15], [/needle & thread/i, 6], [/sewing needle/i, 5],
    [/signal whistle/i, 8], [/empty sacks/i, 7], [/handkerchief/i, 9], [/soap/i, 5], [/comb/i, 12], [/black cloth/i, 25], [/bandana/i, 14],
    [/dust pouch/i, 11], [/fake coin/i, 30], [/tripwire/i, 16], [/grease/i, 13], [/bait pouch/i, 10], [/fishing line/i, 13],
    [/scent masker/i, 18], [/animal call/i, 22], [/animal bell/i, 28], [/herbal pouch/i, 24], [/cart grease/i, 17], [/feed bag/i, 21],
    [/glass marbles/i, 35], [/ball bearings/i, 70], [/plumb line/i, 19], [/measuring cord/i, 45],
    /* Fire and light */
    [/torches/i, 12], [/tinderbox/i, 40], [/flint and steel/i, 30], [/oil flask/i, 26], [/^lantern/i, 160], [/smoke sticks/i, 90],
    /* Packs, beds and pots */
    [/^backpack/i, 120], [/^bedroll/i, 80], [/^blanket$/i, 55], [/^blanket roll/i, 60], [/^tent\b/i, 450], [/bed mat/i, 45], [/waterskin/i, 50],
    [/mess kit/i, 65], [/cooking pot/i, 110], [/water boiling pot/i, 95], [/cooking spit/i, 82], [/raincatcher/i, 48], [/water purifier/i, 75],
    [/folding stool/i, 70], [/leather belt/i, 60], [/map case/i, 85], [/scroll case/i, 90], [/saddlebags/i, 230], [/coin pouch/i, 20],
    /* Fine or rare */
    [/^compass/i, 1200], [/^small mirror$/i, 180], [/mirror on stick/i, 140], [/notebook/i, 130], [/spellbook/i, 2500], [/signet ring/i, 600],
    [/wax seal/i, 55], [/paper sheets/i, 40], [/official writs/i, 350], [/musical instrument/i, 800], [/dice/i, 32], [/^flask/i, 45],
    [/pipe & tobacco/i, 48], [/perfume/i, 500], [/disguise/i, 260], [/sewing kit/i, 42],
    /* Rope, iron and climbing */
    [/^rope/i, 100], [/grappling hook/i, 140], [/climbing spikes/i, 95], [/ice axe/i, 260], [/10-foot pole/i, 18], [/^crowbar/i, 87],
    [/pry bar/i, 65], [/pickaxe \//i, 220], [/folding shovel/i, 130], [/trowel/i, 38], [/sledgehammer/i, 320], [/pulley/i, 280], [/ladder/i, 170],
    [/snowshoes/i, 150], [/camouflage/i, 190], [/tether rope/i, 34], [/meat hooks/i, 36], [/snare/i, 58], [/fishing kit/i, 72],
    [/hunting knife/i, 105], [/curing salt/i, 46], [/mortar/i, 78],
    /* For doors that are not one's own */
    [/lockpicks/i, 380], [/skeleton keys/i, 700], [/glass cutter/i, 420], [/wire saw/i, 165], [/ear horn/i, 115], [/nightrunner/i, 1500],
    /* The healer's */
    [/^bandages/i, 25], [/tourniquet/i, 20], [/^splint$/i, 15], [/alcohol/i, 44], [/salves/i, 68], [/tweezers/i, 52], [/bone saw/i, 200],
    [/arm sling/i, 14], [/herb grinder/i, 62], [/scalpel/i, 175], [/field dressing kit/i, 300], [/physician's kit/i, 900], [/surgeon's kit/i, 1600],
    /* A craft's own */
    [/^hammer/i, 75], [/^mallet/i, 35], [/^chisel/i, 55], [/^tongs/i, 70], [/^pliers/i, 80], [/^awl/i, 28], [/nails or iron/i, 45], [/nails \//i, 50],
    [/handsaw/i, 145], [/wrench/i, 900], [/carpenter's tools/i, 650], [/tinker's tools/i, 750], [/smithing tools/i, 1300], [/alchemist's tools/i, 1500],
    [/leatherworking/i, 480], [/glassblower/i, 340], [/^anvil/i, 1800], [/bellows/i, 360], [/forge tongs/i, 88], [/coal pouch/i, 42], [/files/i, 98],
    [/grindwheel/i, 240], [/^whetstone/i, 24], [/bucket/i, 33], [/wagon tools/i, 520], [/harness/i, 310], [/pack saddle/i, 560], [/horseshoes/i, 125],
    /* What is dug, cut and gathered */
    [/^timber/i, 30], [/^stone$/i, 14], [/^clay/i, 12], [/^coal$/i, 22], [/^tar$/i, 36], [/copper ore/i, 38], [/tin ore/i, 42], [/iron ore/i, 50], [/silver ore/i, 130],
    [/iron ingots/i, 95], [/copper ingot/i, 85], [/bronze ingot/i, 105], [/steel ingot/i, 210], [/silver ingot/i, 400], [/rough gems/i, 420],
    [/raw hide/i, 34], [/^leather$/i, 66], [/^wool/i, 26], [/feathers/i, 16], [/bowstring/i, 32], [/^glass$/i, 56], [/glass vial/i, 27],
    [/healing moss/i, 40], [/feverfew/i, 35], [/nightshade/i, 92]
];

/** Food by what it is, in copper for a pound of it. The first word that fits decides. */
const FOOD: Array<[RegExp, number]> = [
    [/water/i, 1], [/^salt$|mustard|herbal mix|horseradish/i, 90], [/brandy/i, 90], [/wine|mead/i, 40], [/ale|lager|cider|grog|cordial/i, 16], [/tea|vinegar/i, 14],
    [/milk/i, 8], [/honey(?!-| c)/i, 60], [/butter|cream|curds|lard/i, 28], [/cheese/i, 30], [/egg(?! noodle)/i, 20], [/confit|venison|pheasant|partridge|quail|boar|bear/i, 34],
    [/pie|tart|turnover|cake|gingerbread|shortbread|bun|roll|sauce|spread|paste|pickle/i, 36], [/jerky|smoked|bacon|sausage|ham|salt pork|confit/i, 32],
    [/oyster|mussel|clam/i, 22], [/trout|carp|herring|fish|sardine|cod/i, 20], [/chicken|beef|pork|lamb|goose|rabbit|mutton/i, 26],
    [/walnut|hazelnut|chestnut|nuts/i, 34], [/dried|raisin|fig|pomegranate|grape|cherr/i, 44], [/apple|pear|plum|melon|berr/i, 14],
    [/stew|soup|broth|chowder|pottage|porridge|mash/i, 12], [/bread|loaves|trencher|hardtack|noodle|dumpling|spaetzle|rice/i, 13],
    [/ration/i, 40], [/garlic|mushroom|spinach/i, 24]
];
/** Roots and greens: whatever is left. */
const GREENS = 8;

/** The mean of what its dice roll: *2d6+1* is 8. Nothing that can be read: 2. */
const meanOf = (damage: string | undefined): number => {
    const dice = /(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?/i.exec(damage ?? '');
    if (!dice) return 2;
    const [, count, sides, sign, more] = dice;
    return Number(count) * (Number(sides) + 1) / 2 + (more ? Number(more) * (sign === '-' ? -1 : 1) : 0);
};

/** What a weapon is made to do beside hitting: something to grip, or a mechanism. */
const craftOf = (name: string): number => {
    if (/chair leg|broken bottle|frying pan|pitchfork|shovel|crowbar|catapult stone|bolas|^net$|^sling$|wooden staff/i.test(name)) return 0.12;
    if (/crossbow/i.test(name)) return 1.7;
    if (/bow/i.test(name)) return 1.3;
    if (/sword|blade|katana|tachi|rapier|sabre|scimitar|falchion|cutlass|estoc|gladius/i.test(name)) return 1.3;
    if (/club|staff|whip|sling|boomerang|nunchaku|tonfa|blowgun|knuckles/i.test(name)) return 0.45;
    return 0.85;
};

const weaponWorth = (item: Item): number => (55 * meanOf(item.damage) ** 1.35 + 18 * item.weight) * craftOf(item.name);

/** Armor by what it stops, and by the metal in it. */
const armorWorth = (item: Item): number => {
    const value = item.armorValue ?? 0;
    if (value === 0) return /robe|uniform/i.test(item.name) ? 700 + 20 * item.weight : 90 + 40 * item.weight;
    const soft = /leather|hide|padded|cap$|rawhide|wicker|wooden|cloak|bracers|bark/i.test(item.name);
    return (60 * value ** 1.5 + 28 * item.weight) * (soft ? 0.5 : 1);
};

const foodWorth = (item: Item): number => {
    const each = FOOD.find(([name]) => name.test(item.name))?.[1] ?? GREENS;
    /* Something small still takes a hand to make. */
    return each * Math.max(0.35, item.weight) + 2;
};

/** No worth is worked out to be more than the dearest thing that has a price: 450 gold. */
const DEAREST = 45_000;

const CATEGORY: Partial<Record<Item['category'], number>> = {
    'General Gear': 60, 'Crafting Tools': 110, 'Survival Gear': 70, 'Exploration Tools': 90, 'Intrusion Tools': 180,
    'Medical Supplies': 80, 'Trade Goods': 90, 'Social Items': 120, 'Worker Tools': 120, Materials: 45
};

/** The thing under a finer one's name: *Masterwork Mace* is priced as the mace, and then as masterwork. */
const plainOf = (item: Item): Item => (item.baseId && item.baseId !== item.id ? CATALOGUE.get(item.baseId) ?? item : item);
const CATALOGUE = new Map(ALL_ITEMS.map(item => [item.id, item]));

/** What a thing is worth before any market's mood: its own price, or one worked out from what it is. */
export const worthOf = (item: Item): Price => {
    if (item.price && copper(item.price) > 0) return item.price;
    const plain = plainOf(item);
    const named = item.category !== 'Weapon' && item.category !== 'Armor' && item.category !== 'Food'
        ? BY_NAME.find(([name]) => name.test(plain.name))?.[1] : undefined;
    /* On the list it is what somebody has thought about, to the copper. */
    if (named !== undefined) return toPrice(named * TIER_PRICE[tierOf(item)]);
    const worth =
        item.category === 'Weapon' ? weaponWorth(plain)
            : item.category === 'Armor' ? (/cloak \/ hood/i.test(plain.name) ? 90 : armorWorth(plain))
                : item.category === 'Food' ? foodWorth(plain)
                    : (CATEGORY[item.category] ?? 50) + 12 * item.weight;
    return toPrice(round(Math.min(DEAREST, worth * TIER_PRICE[tierOf(item)])));
};

/** What a trader takes off for arms that have been used: those without a price of their own come out of ruins. */
export const secondHand = (item: Item): number =>
    ((item.category === 'Weapon' || item.category === 'Armor') && !(item.price && copper(item.price) > 0) ? 0.25 : 1);
