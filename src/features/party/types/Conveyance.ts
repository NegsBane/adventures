/**
 * Boats and mounts: things the **party** owns and rides, rather than things a character carries.
 *
 * Both are the same idea seen twice — something that changes how the party crosses the world —
 * so they are one vocabulary with a `kind` rather than two systems that would drift apart. The
 * differences are two fields: what terrain it makes passable, and what it does to travel cost.
 *
 * ## Owned by the party, deliberately
 *
 * A horse is not in anybody's backpack. Every other possession in this game belongs to a
 * character (ADR-006 keeps inventory per person), and a conveyance is the exception that
 * proves the rule: the party rides it together, it does not weigh anybody down, and swapping
 * who is leading does not change who owns the boat.
 *
 * That also settles what happens when a member leaves. Nothing: the boat stays with the party,
 * because the party is what bought it.
 *
 * ## The overworld only
 *
 * A dungeon is a room plan and a town is a street plan; neither has anywhere to put a horse.
 * Nothing outside `useOverworld` reads these, which is the whole of the enforcement — there is
 * no flag saying *not in dungeons*, there is simply no code down there that asks.
 */

/**
 * A cart is the third kind, and a different sort of thing: it does not change how the party
 * crosses the world — it is no faster and carries nobody past trouble — it changes **how much
 * they can take with them**. Its `hold` adds to the trade loads the party can carry
 * (`trade/utils/Cargo.ts`). Carts are made on the Crafting tab rather than bought, so no shop
 * lists them: a stable sells `mount` and a boatwright `boat`.
 */
export type ConveyanceKind = 'boat' | 'mount' | 'cart';

export interface Conveyance {
    id: string;
    kind: ConveyanceKind;
    name: string;
    /** What it is, in the words a stablehand or a shipwright would use. */
    description: string;
    /**
     * What a day's travel costs with it, as a multiplier.
     *
     * Below 1 is faster. A mount halves it, which is the number the vision asked for — and it
     * is applied to the **cost of a tile**, never to the number of tiles: a mount is still
     * walked through every square between here and there. Skipping tiles would make the
     * overworld a menu, and the encounter clock runs on tiles crossed.
     */
    pace: number;
    /**
     * The share of overland encounters it carries the party past, 0 to 1.
     *
     * Not speed by another name, and the distinction is the whole of why this is its own
     * field. `pace` shortens the *days* a journey costs and deliberately does **not** skip
     * tiles — the encounter clock runs on ground crossed, so a faster party met exactly as
     * many things as a walking one and the horse bought nothing but the calendar.
     *
     * This is the other half, and it is the one a player expects: mounted, you see it
     * coming and you are gone before it reaches the road. Applied to whether a check
     * *becomes* a fight rather than to whether a check happens at all.
     *
     * Boats sit at nothing. Not an oversight — there is nothing to outrun at sea, and a
     * number invented for it would be balance nobody asked for dressed as a feature.
     */
    avoids: number;
    /** Copper. Shown before it is bought, like everything else. Nothing for what is only made. */
    price: number;
    /**
     * Trade loads it holds. A cart's adds to what the party can carry; a boat's is what a
     * shipment carries (the base plan's *Ships between bases*).
     */
    hold?: number;
    /** A small boat's: how many it holds. A larger party cannot sail in it. Absent, there is room for everybody. */
    seats?: number;
    /**
     * There is nowhere in it to stand and fight, so nobody comes aboard: a party in a canoe is not
     * worth a raider's while. Not `avoids`, which is never all of the danger (`Danger.ts`): on land
     * a safe way would be the only way. Here it is paid for in days, in seats and in cargo.
     */
    noDeck?: boolean;
    /** A mount's: the weight it carries for a base's Couriers (`bases/utils/Vehicles.ts`). */
    load?: number;
    /**
     * What has to pull it. A wagon with nothing in the shafts is a wagon standing in a field,
     * so it counts only while the party owns a `mount` — horses or mules.
     */
    pulledBy?: 'mount';
}

/**
 * What ships with the game.
 *
 * Deliberately short. Two of each is enough for the choice to be *whether* rather than
 * *which* — a catalogue of eleven horses would be a shopping screen, and the interesting
 * decision is "can we afford to stop walking", not "rouncey or palfrey".
 */
export const CONVEYANCES: Conveyance[] = [
    {
        id: 'riding_horse',
        kind: 'mount',
        name: 'Riding horses',
        description: 'Enough of them for everybody. Twice the ground in a day, and most '
            + 'of what is on the road never gets near you. They eat.',
        pace: 0.5,
        avoids: 0.4,
        price: 18000,
        load: 60
    },
    {
        id: 'pack_mules',
        kind: 'mount',
        name: 'Pack mules',
        description: 'Slower than horses and cheaper than horses. Still better than walking, '
            + 'and quicker away from a bad stretch of road.',
        pace: 0.7,
        avoids: 0.2,
        price: 7000,
        load: 120
    },
    {
        id: 'fishing_boat',
        kind: 'boat',
        name: 'Fishing boat',
        description: 'Open, tarred, and older than you. It will cross water and it will not enjoy it.',
        pace: 1,
        avoids: 0,
        price: 22000,
        hold: 8
    },
    {
        id: 'coastal_cog',
        kind: 'boat',
        name: 'Coastal cog',
        description: 'A deck, a mast, and room to fight on. Handles weather rather than hiding from it.',
        pace: 0.8,
        avoids: 0,
        price: 60000,
        hold: 24
    }
];

/*
 * Carts, made on the Crafting tab's Tools & Gear bench (`crafting/data/Gear.ts`). The hand cart
 * is pushed by the party and always counts; the wagon is built from it and wants a team.
 */
CONVEYANCES.push(
    {
        id: 'hand_cart',
        kind: 'cart',
        name: 'Hand cart',
        description: 'Two wheels, two shafts and somebody between them. Room for a good deal more '
            + 'than a pack holds.',
        pace: 1,
        avoids: 0,
        price: 0,
        hold: 8
    },
    {
        id: 'covered_wagon',
        kind: 'cart',
        name: 'Covered wagon',
        description: 'Four wheels, a hide roof and a team in harness. Carries a merchant’s stock, '
            + 'but only while there is something to pull it.',
        pace: 1,
        avoids: 0,
        price: 0,
        hold: 24,
        pulledBy: 'mount'
    }
);

/*
 * A boat that is made rather than bought, on the same bench as the carts. Faster than the
 * fishing boat and slower than the cog: oars and a square sail, built by the party from timber
 * and rope, against a ship a shipwright's yard took a season over. Priced at nothing because
 * no shop sells it (`isMadeOnly`).
 */
CONVEYANCES.push({
    id: 'unireme',
    kind: 'boat',
    name: 'Unireme',
    description: 'A long, low galley with one bank of oars a side, a square sail and a ram at '
        + 'the bow. Quicker than anything a fisherman owns, if everybody pulls.',
    pace: 0.9,
    avoids: 0,
    price: 0,
    hold: 12
});

/*
 * The other boat that is made: two banks of oars, a tarred hull and proper rigging. The
 * fastest thing afloat, and the hardest thing on the bench — it takes everything a yard has,
 * down to the plumb line and the bailing bucket, and tar skimmed from a swamp.
 */
CONVEYANCES.push({
    id: 'bireme',
    kind: 'boat',
    name: 'Bireme',
    description: 'A war galley with two banks of oars a side, a tarred hull, a block-rigged sail '
        + 'and a bronze-shod ram. Nothing a shipwright sells can catch it.',
    pace: 0.75,
    avoids: 0,
    price: 0,
    hold: 16
});

/*
 * And two that anybody can make from what they gather, for one or two people: no deck, no sail,
 * and they row themselves. The slowest way over the water and the first one a party can have —
 * the way off an island for somebody who cannot pay a boatwright.
 */
CONVEYANCES.push(
    {
        id: 'rowboat',
        kind: 'boat',
        name: 'Rowboat',
        description: 'Planks, two benches and a pair of oars. Room for two and what they carry, '
            + 'and one of them rows. Too small for anybody to bother with.',
        pace: 1.4,
        avoids: 0,
        noDeck: true,
        price: 0,
        hold: 2,
        seats: 2
    },
    {
        id: 'canoe',
        kind: 'boat',
        name: 'Canoe',
        description: 'Bark or thin boards over light ribs, and a paddle each for two. Quicker than '
            + 'a rowboat, and holds next to nothing.',
        pace: 1.2,
        avoids: 0,
        noDeck: true,
        price: 0,
        hold: 1,
        seats: 2
    }
);

/** Made at the workbench and sold by nobody: carts, the unireme, the bireme, the rowboat and the canoe. */
export const isMadeOnly = (conveyance: Conveyance): boolean => conveyance.price === 0;

export const conveyanceById = (id: string): Conveyance | undefined =>
    CONVEYANCES.find(one => one.id === id);

/** Everything the party owns, in catalogue order. */
export const conveyancesOwned = (ids: string[] | undefined): Conveyance[] =>
    CONVEYANCES.filter(one => (ids ?? []).includes(one.id));

/**
 * The best boat the party has, if any.
 *
 * "Best" is the fastest, which is the only axis they differ on — a party that owns two boats
 * sails the good one, and nobody wants to choose between them every time they reach water.
 * Of those with a seat for everybody, where `people` says how many there are.
 */
export const bestOfKind = (
    ids: string[] | undefined,
    kind: ConveyanceKind,
    people = 1
): Conveyance | null => {
    const owned = conveyancesOwned(ids).filter(one => one.kind === kind && people <= (one.seats ?? Infinity));
    if (owned.length === 0) return null;

    return owned.reduce((best, one) => (one.pace < best.pace ? one : best));
};

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const counted = (people: number): string => COUNT[people] ?? String(people);

/** Why a party this large cannot put to sea, or `null` if it can: it has no boat, or none with room for all. */
export const whyNoBoat = (ids: string[] | undefined, people: number): string | null => {
    if (bestOfKind(ids, 'boat', people)) return null;
    const small = bestOfKind(ids, 'boat');
    return small
        ? `The ${small.name.toLowerCase()} holds ${counted(small.seats ?? 1)}, and there are ${counted(people)} of you.`
        : 'The party has no boat. A harbor town may sell one, and a canoe or a rowboat can be made (Crafting, Tools & Gear).';
};

/**
 * The multiplier on a tile's travel cost right now.
 *
 * A boat's pace applies at sea and a mount's on land, which is the whole of the rule: nobody
 * rides a horse across the water and a cog is no help in a forest.
 */
export const paceFor = (
    ids: string[] | undefined,
    afloat: boolean,
    people = 1
): number => {
    const carrying = bestOfKind(ids, afloat ? 'boat' : 'mount', people);
    return carrying?.pace ?? 1;
};

/**
 * How much of the danger the party rides past, right now.
 *
 * The twin of `paceFor` and it follows exactly the same rule: a mount's benefit applies on
 * land and a boat's at sea, because nobody rides a horse across the water. Nought for a
 * party on foot, which is every party until they buy something.
 *
 * Separate from `paceFor` rather than folded into it, because the two answer questions of
 * different kinds — one is *how long did that take*, the other *did anything find us* — and
 * a single number doing both would be a number nobody could tune.
 */
export const avoidanceFor = (
    ids: string[] | undefined,
    afloat: boolean,
    people = 1
): number => {
    const carrying = bestOfKind(ids, afloat ? 'boat' : 'mount', people);
    return carrying?.avoids ?? 0;
};

/** Whether a cart the party owns can be used: a wagon needs something to pull it. */
export const isPulled = (cart: Conveyance, ids: string[] | undefined): boolean =>
    cart.pulledBy !== 'mount' || bestOfKind(ids, 'mount') !== null;

/** Trade loads the party's best usable cart adds, or nothing without one. */
export const cartHold = (ids: string[] | undefined): number =>
    conveyancesOwned(ids)
        .filter(one => one.kind === 'cart' && isPulled(one, ids))
        .reduce((most, one) => Math.max(most, one.hold ?? 0), 0);
