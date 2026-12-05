/**
 * Getting in, getting out, and the works that make a town habitable.
 *
 * The framework's §5 **Transportation**, **Infrastructure**, and the last of **Housing**.
 *
 * ## Infrastructure is the category that is mostly *not a building*
 *
 * Which is why nearly all of it is `kind: 'feature'`. The catalogue's own rule for what makes
 * a part worth adding lists "whether it is a building at all" as one of the four axes, and
 * this is the file that leans on it: a cistern, a midden, a horse trough and a milestone are
 * open ground with one thing on it, and they are what stop a settlement reading as solid
 * blocks with lanes between them.
 *
 * They are also cheap in the way that matters. A feature occupies a small plot, so these fill
 * the awkward corners the plot stream produces in the outer rings — ground that was going to
 * be a fifty-first house.
 *
 * ## Why the housing additions are so plain
 *
 * Four parts, no roles, no contents, long `quantity` ceilings. Housing is the one category
 * that must stay overwhelming: a settlement is mostly somewhere people live, and the reason
 * to add a cottage and a garret row beside the house and the terrace is that "somewhere
 * people live" should not be one drawing repeated sixty times.
 */

import type { TownPartSpec } from '../Part';

/** How goods and people move, and who mends what moves them. */
export const TRANSPORT_PARTS: TownPartSpec[] = [
    {
        id: 'cart_yard',
        name: 'Cart Yard',
        kind: 'feature',
        category: 'transport',
        family: 'green',
        sizeClass: 'large',
        role: 'carter',
        threshold: 100,
        pressures: { road: -24, trade: -12 },
        quantity: { per: 500, max: 3 },
        description: 'Shafts down, wheels chocked, and every one of them spoken for.'
    },
    {
        id: 'wagon_maker',
        name: 'Wagon Maker',
        kind: 'building',
        category: 'transport',
        family: 'workshop',
        sizeClass: 'large',
        role: 'wheelwright',
        contents: ['random_item_spot'],
        threshold: 280,
        pressures: { road: -26, forest: -12, trade: -10 },
        quantity: { per: 1_000, max: 2 },
        upgradeOf: 'carpenter',
        traits: { road: 2.4 },
        description: 'Takes a season to build one and it will outlast the man who buys it.'
    },
    {
        id: 'coach_station',
        name: 'Coach Station',
        kind: 'building',
        category: 'transport',
        family: 'storehouse',
        sizeClass: 'large',
        role: 'ostler',
        threshold: 460,
        pressures: { road: -44, trade: -14 },
        prefers: ['inn'],
        quantity: { per: 1_300, max: 1 },
        unique: true,
        traits: { road: 2.5 },
        upgradeOf: 'stable',
        description: 'Leaves when it leaves. Be here before that.'
    },
    {
        id: 'carriage_yard',
        name: 'Carriage Yard',
        kind: 'feature',
        category: 'transport',
        family: 'green',
        sizeClass: 'medium',
        role: 'ostler',
        threshold: 380,
        pressures: { noble: -30, road: -12 },
        prefers: ['stable'],
        quantity: { per: 1_100, max: 2 },
        description: 'Kept better than the horses, and by more people.'
    },
    {
        id: 'river_dock',
        name: 'River Dock',
        kind: 'building',
        category: 'transport',
        family: 'waterfront',
        sizeClass: 'medium',
        role: 'dockhand',
        contents: ['random_item_spot'],
        threshold: 120,
        pressures: { river: -34, trade: -12 },
        quantity: { per: 600, max: 3 },
        traits: { river: 2.4 },
        description: 'Shallow draught only, and everything is carried the last twenty feet.'
    },
    {
        id: 'ferry_landing',
        name: 'Ferry Landing',
        kind: 'building',
        category: 'transport',
        family: 'waterfront',
        sizeClass: 'small',
        role: 'ferryman',
        threshold: 40,
        pressures: { river: -26, road: -10 },
        quantity: { per: 500, max: 2 },
        description: 'A rope across, a flat boat on it, and a bell for the far bank.'
    },
    {
        id: 'toll_house',
        name: 'Toll House',
        kind: 'building',
        category: 'transport',
        family: 'tower',
        sizeClass: 'small',
        role: 'reeve',
        contents: ['treasure_chest'],
        threshold: 140,
        pressures: { road: -28, river: -10, trade: -8 },
        quantity: { per: 700, max: 2 },
        description: 'A bar across the way, and a rate for everything that has ever passed.'
    },
    {
        id: 'farrier',
        name: 'Farrier',
        kind: 'building',
        category: 'transport',
        family: 'workshop',
        sizeClass: 'small',
        role: 'farrier',
        threshold: 90,
        pressures: { road: -22, military: -8 },
        prefers: ['stable'],
        quantity: { per: 450, max: 3 },
        description: 'Shoes and nothing else, and the queue is mostly other people\'s animals.'
    }
];

/** The works. Mostly open ground with one thing on it. */
export const INFRASTRUCTURE_PARTS: TownPartSpec[] = [
    {
        id: 'bridge',
        name: 'Bridge',
        kind: 'feature',
        category: 'transport',
        family: 'waterfront',
        sizeClass: 'medium',
        threshold: 60,
        pressures: { river: -30, road: -14 },
        quantity: { per: 700, max: 2 },
        traits: { river: 2.5 },
        description: 'Three arches, a chapel on the middle one once, and a mark for the flood.'
    },
    {
        id: 'aqueduct',
        name: 'Aqueduct',
        kind: 'feature',
        category: 'transport',
        family: 'waterfront',
        sizeClass: 'large',
        threshold: 700,
        pressures: { noble: -34, river: -18, trade: -10 },
        quantity: { per: 2_000, max: 1 },
        unique: true,
        description: 'Water from four miles off, arriving at a height nobody had to carry it to.'
    },
    {
        id: 'cistern',
        name: 'Cistern',
        kind: 'feature',
        category: 'green',
        family: 'green',
        sizeClass: 'small',
        threshold: 180,
        pressures: { river: 14, sea: 8, fertile: 6 },
        quantity: { per: 600, max: 3 },
        description: 'Roofed, locked, and opened by one man in the driest month.'
    },
    {
        id: 'horse_trough',
        name: 'Horse Trough',
        kind: 'feature',
        category: 'transport',
        family: 'green',
        sizeClass: 'small',
        threshold: 50,
        pressures: { road: -14, trade: -6 },
        quantity: { per: 300, max: 4 },
        description: 'Stone, green at the waterline, and fed from somewhere nobody asks about.'
    },
    {
        id: 'midden',
        name: 'Midden',
        kind: 'feature',
        category: 'crafting',
        family: 'green',
        sizeClass: 'small',
        threshold: 80,
        pressures: { trade: -8 },
        quantity: { per: 350, max: 4 },
        description: 'Where it all goes. Four generations of the place, in order, downwards.'
    },
    {
        id: 'milestone',
        name: 'Milestone',
        kind: 'feature',
        category: 'transport',
        family: 'green',
        sizeClass: 'small',
        threshold: 25,
        pressures: { road: -16 },
        quantity: { per: 400, max: 3 },
        description: 'Says how far, in a measure two of the towns on it no longer use.'
    },
    {
        id: 'pound',
        name: 'Pound',
        kind: 'feature',
        category: 'food',
        family: 'green',
        sizeClass: 'small',
        role: 'reeve',
        threshold: 45,
        pressures: { fertile: -14, road: -6 },
        quantity: { per: 450, max: 2 },
        description: 'Where a stray goes until somebody pays for having let it out.'
    }
];

/** The rest of somewhere to live. */
export const HOME_PARTS: TownPartSpec[] = [
    {
        id: 'cottage',
        name: 'Cottage',
        kind: 'building',
        category: 'housing',
        family: 'dwelling',
        sizeClass: 'small',
        threshold: 1,
        quantity: { per: 9, max: 40 },
        description: 'One room, a loft over it, and a strip of ground behind.'
    },
    {
        id: 'worker_housing',
        name: 'Workers\' Housing',
        kind: 'building',
        category: 'housing',
        family: 'dwelling',
        sizeClass: 'medium',
        threshold: 260,
        pressures: { trade: -14, mineral: -10, military: -6 },
        quantity: { per: 60, max: 14 },
        description: 'Built all at once, by whoever needed the hands, and all of it the same.'
    },
    {
        id: 'garret_row',
        name: 'Garret Row',
        kind: 'building',
        category: 'housing',
        family: 'dwelling',
        sizeClass: 'medium',
        threshold: 340,
        pressures: { trade: -16, noble: -6 },
        quantity: { per: 90, max: 10 },
        description: 'Cheapest at the top, and the stairs explain why.'
    },
    {
        id: 'noble_residence',
        name: 'Noble Residence',
        kind: 'building',
        category: 'housing',
        family: 'dwelling',
        sizeClass: 'large',
        role: 'steward',
        contents: ['treasure_chest'],
        threshold: 700,
        pressures: { noble: -60, trade: -16, danger: 20 },
        quantity: { per: 900, max: 2 },
        traits: { noble: 2.6 },
        upgradeOf: 'manor',
        description: 'A gate, a court behind it, and you will be dealt with by the steward.'
    }
];
