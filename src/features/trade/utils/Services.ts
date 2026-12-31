/**
 * What the people in a town will actually do for you.
 *
 * Until now every person in a settlement was a line of dialogue and, very occasionally, a
 * companion. The innkeeper would tell you about the room at the back and there was no room;
 * the smith would offer to look at your edges and there was nothing to hand him. A town was
 * a place you read rather than a place you used.
 *
 * This is the table that changes that: a trade maps to a **service**, and the service is
 * what the conversation offers.
 *
 * ## Charter constraints, and why rest is shaped the way it is
 *
 * The charter says gold is for luxury and never a survival tax — so healing must never sit
 * behind a price. It does not, and the structure is deliberate:
 *
 * - **The chapel is free.** A keeper will tend the party's wounds for nothing. It costs
 *   three days, which is the real currency of this game: quests expire, guild rosters turn
 *   over weekly, and the seasons move.
 * - **The inn costs coin.** It does the same thing in a single night.
 *
 * So what gold buys is *time*, not the right to keep playing. A party with an empty purse is
 * slower, never stuck. `takeDowntime` at the guild remains the third road to the same place.
 *
 * Shops are bounded the same way: they sell gear, never healing, and nothing a shop stocks
 * is required to finish anything.
 */

import { ItemCategory } from '../../items/types/Item';
import { ConveyanceKind } from '../../party/types/Conveyance';
import { BASE_CHARTER } from '../../bases/utils/Founding';
import { CROPS, CROP_IDS } from '../../bases/data/Crops';
import type { AnimalKind } from '../../bases/data/Animals';

export type ServiceKind =
    /** A bed: full recovery, one night, paid for. */
    | 'rest'
    /** Tending: full recovery, several days, free. */
    | 'care'
    /** Goods, bought and sold. */
    | 'shop'
    /** Bulk commodities — the trade the Market tab has been quoting prices for. */
    | 'commodities'
    /**
     * Somebody who will sit down and teach a spell.
     *
     * A kind of its own only for the people who do *nothing else* — a tutor, a librarian.
     * A hedgewitch keeps a shelf as well, and she is a `shop` carrying `teaches`, for the
     * same reason an ostler with a stable is a shop carrying `sells`.
     */
    | 'teaching';

export interface TownService {
    kind: ServiceKind;
    /** The action, in the shopkeeper's own idiom. Shown on the button. */
    offer: string;
    /** What a shop deals in. Empty for anything that is not a shop. */
    deals: ItemCategory[];
    /** Days the party loses to it. */
    days: number;
    /**
     * Copper per party member for a night's rest, before the local price multiplier.
     *
     * Deliberately small. An inn is a convenience, and pricing it like a piece of equipment
     * would turn "can we afford to heal" into a question — which is the exact question the
     * charter forbids.
     */
    copperEach: number;
    /** One line explaining what the player is choosing, so nothing is bought blind. */
    note: string;
    /**
     * Narrows what the shop will touch, by a word from `Shops.STOCK_FILTERS`.
     *
     * A category is the right unit for most trades and the wrong one for the three a
     * player asks for by name: a fletcher deals in `Weapon` and should not be stocking
     * greatswords, and every enchanted thing in the catalogue is filed as `General Gear`
     * or `Medical Supplies`, so without this the pedlar sells the Rod of Winter.
     *
     * Absent means the whole category, which is what most of this table wants.
     */
    only?: string;
    /**
     * They will teach a spell, for coin and for days — see `magic/utils/Teaching.ts`.
     *
     * An **extra** offer rather than a `kind`, for exactly the reason `sells` is one: a
     * hedgewitch keeps a shelf of charms *and* will sit down with you, and making teaching
     * its own kind would mean choosing which half of her to keep.
     */
    teaches?: boolean;
    /**
     * Boats or mounts this trade also deals in — see `party/types/Conveyance.ts`.
     *
     * An **extra** offer rather than a `kind` of its own, deliberately. An ostler has a
     * tack room *and* a stable, and a factor has a warehouse *and* a share in a hull;
     * making conveyances their own service kind would mean choosing which half of each
     * of those people to keep.
     */
    sells?: ConveyanceKind;
    /**
     * Items this shop always has on the shelf, by name, whatever the week's sample drew.
     *
     * For the few things a player is sent to a particular person for. A Base Charter is
     * the first: a party that has decided to found a base should not have to wait for a
     * clerk's shelf to come up with one. They are sold, never bought back — what a shop
     * buys is still decided by `deals`.
     */
    stocks?: string[];
    /**
     * Tools of the trade, always here as well, by name: an axe at the sawyer's, a pickaxe at the smith's.
     * A town of eighteen hundred people had neither, in any shop.
     *
     * Beside `stocks` because they are put on the shelf after the week's draw instead of being kept out
     * of it: so nothing else on the shelves of a town that is known already changes.
     */
    tools?: string[];
    /** Farm animals for sale, tame, to pen at a base (`bases/data/Animals.ts`). */
    livestock?: AnimalKind[];
}

const shop = (
    offer: string,
    deals: ItemCategory[],
    note: string,
    only?: string
): TownService => ({ kind: 'shop', offer, deals, days: 0, copperEach: 0, note, only });

/** What fells a tree and what breaks rock (`bases/data/Tools.ts`), where they can always be had. */
const AXE = 'Felling Axe';
const PICKAXE = 'Pickaxe / Mattock';

const withTools = (service: TownService, ...tools: string[]): TownService =>
    ({ ...service, tools: [...new Set([...(service.tools ?? []), ...tools])] });

/** Who sells arms and armor where nobody is a smith, the likeliest first. */
const STAND_INS = ['farrier', 'ironmonger', 'shopkeeper', 'trader', 'merchant', 'pedlar', 'tinker'];

/**
 * The trade that takes the place of a smith in a town that has none, or null: a town of eighteen
 * hundred people had two hedge wizards and nobody who sold a shield.
 */
export const smithsStandIn = (roles: ReadonlySet<string>): string | null =>
    (roles.has('smith') || roles.has('armourer') ? null : STAND_INS.find(role => roles.has(role)) ?? null);

/** What that one offers beside their own. */
export const alsoSmith = (service: TownService): TownService => ({
    ...withTools(service, PICKAXE),
    deals: [...new Set<ItemCategory>([...service.deals, 'Weapon', 'Armor'])],
    note: `${service.note} There is no smith in this town, so blades, armor and pickaxes are sold here too.`
});

/** A shop whose keeper will also teach what they know. */
const arcane = (offer: string, deals: ItemCategory[], note: string): TownService =>
    ({ ...shop(offer, deals, note, 'magical'), teaches: true });

/**
 * An office that issues papers: always the Base Charter, and nothing bought back.
 *
 * The charter is a grant of land, so it comes from the people who keep a settlement's books —
 * the reeve of a council house, the clerk of a tax or records office.
 */
const office = (offer: string, note: string): TownService =>
    ({ ...shop(offer, [], note, 'mundane'), stocks: [BASE_CHARTER] });

/** Somebody who has nothing to sell and something to say. */
const teacher = (offer: string, note: string): TownService =>
    ({ kind: 'teaching', offer, deals: [], days: 0, copperEach: 0, note, teaches: true });

/** A place to be mended, for days rather than coin. See the charter note above. */
const tending = (offer: string, days: number, note: string): TownService =>
    ({ kind: 'care', offer, deals: [], days, copperEach: 0, note });

/**
 * Trade to service.
 *
 * Roles are the ones `TownElements` already records on a building's occupant, so a smithy
 * has a smith and the smith is the shop — there is no separate "is this a shop" flag to
 * fall out of step with the map.
 *
 * Deliberately partial. A gaoler, a watchman and a crier have nothing to sell (an elder issues charters),
 * and a town where every single person is a vendor is a shopping list rather than a place.
 */
export const SERVICE_BY_ROLE: Record<string, TownService> = {
    innkeeper: {
        kind: 'rest',
        offer: 'Take a room for the night',
        /* And something to eat: the first village of a run had a host and a chapel, and nowhere in it to buy a meal. */
        deals: ['Food'],
        days: 1,
        copperEach: 20,
        note: 'Everyone recovers fully and any injuries mend. One night passes.'
    },

    /*
     * The guesthouse, and it had to become a real service rather than stay flavour.
     *
     * The host was reported as "speaks about inns and prices but offers no services", and
     * that is a fair reading of what they were: three lines quoting a **room at a price**,
     * and no button. Most townsfolk here say something and do nothing, which is fine — a
     * baker mentioning flour is scenery. A person describing a transaction and then
     * refusing to have it is the input that appears to work and does not, which the charter
     * rules out.
     *
     * It also closed a hole rather than only a confusion. `guesthouse` became a second
     * provider of the `bed` guarantee when the town catalogue grew, so a settlement can be
     * generated with no inn at all — and in one of those the party had **no way to rest**,
     * because the only person with a bed could not sell it. Healing, injuries and focus all
     * come back at a rest; none of them had anywhere to happen.
     *
     * Twice the price, because the host says so in their own first line and a service that
     * contradicts the voice above it is worse than either alone. Still small in absolute
     * terms, for the reason `copperEach` records: an inn is a convenience, and pricing it
     * like equipment turns "can we afford to heal" into a question the charter forbids.
     */
    host: {
        kind: 'rest',
        offer: 'Take a room at the guesthouse',
        deals: ['Food'],
        days: 1,
        copperEach: 40,
        note: 'Everyone recovers fully and any injuries mend. One night passes, quietly.'
    },

    cleric: {
        kind: 'care',
        offer: 'Ask them to tend your wounds',
        deals: [],
        days: 3,
        copperEach: 0,
        note: 'Everyone recovers fully and any injuries mend. It costs nothing, and it takes three days.'
    },

    smith: withTools(shop(
        'Look over the stock',
        ['Weapon', 'Armor'],
        'Edges and plate, and always a pickaxe. {They} will take your old gear off your hands, at {their} price.',
        'mundane'
    ), PICKAXE),

    apothecary: shop(
        'Ask what they have',
        ['Medical Supplies', 'Survival Gear'],
        'Salves, bindings and the things that keep a fever down on the road.',
        'mundane'
    ),

    taverner: shop(
        'Buy provisions',
        ['Food', 'Social Items'],
        'Food for the road, and rather more of it than you can carry.',
        'mundane'
    ),

    ostler: {
        ...shop(
            'See what is in the tack room',
            ['Survival Gear', 'Exploration Tools'],
            'Rope, packs, and whatever else comes off a traveler who could not pay.',
            'mundane'
        ),
        /* The stable behind the tack room. Where a party stops walking. */
        sells: 'mount'
    },

    miller: shop(
        'Ask after the stores',
        ['Food', 'Worker Tools'],
        'Everything the town eats passes through this room.',
        'mundane'
    ),

    tanner: shop(
        'Look at the hides',
        ['Armor', 'Crafting Tools'],
        'Leather, and the tools for working it. Stand upwind.',
        'mundane'
    ),

    attendant: shop(
        'Ask what is for sale',
        ['Social Items', 'General Gear'],
        'Small comforts, and the gossip that comes free with them.',
        'mundane'
    ),

    /*
     * The two that deal in bulk.
     *
     * A trader minds a market stall and a factor minds a warehouse floor; both buy and sell
     * the commodities the Market tab has been quoting a spread on since it was built. This
     * is the answer to "where can these be bought and sold" — here, and in the next town at
     * a different price.
     */
    trader: {
        kind: 'commodities',
        offer: 'Talk business',
        deals: ['Trade Goods', 'General Gear', 'Crafting Tools'],
        days: 0,
        copperEach: 0,
        note: 'Bulk goods by the load, at what this region thinks they are worth.'
    },

    factor: {
        kind: 'commodities',
        offer: 'Ask to see the ledger',
        deals: ['Trade Goods', 'Crafting Tools'],
        days: 0,
        copperEach: 0,
        note: 'Somebody else\'s goods, counted twice. {They} will deal on {their} own account too.',
        /*
         * Hulls, because a factor is the person who knows whose they are.
         *
         * A quay is a town part with nobody standing on it, so there is no harbourmaster
         * to buy a boat from — and a shipping agent is an honest answer. The boatwright
         * (below) is the usual one now; a factor keeps his share in a hull besides.
         */
        sells: 'boat'
    },

    /*
     * ---- And everybody else who keeps a shop ---------------------------------
     *
     * This table had twelve entries and a settlement can place **ninety-five** trades, so
     * eighty-three of the people standing behind counters in a generated town had nothing
     * to say when you walked up to them. The armourer could not sell you armour. The
     * fletcher could not sell you a bow. Nobody in the world would buy or sell a set of
     * lockpicks, because `Intrusion Tools` — thirteen items — was not named by a single
     * service in the game.
     *
     * The shape below is the shape above: a trade names its categories and the storefront
     * builds itself. Nothing in `NpcPanel` had to change for any of these, which is the
     * whole argument for the table having been a table.
     *
     * ## What is deliberately still silent
     *
     * A gaoler, a watchman, a sergeant, a magistrate, a crier, a warden,
     * a steward and a guildmaster (a reeve, a clerk and an elder issue charters). They hold offices rather than stock, and a town
     * where every single person is a vendor is a shopping list rather than a place — which
     * is what the original note here said, and it is still right. So is a banker: coin is
     * not merchandise, and `Currency` is kept off every shelf on purpose.
     */

    /* ---- Arms, armour and the people who make them ----------------------- */

    /*
     * The armourer, who is the answer to *where do I buy armour*.
     *
     * A smith has always sold both and will go on doing so — a village has one forge and
     * that forge does everything. An armourer is what a town gets when it is big enough to
     * support somebody who does one thing well, and the specialist's shelf is deeper in
     * the thing you came for.
     */
    armourer: withTools(shop(
        'Look over the racks',
        ['Armor'],
        'Plate, mail and the padding that goes under it. Nothing here has an edge, but for a pickaxe or two.',
        'mundane'
    ), PICKAXE),

    cutler: shop(
        'Ask to see the blades',
        ['Weapon'],
        'Edges, and nothing but edges. {They} will grind yours while you wait.',
        'edged'
    ),

    /*
     * The bowyer and the fletcher, who are two halves of one trade and two people.
     *
     * Both filtered to `ranged`, which is what stops a bowyer stocking a greatsword: the
     * catalogue files a longbow under `Weapon` beside the halberds, and a category was
     * never going to be able to tell them apart.
     */
    bowyer: shop(
        'Look at what is strung',
        ['Weapon'],
        'Staves, strings and things that reach further than you can.',
        'ranged'
    ),

    fletcher: shop(
        'Ask after shafts',
        ['Weapon'],
        'Everything that leaves the hand and keeps going. {They} [buys|buy] broken shafts by weight.',
        'ranged'
    ),

    /*
     * The ironmonger, who is where the lockpicks went.
     *
     * `Intrusion Tools` — picks, skeleton keys, a pry bar, a wire saw, a glass cutter —
     * was the one category in the game no service named, so thirteen items could be found
     * in a dungeon and never bought, sold or replaced. An ironmonger is the honest answer:
     * these are all *hardware*, and he sells hardware and asks nothing.
     */
    ironmonger: withTools(shop(
        'Ask across the counter',
        ['Worker Tools', 'Crafting Tools', 'Intrusion Tools'],
        'Iron, in every shape iron comes in. {They} [does|do] not ask what it is for.',
        'mundane'
    ), PICKAXE),

    nailer: shop(
        'See what is in the bins',
        ['Worker Tools', 'Crafting Tools'],
        'Nails, rivets and fixings, sold by the handful.',
        'mundane'
    ),

    farrier: shop(
        'Ask at the forge',
        ['Worker Tools', 'Trade Goods'],
        'Shoes, rasps and the tackle that keeps a beast on the road.',
        'mundane'
    ),

    /* ---- The enchanted, and the people who will teach you -------------------- */

    /*
     * The hedgewitch, and the reason an enchanted shelf needed a word of its own.
     *
     * Every magical thing in the catalogue — wands, staves, scrolls, rings, the Rod of
     * Winter — is filed as `General Gear` or `Medical Supplies`, which is correct and
     * which meant that until `only` existed the pedlar with the cart sold all of it. A
     * category cannot tell an enchanted thing from a plain one; `STOCK_FILTERS.magical`
     * can, by asking the item whether it is enchanted.
     *
     * She teaches as well, because that is what the village witch is *for*.
     */
    hedgewitch: arcane(
        'Ask what {they} [keeps|keep]',
        ['General Gear', 'Medical Supplies'],
        'Charms, draughts and one or two things {they} will not name. {They} will teach, for a price.'
    ),

    scholar: arcane(
        'Ask about the work',
        ['General Gear'],
        'Scrolls and instruments, and rather more explanation than you asked for.'
    ),

    tutor: teacher(
        'Ask to be taught',
        'A lesson, sat through properly. It costs coin and it costs days, and at the end of it you know something.'
    ),

    librarian: teacher(
        'Ask to read',
        'The stacks, and somebody to point at the right one. Days, and a fee for the candles.'
    ),

    bookseller: shop(
        'Browse the shelves',
        ['Social Items', 'General Gear'],
        'Paper, ink, writs and whatever else has been written on.',
        'mundane'
    ),

    /* ---- Offices, which issue papers ---------------------------------------- */

    reeve: office(
        'Ask about unclaimed land',
        'A Base Charter, sealed and entered in the book. Take it out past the fields and found a base.'
    ),

    clerk: office(
        'Ask for a charter',
        'A Base Charter, copied out in a fair hand. Somewhere out there is land nobody has claimed.'
    ),

    /* A settlement's head, where it has no office: every homestead has one (`CityGeneration.CHARTER_ROLES`). */
    elder: office(
        'Ask about land to settle',
        'A Base Charter, with the elder\'s mark on it. Whoever holds this one may build on what nobody has.'
    ),

    scribe: shop(
        'Ask for a fair copy',
        ['Social Items'],
        'Paper, wax, seals and a steady hand. Bring your own news.',
        'mundane'
    ),

    /* ---- Being mended, which is never sold -------------------------------- */

    /*
     * Three more ways to be put back together, and none of them takes coin.
     *
     * The charter's line is that gold buys *time* and never the right to keep playing, so
     * every one of these is free and costs days — the same bargain the chapel offers. A
     * physician is quicker than a hermit because a physician does this for a living.
     */
    physician: tending(
        'Ask to be looked at',
        2,
        'Everyone recovers fully and any injuries mend. It costs nothing, and it takes two days.'
    ),

    healer: tending(
        'Ask for their help',
        2,
        'Everyone recovers fully and any injuries mend. It costs nothing, and it takes two days.'
    ),

    hermit: tending(
        'Sit with them a while',
        4,
        'Everyone recovers fully and any injuries mend. It costs nothing, and it takes four days.'
    ),

    herbalist: shop(
        'Look along the shelves',
        ['Medical Supplies', 'Food'],
        'Dried things in jars, and somebody who knows which is which.',
        'mundane'
    ),

    /* ---- Food, which is most of a town ------------------------------------ */

    baker: shop('Buy bread', ['Food'], 'Bread, and what keeps for a week on the road.', 'mundane'),
    butcher: shop('Ask for a cut', ['Food'], 'Meat, salted and fresh. {They} [buys|buy] game.', 'mundane'),
    brewer: shop('Ask at the tun', ['Food', 'Social Items'], 'Ale by the skin, and the flasks to carry it.', 'mundane'),
    vintner: shop('Taste something', ['Food', 'Social Items'], 'Wine, and the vessels that flatter it.', 'mundane'),
    cheesemaker: shop('Ask what is ready', ['Food'], 'Rounds and truckles. It travels better than it smells.', 'mundane'),
    /* Seed for a base's fields, always on the stall (`bases/data/Crops.ts`). */
    greengrocer: {
        ...shop('Look over the stall', ['Food'], 'Whatever came in this morning, and whatever did not sell yesterday. Seed for the sowing, too.', 'mundane'),
        stocks: CROP_IDS.map(id => CROPS[id].seed)
    },
    fishmonger: shop('Ask what came in', ['Food'], 'The catch, and the salt to keep it.', 'mundane'),
    fisher: shop('Ask after the catch', ['Food', 'Survival Gear'], 'Fish, line and hooks. {They} will sell you either end of the trade.', 'mundane'),
    spicer: shop('Ask to smell them', ['Food', 'Trade Goods'], 'Small quantities of expensive dust, weighed carefully.', 'mundane'),
    salter: shop('Ask after the barrels', ['Food', 'Trade Goods'], 'Salt, and everything salt has been put into.', 'mundane'),
    beekeeper: shop('Ask about the hives', ['Food', 'Medical Supplies'], 'Honey, wax and a remedy or two that start with both.', 'mundane'),
    shepherd: { ...shop('Ask at the fold', ['Food', 'Trade Goods'], 'Wool, milk and mutton, in that order of profit.', 'mundane'), livestock: ['sheep'] },
    hunter: shop('Ask what {they} brought in', ['Survival Gear', 'Food'], 'Skins, meat and the gear for getting both. {They} [knows|know] the country.', 'mundane'),

    /* ---- Cloth, leather and the things you wear --------------------------- */

    /*
     * All of these deal in `Armor`, and that is not a stretch on the catalogue's part: a
     * traveller's cloak, fur-lined gloves and a good pair of boots are filed there because
     * that is what they do — they are what stands between you and the weather.
     */
    tailor: shop('Ask to be measured', ['Armor', 'Social Items'], 'Cloth, cut to fit, given a day. Ready-made, given coin.', 'mundane'),
    clothier: shop('Look at the bolts', ['Armor', 'Trade Goods'], 'Cloth by the bolt and by the garment.', 'mundane'),
    haberdasher: shop('Ask across the counter', ['Social Items', 'Crafting Tools'], 'Buttons, thread, pins and ribbon. Everything small.', 'mundane'),
    hatter: shop('Try something on', ['Armor', 'Social Items'], 'Hoods, caps and brims, against sun and rain alike.', 'mundane'),
    glover: shop('Ask for a pair', ['Armor'], 'Gloves, lined and unlined. {They} will ask to see your hands.', 'mundane'),
    furrier: shop('Feel the pelts', ['Armor', 'Trade Goods'], 'Fur, which is the difference between a cold night and a bad one.', 'mundane'),
    weaver: shop('Watch the loom a while', ['Armor', 'Trade Goods'], 'Cloth off the loom, and the loom still going.', 'mundane'),
    dyer: shop('Mind the vats', ['Armor', 'Crafting Tools'], 'Color, and the alum and woad that make it. Do not lean on anything.', 'mundane'),
    fuller: shop('Ask at the trough', ['Armor', 'Crafting Tools'], 'Cloth beaten into something that will keep the rain out.', 'mundane'),
    cobbler: shop('Ask about boots', ['Armor', 'Crafting Tools'], 'Boots, and the mending of boots. {They} will look at yours unasked.', 'mundane'),
    leatherworker: shop('Look over the work', ['Armor', 'Crafting Tools'], 'Belts, straps, jerkins and the awls that made them.', 'mundane'),
    saddler: shop('Ask in the workshop', ['Trade Goods', 'Crafting Tools'], 'Saddles, packs and harness. Everything a beast wears.', 'mundane'),

    /* ---- Wood, stone, clay, glass and metal -------------------------------- */

    carpenter: withTools(shop('Ask what is in the yard', ['Worker Tools', 'Crafting Tools'], 'Timber and the tools for it. {They} will make a thing if you can draw it.', 'mundane'), AXE),
    sawyer: withTools(shop('Ask at the pit', ['Worker Tools', 'Trade Goods'], 'Planks, beams and sawdust in everything, and always an axe for whoever fells their own.', 'mundane'), AXE),
    cooper: shop('Ask after barrels', ['General Gear', 'Trade Goods'], 'Barrels, casks and buckets. Watertight, mostly.', 'mundane'),
    basketmaker: shop('Look at the weave', ['General Gear', 'Survival Gear'], 'Baskets, creels and packs. Light, and they hold more than they look.', 'mundane'),
    ropemaker: shop('Walk the ropewalk', ['Survival Gear', 'Exploration Tools'], 'Rope, cord and twine, by the fathom. The one thing no party has enough of.', 'mundane'),
    potter: shop('Mind the shelves', ['General Gear', 'Crafting Tools'], 'Jars, jugs and crucibles. Carry them carefully.', 'mundane'),
    glassblower: shop('Watch the furnace', ['General Gear', 'Crafting Tools'], 'Vials, flasks and lenses. Expensive, and worth it.', 'mundane'),
    mason: shop('Ask at the yard', ['Worker Tools', 'Crafting Tools'], 'Chisels, mallets and dressed stone by the block.', 'mundane'),
    brickmaker: shop('Ask at the clamp', ['Worker Tools', 'Trade Goods'], 'Brick and tile, and the moulds that made them.', 'mundane'),
    limeburner: shop('Ask at the kiln', ['Worker Tools', 'Trade Goods'], 'Quicklime and mortar. Keep it dry and keep it off you.', 'mundane'),
    thatcher: shop('Ask about reed', ['Worker Tools', 'Crafting Tools'], 'Reed, spars and the long needles for stitching a roof on.', 'mundane'),
    wheelwright: shop('Look over the rims', ['Trade Goods', 'Worker Tools'], 'Wheels, axles and the iron that hoops them.', 'mundane'),
    tinker: shop('See what is on the cart', ['General Gear', 'Crafting Tools', 'Intrusion Tools'], 'Everything and nothing, mended twice. {They} [asks|ask] no questions either.', 'mundane'),
    goldsmith: shop('Ask to see the case', ['Social Items', 'Trade Goods'], 'Worked gold, and the scales to prove it.', 'mundane'),
    jeweller: shop('Ask to see the stones', ['Social Items', 'Trade Goods'], 'Stones, set and loose. {They} [buys|buy], and {they} [knows|know] what {they} [is|are] looking at.', 'mundane'),
    engraver: shop('Ask about a seal', ['Social Items', 'Crafting Tools'], 'Seals, signets and the gravers that cut them.', 'mundane'),

    /* ---- And the people who deal in whatever is put in front of them -------- */

    /*
     * The four catch-alls, which are what keeps the rule above from becoming a trap.
     *
     * Narrowing the specialists is right and it has a cost: a party carrying a wand in a
     * town with no enchanter, or a set of picks in a town with no ironmonger, would have
     * nowhere to turn it into coin. A pawnbroker is the answer the world already had —
     * somebody who will take anything and pay you badly for it.
     *
     * No `only`, deliberately. A pawnbroker with a wand in the window is exactly right.
     */
    pawnbroker: shop(
        'See what is in the window',
        ['Weapon', 'Armor', 'General Gear', 'Social Items', 'Intrusion Tools',
            'Exploration Tools', 'Survival Gear', 'Crafting Tools', 'Worker Tools'],
        'Other people’s things, at other people’s prices. {They} will take anything.'
    ),

    auctioneer: shop(
        'Ask what is under the hammer',
        ['Social Items', 'Trade Goods', 'General Gear', 'Armor', 'Weapon'],
        'Whatever the town has finished with, going once.'
    ),

    shopkeeper: shop(
        'Ask what is in',
        ['General Gear', 'Food', 'Social Items', 'Survival Gear'],
        'A little of everything, and the right amount of nothing.',
        'mundane'
    ),

    merchant: shop(
        'Talk to {them}',
        ['Trade Goods', 'General Gear', 'Social Items', 'Exploration Tools'],
        'Goods with a long way behind them, priced accordingly.',
        'mundane'
    ),

    pedlar: shop(
        'Look in the pack',
        ['General Gear', 'Survival Gear', 'Intrusion Tools', 'Social Items'],
        'Whatever fitted in the pack. {They} [has|have] been to the last town and the next one.',
        'mundane'
    ),

    /*
     * Hulls, and what goes in one. The person a coastal town is never without — see
     * `CityGeneration.keepsBoatwright`. The factor still sells a share in a hull too.
     */
    boatwright: {
        ...shop(
            'Ask about a boat',
            ['Exploration Tools', 'Survival Gear'],
            'Hulls on the slip, and rope, tar and oars to go in them.',
            'mundane'
        ),
        sells: 'boat'
    },

    /* ---- Bulk, and beasts -------------------------------------------------- */

    cornfactor: {
        kind: 'commodities',
        offer: 'Ask after the price of grain',
        deals: ['Food', 'Trade Goods'],
        days: 0,
        copperEach: 0,
        note: 'Grain by the load, at what the season thinks it is worth.'
    },

    drover: {
        ...shop(
            'Ask about the herd',
            ['Trade Goods', 'Food'],
            'Beasts, and the gear that goes on them. {They} [walks|walk] them here in person.',
            'mundane'
        ),
        sells: 'mount',
        livestock: ['hens', 'sheep', 'cattle', 'pigs']
    },

    carter: shop(
        'Ask what {they} [is|are] hauling',
        ['Trade Goods', 'General Gear'],
        'Whatever was on the cart when {they} stopped. {They} will haul yours, for a price.',
        'mundane'
    )
};

/** What this person will do for you, if anything. */
export const serviceFor = (role: string | undefined): TownService | null =>
    (role ? SERVICE_BY_ROLE[role] : undefined) ?? null;

/** Every trade that offers something, for tests and for documentation. */
export const SERVICE_ROLES = Object.keys(SERVICE_BY_ROLE);
