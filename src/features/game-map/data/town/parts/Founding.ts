/**
 * The seventy-six parts the generator was built against.
 *
 * Homes, trade, crafts, civic buildings, the waterfront, the greens and the first of the
 * magical ones — written while the pressure model, the families and the plot stream were
 * being worked out, which is why they read as the reference the other modules were
 * measured against rather than as one category among many.
 *
 * They lived in `TownElements.ts` beside the type that describes them until the catalogue
 * reached two hundred; the rest of §5 is a module per heading in this folder, and there
 * was never a reason for these to be the exception except that they were there first.
 */

import type { TownPartSpec } from '../Part';

/**
 * The catalogue.
 *
 * Weighted so a town reads as mostly *somewhere people live*, with trade and civic
 * buildings as the exceptions that give it a centre. A settlement of nothing but taverns
 * and temples would be as unconvincing as one of nothing but boxes.
 */
export const FOUNDING_PARTS: TownPartSpec[] = [
    // ---- Homes: the bulk of any town -------------------------------------
    {
        id: 'house',
        name: 'House',
        kind: 'building',
        category: 'housing',
        family: 'dwelling',
        sizeClass: 'small',
        threshold: 1,
        quantity: { per: 6, max: 60 },
        description: 'Somebody lives here. Shutters closed against the weather.'
    },
    {
        id: 'terrace',
        name: 'Terrace',
        kind: 'building',
        category: 'housing',
        family: 'dwelling',
        sizeClass: 'medium',
        threshold: 60,
        pressures: { trade: -6 },
        quantity: { per: 25, max: 12 },
        description: 'Three households sharing two walls and one argument about the roof.'
    },
    /**
     * A large dwelling, and the first part in the catalogue with no drawings of its own.
     *
     * Every design it is ever built from was drawn for a house, a terrace or a longhouse. It
     * exists because `family: 'dwelling'` and `sizeClass: 'large'` are enough to say what it
     * is — which is the entire argument of Step 4 in twelve lines of data.
     */
    {
        id: 'manor',
        name: 'Manor House',
        kind: 'building',
        category: 'housing',
        family: 'dwelling',
        sizeClass: 'large',
        threshold: 400,
        pressures: { noble: -70, trade: -20, danger: 25 },
        quantity: { per: 350, max: 3 },
        description: 'Wide eaves, a walled yard, and nobody at the front door.'
    },
    {
        id: 'longhouse',
        name: 'Longhouse',
        kind: 'building',
        category: 'housing',
        family: 'dwelling',
        sizeClass: 'large',
        role: 'elder',
        threshold: 25,
        pressures: { forest: -6, fertile: -4 },
        quantity: { per: 45, max: 6 },
        description: 'Older than the street it stands on, and lower than the street too.'
    },

    // ---- Trade ------------------------------------------------------------
    {
        id: 'inn',
        name: 'The Inn',
        kind: 'building',
        category: 'hospitality',
        role: 'innkeeper',
        contents: ['random_item_spot'],
        threshold: 150,
        pressures: { road: -25, trade: -15, tourism: -15 },
        quantity: { per: 350, max: 3 },
        traits: { road: 2.4, tourism: 1.8 },
        prefers: ['tavern'],
        description: 'Beds, stew, and whoever came in out of the rain.'
    },
    {
        id: 'tavern',
        name: 'The Tavern',
        kind: 'building',
        category: 'hospitality',
        role: 'taverner',
        contents: ['random_item_spot'],
        threshold: 40,
        pressures: { road: -8, trade: -5 },
        quantity: { per: 200, max: 5 },
        traits: { road: 2.2, trade: 1.8 },
        description: 'Louder than the inn and cheaper than it too.'
    },
    {
        id: 'smithy',
        name: 'Smithy',
        kind: 'building',
        category: 'crafting',
        role: 'smith',
        contents: ['treasure_chest'],
        threshold: 30,
        pressures: { mineral: -8, military: -5, danger: -3 },
        quantity: { per: 200, max: 4 },
        traits: { mineral: 2.4, military: 1.6 },
        description: 'The heat reaches the street. So does the noise.'
    },
    {
        id: 'market',
        name: 'Market Row',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'medium',
        role: 'trader',
        contents: ['random_item_spot', 'random_item_spot'],
        threshold: 150,
        pressures: { trade: -30, road: -18, sea: -8 },
        quantity: { per: 300, max: 3 },
        prefers: ['stall'],
        description: 'Stalls under a long roof, and everything under them negotiable.'
    },
    {
        id: 'apothecary',
        name: 'Apothecary',
        kind: 'building',
        category: 'crafting',
        role: 'apothecary',
        contents: ['random_item_spot'],
        threshold: 250,
        pressures: { magical: -45, forest: -20 },
        quantity: { per: 500, max: 2 },
        description: 'Jars, and a smell that is doing somebody good somewhere.'
    },
    {
        id: 'tannery',
        name: 'Tannery',
        kind: 'building',
        category: 'crafting',
        role: 'tanner',
        threshold: 90,
        pressures: { forest: -14, fertile: -8, noble: 12 },
        quantity: { per: 400, max: 2 },
        description: 'Downwind of everything else, and rightly so.'
    },
    {
        id: 'mill',
        name: 'Mill',
        kind: 'building',
        category: 'food',
        role: 'miller',
        contents: ['treasure_chest'],
        threshold: 70,
        pressures: { fertile: -14, river: -8 },
        quantity: { per: 250, max: 3 },
        description: 'The whole settlement\'s bread passes through this one room.'
    },
    {
        id: 'stable',
        name: 'Stable',
        kind: 'building',
        category: 'transport',
        role: 'ostler',
        threshold: 120,
        pressures: { road: -22, fertile: -8, sea: 10 },
        quantity: { per: 300, max: 3 },
        description: 'Warm, and honest about what it smells of.'
    },
    {
        id: 'granary',
        name: 'Granary',
        kind: 'building',
        category: 'food',
        family: 'storehouse',
        sizeClass: 'small',
        contents: ['treasure_chest'],
        threshold: 45,
        pressures: { fertile: -9, trade: -3 },
        quantity: { per: 150, max: 5 },
        description: 'Raised off the ground on staddle stones, against the rats.'
    },
    {
        id: 'warehouse',
        name: 'Warehouse',
        kind: 'building',
        category: 'trade',
        family: 'storehouse',
        sizeClass: 'large',
        role: 'factor',
        contents: ['treasure_chest', 'random_item_spot'],
        threshold: 250,
        pressures: { trade: -45, sea: -35, river: -20, road: -15 },
        quantity: { per: 250, max: 4 },
        description: 'Somebody else\'s goods, counted twice and guarded once.'
    },

    // ---- Civic and holy ---------------------------------------------------
    {
        id: 'town_hall',
        name: 'Town Hall',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'large',
        role: 'steward',
        threshold: 300,
        upgradeOf: 'moot_hall',
        pressures: { noble: -55, trade: -20 },
        quantity: { per: 900, max: 1 },
        prefers: ['market'],
        unique: true,
        description: 'Where the ledger is kept, and where you are told it is not your business.'
    },
    {
        id: 'chapel',
        name: 'Chapel',
        kind: 'building',
        category: 'spiritual',
        family: 'sacred',
        sizeClass: 'medium',
        role: 'cleric',
        threshold: 80,
        pressures: { religious: -18, noble: -5 },
        quantity: { per: 400, max: 2 },
        description: 'Cold stone, and somebody keeping the lamps lit out of habit.'
    },
    {
        id: 'shrine',
        name: 'Wayside Shrine',
        kind: 'building',
        category: 'spiritual',
        family: 'sacred',
        sizeClass: 'small',
        role: 'cleric',
        threshold: 20,
        pressures: { religious: -5, road: -3 },
        quantity: { per: 150, max: 4 },
        description: 'Small enough for one person to kneel in, and usually occupied.'
    },
    {
        id: 'temple',
        name: 'The Temple',
        kind: 'building',
        category: 'spiritual',
        family: 'sacred',
        sizeClass: 'large',
        role: 'cleric',
        threshold: 600,
        pressures: { religious: -130, noble: -35, tourism: -25 },
        quantity: { per: 900, max: 1 },
        prefers: ['chapel'],
        upgradeOf: 'chapel',
        unique: true,
        description: 'Older than the town around it, and colder inside than out.'
    },
    {
        id: 'stall',
        name: 'Market Stall',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'trader',
        contents: ['random_item_spot'],
        threshold: 25,
        pressures: { trade: -6, road: -4 },
        quantity: { per: 60, max: 8 },
        description: 'Boards on trestles, packed away at dusk.'
    },
    /**
     * The only part in the catalogue the land can forbid outright.
     *
     * `requires` is for physical impossibility and nothing else — a fish market inland is not
     * unlikely, it is absurd. Everything else in this file is a *threshold*, which a strange
     * enough settlement can always cross. Keep this list very short.
     */
    {
        id: 'fish_market',
        name: 'Fish Market',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'trader',
        contents: ['random_item_spot'],
        threshold: 60,
        pressures: { sea: -14, trade: -6 },
        requires: { sea: 3 },
        quantity: { per: 250, max: 3 },
        description: 'Gulls, ice, and whatever came in on the morning tide.'
    },
    {
        id: 'market_square',
        name: 'The Market Square',
        /**
         * A **feature**, not a building, and the change is the whole of "an open plaza rather
         * than a covered row".
         *
         * It was a building because it borrowed the `market` family, which is rows of stalls
         * inside four walls — so the grandest public space a settlement has came out as a
         * slightly larger shed. A square is the opposite arrangement: the middle is empty, the
         * edges are built, and there is no roof over the part that matters.
         *
         * Which is why the kind had to move with the drawings. A building is required to have a
         * door (`Templates.test.ts`), and it should be: a shop you cannot get into is a bug. A
         * plaza has no door because it has no inside — you do not enter a square, you arrive in
         * one. Keeping it a building would have meant drawing a doorway into open ground to
         * satisfy a rule that was never about it.
         *
         * It still keeps the shop promise (§10.2) and still has a trader standing in it; neither
         * of those was ever about having a roof.
         */
        kind: 'feature',
        category: 'trade',
        family: 'market',
        sizeClass: 'large',
        role: 'trader',
        contents: ['random_item_spot', 'random_item_spot'],
        threshold: 600,
        pressures: { trade: -120, road: -70 },
        quantity: { per: 900, max: 1 },
        prefers: ['market'],
        upgradeOf: 'market',
        unique: true,
        description: 'Every road in the district ends here, and so does every rumour.'
    },
    {
        id: 'guildhall',
        name: 'Guildhall',
        kind: 'building',
        category: 'trade',
        family: 'hall',
        sizeClass: 'large',
        role: 'guildmaster',
        threshold: 400,
        pressures: { trade: -70, magical: -25, noble: -15 },
        quantity: { per: 900, max: 1 },
        prefers: ['market'],
        unique: true,
        description: 'Work is posted here, and the people who take it drink here after.'
    },
    {
        id: 'gaol',
        name: 'Gaol',
        kind: 'building',
        category: 'civic',
        role: 'gaoler',
        threshold: 300,
        pressures: { military: -50, danger: -45, noble: -15 },
        quantity: { per: 900, max: 1 },
        unique: true,
        description: 'Two cells, usually one occupant, never the one you would expect.'
    },
    {
        id: 'watchtower',
        name: 'Watchtower',
        kind: 'building',
        category: 'defense',
        family: 'tower',
        sizeClass: 'medium',
        role: 'watchman',
        threshold: 200,
        pressures: { danger: -55, military: -40, trade: 15 },
        quantity: { per: 400, max: 3 },
        description: 'Somebody is up there. Whether they are looking is another question.'
    },
    {
        id: 'bathhouse',
        name: 'Bathhouse',
        kind: 'building',
        category: 'hospitality',
        role: 'attendant',
        threshold: 500,
        pressures: { noble: -80, tourism: -60, river: -25 },
        quantity: { per: 900, max: 2 },
        prefers: ['well'],
        description: 'Steam, gossip, and the only warm floor in the settlement.'
    },

    /*
     * ---- The craft trades -------------------------------------------------
     *
     * Eleven parts and ten drawings between them, which is the whole argument of Step 4 made
     * at scale. Every one of these is a counter facing the street with a bench behind it; what
     * separates a cooper from a jeweller is who is standing there, what the land had to offer,
     * and how large a settlement has to be before the trade is worth practising full time.
     *
     * The carpenter owns the drawings — see `town/Crafts.ts` — and everything below it borrows.
     */
    {
        id: 'carpenter',
        name: 'Carpenter\'s Shop',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        role: 'carpenter',
        threshold: 60,
        pressures: { forest: -12, fertile: -3 },
        quantity: { per: 250, max: 3 },
        description: 'Sawdust, and a half-built roof truss taking up the whole floor.'
    },
    {
        id: 'potter',
        name: 'Pottery',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'potter',
        contents: ['random_item_spot'],
        threshold: 90,
        pressures: { river: -10, fertile: -6 },
        quantity: { per: 350, max: 2 },
        description: 'Clay from the riverbank, and everything in town that holds water.'
    },
    {
        id: 'cooper',
        name: 'Cooperage',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'cooper',
        threshold: 130,
        pressures: { forest: -12, trade: -8, sea: -6 },
        quantity: { per: 400, max: 2 },
        description: 'Barrels, and the only trade where a leak is a matter of professional shame.'
    },
    {
        id: 'fletcher',
        name: 'Fletcher',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'fletcher',
        contents: ['random_item_spot'],
        threshold: 140,
        pressures: { forest: -16, military: -18, danger: -12 },
        quantity: { per: 450, max: 2 },
        description: 'Goose feathers in a jar, and a bundle of shafts drying by the window.'
    },
    {
        id: 'butcher',
        name: 'Butcher',
        kind: 'building',
        category: 'food',
        family: 'workshop',
        sizeClass: 'small',
        role: 'butcher',
        threshold: 120,
        pressures: { fertile: -18 },
        quantity: { per: 350, max: 2 },
        description: 'Hooks in the ceiling, and sawdust down to catch what falls.'
    },
    {
        id: 'bakery',
        name: 'Bakery',
        kind: 'building',
        category: 'food',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'baker',
        threshold: 70,
        pressures: { fertile: -14 },
        prefers: ['mill'],
        quantity: { per: 250, max: 3 },
        description: 'Warm before dawn, and sold out by the middle of the morning.'
    },
    {
        id: 'weaver',
        name: 'Weaver\'s Shop',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'weaver',
        contents: ['random_item_spot'],
        threshold: 110,
        pressures: { fertile: -12, trade: -8 },
        quantity: { per: 300, max: 3 },
        description: 'The loom takes up a third of the room and is worth more than the house.'
    },
    {
        id: 'leatherworker',
        name: 'Leatherworker',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'leatherworker',
        contents: ['random_item_spot'],
        threshold: 160,
        pressures: { fertile: -12, forest: -6 },
        prefers: ['tannery'],
        quantity: { per: 450, max: 2 },
        description: 'Belts, boots and harness, and the smell of the tannery two streets off.'
    },
    {
        id: 'mason',
        name: 'Mason\'s Yard',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'large',
        role: 'mason',
        threshold: 180,
        pressures: { mineral: -30, noble: -12 },
        quantity: { per: 500, max: 2 },
        description: 'Half-dressed blocks in the yard, waiting on somebody who can afford them.'
    },
    {
        id: 'armourer',
        name: 'Armourer',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'armourer',
        contents: ['treasure_chest'],
        threshold: 350,
        pressures: { military: -65, mineral: -25, danger: -20 },
        prefers: ['smithy'],
        upgradeOf: 'smithy',
        quantity: { per: 700, max: 2 },
        description: 'Plate on the stands, and a quiet opinion about what you are wearing.'
    },
    {
        id: 'jeweller',
        name: 'Jeweller',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'jeweller',
        contents: ['treasure_chest'],
        threshold: 700,
        pressures: { noble: -95, mineral: -50, trade: -30 },
        prefers: ['market'],
        quantity: { per: 900, max: 1 },
        traits: { noble: 2.4, mineral: 2 },
        description: 'Shuttered at dusk with more ceremony than the gate gets.'
    },

    // ---- Storehouses: granary and warehouse, and what falls out of them ---
    {
        id: 'barn',
        name: 'Barn',
        kind: 'building',
        category: 'food',
        family: 'storehouse',
        sizeClass: 'medium',
        threshold: 100,
        pressures: { fertile: -24, forest: -4 },
        quantity: { per: 200, max: 4 },
        description: 'Hay to the roof at one end, and room for the cart at the other.'
    },
    {
        id: 'brewery',
        name: 'Brewery',
        kind: 'building',
        category: 'food',
        family: 'storehouse',
        sizeClass: 'medium',
        role: 'brewer',
        contents: ['random_item_spot'],
        threshold: 200,
        pressures: { fertile: -22, river: -8, road: -6 },
        prefers: ['tavern'],
        quantity: { per: 600, max: 2 },
        description: 'Vats, steam, and a smell the whole street has stopped noticing.'
    },

    // ---- Halls: a room the settlement is entitled to walk into ------------
    /**
     * The small end of the chain the town hall sits at the top of.
     *
     * A village does not build a town hall; it clears a room with benches in it and argues
     * there, and when the village becomes a town that is the ground the town hall goes up on.
     * `town_hall.upgradeOf` points here — §7.4, and the same shape as shrine → chapel → temple.
     */
    {
        id: 'moot_hall',
        name: 'Moot Hall',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'small',
        role: 'reeve',
        /*
         * Forty, and the number is doing something structural rather than saying a hamlet of
         * forty needs a committee.
         *
         * `civic` appears only in the two innermost ring bands (`town/Districts.ts`), and the
         * plot stream reaches those rings while the settlement is still tiny — a village of
         * seventeen plots is past its civic rings by the eighth. Every site is asked what the
         * settlement needed *when it was that size*, so a civic building whose threshold is
         * above about sixty becomes affordable only on ground where civic is a twentieth as
         * welcome as whatever the band actually is. At ninety the moot hall was unbuildable
         * everywhere; at forty it is the first civic building a place puts up, which is what
         * it should have been.
         *
         * Worth knowing before adding the next civic building: the bands and the thresholds
         * disagree, and the thresholds are the side that can move.
         */
        threshold: 40,
        /*
         * The only building here besides a house with no pressures on it at all, and the
         * absence is the point.
         *
         * It was first written with `noble: -12, trade: -6`, copied from the town hall it
         * grows into, and that made it unbuildable anywhere: the ground that most wants a
         * moot hall wants a *town hall* more, so on its own best land every moot hall was
         * promoted away the moment it was built. A moot hall is the un-grand option — what
         * a settlement has when it has not got a town hall — so it belongs everywhere
         * equally and is displaced by grandeur rather than drawn to it.
         */
        /*
         * Three, because two of them get taken: the town hall and the courthouse are both
         * promoted out of one (§7.4), and a settlement allowed only two ends up with none
         * left standing — which reads as a town that never had a moot hall rather than one
         * that outgrew two.
         */
        quantity: { per: 400, max: 3 },
        description: 'One long table, and everybody knows whose seat is whose.'
    },
    {
        id: 'counting_house',
        name: 'Counting House',
        kind: 'building',
        category: 'trade',
        family: 'hall',
        sizeClass: 'small',
        role: 'clerk',
        contents: ['treasure_chest'],
        threshold: 350,
        pressures: { trade: -60, sea: -20, noble: -20 },
        quantity: { per: 700, max: 2 },
        traits: { trade: 2.6 },
        upgradeOf: 'general_store',
        description: 'Ledgers, a locked box, and a clerk who has not looked up in an hour.'
    },
    {
        id: 'courthouse',
        name: 'Courthouse',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'medium',
        role: 'magistrate',
        threshold: 700,
        pressures: { noble: -90, military: -30, danger: -25 },
        /*
         * No `prefers: [town_hall]`. On noble-and-danger ground the traits take this to 265
         * and the unmet preference put 420 back — so wanting a town hall first cost more than
         * the courthouse did. It still grows out of the moot hall, which is the honest
         * version of the same idea and costs nothing.
         */
        /*
         * Grown out of the moot hall, and it has to be.
         *
         * A courthouse is affordable only late in the stream, and by then the stream is in
         * the outer rings — where the district bands are crafting, food and transport, and a
         * civic building is a twentieth as welcome as a local one. Every grand civic building
         * has that problem, and §7.4 is the answer to it: the settlement does not find a new
         * corner for its court, it rebuilds the room it has been arguing in since it was a
         * village. The town hall takes the oldest moot hall and the court takes the next.
         */
        upgradeOf: 'moot_hall',
        quantity: { per: 1_200, max: 1 },
        unique: true,
        traits: { noble: 2.6, military: 1.8 },
        description: 'Panelled, cold, and arranged so that everyone can see who is standing.'
    },
    {
        id: 'bank',
        name: 'Bank',
        kind: 'building',
        category: 'trade',
        family: 'hall',
        /*
         * **Small**, and it was medium.
         *
         * Not a claim that a bank is a small building — a claim about the ground it stands on.
         * This is never placed by winning a plot: it is a trade building affordable only late,
         * so by the time a settlement can afford one the trade rings were laid long ago. It is
         * placed by **growing into** a counting house, which is a small hall on a plot of seven
         * to eleven cells. The medium slice of the hall pool starts at ten.
         *
         * So a medium bank could be promoted only when its counting house happened to have
         * drawn the widest plot in its range — which it did often enough to pass, until thirty
         * new drawings shifted the draw and it stopped happening at all. A part that survives
         * on a coincidence is a part that is already broken and has not been told yet.
         *
         * **An upgrade should declare the size of the ground it grows into, not the size it
         * would like to be.** The stone is the difference between a counting house and a bank;
         * the footprint never was.
         */
        sizeClass: 'small',
        role: 'banker',
        contents: ['treasure_chest'],
        threshold: 1_200,
        pressures: { trade: -170, noble: -85 },
        prefers: ['guildhall'],
        /* A counting house that outgrew the ledger. Same ground, more stone. */
        upgradeOf: 'counting_house',
        quantity: { per: 1_500, max: 1 },
        unique: true,
        description: 'Stone where stone was not needed, which is the entire advertisement.'
    },

    // ---- More ways to live in one place -----------------------------------
    {
        id: 'guesthouse',
        name: 'Guesthouse',
        kind: 'building',
        category: 'hospitality',
        family: 'dwelling',
        sizeClass: 'medium',
        role: 'host',
        threshold: 250,
        pressures: { tourism: -45, road: -20, religious: -12 },
        prefers: ['inn'],
        quantity: { per: 500, max: 3 },
        description: 'Cleaner than the inn, quieter than the inn, and twice the price.'
    },
    {
        id: 'barracks',
        name: 'Barracks',
        kind: 'building',
        category: 'defense',
        family: 'dwelling',
        sizeClass: 'large',
        role: 'sergeant',
        contents: ['treasure_chest'],
        threshold: 500,
        pressures: { military: -95, danger: -45 },
        prefers: ['watchtower'],
        quantity: { per: 900, max: 2 },
        description: 'Bunks, a rack of spears, and somebody awake at every hour of it.'
    },
    /**
     * What housing looks like when the ground runs out before the people do.
     *
     * Biased *toward* crowded trading cities and away from noble ones, which is the one place
     * in the catalogue a positive `noble` pressure is the honest number: the grander a place
     * thinks itself, the further it pushes this sort of building out of sight.
     */
    {
        id: 'tenement',
        name: 'Tenement',
        kind: 'building',
        category: 'housing',
        family: 'dwelling',
        sizeClass: 'large',
        threshold: 900,
        pressures: { trade: -70, noble: 45 },
        quantity: { per: 120, max: 20 },
        description: 'Six households, four storeys, one stair, and an argument on every landing.'
    },

    // ---- More ways to sell something --------------------------------------
    {
        id: 'general_store',
        name: 'General Store',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'shopkeeper',
        contents: ['random_item_spot'],
        threshold: 80,
        pressures: { trade: -14, road: -8 },
        quantity: { per: 250, max: 3 },
        description: 'A little of everything, and the last of most of it.'
    },
    {
        id: 'trading_post',
        name: 'Trading Post',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'medium',
        role: 'trader',
        contents: ['random_item_spot', 'treasure_chest'],
        threshold: 120,
        pressures: { road: -25, trade: -15, danger: -12 },
        quantity: { per: 400, max: 2 },
        traits: { road: 2.4, danger: 1.8 },
        description: 'Where the road stops being a road. Everything here has come a long way.'
    },

    // ---- Open features: what stops a town being blocks and lanes ----------
    {
        id: 'fountain',
        name: 'Fountain',
        kind: 'feature',
        category: 'green',
        threshold: 250,
        pressures: { noble: -40, river: -25, tourism: -20 },
        quantity: { per: 400, max: 3 },
        description: 'It runs, which is more than can be said for most of them.'
    },
    {
        id: 'well',
        name: 'Well',
        kind: 'feature',
        category: 'green',
        threshold: 1,
        pressures: { river: 14, sea: 10, fertile: 6 },
        quantity: { per: 120, max: 5 },
        description: 'Deep, cold, and the reason the town is where it is.'
    },
    {
        id: 'garden',
        name: 'Garden',
        kind: 'feature',
        category: 'green',
        family: 'green',
        sizeClass: 'small',
        contents: ['random_item_spot'],
        threshold: 20,
        pressures: { fertile: -5, noble: -4 },
        quantity: { per: 90, max: 6 },
        description: 'Vegetables, mostly, and one row of something for the look of it.'
    },
    {
        id: 'statue',
        name: 'Statue',
        kind: 'feature',
        category: 'civic',
        threshold: 200,
        pressures: { noble: -35, religious: -20, tourism: -18 },
        quantity: { per: 350, max: 3 },
        description: 'Someone on a horse. The plaque has worn away.'
    },
    {
        id: 'graveyard',
        name: 'Graveyard',
        kind: 'feature',
        category: 'spiritual',
        threshold: 50,
        pressures: { religious: -10, danger: -6 },
        quantity: { per: 400, max: 2 },
        description: 'Older names at the back, where the yew is.'
    },
    {
        id: 'notice_board',
        name: 'Notice Board',
        kind: 'feature',
        category: 'civic',
        role: 'crier',
        threshold: 40,
        pressures: { road: -8, trade: -5 },
        quantity: { per: 200, max: 3 },
        description: 'Work, warnings, and one very old wanted notice nobody takes down.'
    },
    {
        id: 'yard',
        name: 'Yard',
        kind: 'feature',
        category: 'trade',
        threshold: 1,
        pressures: { trade: -3 },
        quantity: { per: 100, max: 5 },
        description: 'Beaten earth, a woodpile, and somewhere to put a cart.'
    },

    /*
     * ---- The water’s edge, and what a large town does with its money -------
     *
     * Increment two of Step 9. Twenty-two kinds over **one** new set of drawings.
     *
     * The waterfront is the one that needed sketches, and it is worth saying why it passed a
     * test the other twenty-one did not. Every other element in a town is a footprint with
     * walls round it and a door in one side; a quay is *half water*, its walkable part is an
     * edge, and its shape is where paving meets something nobody can stand on. A coastal town
     * has had warehouses and a fish market for a while and has still differed from an inland
     * one only in the colour of its ground.
     *
     * The maritime **buildings** borrow, because a shed full of rope is a shed full of rope
     * wherever it stands. So do the towers and the open ground: a lighthouse is a watchtower
     * with a fire on top, and a park is a garden nobody grows food in.
     */
    {
        id: 'mooring',
        name: 'Mooring',
        kind: 'feature',
        category: 'transport',
        family: 'waterfront',
        sizeClass: 'small',
        threshold: 30,
        pressures: { sea: -14, river: -10 },
        quantity: { per: 120, max: 5 },
        description: 'Bollards, a ladder, and rope worn into the stone.'
    },
    {
        id: 'quay',
        name: 'Quay',
        kind: 'feature',
        category: 'trade',
        family: 'waterfront',
        threshold: 90,
        pressures: { sea: -30, river: -18, trade: -10 },
        quantity: { per: 250, max: 4 },
        description: 'Where everything that comes in by water is put down.'
    },
    {
        id: 'pier',
        name: 'Pier',
        kind: 'feature',
        category: 'transport',
        family: 'waterfront',
        sizeClass: 'large',
        threshold: 250,
        pressures: { sea: -60, trade: -25, river: -15 },
        prefers: ['quay'],
        quantity: { per: 500, max: 3 },
        description: 'Out past the shallows, for hulls that draw too much for the quay.'
    },
    {
        id: 'boathouse',
        name: 'Boathouse',
        kind: 'building',
        category: 'transport',
        family: 'storehouse',
        sizeClass: 'medium',
        /* Somebody who builds what is kept in it — the street's boatwright, under a roof. */
        role: 'boatwright',
        threshold: 60,
        pressures: { sea: -20, river: -18 },
        quantity: { per: 200, max: 3 },
        description: 'Out of the weather, and up on blocks for the winter.'
    },
    {
        id: 'net_loft',
        name: 'Net Loft',
        kind: 'building',
        category: 'crafting',
        family: 'storehouse',
        sizeClass: 'small',
        role: 'weaver',
        threshold: 80,
        pressures: { sea: -26, river: -8 },
        quantity: { per: 250, max: 3 },
        description: 'Mending, always, and the smell of tar and salt.'
    },
    {
        id: 'shipyard',
        name: 'Shipyard',
        kind: 'building',
        category: 'crafting',
        family: 'storehouse',
        sizeClass: 'large',
        role: 'carpenter',
        threshold: 400,
        pressures: { sea: -90, forest: -25, trade: -20 },
        prefers: ['quay'],
        quantity: { per: 900, max: 2 },
        description: 'Ribs standing in the open like something half eaten.'
    },
    {
        id: 'harbour_office',
        name: 'Harbour Office',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'small',
        role: 'clerk',
        threshold: 300,
        pressures: { sea: -70, trade: -25 },
        prefers: ['quay'],
        quantity: { per: 900, max: 1 },
        description: 'Every keel that ties up here is a line in a book in this room.'
    },
    {
        id: 'chandler',
        name: 'Ship\'s Chandler',
        kind: 'building',
        category: 'trade',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'shopkeeper',
        contents: ['random_item_spot'],
        threshold: 200,
        pressures: { sea: -50, trade: -20, river: -10 },
        prefers: ['quay'],
        quantity: { per: 500, max: 2 },
        description: 'Rope, pitch, canvas, lamp oil, and everything else a hull eats.'
    },
    {
        id: 'lighthouse',
        name: 'Lighthouse',
        kind: 'building',
        category: 'transport',
        family: 'tower',
        sizeClass: 'large',
        role: 'watchman',
        threshold: 500,
        pressures: { sea: -120, danger: -20 },
        requires: { sea: 3 },
        quantity: { per: 1_200, max: 1 },
        unique: true,
        description: 'Lit every night by somebody who has not left the headland in years.'
    },
    {
        id: 'park',
        name: 'Park',
        kind: 'feature',
        category: 'green',
        family: 'green',
        sizeClass: 'large',
        threshold: 700,
        pressures: { noble: -90, tourism: -40 },
        quantity: { per: 900, max: 2 },
        traits: { noble: 2.4, tourism: 2 },
        description: 'Kept, mown, and not for growing anything you could eat.'
    },
    {
        id: 'orchard',
        name: 'Orchard',
        kind: 'feature',
        category: 'food',
        family: 'green',
        sizeClass: 'medium',
        threshold: 90,
        pressures: { fertile: -22, forest: -6 },
        quantity: { per: 200, max: 4 },
        description: 'Old trees in rows, and a ladder left against one of them.'
    },
    {
        id: 'festival_ground',
        name: 'Festival Ground',
        kind: 'feature',
        category: 'hospitality',
        family: 'green',
        sizeClass: 'large',
        threshold: 600,
        pressures: { tourism: -80, religious: -30, trade: -20 },
        quantity: { per: 900, max: 1 },
        unique: true,
        traits: { tourism: 2.8, religious: 1.8 },
        description: 'Flat, trodden bare, and empty fifty weeks a year.'
    },
    {
        id: 'pasture',
        name: 'Pasture',
        kind: 'feature',
        category: 'food',
        family: 'green',
        sizeClass: 'medium',
        threshold: 40,
        pressures: { fertile: -16 },
        quantity: { per: 150, max: 5 },
        description: 'Somebody’s animals, and a gate that is never quite shut.'
    },
    {
        id: 'school',
        name: 'School',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'small',
        role: 'clerk',
        threshold: 350,
        pressures: { noble: -45, religious: -25, trade: -15 },
        quantity: { per: 800, max: 2 },
        traits: { noble: 2.4, religious: 2 },
        upgradeOf: 'tutors_room',
        description: 'Benches, a slate, and forty children who would rather not.'
    },
    {
        id: 'academy',
        name: 'Academy',
        kind: 'building',
        category: 'civic',
        family: 'hall',
        sizeClass: 'large',
        role: 'magistrate',
        threshold: 1100,
        pressures: { noble: -130, magical: -60 },
        /*
         * `upgradeOf` rather than `prefers`, and §5.2 says plainly that those two are
         * opposites rather than the same statement twice: the chain says *replace that
         * building*, the preference says *charge me until it exists*. As a preference the
         * school cost 660 on top of an effective 530. As a chain it costs nothing and puts
         * the academy on ground a school already holds — which is what an academy is.
         */
        upgradeOf: 'school',
        quantity: { per: 1_500, max: 1 },
        unique: true,
        description: 'Where the people who run things learned to.'
    },
    {
        id: 'theatre',
        name: 'Theatre',
        kind: 'building',
        category: 'hospitality',
        family: 'hall',
        /*
         * Medium rather than large, and the reason is a fact about the lattice worth
         * writing down: **a settlement contains exactly one plot wide enough for a large
         * hall.** Measured, not guessed — a village of two hundred and a city of six
         * thousand each produce a single site that a thirteen-by-seven design fits on, and
         * it is one of the first sites in the stream because plots shrink outward.
         *
         * So every large hall in the catalogue competes for one early plot, and the town
         * hall, the moot hall and the market square are all affordable long before a
         * theatre is. A theatre declared large is a theatre that is never built, at any
         * threshold: dropping this one to fifty still produced none in nine settlements.
         */
        sizeClass: 'medium',
        role: 'host',
        threshold: 800,
        pressures: { tourism: -90, noble: -40, trade: -20 },
        /*
         * A tavern with a stage in it, then a gallery over the stage, then a building.
         *
         * §7.4, and the base had to be chosen by measurement rather than by which chain
         * sounded best. The music hall is the obvious ancestor and the wrong one: it is
         * itself uncommon, so promoting it fired in one settlement in nine. The tavern is
         * in the same quarters, on the same ground, and is in every town that has anybody
         * in it — which is what an upgrade base has to be.
         */
        upgradeOf: 'tavern',
        quantity: { per: 1_200, max: 1 },
        unique: true,
        description: 'Three tiers, bad sightlines, and somebody selling pies at the back.'
    },
    {
        id: 'gambling_hall',
        name: 'Gambling Hall',
        kind: 'building',
        category: 'hospitality',
        family: 'hall',
        sizeClass: 'medium',
        role: 'taverner',
        contents: ['treasure_chest'],
        threshold: 450,
        pressures: { trade: -70, tourism: -35, road: -20 },
        prefers: ['tavern'],
        quantity: { per: 900, max: 2 },
        description: 'Nobody in here is having as good a time as they are pretending.'
    },
    {
        id: 'music_hall',
        name: 'Music Hall',
        kind: 'building',
        category: 'hospitality',
        family: 'hall',
        sizeClass: 'medium',
        role: 'host',
        threshold: 600,
        pressures: { tourism: -60, noble: -30 },
        /*
         * Also a chain rather than a preference, and the same tavern the theatre grows from.
         *
         * Two parts promoting one base is fine — the pass takes the oldest tavern still
         * standing, and a town with two taverns can have both. It is also true: a music hall
         * and a theatre are the same building at two removes from the same room.
         */
        upgradeOf: 'tavern',
        quantity: { per: 1_000, max: 1 },
        description: 'Loud, cheap, and the best night out for a day’s walk.'
    },
    {
        id: 'alchemist',
        name: 'Alchemist',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'small',
        role: 'apothecary',
        contents: ['random_item_spot'],
        threshold: 300,
        pressures: { magical: -60, mineral: -20 },
        prefers: ['apothecary'],
        quantity: { per: 700, max: 2 },
        description: 'Glass, and a great deal of it broken.'
    },
    {
        id: 'enchanter',
        name: 'Enchanter',
        kind: 'building',
        category: 'crafting',
        family: 'workshop',
        sizeClass: 'medium',
        role: 'jeweller',
        contents: ['treasure_chest'],
        threshold: 600,
        pressures: { magical: -110, noble: -30 },
        /*
         * No prerequisite, deliberately, and it used to want an alchemist.
         *
         * Measured: the enchanter was the one part of two hundred that could not be built at
         * all — not rare, never. The cause was a **three-deep cascade of unmet preferences**.
         * An enchanter wanted an alchemist, an alchemist wants an apothecary, and neither of
         * those is drawn to magical ground, so on the one ground an enchanter belongs on it
         * carried a sixty-per-cent surcharge for ever and came eighth of eleven medium
         * workshops in a town that builds three.
         *
         * Worth recording as a property of `prefers` rather than of this part: an unmet
         * preference is proportional and it compounds, so anything at the end of a chain of
         * them can be unreachable on its own ground. And the claim was doubtful anyway —
         * enchanting growing out of alchemy is not obviously true, and `magical: -110`
         * already says everything about where an enchanter belongs.
         */
        quantity: { per: 1_000, max: 1 },
        description: 'Work that takes a month and looks, afterwards, exactly the same.'
    },
    {
        id: 'mage_tower',
        name: 'Mage Tower',
        kind: 'building',
        category: 'civic',
        family: 'tower',
        sizeClass: 'large',
        role: 'guildmaster',
        threshold: 900,
        pressures: { magical: -150, noble: -40 },
        prefers: ['enchanter'],
        quantity: { per: 1_500, max: 1 },
        unique: true,
        traits: { magical: 3 },
        upgradeOf: 'watchtower',
        description: 'Taller than the gate, and nobody has ever been invited in.'
    },
    {
        id: 'potion_shop',
        name: 'Potion Shop',
        kind: 'building',
        category: 'trade',
        family: 'market',
        sizeClass: 'small',
        role: 'apothecary',
        contents: ['random_item_spot'],
        /*
         * No `prefers`, and it is worth saying why rather than just leaving it off.
         *
         * A potion shop wanting an apothecary first is good flavour and was what made it
         * unbuildable. `PREREQUISITE_SURCHARGE` is charged as a fraction of the part’s own
         * **base** threshold, and the traits are subtracted from the base rather than from
         * the total — so on the magical ground this shop is written for the traits took
         * the threshold down to nine and the unmet preference put ninety back on. The
         * preference was ten times the building.
         *
         * That is a general trap and not a fact about potions: **the more strongly a
         * part’s traits favour it, the larger its unmet preferences loom.** A preference
         * is affordable for a part the land is neutral about and ruinous for one the land
         * was chosen to suit.
         */
        threshold: 150,
        pressures: { magical: -35, trade: -12 },
        quantity: { per: 600, max: 2 },
        description: 'Small bottles, large claims.'
    }
];
