/**
 * Who runs the place, who is owed money by it, who keeps it safe and who defends it.
 *
 * The framework's §5 **Government**, **Guilds and Finance**, **Law and Safety** and
 * **Defense**. One file because the four are one question asked four ways — *what does this
 * settlement do about the things a household cannot do alone* — and because they share the
 * `hall` pool almost entirely: a room with benches in it that the whole settlement is
 * entitled to walk into is the same building whether the business is a levy, a charter, a
 * summons or a muster.
 *
 * ## Most of these grow out of something
 *
 * §7.4's upgrade chains carry more weight here than anywhere else in the catalogue, and the
 * reason is the one `Catalogue.test.ts` records: the grander the building, the later it
 * becomes affordable, and late in the plot stream means small plots in the outer rings. A
 * fortress has nowhere to stand unless it stands where something smaller already did.
 *
 * ## Defence is the one category that gets *less* likely as a town grows safe
 *
 * Which is why `danger` appears with a negative sign all over this file and nowhere much
 * else. A settlement on a quiet road with a good lord has a watch post and a locked gate; one
 * on the frontier has a garrison, and both are the correct answer to where they are.
 */

import type { TownPartSpec } from '../Part';

/** Government: the offices a settlement keeps, from a bench under a tree upward. */
export const GOVERNMENT_PARTS: TownPartSpec[] = [
    {
        id: 'village_council',
        name: 'Council House',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'small',
        role: 'reeve',
        threshold: 30,
        pressures: { trade: -6, noble: 8 },
        quantity: { per: 400, max: 2 },
        description: 'One room, eight chairs, and a list of who has not paid.'
    },
    {
        id: 'tax_office',
        name: 'Tax Office',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'small',
        role: 'clerk',
        contents: ['treasure_chest'],
        threshold: 350,
        pressures: { noble: -30, trade: -16, road: -8 },
        prefers: ['town_hall'],
        quantity: { per: 1_200, max: 1 },
        unique: true,
        description: 'The only office in the settlement with a queue and no chairs.'
    },
    {
        id: 'records_office',
        name: 'Records Office',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'small',
        role: 'clerk',
        contents: ['lore_fragment'],
        threshold: 400,
        pressures: { noble: -24, trade: -14 },
        prefers: ['town_hall'],
        quantity: { per: 1_300, max: 1 },
        unique: true,
        upgradeOf: 'tax_office',
        traits: { noble: 2.4 },
        description: 'Every quarrel this town has ever had, in order, on shelves.'
    },
    {
        id: 'weights_office',
        name: 'Weights and Measures',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'small',
        role: 'reeve',
        threshold: 320,
        pressures: { trade: -28, road: -10 },
        prefers: ['market'],
        quantity: { per: 1_100, max: 1 },
        unique: true,
        upgradeOf: 'village_council',
        traits: { trade: 2.4 },
        description: 'The true bushel, chained to the wall, and everybody else is wrong.'
    },
    {
        id: 'mayors_residence',
        name: "Mayor's Residence",
        kind: 'building',
        category: 'civic',
        family: 'dwelling',
        sizeClass: 'large',
        role: 'steward',
        contents: ['treasure_chest'],
        threshold: 560,
        pressures: { noble: -40, trade: -14 },
        prefers: ['town_hall'],
        quantity: { per: 1_500, max: 1 },
        unique: true,
        upgradeOf: 'manor',
        traits: { noble: 2.8 },
        description: 'A house that came with the office, and will go with it.'
    },
    {
        id: 'mint',
        name: 'Mint',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'medium',
        role: 'banker',
        contents: ['treasure_chest'],
        threshold: 1_400,
        pressures: { noble: -46, trade: -26, mineral: -14 },
        quantity: { per: 2_000, max: 1 },
        unique: true,
        upgradeOf: 'bank',
        traits: { noble: 2.4 },
        description: 'Two doors, both watched, and the coin of the realm between them.'
    }
];

/** Guilds, and the people who lend against what guilds do. */
export const GUILD_PARTS: TownPartSpec[] = [
    {
        id: 'adventurers_guild',
        name: "Adventurers' Guild",
        kind: 'building',
        category: 'trade',
        family: 'hall',
        sizeClass: 'medium',
        role: 'guildmaster',
        contents: ['random_item_spot'],
        threshold: 300,
        pressures: { danger: -30, road: -12, trade: -8 },
        quantity: { per: 1_000, max: 1 },
        unique: true,
        traits: { danger: 2.2 },
        upgradeOf: 'moot_hall',
        description: 'A board of other people\'s problems, priced.'
    },
    {
        id: 'merchant_guild',
        name: "Merchants' Guild",
        kind: 'building',
        category: 'trade',
        family: 'hall',
        sizeClass: 'medium',
        role: 'guildmaster',
        threshold: 560,
        pressures: { trade: -42, road: -12, sea: -10 },
        quantity: { per: 1_400, max: 1 },
        unique: true,
        upgradeOf: 'warehouse',
        traits: { trade: 2.8 },
        description: 'Decides who may sell here, and has never written the rule down.'
    },
    {
        id: 'miners_guild',
        name: "Miners' Guild",
        kind: 'building',
        category: 'crafting',
        family: 'hall',
        sizeClass: 'small',
        role: 'guildmaster',
        threshold: 260,
        pressures: { mineral: -34, danger: -8 },
        prefers: ['mine_head'],
        quantity: { per: 1_100, max: 1 },
        unique: true,
        description: 'Keeps the widows\' fund, and knows exactly how deep every shaft is.'
    },
    {
        id: 'fighters_guild',
        name: "Fighters' Guild",
        kind: 'building',
        category: 'defense',
        family: 'hall',
        sizeClass: 'medium',
        role: 'sergeant',
        contents: ['random_item_spot'],
        threshold: 420,
        pressures: { military: -34, danger: -16 },
        quantity: { per: 1_300, max: 1 },
        unique: true,
        upgradeOf: 'guardhouse',
        traits: { military: 2.6 },
        description: 'You may train here. You may not carry that in here.'
    },
    {
        id: 'mercenary_company',
        name: 'Mercenary Company',
        kind: 'building',
        category: 'defense',
        family: 'storehouse',
        sizeClass: 'large',
        role: 'sergeant',
        contents: ['random_item_spot'],
        threshold: 380,
        pressures: { danger: -30, military: -20, noble: 10 },
        quantity: { per: 1_200, max: 2 },
        traits: { danger: 2.3 },
        description: 'Somebody else\'s soldiers, billeted where the town can watch them.'
    },
    {
        id: 'moneychanger',
        name: 'Moneychanger',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'banker',
        contents: ['treasure_chest'],
        threshold: 330,
        pressures: { trade: -30, road: -10, sea: -8 },
        quantity: { per: 900, max: 2 },
        description: 'A table, a scale, and eleven kinds of coin he will argue about.'
    },
    {
        id: 'notary',
        name: 'Notary',
        kind: 'building',
        category: 'trade',
        family: 'workshop',
        sizeClass: 'small',
        role: 'clerk',
        threshold: 280,
        pressures: { trade: -22, noble: -12 },
        quantity: { per: 900, max: 2 },
        description: 'Will write down what you agreed, for a fee, in terms you did not agree.'
    },
    {
        id: 'wizards_guild',
        name: "Wizards' Guild",
        kind: 'building',
        category: 'crafting',
        family: 'hall',
        sizeClass: 'large',
        role: 'guildmaster',
        contents: ['lore_fragment'],
        threshold: 1_100,
        pressures: { magical: -130, noble: -20 },
        quantity: { per: 1_800, max: 1 },
        unique: true,
        /*
         * A chain rather than the preference it used to carry, for the reason the
         * academy's entry sets out at length: the two are opposites, not the same
         * statement twice. As a preference the enchanter cost this 456 on top of an
         * already-high threshold and the guild was unbuildable; as a chain it costs
         * nothing and puts the guild on the ground the enchanter already holds —
         * which is what a guild is. It is the enchanter's shop, grown and closed.
         */
        upgradeOf: 'enchanter',
        traits: { magical: 2.6 },
        description: 'Admits four people a decade and refuses the rest in writing.'
    }
];

/** Keeping order, and putting people back together afterwards. */
export const SAFETY_PARTS: TownPartSpec[] = [
    {
        id: 'guardhouse',
        name: 'Guardhouse',
        kind: 'building',
        category: 'defense',
        family: 'hall',
        sizeClass: 'small',
        role: 'watchman',
        contents: ['random_item_spot'],
        threshold: 120,
        pressures: { danger: -22, military: -12, road: -8 },
        quantity: { per: 600, max: 3 },
        description: 'A fire, a bench, and two of them awake at any hour.'
    },
    {
        id: 'constables_post',
        name: "Constable's Post",
        kind: 'building',
        category: 'defense',
        family: 'workshop',
        sizeClass: 'small',
        role: 'watchman',
        threshold: 70,
        pressures: { danger: -14, trade: -8 },
        quantity: { per: 400, max: 3 },
        description: 'One room, one man, and the whole street is his to be tired about.'
    },
    {
        id: 'fire_watch',
        name: 'Fire Watch',
        kind: 'building',
        category: 'defense',
        family: 'tower',
        sizeClass: 'small',
        role: 'watchman',
        threshold: 240,
        pressures: { trade: -14, forest: -10 },
        quantity: { per: 800, max: 2 },
        description: 'Buckets, a hook on a long pole, and somebody looking at the rooftops.'
    },
    {
        id: 'hospital',
        name: 'Hospital',
        kind: 'building',
        category: 'spiritual',
        family: 'hall',
        sizeClass: 'large',
        role: 'physician',
        contents: ['random_item_spot'],
        threshold: 640,
        pressures: { religious: -32, danger: -16, trade: -10 },
        prefers: ['temple'],
        quantity: { per: 1_600, max: 1 },
        unique: true,
        upgradeOf: 'almshouse',
        traits: { religious: 2.4 },
        description: 'Long, clean, and quieter than anywhere else with that many people in it.'
    },
    {
        id: 'healers_house',
        name: "Healer's House",
        kind: 'building',
        category: 'civic',
        family: 'dwelling',
        sizeClass: 'medium',
        role: 'healer',
        contents: ['random_item_spot'],
        threshold: 60,
        pressures: { religious: -14, danger: -10 },
        quantity: { per: 350, max: 3 },
        description: 'Knock at any hour. She will complain and then open the door.'
    },
    {
        id: 'almshouse',
        name: 'Almshouse',
        kind: 'building',
        category: 'spiritual',
        family: 'dwelling',
        sizeClass: 'medium',
        role: 'cleric',
        threshold: 300,
        pressures: { religious: -30, noble: -12 },
        prefers: ['chapel'],
        quantity: { per: 800, max: 2 },
        description: 'Eight small rooms, given for life, by somebody buying their own memory.'
    },
    {
        id: 'lazar_house',
        name: 'Lazar House',
        kind: 'building',
        category: 'spiritual',
        family: 'dwelling',
        sizeClass: 'small',
        role: 'cleric',
        threshold: 340,
        pressures: { religious: -26, danger: -12, trade: 10 },
        quantity: { per: 1_200, max: 1 },
        unique: true,
        description: 'Set apart, by arrangement, and the bell is rung on the way in.'
    },
    {
        id: 'dispensary',
        name: 'Dispensary',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'apothecary',
        contents: ['random_item_spot'],
        threshold: 260,
        pressures: { religious: -16, trade: -12, danger: -8 },
        prefers: ['apothecary'],
        quantity: { per: 900, max: 2 },
        description: 'What the apothecary sells, at what the parish can pay.'
    }
];

/** Walls, and the people behind them. */
export const DEFENCE_PARTS: TownPartSpec[] = [
    {
        id: 'watch_post',
        name: 'Watch Post',
        kind: 'building',
        category: 'defense',
        family: 'tower',
        sizeClass: 'small',
        role: 'watchman',
        threshold: 35,
        pressures: { danger: -16, road: -8, military: -6 },
        quantity: { per: 300, max: 4 },
        description: 'High enough to see the road, low enough to shout from.'
    },
    {
        id: 'beacon',
        name: 'Beacon',
        kind: 'building',
        category: 'defense',
        family: 'tower',
        sizeClass: 'small',
        threshold: 110,
        pressures: { danger: -20, military: -14, sea: -6 },
        quantity: { per: 800, max: 2 },
        description: 'Laid ready, kept dry, and lit twice in living memory.'
    },
    {
        id: 'gatehouse',
        name: 'Gatehouse',
        kind: 'building',
        category: 'defense',
        family: 'tower',
        sizeClass: 'large',
        role: 'warden',
        contents: ['random_item_spot'],
        threshold: 330,
        pressures: { military: -30, danger: -20, road: -14 },
        prefers: ['watchtower'],
        quantity: { per: 900, max: 2 },
        traits: { military: 2.3 },
        description: 'The way in, and somebody whose whole life is deciding about it.'
    },
    {
        id: 'militia_hall',
        name: 'Militia Hall',
        kind: 'building',
        category: 'defense',
        family: 'hall',
        sizeClass: 'medium',
        role: 'sergeant',
        contents: ['random_item_spot'],
        threshold: 160,
        pressures: { military: -24, danger: -18 },
        quantity: { per: 700, max: 2 },
        description: 'Everybody here has another job. They still come on the seventh day.'
    },
    {
        id: 'armoury',
        name: 'Armoury',
        kind: 'building',
        category: 'defense',
        family: 'storehouse',
        sizeClass: 'medium',
        role: 'armourer',
        contents: ['treasure_chest', 'random_item_spot'],
        threshold: 420,
        pressures: { military: -36, danger: -16, mineral: -8 },
        prefers: ['barracks'],
        quantity: { per: 1_200, max: 1 },
        unique: true,
        description: 'Racked, counted, oiled, and counted again on the way out.'
    },
    {
        id: 'drill_yard',
        name: 'Drill Yard',
        kind: 'feature',
        category: 'defense',
        family: 'green',
        sizeClass: 'large',
        role: 'sergeant',
        threshold: 240,
        pressures: { military: -30, danger: -12 },
        prefers: ['barracks'],
        quantity: { per: 900, max: 2 },
        description: 'Bare earth, a post at each end, and the same twenty paces all morning.'
    },
    {
        id: 'fortress',
        name: 'Fortress',
        kind: 'building',
        category: 'defense',
        family: 'hall',
        sizeClass: 'large',
        role: 'warden',
        contents: ['treasure_chest'],
        threshold: 820,
        pressures: { military: -60, danger: -30, noble: -20 },
        quantity: { per: 2_000, max: 1 },
        unique: true,
        traits: { military: 2.6 },
        upgradeOf: 'gatehouse',
        description: 'Older than the town, and the town is built against the side of it.'
    }
];
