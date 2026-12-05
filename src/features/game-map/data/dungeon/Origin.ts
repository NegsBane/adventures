/**
 * What the place was cut for, before anything else happened to it.
 *
 * Step 4 of `docs/Dungeon-Generation-Plan.md`, implementing §4. Everything begins with an origin:
 * it sets the initial architectural vocabulary, the construction level the first era builds at,
 * and `roomsPerFloor` — and it is **the deepest layer of the palimpsest**, never fully erased
 * (§7.4).
 *
 * That last property is the one worth stating plainly, because it is what makes an origin more
 * than a label. Whatever moved in afterwards, whatever collapsed and whatever flooded, a mine is
 * still a mine at the bottom: the shafts are still shafts even once something has nested in them.
 * The ledger enforces it by giving era zero to the origin and never letting a later era take the
 * last of its slots.
 *
 * ## Why `roomsPerFloor` is declared here and used later
 *
 * Step 5 makes room count the primary scalar and derives depth from `rooms / roomsPerFloor` — a
 * narrow origin like a fissure stacks downward, a broad one like a cavern spreads sideways. The
 * number belongs to the origin, so it is written here rather than waiting, and the step that
 * needs it lands as arithmetic rather than as a table.
 */

import { EnvironmentBias, EnvironmentVector, environmentFavour } from './Environment';
import { DungeonNeed } from './Residents';
import { Rng } from '../../../../shared/utils/Rng';

export type OriginCategory = 'natural' | 'constructed' | 'magical' | 'organic';

export interface Origin {
    id: string;
    /** What the place is called for what it *was*, before anybody moved in. */
    name: string;
    category: OriginCategory;
    /**
     * How many rooms a floor of this holds before it has to go down.
     *
     * Narrow origins stack, broad ones spread. §2.2 gives the range — **8 to 50** — and
     * names both ends: a mine shaft, a fissure or a lava tube is eight to twelve; a buried
     * cavern, an underground city or a sewer is thirty to fifty.
     *
     * The first draft of this table used four to eleven throughout, which is *below the
     * framework’s own floor*, so every origin clamped to eight and the mechanism this
     * field exists for — narrow places stacking deeper than broad ones — did nothing at
     * all. A fissure and an underground city both came out at thirty-eight floors.
     */
    roomsPerFloor: number;
    /** §10's material level for the first era. What the original diggers built in. */
    construction: number;
    /** The needs the original work answered. Weighted like a resident's. */
    cut: Partial<Record<DungeonNeed, number>>;
    /** Where a place like this is found. */
    environment?: EnvironmentBias;
    description: string;
}

/**
 * Twenty-six origins over §4's four categories.
 *
 * Kept to the ones that change what gets *dug* rather than what it is called. A sinkhole and a
 * ravine are the same hole in the ground from the point of view of a generator, so there is one
 * of them; a mine and a tomb are not, because one is all shafts and storage and the other is all
 * burial and ritual.
 */
export const ORIGINS: Origin[] = [
    // ---- Natural ---------------------------------------------------------
    {
        id: 'cave', name: 'Cave', category: 'natural',
        roomsPerFloor: 32, construction: 0,
        cut: { shelter: 2.2, transport: 1.4, water: 1.3 },
        environment: { crystal: 1.3, roots: 1.2 },
        description: 'It was a cave first, and it has never entirely stopped being one.'
    },
    {
        id: 'fissure', name: 'Fissure', category: 'natural',
        roomsPerFloor: 8, construction: 0,
        cut: { transport: 2.4, shelter: 1.2 },
        environment: { gas: 1.5, lava: 1.4 },
        description: 'A crack that went down further than anybody expected.'
    },
    {
        id: 'lava_tube', name: 'Lava Tube', category: 'natural',
        roomsPerFloor: 11, construction: 0,
        cut: { transport: 2.0, crafting: 1.3 },
        environment: { lava: 2.4, crystal: 1.3, water: 0.5 },
        description: 'Something molten went through here once and left the shape of itself.'
    },
    {
        id: 'sink', name: 'Sinkhole', category: 'natural',
        roomsPerFloor: 26, construction: 0,
        cut: { shelter: 1.8, water: 1.6, transport: 1.3 },
        environment: { water: 1.6, roots: 1.4 },
        description: 'The ground gave way, a long time ago, and kept giving.'
    },
    {
        id: 'ice_cave', name: 'Ice Cave', category: 'natural',
        roomsPerFloor: 21, construction: 0,
        cut: { shelter: 2.0, storage: 1.5, burial: 1.3 },
        environment: { cold: 2.6, water: 1.3, lava: 0.4 },
        description: 'Cold enough that what is in it has not finished rotting.'
    },

    // ---- Constructed -----------------------------------------------------
    {
        id: 'mine', name: 'Mine', category: 'constructed',
        roomsPerFloor: 10, construction: 4,
        cut: { mining: 2.8, transport: 2.0, storage: 1.7, water: 1.4 },
        environment: { crystal: 2.0, lava: 1.2 },
        description: 'Dug for what was in the rock, and stopped when it ran out.'
    },
    {
        id: 'tomb', name: 'Tomb', category: 'constructed',
        roomsPerFloor: 17, construction: 5,
        cut: { burial: 2.9, ritual: 1.8, treasure: 1.6, worship: 1.4 },
        environment: { cold: 1.4, gas: 1.2 },
        description: 'Built to hold one person for ever, and it has.'
    },
    {
        id: 'temple', name: 'Temple', category: 'constructed',
        roomsPerFloor: 19, construction: 6,
        cut: { worship: 2.8, ritual: 2.2, magic: 1.6, leadership: 1.4 },
        description: 'Cut by people who meant it to last, for something that did not.'
    },
    {
        id: 'prison', name: 'Prison', category: 'constructed',
        roomsPerFloor: 16, construction: 5,
        cut: { prisoners: 2.9, defense: 2.0, warning: 1.6, food: 1.3 },
        description: 'Somebody was meant not to come out of here.'
    },
    {
        id: 'fortress', name: 'Fortress', category: 'constructed',
        roomsPerFloor: 29, construction: 6,
        cut: { defense: 2.6, sleep: 1.9, storage: 1.8, warning: 1.7, leadership: 1.5 },
        description: 'Built underground because everything above it had already fallen.'
    },
    {
        id: 'sewer', name: 'Sewer', category: 'constructed',
        roomsPerFloor: 36, construction: 4,
        cut: { waste: 2.8, water: 2.2, transport: 2.0 },
        environment: { water: 2.2, gas: 1.8, fungi: 1.4 },
        description: 'It carried away what a city above did not want to think about.'
    },
    {
        id: 'undercity', name: 'Undercity', category: 'constructed',
        roomsPerFloor: 46, construction: 5,
        cut: { shelter: 2.0, trade: 1.9, storage: 1.6, water: 1.5, leadership: 1.4 },
        description: 'People lived down here once, in numbers, on purpose.'
    },

    // ---- Magical ---------------------------------------------------------
    {
        id: 'laboratory', name: 'Laboratory', category: 'magical',
        roomsPerFloor: 15, construction: 7,
        cut: { research: 2.8, magic: 2.4, prisoners: 1.6, storage: 1.4 },
        environment: { crystal: 1.6, gas: 1.3 },
        description: 'Somebody was finding something out, and did.'
    },
    {
        id: 'rift', name: 'Rift', category: 'magical',
        roomsPerFloor: 12, construction: 8,
        cut: { magic: 2.8, ritual: 2.0, transport: 1.5 },
        environment: { crystal: 1.8, gas: 1.5 },
        description: 'Not dug. Opened.'
    },

    // ---- Organic ---------------------------------------------------------
    {
        id: 'burrow', name: 'Burrow', category: 'organic',
        roomsPerFloor: 14, construction: 1,
        cut: { shelter: 2.4, reproduction: 2.0, food: 1.6, transport: 1.4 },
        environment: { roots: 1.6, fungi: 1.4 },
        description: 'Something dug this with what it had, which was itself.'
    },
    {
        id: 'roots', name: 'Root Network', category: 'organic',
        roomsPerFloor: 23, construction: 1,
        cut: { shelter: 1.8, farming: 1.8, water: 1.5, transport: 1.4 },
        environment: { roots: 2.8, fungi: 1.8, water: 1.4 },
        description: 'A tree went looking for water and left tunnels behind it.'
    },

    /*
     * ----------------------------------------------------------------------------
     * Ten more, and the reason they are origins rather than a new kind of thing.
     *
     * The ask was for tower dungeons, ruins, crypts, forests, ice caves, mountains with
     * lava in them, portals, ships and abandoned mines. Five of those already existed here
     * — `ice_cave`, `lava_tube`, `mine`, `tomb`, `rift` — which is the useful half of the
     * answer: **a themed dungeon is an origin**, because the origin is what the place was
     * cut for, and what a place was cut for is exactly what makes a wizard's tower read
     * differently from a barrow.
     *
     * So the work was finding the ones genuinely missing rather than building a second
     * mechanism beside this one. A tower is not a cave with a different name: it is eight
     * rooms to a floor, stacked, built at a high construction level, and cut for leadership
     * and warning rather than for shelter. Every field below is doing that job — saying how
     * the place differs in what it *contains*, not in what it is called.
     *
     * The one thing on that list which is **not** an origin is "dungeons with many
     * secrets". Secrecy is a property a place can have whatever it was dug for — see
     * `Secrets.ts` — and making it an origin would have meant a tower could not have any.
     * ----------------------------------------------------------------------------
     */

    // ---- Natural, continued ----------------------------------------------
    {
        id: 'grove', name: 'Sunken Grove', category: 'natural',
        roomsPerFloor: 28, construction: 0,
        cut: { farming: 2.2, shelter: 1.8, water: 1.6, food: 1.5 },
        environment: { roots: 2.6, fungi: 2.0, water: 1.6, lava: 0.4 },
        description: 'The canopy closed over a valley and the valley kept growing.'
    },
    {
        id: 'volcanic', name: 'Volcanic Vent', category: 'natural',
        roomsPerFloor: 13, construction: 0,
        cut: { transport: 2.0, crafting: 1.8, mining: 1.5 },
        environment: { lava: 3.0, crystal: 1.6, gas: 1.8, water: 0.3, cold: 0.3 },
        description: 'Still warm. The mountain has not finished with it.'
    },

    // ---- Constructed, continued -------------------------------------------
    {
        id: 'tower', name: 'Tower', category: 'constructed',
        roomsPerFloor: 8, construction: 6,
        cut: { defense: 2.6, warning: 2.4, leadership: 1.8, storage: 1.4 },
        environment: { roots: 0.6, water: 0.6 },
        description: 'Built upward because there was nowhere sideways worth having.'
    },
    {
        id: 'ruin', name: 'Ruin', category: 'constructed',
        roomsPerFloor: 24, construction: 3,
        cut: { shelter: 1.8, storage: 1.4, worship: 1.3, treasure: 1.3 },
        environment: { roots: 1.8, water: 1.4, fungi: 1.4 },
        description: 'Somebody built well here, and then stopped coming.'
    },
    {
        id: 'necropolis', name: 'Necropolis', category: 'constructed',
        roomsPerFloor: 30, construction: 5,
        cut: { burial: 3.0, ritual: 2.0, worship: 1.8, treasure: 1.5 },
        environment: { cold: 1.6, gas: 1.4, roots: 1.2 },
        description: 'A city of the dead, laid out in streets, with names on the doors.'
    },
    {
        id: 'wreck', name: 'Wreck', category: 'constructed',
        roomsPerFloor: 9, construction: 4,
        cut: { storage: 2.4, shelter: 1.8, transport: 1.6, treasure: 1.4 },
        environment: { water: 2.8, fungi: 1.6, lava: 0.3 },
        description: 'It went down with everything aboard, and the sea built around it.'
    },
    {
        id: 'vault', name: 'Vault', category: 'constructed',
        roomsPerFloor: 12, construction: 7,
        cut: { treasure: 3.0, defense: 2.0, storage: 1.8, warning: 1.5 },
        environment: { water: 0.5, roots: 0.5 },
        description: 'Everything about it is about keeping people out.'
    },

    // ---- Magical, continued -----------------------------------------------
    {
        id: 'wizard_tower', name: "Wizard's Tower", category: 'magical',
        roomsPerFloor: 8, construction: 6,
        cut: { research: 2.8, magic: 2.6, storage: 1.5, defense: 1.4 },
        environment: { crystal: 2.0, gas: 1.4, roots: 0.6 },
        description: 'Eight floors of somebody who did not want visitors.'
    },
    {
        id: 'portal_nexus', name: 'Portal Nexus', category: 'magical',
        roomsPerFloor: 15, construction: 6,
        cut: { transport: 3.0, magic: 2.4, ritual: 1.8, warning: 1.4 },
        environment: { crystal: 2.2, gas: 1.6 },
        description: 'Every room in it opens onto somewhere that is not next door.'
    },

    // ---- Organic, continued ------------------------------------------------
    {
        id: 'treehouse', name: 'Canopy Hold', category: 'organic',
        roomsPerFloor: 9, construction: 2,
        cut: { shelter: 2.4, warning: 2.0, storage: 1.6, farming: 1.4 },
        environment: { roots: 3.0, fungi: 1.6, water: 1.2, lava: 0.3 },
        description: 'Built in the branches by people who did not trust the ground.'
    }
];

export const ORIGINS_BY_ID = new Map(ORIGINS.map(one => [one.id, one]));

/**
 * What this place was, before.
 *
 * Weighted by environment, so a lava tube turns up where the rock is hot and a sewer where the
 * water is — and everything stays on the table, because an ice cave in warm country is the sort
 * of thing worth walking into.
 */
export const pickOrigin = (rng: Rng, environment: EnvironmentVector): Origin =>
    rng.pickWeighted(ORIGINS.map(origin => ({
        value: origin,
        weight: Math.max(0.1, environmentFavour(environment, origin.environment))
    })));
