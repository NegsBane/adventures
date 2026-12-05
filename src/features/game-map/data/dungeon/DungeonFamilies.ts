/**
 * Shape families for the underground: what a chamber *looks like*, apart from what it is.
 *
 * Step 7 of `docs/Dungeon-Generation-Plan.md`, and §11.1 of the framework. The same mechanism
 * the town catalogue uses, reached from the other side — which is what the two plans say should
 * happen when they share machinery.
 *
 * ## The arithmetic, once more
 *
 * §11 lists around a hundred and twenty kinds of room against the sixteen the game has. At seven
 * hand-drawn designs each that is eight hundred and forty sketches. Nobody is drawing eight
 * hundred and forty sketches, so either the catalogue stops growing or a part stops owning its
 * drawings.
 *
 * ```
 * ~120 kinds  ×  ~30 shape families  ×  9 construction levels
 * ```
 *
 * A den, a nest and a sleeping chamber are one shape with three occupants. Combined with §10's
 * material pass the catalogue grows in all three directions at once from a library that only
 * grows where a silhouette genuinely differs.
 *
 * ## Families are conservative, for the same reason they are in a town
 *
 * A family claims the **furniture transfers**, not merely the outline. A forge's anvil in a
 * library would be worse than a slightly repetitive library. So the pools below are drawn along
 * the line of what is actually inside a room: unworked rock with unworked rock, cells with
 * cells, rooms full of gear with rooms full of gear.
 *
 * Residents then make the same shape read differently again — see `Residents.furnishing`, which
 * rewrites a chamber's fittings the way a construction level rewrites its stone.
 */

/**
 * Which parts pool their designs, keyed by family.
 *
 * The value is every part whose drawings join the pool. A part may draw from a family without
 * contributing to it — most of the catalogue does, which is the entire point.
 */
export const DUNGEON_FAMILIES: Record<string, string[]> = {
    /**
     * Rock nobody shaped. Caverns, chasms and collapses are one silhouette: an irregular
     * opening with rubble in it, and nothing built.
     */
    hollow: ['cavern', 'chasm', 'collapse', 'fissure'],

    /**
     * A room somebody cut and then used. The plainest family and the largest, because most of
     * what a dungeon holds is a room with a floor and some furniture against the walls.
     */
    chamber: ['hall', 'guardroom', 'barracks'],

    /** Rooms full of gear: benches, crates, a heavy machine. */
    works: ['forge', 'storeroom', 'broken_machine'],

    /** Small spaces with something kept in them, alive or otherwise. */
    vault: ['crypt', 'prison', 'ossuary'],

    /**
     * Somewhere with an altar in it.
     *
     * Two owners since increment five, and the second was bought by measurement rather
     * than by taste. One owner is a pool of seven, and `sliceForClass` cuts a seven into
     * terciles of two — so an `altar` and a `chapel_d` had the same two small sacred rooms
     * every time, and a `temple_d` and a `summoning_chamber` the same two large ones.
     *
     * The temples lean grand on purpose. Designs are pooled and sorted by area before the
     * terciles are cut, so a second set at the larger end takes the large class and pushes
     * the shrines into the small one, which is what makes `sizeClass` mean anything here.
     */
    sanctum: ['shrine', 'temple_d'],

    /**
     * Shelves, and somebody’s notes.
     *
     * The archives lean large, so `lost_library` draws from seven rather than the two a
     * single-owner pool left it with.
     */
    study: ['library', 'laboratory_d'],

    /**
     * Standing water, and what was built around it.
     *
     * The cisterns are big tanks, so the second set is deliberately the **small** end — a
     * shaft down to the water, a basin, a seep. That is what gives `well_d` seven shapes.
     */
    water: ['cistern', 'flooded_chamber'],

    /** The ways between. */
    channel: ['passage', 'junction', 'gallery', 'underground_road'],

    /**
     * A hole in the floor, and whatever was built to get down it.
     *
     * The one family so far that earned its own drawings rather than being pooled out of
     * parts that already had some. A shaft is **square** where a passage is long, because
     * a hole is approached from every side; it is **open in the middle**, because the hole
     * is the point; and its furniture is the machinery of lifting rather than of living.
     *
     * It exists because Step 6 made vertical transport load-bearing — a deep dungeon has
     * to offer a way past what has been cleared — and until now a shaft borrowed the
     * channel silhouette, which is a corridor lying down where it should be standing up.
     */
    shaft: ['shaft', 'chimney'],

    /**
     * A band of something nobody can cross, and the one place you can.
     *
     * The second family to earn its own drawings, and the argument is the same one the
     * town’s quay makes from above ground: every other room here is a floor with walls
     * round it, while a flow is **half impassable along a line**. The shape is where the
     * two meet, and no amount of borrowing a hall produces it.
     *
     * `water` is the sibling family and deliberately separate. A cistern is *standing*
     * water — a tank with a pool in the middle of it — which is a different room and a
     * different problem: you walk round a cistern and you have to get across a race.
     *
     * What makes seven drawings worth it rather than seven per substance is that the
     * drawings do not name the substance. See `elements/Fills.ts`: a river cavern and a
     * lava tube are one silhouette and two cell types.
     */
    /*
     * Two owners, and this family needed it most: fourteen kinds draw on it, which was
     * fourteen kinds over a pool of seven. The rivers are the wider half.
     */
    flow: ['watercourse', 'underground_river']
};

/** The parts whose designs a given family pools. */
export const kinOf = (family?: string): string[] =>
    (family === undefined ? undefined : DUNGEON_FAMILIES[family]) ?? [];

/** Every family a part could name, for the checks that want to enumerate them. */
export const DUNGEON_FAMILY_IDS = Object.keys(DUNGEON_FAMILIES);
