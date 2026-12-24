/**
 * What a settlement takes out of the ground around it.
 *
 * The framework's §5 **Resources** and **Food and Farming** headings, which between them were
 * the largest gap in the catalogue: a town had a granary and a mill and no answer to where the
 * grain came from, a smithy and no answer to where the ore came from.
 *
 * ## These are the parts that read the land hardest
 *
 * Everything here carries a large pressure on one or two traits and very little else, which is
 * deliberate. A quarry is not a building a town decides to have — it is a building that exists
 * because there is rock, and the pressure model already says exactly that. The effect is that
 * two settlements of the same size on different ground now differ in *what they do* rather
 * than only in what they can afford, which is the whole argument of §4.
 *
 * ## Why so few `requires`
 *
 * One, and it is the fishery. The framework's rule is that `requires` is for physical
 * impossibility, and almost nothing here is impossible — a salt works inland is a boiling
 * house over a brine spring, a charcoal burner on the tundra is buying its wood in. What those
 * are is *implausible*, and implausible is what a pressure is for.
 */

import type { TownPartSpec } from '../Part';

/**
 * Digging, cutting and burning.
 *
 * All but two draw from the `extraction` family — see `town/Extraction.ts` for why a quarry
 * needed drawings of its own and what the size classes mean there: small is a shed, large is
 * an open working.
 */
export const RESOURCE_PARTS: TownPartSpec[] = [
    {
        id: 'quarry',
        name: 'Quarry',
        kind: 'feature',
        category: 'crafting',
        family: 'extraction',
        sizeClass: 'large',
        role: 'quarrier',
        contents: ['random_item_spot'],
        threshold: 90,
        pressures: { mineral: -30, road: -6 },
        quantity: { per: 700, max: 2 },
        traits: { mineral: 2.4 },
        description: 'A bite out of the hill, and the town built from what came out of it.'
    },
    {
        id: 'mine_head',
        name: 'Mine Head',
        kind: 'building',
        category: 'crafting',
        family: 'extraction',
        sizeClass: 'small',
        role: 'miner',
        contents: ['treasure_chest'],
        threshold: 80,
        pressures: { mineral: -32 },
        quantity: { per: 500, max: 3 },
        traits: { mineral: 2.6 },
        description: 'Gear over a hole, and everything worth having is at the bottom of it.'
    },
    {
        id: 'clay_pit',
        name: 'Clay Pit',
        kind: 'feature',
        category: 'crafting',
        family: 'extraction',
        sizeClass: 'medium',
        role: 'quarrier',
        threshold: 60,
        pressures: { river: -18, fertile: -6 },
        quantity: { per: 600, max: 2 },
        description: 'Wet, grey, and the reason there is a potter.'
    },
    {
        id: 'salt_works',
        name: 'Salt Works',
        kind: 'building',
        category: 'crafting',
        family: 'extraction',
        sizeClass: 'small',
        role: 'salter',
        contents: ['random_item_spot'],
        threshold: 140,
        pressures: { sea: -30, trade: -8 },
        quantity: { per: 900, max: 2 },
        traits: { sea: 2.2 },
        description: 'Pans, a fire under them, and a smell of the tide that never leaves.'
    },
    {
        id: 'peat_cutting',
        name: 'Peat Cutting',
        kind: 'feature',
        category: 'food',
        family: 'extraction',
        sizeClass: 'large',
        threshold: 40,
        pressures: { river: -14, forest: 8, fertile: 6 },
        quantity: { per: 500, max: 2 },
        description: 'Squared banks and a stack drying. Somebody has to be warm in winter.'
    },
    {
        id: 'charcoal_burner',
        name: "Charcoal Burner's",
        kind: 'building',
        category: 'crafting',
        family: 'extraction',
        sizeClass: 'small',
        role: 'collier',
        threshold: 55,
        pressures: { forest: -26, mineral: -6 },
        quantity: { per: 450, max: 3 },
        traits: { forest: 2.2 },
        description: 'A smouldering heap, watched day and night by somebody blacker than it.'
    },
    {
        id: 'lumber_camp',
        name: 'Lumber Camp',
        kind: 'building',
        category: 'crafting',
        family: 'extraction',
        sizeClass: 'medium',
        role: 'sawyer',
        contents: ['random_item_spot'],
        threshold: 45,
        pressures: { forest: -28, river: -6 },
        quantity: { per: 400, max: 3 },
        traits: { forest: 2.5 },
        description: 'Trunks stacked by length, and the whole place smells of resin.'
    },
    {
        id: 'lime_kiln',
        name: 'Lime Kiln',
        kind: 'building',
        category: 'crafting',
        family: 'extraction',
        sizeClass: 'small',
        role: 'limeburner',
        threshold: 120,
        pressures: { mineral: -20, trade: -6 },
        prefers: ['quarry'],
        quantity: { per: 800, max: 2 },
        description: 'Burns stone into mortar, and everything near it is white.'
    },
    {
        id: 'fishery',
        name: 'Fishery',
        kind: 'building',
        category: 'food',
        family: 'waterfront',
        sizeClass: 'medium',
        role: 'fisher',
        contents: ['random_item_spot'],
        threshold: 35,
        pressures: { sea: -22, river: -10 },
        quantity: { per: 300, max: 4 },
        traits: { sea: 2.4 },
        description: 'Nets over the rail and the catch counted before it is landed.'
    },
    {
        id: 'hunting_lodge',
        name: 'Hunting Lodge',
        kind: 'building',
        category: 'food',
        family: 'dwelling',
        sizeClass: 'medium',
        role: 'hunter',
        contents: ['random_item_spot'],
        threshold: 50,
        pressures: { forest: -22, noble: -10, fertile: 8 },
        quantity: { per: 600, max: 2 },
        description: 'Antlers over the door, and the dogs hear you before anybody does.'
    }
];

/**
 * Keeping animals, growing things and turning them into food.
 *
 * Most of these borrow the `storehouse` pool, because a dairy, a smokehouse and a piggery are
 * all one shed with different contents — which is §5.1's observation applied a second time.
 * The ones that are *open* ground borrow `green`, and that is the distinction the catalogue's
 * own rule cares about: a sheepfold is not a small barn, it is a field with a wall round it.
 */
export const FARM_PARTS: TownPartSpec[] = [
    {
        id: 'dairy',
        name: 'Dairy',
        kind: 'building',
        category: 'food',
        family: 'storehouse',
        sizeClass: 'small',
        role: 'cheesemaker',
        contents: ['random_item_spot'],
        threshold: 70,
        pressures: { fertile: -20 },
        prefers: ['pasture'],
        quantity: { per: 400, max: 3 },
        description: 'Cold, scrubbed, and the only clean floor in the settlement.'
    },
    {
        id: 'smokehouse',
        name: 'Smokehouse',
        kind: 'building',
        category: 'food',
        family: 'storehouse',
        sizeClass: 'small',
        role: 'butcher',
        contents: ['random_item_spot'],
        threshold: 60,
        pressures: { sea: -12, forest: -10, fertile: -8 },
        quantity: { per: 450, max: 3 },
        description: 'Dark inside, and everything hanging from the roof was alive last week.'
    },
    {
        id: 'piggery',
        name: 'Piggery',
        kind: 'building',
        category: 'food',
        family: 'storehouse',
        sizeClass: 'small',
        role: 'drover',
        threshold: 30,
        pressures: { fertile: -14, forest: -8, noble: 10 },
        quantity: { per: 300, max: 3 },
        description: 'Downwind of everything, by the unanimous decision of everything.'
    },
    {
        id: 'sheepfold',
        name: 'Sheepfold',
        kind: 'feature',
        category: 'food',
        family: 'green',
        sizeClass: 'medium',
        role: 'shepherd',
        threshold: 25,
        pressures: { fertile: -14, forest: 8 },
        quantity: { per: 280, max: 4 },
        description: 'Drystone, waist high, and it has been mended in the same place for years.'
    },
    {
        id: 'dovecote',
        name: 'Dovecote',
        kind: 'building',
        category: 'food',
        family: 'tower',
        sizeClass: 'small',
        threshold: 200,
        pressures: { noble: -30, fertile: -10 },
        quantity: { per: 900, max: 2 },
        description: 'Hundreds of birds, and the right to keep them belongs to one household.'
    },
    {
        id: 'apiary',
        name: 'Apiary',
        kind: 'feature',
        category: 'food',
        family: 'green',
        sizeClass: 'small',
        role: 'beekeeper',
        contents: ['random_item_spot'],
        threshold: 45,
        pressures: { fertile: -12, forest: -8 },
        quantity: { per: 500, max: 2 },
        description: 'Straw skeps in a row. Walk past, do not stop.'
    },
    {
        id: 'winery',
        name: 'Winery',
        kind: 'building',
        category: 'food',
        family: 'storehouse',
        sizeClass: 'large',
        role: 'vintner',
        contents: ['random_item_spot', 'treasure_chest'],
        threshold: 260,
        pressures: { fertile: -28, trade: -12, noble: -10, forest: 8 },
        quantity: { per: 800, max: 2 },
        upgradeOf: 'brewery',
        traits: { fertile: 2.2 },
        description: 'Presses at one end, barrels at the other, and a year between them.'
    },
    {
        id: 'vineyard',
        name: 'Vineyard',
        kind: 'feature',
        category: 'food',
        family: 'green',
        sizeClass: 'large',
        threshold: 120,
        pressures: { fertile: -24, forest: 10 },
        quantity: { per: 600, max: 3 },
        description: 'Rows up the slope, every one of them tied by hand.'
    },
    {
        id: 'hop_garden',
        name: 'Hop Garden',
        kind: 'feature',
        category: 'food',
        family: 'green',
        sizeClass: 'medium',
        threshold: 100,
        pressures: { fertile: -18, river: -8 },
        prefers: ['brewery'],
        quantity: { per: 700, max: 2 },
        description: 'Poles taller than the houses, and bare eight months of the year.'
    },
    {
        id: 'allotments',
        name: 'Allotments',
        kind: 'feature',
        category: 'green',
        family: 'green',
        sizeClass: 'medium',
        threshold: 140,
        pressures: { fertile: -12, trade: -6 },
        quantity: { per: 250, max: 6 },
        description: 'Everybody has a strip and everybody knows whose is which.'
    },
    {
        id: 'livestock_market',
        name: 'Livestock Market',
        kind: 'feature',
        category: 'trade',
        family: 'market',
        sizeClass: 'large',
        role: 'drover',
        threshold: 220,
        pressures: { fertile: -24, road: -16, trade: -10 },
        quantity: { per: 900, max: 2 },
        traits: { fertile: 2 },
        upgradeOf: 'pasture',
        description: 'Pens, a ring, and more shouting per hour than anywhere else in town.'
    },
    {
        id: 'threshing_floor',
        name: 'Threshing Floor',
        kind: 'feature',
        category: 'food',
        family: 'green',
        sizeClass: 'small',
        threshold: 35,
        pressures: { fertile: -16 },
        prefers: ['barn'],
        quantity: { per: 350, max: 3 },
        description: 'Beaten flat, swept clean, and useless eleven months in twelve.'
    }
];
