/**
 * Learning, faith, magic and amusement — the four things a settlement does once it has
 * stopped worrying about the winter.
 *
 * The framework's §5 **Education**, the rest of **Spiritual**, **Magic** and
 * **Entertainment**. Grouped because they share a shape in the pressure model rather than a
 * theme: every part in this file has a high threshold and a single trait that collapses it.
 * A library needs a thousand people or one scholar's endowment; a hedge wizard needs nobody
 * at all and ground the magic runs through.
 *
 * ## The one rule this file follows that the others do not
 *
 * Nothing here is essential, so nothing here is common. Every `quantity` is tight and most
 * carry `unique`, because the failure these parts risk is the ubiquity one: a university in
 * every town is worse than no university anywhere, since the second is merely a gap and the
 * first makes every settlement the same settlement.
 */

import type { TownPartSpec } from '../Part';

/** Somewhere to be taught, and somewhere to keep what was written down. */
export const LEARNING_PARTS: TownPartSpec[] = [
    {
        id: 'tutors_room',
        name: "Tutor's Room",
        kind: 'building',
        category: 'civic',
        family: 'dwelling',
        sizeClass: 'small',
        role: 'tutor',
        threshold: 120,
        pressures: { noble: -24, trade: -10 },
        quantity: { per: 600, max: 2 },
        description: 'Four children of the right families, and one who is there on sufferance.'
    },
    {
        id: 'library',
        name: 'Library',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'medium',
        role: 'librarian',
        contents: ['lore_fragment'],
        threshold: 520,
        pressures: { noble: -30, magical: -20, religious: -14 },
        quantity: { per: 1_400, max: 1 },
        unique: true,
        upgradeOf: 'school',
        traits: { noble: 2.4, magical: 1.8 },
        description: 'Chained to the desks, because the last set was not.'
    },
    {
        id: 'scriptorium',
        name: 'Scriptorium',
        kind: 'building',
        category: 'spiritual',
        family: 'sacred',
        sizeClass: 'medium',
        role: 'scribe',
        contents: ['lore_fragment'],
        threshold: 460,
        pressures: { religious: -38, noble: -12 },
        prefers: ['temple'],
        quantity: { per: 1_300, max: 1 },
        unique: true,
        traits: { religious: 2.4 },
        upgradeOf: 'hermitage',
        description: 'Eight desks under eight windows, and nobody has spoken since dawn.'
    },
    {
        id: 'university',
        name: 'University',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'large',
        role: 'scholar',
        contents: ['lore_fragment'],
        threshold: 1_400,
        pressures: { noble: -50, religious: -24, trade: -16 },
        prefers: ['library'],
        quantity: { per: 2_400, max: 1 },
        unique: true,
        upgradeOf: 'academy',
        traits: { noble: 2.6 },
        description: 'Owns half the street and pays tax on none of it.'
    },
    {
        id: 'mage_academy',
        name: 'Mage Academy',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'large',
        role: 'scholar',
        contents: ['lore_fragment', 'treasure_chest'],
        threshold: 1_500,
        pressures: { magical: -150, noble: -30 },
        quantity: { per: 2_400, max: 1 },
        unique: true,
        upgradeOf: 'mage_tower',
        traits: { magical: 2.8 },
        description: 'Teaches the second-best of everything. The best is not taught.'
    }
];

/** The rest of what a settlement does about death and the hereafter. */
export const FAITH_PARTS: TownPartSpec[] = [
    {
        id: 'monastery',
        name: 'Monastery',
        kind: 'building',
        category: 'spiritual',
        family: 'sacred',
        sizeClass: 'large',
        role: 'cleric',
        contents: ['lore_fragment', 'treasure_chest'],
        threshold: 520,
        pressures: { religious: -44, fertile: -12, trade: 10 },
        prefers: ['chapel'],
        quantity: { per: 1_500, max: 1 },
        unique: true,
        traits: { religious: 2.6 },
        upgradeOf: 'hermitage',
        description: 'Farms its own ground, brews its own beer, and owes nobody an explanation.'
    },
    {
        id: 'bell_tower',
        name: 'Bell Tower',
        kind: 'building',
        category: 'spiritual',
        family: 'tower',
        sizeClass: 'medium',
        threshold: 280,
        pressures: { religious: -30, trade: -8 },
        prefers: ['chapel'],
        quantity: { per: 1_000, max: 1 },
        unique: true,
        description: 'Rung for the hours, for the dead, and once for something else.'
    },
    {
        id: 'charnel_house',
        name: 'Charnel House',
        kind: 'building',
        category: 'spiritual',
        family: 'sacred',
        sizeClass: 'small',
        threshold: 380,
        pressures: { religious: -26, danger: -10 },
        prefers: ['graveyard'],
        quantity: { per: 1_200, max: 1 },
        unique: true,
        description: 'Where the old ones go when the ground is wanted again. Stacked neatly.'
    },
    {
        id: 'hermitage',
        name: 'Hermitage',
        kind: 'building',
        category: 'spiritual',
        family: 'dwelling',
        sizeClass: 'small',
        role: 'hermit',
        contents: ['lore_fragment'],
        threshold: 90,
        pressures: { religious: -22, forest: -10, trade: 12 },
        quantity: { per: 700, max: 2 },
        description: 'One room, one door, and the door is usually shut.'
    },
    {
        id: 'pilgrim_hostel',
        name: 'Pilgrim Hostel',
        kind: 'building',
        category: 'hospitality',
        family: 'storehouse',
        sizeClass: 'medium',
        role: 'host',
        threshold: 340,
        pressures: { religious: -34, tourism: -20, road: -10 },
        prefers: ['temple'],
        quantity: { per: 1_100, max: 2 },
        traits: { religious: 2.2 },
        description: 'Free for three nights. On the fourth you are a guest, and guests pay.'
    }
];

/** Magic where it leaks into a town, rather than where it is studied. */
export const ARCANE_PARTS: TownPartSpec[] = [
    {
        id: 'hedge_wizard',
        name: "Hedge Wizard's",
        kind: 'building',
        category: 'crafting',
        family: 'dwelling',
        sizeClass: 'small',
        role: 'hedgewitch',
        contents: ['random_item_spot'],
        threshold: 45,
        pressures: { magical: -20, forest: -10, noble: 10 },
        quantity: { per: 500, max: 2 },
        description: 'Charms for the cattle, words for the weather, and no guild will have him.'
    },
    {
        id: 'magical_shrine',
        name: 'Magical Shrine',
        kind: 'feature',
        category: 'spiritual',
        family: 'sacred',
        sizeClass: 'small',
        contents: ['lore_fragment'],
        threshold: 80,
        pressures: { magical: -40, religious: -10 },
        quantity: { per: 700, max: 2 },
        traits: { magical: 2.4 },
        description: 'Older than the settlement and left exactly where it was found.'
    },
    {
        id: 'reagent_garden',
        name: 'Reagent Garden',
        kind: 'feature',
        category: 'green',
        family: 'green',
        sizeClass: 'medium',
        role: 'herbalist',
        contents: ['random_item_spot'],
        threshold: 200,
        pressures: { magical: -50, fertile: -12 },
        prefers: ['apothecary'],
        quantity: { per: 900, max: 2 },
        description: 'Beds laid out by property rather than by colour, and two of them fenced.'
    },
    {
        id: 'scrying_pool',
        name: 'Scrying Pool',
        kind: 'feature',
        category: 'green',
        family: 'green',
        sizeClass: 'small',
        contents: ['lore_fragment'],
        threshold: 400,
        pressures: { magical: -90, river: -10 },
        prefers: ['enchanter'],
        quantity: { per: 1_400, max: 1 },
        unique: true,
        traits: { magical: 2.6 },
        description: 'Still in any weather, which is the first thing anybody notices.'
    },
    {
        id: 'teleport_circle',
        name: 'Teleportation Circle',
        kind: 'feature',
        category: 'civic',
        family: 'green',
        sizeClass: 'small',
        threshold: 800,
        pressures: { magical: -160, trade: -20 },
        prefers: ['mage_tower'],
        quantity: { per: 2_000, max: 1 },
        unique: true,
        traits: { magical: 3 },
        description: 'Paved in something that is not stone, and the paving is the machine.'
    }
];

/** What a town does in the evening. */
export const LEISURE_PARTS: TownPartSpec[] = [
    {
        id: 'coffee_house',
        name: 'Coffee House',
        kind: 'building',
        category: 'hospitality',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'host',
        threshold: 620,
        pressures: { trade: -30, sea: -14, noble: -10 },
        quantity: { per: 1_000, max: 2 },
        upgradeOf: 'bathhouse',
        traits: { trade: 2.4 },
        description: 'Where the shipping news is heard first and believed second.'
    },
    {
        id: 'dance_hall',
        name: 'Dance Hall',
        kind: 'building',
        category: 'hospitality',
        family: 'hall',
        sizeClass: 'medium',
        role: 'taverner',
        threshold: 760,
        pressures: { tourism: -24, trade: -14 },
        quantity: { per: 1_100, max: 2 },
        upgradeOf: 'festival_ground',
        traits: { tourism: 2.4 },
        description: 'A floor sprung on purpose, and a fiddle three nights a week.'
    },
    {
        id: 'bowling_green',
        name: 'Bowling Green',
        kind: 'feature',
        category: 'green',
        family: 'green',
        sizeClass: 'medium',
        threshold: 260,
        pressures: { tourism: -18, noble: -12, fertile: -8 },
        quantity: { per: 900, max: 2 },
        description: 'Cut short, rolled flat, and defended from children by the whole street.'
    },
    {
        id: 'bear_pit',
        name: 'Bear Pit',
        kind: 'feature',
        category: 'hospitality',
        family: 'green',
        sizeClass: 'medium',
        threshold: 340,
        pressures: { tourism: -26, danger: -10, religious: 14 },
        quantity: { per: 1_200, max: 1 },
        unique: true,
        description: 'Everybody disapproves, and on the day everybody goes.'
    },
    {
        id: 'arena',
        name: 'Arena',
        kind: 'feature',
        category: 'hospitality',
        family: 'market',
        sizeClass: 'large',
        role: 'crier',
        threshold: 900,
        pressures: { tourism: -44, military: -20, danger: -12 },
        quantity: { per: 2_200, max: 1 },
        unique: true,
        traits: { tourism: 2.6 },
        upgradeOf: 'theatre',
        description: 'Banked seats round sand, and the sand is changed between bouts.'
    }
];
