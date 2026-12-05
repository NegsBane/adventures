/**
 * Shape families: what a building *looks like*, separated from what it *is*.
 *
 * Step 4 of `docs/Town-Generation-Plan.md`, and the step that makes the catalogue cheap.
 *
 * ## The arithmetic that forced this
 *
 * The framework's §5 catalogue lists around 150 kinds of building against the 26 the game has
 * today. At the standard the shipped library was drawn to — ten hand-drawn floor plans each —
 * that is over a thousand sketches. Nobody is drawing a thousand floor plans, so either the
 * catalogue stops growing or a part stops owning its drawings.
 *
 * A part owns its drawings no longer. It declares a **family** — a pool of shapes it may draw
 * from — and a **size class** within that pool. A manor is a large dwelling. A shrine is a small
 * sacred building. Neither needed a single new sketch.
 *
 * ## Why the classes are terciles rather than fixed areas
 *
 * "Small" cannot mean *under sixty cells* across the whole catalogue: sixty cells is a generous
 * chapel and a cramped market. It has to mean **small for its family**, so the bands are
 * computed from the family's own pooled designs — bottom third, middle third, top third, by
 * area.
 *
 * That is self-calibrating in the way that matters. A player who draws six enormous new chapels
 * moves what counts as a large sacred building, and the temple quietly gets grander without
 * anybody editing a threshold. A fixed number would have gone stale the first time the library
 * changed, and gone stale silently.
 *
 * ## Why families are conservative
 *
 * A family is a claim that the *furniture* transfers, not only the outline. A smithy's anvil in
 * an apothecary would be worse than a slightly repetitive apothecary, so parts are only kin
 * where the inside genuinely suits both: homes with homes, sacred buildings with sacred
 * buildings, market rows with market rows.
 *
 * The three chains below are the three the plan named. The mechanism is general; what it is
 * used for should stay careful.
 */

/** How large a part is, *within its family*. */
export type SizeClass = 'small' | 'medium' | 'large';

export const SIZE_CLASSES: SizeClass[] = ['small', 'medium', 'large'];

/**
 * Which parts pool their designs.
 *
 * Keyed by family; the value is every part whose drawings join the pool. A part may be in the
 * pool without contributing to it — see `temple`, which draws from `sacred` and has no sketches
 * of its own at all.
 */
export const TOWN_FAMILIES: Record<string, string[]> = {
    dwelling: ['house', 'terrace', 'longhouse'],
    /**
     * Somewhere people go to be quiet in.
     *
     * Two owners since the measurement: one owner is a pool of ten, and `sliceForClass`
     * cuts ten into terciles of three — so every shrine in the world was one of three
     * buildings and every temple one of three others.
     *
     * The temples are the cathedral §5.1 asked for, and the second owner the family was
     * short of, and those turned out to be the same thing: a cathedral is the large end of
     * the family, which is the end that was thin.
     */
    sacred: ['chapel', 'temple'],
    /**
     * A counter, or a row of them.
     *
     * The plazas are the second owner. A market square borrowed this family and so came
     * out as a slightly larger shed — rows of stalls inside four walls — when a square is
     * the opposite arrangement: the middle empty, the edges built, no roof over the part
     * that matters. Seven kinds lean on this pool and it held ten.
     */
    market: ['market', 'market_square'],
    /**
     * A counter facing the street and a bench behind it. Step 9's big one.
     *
     * Eleven trades in the framework's §5 — carpenter, potter, weaver, cooper, mason,
     * jeweller, armourer, fletcher, leatherworker, baker, butcher — are this one building
     * with eleven occupants. The smithy, the tannery and the apothecary are deliberately
     * *not* here: see the note at the top of `Crafts.ts`.
     */
    workshop: ['carpenter', 'potter', 'mason'],
    /**
     * A room with benches in it that the whole settlement is entitled to walk into.
     *
     * The town hall and the guildhall were drawn separately and came out as the same
     * building, which is the usual sign that a family was waiting to be noticed. Pooling
     * them buys the moot hall, the courthouse, the counting house and the bank.
     */
    hall: ['town_hall', 'guildhall', 'moot_hall'],
    /**
     * Somewhere dry to keep a great deal of something.
     *
     * Granaries and warehouses differ in what is stacked inside, which is a contents list
     * rather than a floor plan. The barn and the brewery fall straight out of it.
     */
    storehouse: ['granary', 'warehouse'],
    /**
     * The water’s edge, and the second family in the catalogue to earn its own drawings.
     *
     * Every other element in a town is a footprint with walls round it and a door in one
     * side. A quay is **half water** — the walkable part is an edge and the shape is defined
     * by where paving meets something you cannot stand on. No amount of borrowing a market
     * row produces that, which is exactly the test §5.1 sets for spending sketches.
     */
    waterfront: ['quay', 'boathouse'],
    /**
     * Something tall, with a small footprint and a view.
     *
     * Costs nothing: the watchtower already had ten drawings and a lighthouse is the same
     * building with a different reason and a fire on top.
     */
    tower: ['watchtower', 'lighthouse'],
    /**
     * Open ground that somebody keeps.
     *
     * Also free, out of the garden’s ten. A park, an orchard and a festival ground differ in
     * scale and in what they are *for*, not in what they look like from the street.
     */
    green: ['garden', 'park'],
    /**
     * A worked hole, and the shed at the head of it.
     *
     * The one family in the table whose two owners are not variations on each other. A
     * mine head is a building with the winding gear in the middle of the floor; a quarry
     * is not a building at all, and its walls are the rock it was cut out of. They pool
     * because everything that borrows from them is one or the other — a lime kiln is a
     * shed, a clay pit is a hole — and because the size classes then mean something:
     * small is a shed, large is a working.
     */
    extraction: ['mine_head', 'quarry']
};

/** Everything a part needs to find its designs. Assembled once, in `TownElements`. */
export interface FamilyQuery {
    /** Other parts whose designs this part may borrow. */
    kin?: string[];
    /** A free-text family tag, for a design a player marked rather than a part we ship. */
    family?: string;
    sizeClass?: SizeClass;
}

/**
 * The slice of an area-sorted pool that a size class takes.
 *
 * Thirds, with the remainder going to the middle — a pool of ten yields three, four and three,
 * which is the right shape: the middle class is the unremarkable one and should be the widest.
 *
 * Never returns nothing from a non-empty pool. A family with two designs has a "small" that is
 * also its "large", which is silly but is not a settlement with a missing building in it.
 */
export const sliceForClass = <T>(sorted: T[], sizeClass?: SizeClass): T[] => {
    if (sizeClass === undefined || sorted.length === 0) return sorted;
    if (sorted.length < 3) return sorted;

    const third = Math.floor(sorted.length / 3);
    if (sizeClass === 'small') return sorted.slice(0, third);
    if (sizeClass === 'large') return sorted.slice(sorted.length - third);
    return sorted.slice(third, sorted.length - third);
};

/** The parts whose designs a given family pools. */
export const kinOf = (family?: string): string[] =>
    (family === undefined ? undefined : TOWN_FAMILIES[family]) ?? [];
