/**
 * The trades, and the shops that sell what they make.
 *
 * The framework's §5 **Crafting** and the retail half of **Trade**. This is the file that
 * leans hardest on Step 4, and the one that proves it: thirty-four parts here, and between
 * them they need **no new drawings at all**.
 *
 * ## Why that is not laziness
 *
 * §5.1's test is whether a part's *interior* is genuinely a different arrangement. A glover
 * and a hatter are both a counter facing the street, a bench behind it and stock on shelves.
 * Drawing two more buildings would produce two buildings that look the same and cost two
 * days. What makes them different in play is who is standing at the counter and what is on
 * it — which is a role and a contents list, and both are free.
 *
 * The parts that *are* a different arrangement went to `town/Extraction.ts` and to the
 * mason's yard in `town/Crafts.ts`, because a ropewalk and a brickfield work in the open and
 * the workshop pool had nothing open in it.
 *
 * ## The occupant is the part
 *
 * Every trade here carries its own role. That is the one thing this file spends generously,
 * because a town where eleven different shops are all minded by "the shopkeeper" is a town
 * with one person in it wearing eleven hats — and `TownVoices` is where the difference is
 * actually heard.
 */

import type { TownPartSpec } from '../Part';

/**
 * Trades that work at a bench.
 *
 * Nearly all of them draw from `workshop`, which now has three owners and thirty drawings —
 * see the mason's yard in `town/Crafts.ts` for why a third was needed once this file existed.
 * Size class is doing the sorting: a cutler is a stall with a roof, a ropewalk is a hundred
 * feet of ground with a path down the middle.
 */
export const CRAFT_PARTS: TownPartSpec[] = [
    {
        id: 'bowyer',
        name: 'Bowyer',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'bowyer',
        contents: ['random_item_spot'],
        threshold: 120,
        pressures: { forest: -18, military: -14, danger: -8 },
        prefers: ['fletcher'],
        quantity: { per: 700, max: 2 },
        description: 'Staves seasoning against the wall, and none of them for sale yet.'
    },
    {
        id: 'glassblower',
        name: 'Glassblower',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'glassblower',
        contents: ['random_item_spot'],
        threshold: 340,
        pressures: { mineral: -22, trade: -18, forest: -8 },
        quantity: { per: 900, max: 2 },
        description: 'A furnace that is never let out, and everything here was once sand.'
    },
    {
        id: 'dyer',
        name: 'Dyer',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'dyer',
        threshold: 160,
        pressures: { river: -22, trade: -10 },
        prefers: ['weaver'],
        quantity: { per: 650, max: 2 },
        description: 'Vats, and hands that will be that colour until spring.'
    },
    {
        id: 'fuller',
        name: 'Fulling Mill',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'large',
        role: 'fuller',
        threshold: 200,
        pressures: { river: -28, fertile: -8 },
        prefers: ['weaver'],
        quantity: { per: 1_000, max: 1 },
        traits: { river: 2.8 },
        description: 'Hammers driven off the race, pounding cloth thick. Heard from the bridge.'
    },
    {
        id: 'ropewalk',
        name: 'Ropewalk',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'large',
        role: 'ropemaker',
        contents: ['random_item_spot'],
        threshold: 180,
        pressures: { sea: -24, trade: -10 },
        quantity: { per: 800, max: 2 },
        traits: { sea: 2.6 },
        upgradeOf: 'net_loft',
        description: 'Long, straight, and the length of it is the length of a cable.'
    },
    {
        id: 'wheelwright',
        name: 'Wheelwright',
        kind: 'building',
        category: 'transport',
        family: 'workshop',
        sizeClass: 'large',
        role: 'wheelwright',
        contents: ['random_item_spot'],
        threshold: 130,
        pressures: { road: -22, forest: -10, trade: -8 },
        prefers: ['carpenter'],
        quantity: { per: 600, max: 2 },
        description: 'Felloes, spokes and a tyre being shrunk on in the yard.'
    },
    {
        id: 'saddler',
        name: 'Saddler',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'saddler',
        contents: ['random_item_spot'],
        threshold: 150,
        pressures: { road: -20, noble: -10, military: -8 },
        prefers: ['leatherworker'],
        quantity: { per: 700, max: 2 },
        description: 'Everything in here was made to fit an animal that is not present.'
    },
    {
        id: 'cutler',
        name: 'Cutler',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'cutler',
        contents: ['random_item_spot'],
        threshold: 170,
        pressures: { mineral: -16, trade: -12, military: -8 },
        prefers: ['smithy'],
        quantity: { per: 700, max: 2 },
        description: 'Blades laid out by length. Every one of them sharper than it looks.'
    },
    {
        id: 'tinker',
        name: "Tinker's",
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'tinker',
        contents: ['random_item_spot'],
        threshold: 45,
        pressures: { road: -14, trade: -8 },
        quantity: { per: 350, max: 3 },
        description: 'Mends anything, owns nothing, and will be gone by the month.'
    },
    {
        id: 'nailer',
        name: 'Nailer',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'nailer',
        threshold: 110,
        pressures: { mineral: -18, trade: -8 },
        prefers: ['smithy'],
        quantity: { per: 550, max: 3 },
        description: 'One thing, made by the thousand, by somebody who stopped counting.'
    },
    {
        id: 'goldsmith',
        name: 'Goldsmith',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'goldsmith',
        contents: ['treasure_chest'],
        threshold: 1_100,
        pressures: { trade: -32, noble: -24, mineral: -10 },
        quantity: { per: 1_200, max: 1 },
        upgradeOf: 'jeweller',
        traits: { trade: 2.2, noble: 2 },
        description: 'A small window, a heavy door, and a man who watches your hands.'
    },
    {
        id: 'engraver',
        name: 'Engraver',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'engraver',
        threshold: 380,
        pressures: { trade: -22, noble: -18 },
        prefers: ['goldsmith'],
        quantity: { per: 1_100, max: 1 },
        description: 'Seals, plates and signatures nobody can forge. That is the whole trade.'
    },
    {
        id: 'furrier',
        name: 'Furrier',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'furrier',
        contents: ['random_item_spot'],
        threshold: 190,
        pressures: { forest: -18, noble: -14, trade: -8 },
        quantity: { per: 800, max: 2 },
        description: 'Cold in here on purpose, and everything is hanging up.'
    },
    {
        id: 'hatter',
        name: 'Hatter',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'hatter',
        contents: ['random_item_spot'],
        threshold: 260,
        pressures: { trade: -18, noble: -14 },
        quantity: { per: 800, max: 2 },
        description: 'Blocks on every shelf, each one the shape of somebody who paid.'
    },
    {
        id: 'tailor',
        name: 'Tailor',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'tailor',
        contents: ['random_item_spot'],
        threshold: 140,
        pressures: { trade: -16, noble: -12 },
        prefers: ['weaver'],
        quantity: { per: 500, max: 3 },
        description: 'Cross-legged on the bench, and he has your measure from the doorway.'
    },
    {
        id: 'cobbler',
        name: 'Cobbler',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'cobbler',
        contents: ['random_item_spot'],
        threshold: 65,
        pressures: { road: -10, trade: -8 },
        prefers: ['leatherworker'],
        quantity: { per: 350, max: 4 },
        description: 'Mends more than he makes, and says so before you ask.'
    },
    {
        id: 'glover',
        name: 'Glover',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'glover',
        threshold: 230,
        pressures: { trade: -16, noble: -14 },
        prefers: ['tannery'],
        quantity: { per: 900, max: 2 },
        description: 'Thin leather, small stitches, and an opinion about your hands.'
    },
    {
        id: 'basketmaker',
        name: 'Basketmaker',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'basketmaker',
        threshold: 40,
        pressures: { river: -14, forest: -10, fertile: -6 },
        quantity: { per: 350, max: 3 },
        description: 'Withies soaking in the gutter and the work done on the doorstep.'
    },
    {
        id: 'thatcher',
        name: "Thatcher's Yard",
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'large',
        role: 'thatcher',
        threshold: 55,
        pressures: { fertile: -14, river: -8, mineral: 8 },
        quantity: { per: 450, max: 2 },
        traits: { fertile: 2.4 },
        description: 'Reed in bundles taller than you, and somebody on a roof somewhere.'
    },
    {
        id: 'brickworks',
        name: 'Brickworks',
        kind: 'building',
        category: 'crafting',
        family: 'extraction',
        sizeClass: 'medium',
        role: 'brickmaker',
        threshold: 210,
        pressures: { river: -18, mineral: -12, trade: -8 },
        prefers: ['clay_pit'],
        quantity: { per: 900, max: 2 },
        description: 'Drying sheds, a kiln, and the town going up a course at a time.'
    }
];

/**
 * Places that sell rather than make.
 *
 * `market` for anything that is a counter on the street, `hall` for the three that are a
 * roofed room the whole trade of the town meets in. That second group is the interesting one:
 * a cloth hall and a corn exchange are civic buildings owned by merchants, which is why they
 * borrow the town hall's shape and not the market row's.
 */
export const SHOP_PARTS: TownPartSpec[] = [
    {
        id: 'greengrocer',
        name: 'Greengrocer',
        kind: 'building',
        category: 'food',
        family: 'market',
        sizeClass: 'small',
        role: 'greengrocer',
        contents: ['random_item_spot'],
        threshold: 90,
        pressures: { fertile: -18, trade: -8 },
        quantity: { per: 400, max: 3 },
        description: 'Whatever came in this morning, and nothing that did not.'
    },
    {
        id: 'fishmonger',
        name: 'Fishmonger',
        kind: 'building',
        category: 'food',
        family: 'market',
        sizeClass: 'small',
        role: 'fishmonger',
        contents: ['random_item_spot'],
        threshold: 80,
        pressures: { sea: -24, river: -10 },
        prefers: ['fishery'],
        quantity: { per: 400, max: 3 },
        traits: { sea: 2.2 },
        description: 'Slate, cold water and a queue that forms before the boat is in.'
    },
    {
        id: 'cheesemonger',
        name: 'Cheesemonger',
        kind: 'building',
        category: 'food',
        family: 'market',
        sizeClass: 'small',
        role: 'cheesemaker',
        contents: ['random_item_spot'],
        threshold: 180,
        pressures: { fertile: -18, trade: -10 },
        prefers: ['dairy'],
        quantity: { per: 700, max: 2 },
        description: 'Wheels stacked to the ceiling, and the smell reaches the corner.'
    },
    {
        id: 'spice_merchant',
        name: 'Spice Merchant',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'medium',
        role: 'spicer',
        contents: ['random_item_spot', 'treasure_chest'],
        threshold: 480,
        pressures: { trade: -38, sea: -18, road: -10 },
        quantity: { per: 1_200, max: 1 },
        traits: { trade: 2.4 },
        description: 'Small drawers, large prices, and half of it came further than you have.'
    },
    {
        id: 'ironmonger',
        name: 'Ironmonger',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'ironmonger',
        contents: ['random_item_spot'],
        threshold: 230,
        pressures: { mineral: -18, trade: -16, road: -8 },
        prefers: ['smithy'],
        quantity: { per: 800, max: 2 },
        upgradeOf: 'general_store',
        traits: { mineral: 2, trade: 2 },
        description: 'Everything hangs from a hook and nothing is labelled.'
    },
    {
        id: 'haberdasher',
        name: 'Haberdasher',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'haberdasher',
        contents: ['random_item_spot'],
        threshold: 250,
        pressures: { trade: -20, noble: -10 },
        prefers: ['tailor'],
        quantity: { per: 900, max: 2 },
        description: 'Buttons, thread and ribbon, sorted by a system known to one person.'
    },
    {
        id: 'bookseller',
        name: 'Bookseller',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'bookseller',
        contents: ['random_item_spot'],
        threshold: 420,
        pressures: { trade: -22, magical: -18, religious: -12 },
        quantity: { per: 1_100, max: 1 },
        description: 'Forty books, and he will tell you what is in every one of them.'
    },
    {
        id: 'pawnbroker',
        name: 'Pawnbroker',
        kind: 'building',
        category: 'trade',
        family: 'workshop',
        sizeClass: 'small',
        role: 'pawnbroker',
        contents: ['treasure_chest'],
        threshold: 420,
        pressures: { trade: -22, danger: -10 },
        quantity: { per: 900, max: 2 },
        upgradeOf: 'moneychanger',
        traits: { trade: 2.4 },
        description: 'Other people\'s things, kept tidily, in the hope that they come back.'
    },
    {
        id: 'pedlars_pitch',
        name: "Pedlar's Pitch",
        kind: 'feature',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'pedlar',
        contents: ['random_item_spot'],
        threshold: 20,
        pressures: { road: -10, trade: -6 },
        quantity: { per: 220, max: 4 },
        description: 'A blanket, a tray, and an eye on both ends of the street.'
    },
    {
        id: 'merchant_house',
        name: 'Merchant House',
        kind: 'building',
        category: 'trade',
        family: 'dwelling',
        sizeClass: 'large',
        role: 'merchant',
        contents: ['treasure_chest'],
        threshold: 440,
        pressures: { trade: -38, road: -12, sea: -10 },
        prefers: ['counting_house'],
        quantity: { per: 700, max: 3 },
        traits: { trade: 2.3 },
        upgradeOf: 'terrace',
        description: 'Living above the business, which is the whole ground floor.'
    },
    {
        id: 'caravanserai',
        name: 'Caravanserai',
        kind: 'building',
        category: 'hospitality',
        family: 'storehouse',
        sizeClass: 'large',
        role: 'host',
        contents: ['random_item_spot'],
        threshold: 380,
        pressures: { road: -40, trade: -18, sea: 10 },
        prefers: ['inn'],
        quantity: { per: 1_000, max: 2 },
        traits: { road: 2.4 },
        description: 'A yard you can shut, and room round it for everybody and their animals.'
    },
    {
        id: 'cloth_hall',
        name: 'Cloth Hall',
        kind: 'building',
        category: 'trade',
        family: 'hall',
        sizeClass: 'large',
        role: 'clothier',
        contents: ['random_item_spot'],
        threshold: 620,
        pressures: { trade: -44, fertile: -12 },
        prefers: ['weaver'],
        quantity: { per: 1_400, max: 1 },
        unique: true,
        traits: { trade: 2.5 },
        upgradeOf: 'warehouse',
        description: 'Where the cloth of six villages is measured and argued over.'
    },
    {
        id: 'corn_exchange',
        name: 'Corn Exchange',
        kind: 'building',
        category: 'trade',
        family: 'hall',
        sizeClass: 'medium',
        role: 'cornfactor',
        threshold: 540,
        pressures: { fertile: -36, trade: -18, road: -10 },
        quantity: { per: 1_400, max: 1 },
        unique: true,
        upgradeOf: 'granary',
        traits: { fertile: 2.6, trade: 1.8 },
        description: 'A floor of sample sacks, and the price of bread settled by noon.'
    },
    {
        id: 'auction_house',
        name: 'Auction House',
        kind: 'building',
        category: 'trade',
        family: 'hall',
        sizeClass: 'medium',
        role: 'auctioneer',
        contents: ['treasure_chest'],
        threshold: 700,
        pressures: { trade: -40, noble: -16 },
        prefers: ['bank'],
        quantity: { per: 1_600, max: 1 },
        unique: true,
        upgradeOf: 'counting_house',
        traits: { trade: 2.4, noble: 2 },
        description: 'Everything in the room belongs to somebody who is not in the room.'
    }
];
