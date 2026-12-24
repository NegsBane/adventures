/**
 * Names for the places in an unbounded world.
 *
 * A list does not work here, and the reason is arithmetic rather than taste. The world has no
 * edges (ADR-010), so the number of settlements a long run walks past is unbounded — and
 * against sixteen names every seventeenth town was a repeat. Two Bleakmoors eight days apart
 * is not a coincidence the player reads as flavour; it reads as the seams showing.
 *
 * So a name is **assembled** rather than chosen. Forty-eight stems against thirty-two endings
 * is over fifteen hundred settlements before anything comes round again, from two short lists
 * that are easy to add to — and the parts are the ordinary furniture of English place names
 * (a tree, a water feature, a colour, a beast; a ford, a moor, a gate, a barrow), so what comes
 * out reads as a real map rather than as a generator.
 *
 * ## Two draws, not one
 *
 * The stem and the ending are drawn from *different* derived seeds. Drawing an index into one
 * combined list would correlate them — neighbouring regions would share a stem and then march
 * through the endings in order, which is worse than repeating outright because it looks
 * deliberate.
 *
 * ## Dungeons take an article
 *
 * "the Sunken Barrow" rather than "Sunken Barrow", because a ruin is a place you refer to and a
 * town is a place you name. The article is part of the string rather than added at the call
 * site, since half the game writes `Enter ${name}` and the other half writes `${name} lies to
 * the east`.
 */

/** What a settlement is named after: a tree, a water, a colour, a beast, a person. */
const SETTLEMENT_STEMS = [
    'Oak', 'Ash', 'Elm', 'Alder', 'Hazel', 'Rowan', 'Thorn', 'Bram', 'Willow', 'Yew',
    'Black', 'Grey', 'White', 'Red', 'Bleak', 'Cold', 'Still', 'Deep', 'Long', 'Fair',
    'Raven', 'Crow', 'Hart', 'Fox', 'Wolf', 'Otter', 'Heron', 'Falcon',
    'Stone', 'Iron', 'Copper', 'Salt', 'Clay', 'Flint', 'Amber', 'Marrow',
    'Dun', 'Fallow', 'Harrow', 'Marsh', 'Mire', 'Reed', 'Tarn', 'Thistle',
    'West', 'North', 'Nether', 'Winter'
];

/** What a settlement is: the water it sits on, the road it guards, the work done there. */
const SETTLEMENT_ENDINGS = [
    'haven', 'harbour', 'ford', 'bridge', 'water', 'mere', 'brook', 'well',
    'moor', 'fen', 'marsh', 'holt', 'wold', 'dale', 'combe', 'hollow',
    'gate', 'watch', 'march', 'castle', 'burgh', 'keep', 'wall', 'reach',
    'wick', 'thorpe', 'stead', 'cot', 'field', 'barrow', 'cross', 'row'
];

/** What a ruin was, before. */
const DUNGEON_QUALITIES = [
    'Sunken', 'Hollow', 'Warded', 'Ashen', 'Drowned', 'Riven', 'Silent', 'Weeping',
    'Black', 'Glass', 'Rotting', 'Shattered', 'Forgotten', 'Buried', 'Nameless', 'Cold',
    'Crooked', 'Gilded', 'Starving', 'Hungering', 'Patient', 'Waking'
];

const DUNGEON_PLACES = [
    'Barrow', 'Deep', 'Vault', 'Crypt', 'Keep', 'Mine', 'Cloister', 'Halls',
    'Stair', 'Tomb', 'Spire', 'Warren', 'Cistern', 'Reliquary', 'Undercroft', 'Gaol',
    'Catacomb', 'Sepulchre', 'Delve', 'Sanctum', 'Bastion', 'Oubliette'
];

/**
 * Some endings do not take some stems.
 *
 * Not a style rule — a readability one. `Marshmarsh` and `Mirefen` are the sort of thing that
 * makes a generated world announce itself, and the fix is cheaper than the alternative of
 * hand-curating fifteen hundred combinations.
 */
const AWKWARD: Record<string, string[]> = {
    Marsh: ['marsh', 'fen', 'moor'],
    Mire: ['marsh', 'fen', 'moor', 'mere'],
    Reed: ['fen', 'marsh'],
    Tarn: ['water', 'mere', 'well'],
    Stone: ['wall', 'castle'],
    Black: ['moor'],
    Bleak: ['moor'],
    Thorn: ['holt'],
    Bram: ['holt'],
    Cold: ['water', 'well'],
    Salt: ['water', 'marsh'],
    Deep: ['water', 'well', 'hollow'],
    Still: ['water', 'well']
};

/** The next ending that does not read badly after this stem. */
const endingFor = (stem: string, at: number): string => {
    const barred = AWKWARD[stem] ?? [];

    for (let step = 0; step < SETTLEMENT_ENDINGS.length; step++) {
        const ending = SETTLEMENT_ENDINGS[(at + step) % SETTLEMENT_ENDINGS.length];
        if (!barred.includes(ending)) return ending;
    }

    return SETTLEMENT_ENDINGS[at % SETTLEMENT_ENDINGS.length];
};

/**
 * A settlement's name, from two independent rolls in 0..1.
 *
 * Pure, so a place keeps its name across every visit and every reload — the callers hand in
 * hashes of the region coordinates, exactly as they did when this was an index into a list.
 */
export const settlementName = (stemRoll: number, endingRoll: number): string => {
    const stem = SETTLEMENT_STEMS[
        Math.min(SETTLEMENT_STEMS.length - 1, Math.floor(stemRoll * SETTLEMENT_STEMS.length))
    ];
    const at = Math.min(
        SETTLEMENT_ENDINGS.length - 1,
        Math.floor(endingRoll * SETTLEMENT_ENDINGS.length)
    );

    return stem + endingFor(stem, at);
};

/**
 * What an island settlement is, which is a shorter list on purpose.
 *
 * Every one of the thirty-two endings above describes standing on something — a ford,
 * a moor, a wold, a dale. Most of them are nonsense in open water, and the two that are
 * not (`haven`, `harbour`) were reached by one roll in sixteen. A settlement out at sea
 * came out as "Duncastle", which reads as a mistake rather than as a place.
 *
 * Kept to eight rather than padded out to match, because the sea has fewer kinds of
 * feature in it than the land does and a list of thirty would be inventing them.
 */
const ISLAND_ENDINGS = [
    'holm', 'isle', 'skerry', 'haven', 'harbour', 'strand', 'sound', 'ness'
];

/**
 * A settlement name for somewhere with water on every side.
 *
 * The same stems as everywhere else — the people who founded it came from the mainland
 * and brought their words with them — against endings that describe a rock in the sea.
 */
export const islandName = (stemRoll: number, endingRoll: number): string => {
    const stem = SETTLEMENT_STEMS[
        Math.min(SETTLEMENT_STEMS.length - 1, Math.floor(stemRoll * SETTLEMENT_STEMS.length))
    ];
    const ending = ISLAND_ENDINGS[
        Math.min(ISLAND_ENDINGS.length - 1, Math.floor(endingRoll * ISLAND_ENDINGS.length))
    ];

    return stem + ending;
};

/** A ruin's name, article included. */
export const dungeonName = (qualityRoll: number, placeRoll: number): string => {
    const quality = DUNGEON_QUALITIES[
        Math.min(DUNGEON_QUALITIES.length - 1, Math.floor(qualityRoll * DUNGEON_QUALITIES.length))
    ];
    const place = DUNGEON_PLACES[
        Math.min(DUNGEON_PLACES.length - 1, Math.floor(placeRoll * DUNGEON_PLACES.length))
    ];

    return `the ${quality} ${place}`;
};

/** How many distinct names each generator can produce. Quoted in the docs; asserted nowhere. */
export const NAME_CAPACITY = {
    settlements: SETTLEMENT_STEMS.length * SETTLEMENT_ENDINGS.length,
    dungeons: DUNGEON_QUALITIES.length * DUNGEON_PLACES.length
};
