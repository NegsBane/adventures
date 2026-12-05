/**
 * The things a dungeon is made of.
 *
 * The same idea as `TownElements`, with two differences that matter.
 *
 * 1. **Depth bias.** A dungeon's upper floors are the parts somebody used — guardrooms,
 *    stores, a forge. The lower ones are the parts that were there first, or that nobody has
 *    been back to: caverns, crypts, chasms. `depthBias` shifts a part's weight with how far
 *    down it is, which is what makes descending feel like going somewhere rather than
 *    repeating a floor.
 * 2. **Halls are parts too.** A corridor is a kind of element with its own designs, not a
 *    line carved between two room centres. That is the whole point of the rewrite: a passage
 *    can have an alcove, a flooded stretch or a rockfall in it, because somebody drew one.
 *
 * ## Charter constraints
 *
 * - **Always connected.** Nothing here decides connectivity; the slot graph does, and it is a
 *   spanning tree. See `DungeonGeneration`.
 * - **Scales content, never gates.** Depth makes worse things likelier and never demands a
 *   particular answer to them.
 */

import { DungeonNeed, Resident, needFavour } from './Residents';
import { EnvironmentBias, EnvironmentVector, environmentFavour } from './Environment';
import { kinOf } from './DungeonFamilies';
import { CellType } from '../../../room-editor/types/Room';
import { TOWER_PARTS, RUIN_PARTS } from './parts/Raised';
import { CRYPT_PARTS, ICE_PARTS, DELVE_PARTS } from './parts/Buried';
import { WRECK_PARTS, PORTAL_PARTS } from './parts/Drowned';
import { SECRET_PARTS, GROVE_PARTS } from './parts/Hidden';

export type DungeonPartKind =
    /** A room: somewhere to arrive, fight or find something. */
    | 'chamber'
    /** A way between rooms. */
    | 'hall'
    /**
     * A boss's den: one enormous room, eight of the ordinary kind across, with something at its
     * heart. Never drawn for a ledger slot — the generator decides whether a floor has one and
     * places it itself, first and far from the way in (`DungeonGeneration`, *the lair*).
     */
    | 'lair';

export interface DungeonPart {
    id: string;
    name: string;
    kind: DungeonPartKind;
    /** Relative frequency at the depth it is most at home. */
    weight: number;
    /**
     * How the part's weight moves with depth.
     *
     * Positive means "likelier the deeper you go", negative means "this is an upper floor".
     * Applied per level below the first, and clamped so nothing ever becomes impossible —
     * a cavern on the entrance floor is a surprise, not a bug.
     */
    depthBias: number;
    /**
     * Which of §5.2’s needs this part answers.
     *
     * The most useful field in the file, because it is the one that says *why the room is
     * here*. A resident declares the needs it has (`Residents.ts`); a part declares the need
     * it satisfies; the generator multiplies the two. That is the whole of Step 1.
     *
     * Optional, and meaningfully so: a chasm and a collapse answer nothing. They are what the
     * rock did, not what anybody wanted, so they are equally likely under every resident —
     * which is correct, and is why the field is not required.
     */
    need?: DungeonNeed;
    /**
     * How the rock itself changes this part’s chances. See `Environment.ts`.
     *
     * Written as the multiplier at 5, so `lava: 2.2` on a forge reads "twice as likely where
     * the rock is hot" and, from the same number backwards, "unlikely where it is cold".
     */
    environment?: EnvironmentBias;
    /**
     * The pool of shapes this part draws from, beyond any drawings of its own (§11.1).
     *
     * What makes the catalogue affordable: a den, a nest and a sleeping chamber are one shape
     * with three occupants, and none of the three needed a new floor plan. See
     * `DungeonFamilies.ts`.
     */
    family?: string;
    /** How large this part is *within its family*. Meaningless without one. */
    sizeClass?: 'small' | 'medium' | 'large';
    /**
     * What is in this room’s channels, when the room is named after it.
     *
     * Ordinarily the *floor* decides — `Environment.fillFor` reads the pressures and a
     * drawing’s `~` becomes water, lava, ice, crystal, fungus or roots for the whole floor
     * at once. That is the right default and it is what makes one set of drawings serve six
     * of §11’s kinds.
     *
     * It is the wrong answer for a part whose *name* is a claim about the substance. Nothing
     * is ever impossible in this generator (the charter’s rule against gating), so a lava
     * tube can be drawn on a floor with no heat in it — which is a fine surprise right up
     * until the room called a lava tube is full of water.
     *
     * So a part may insist, and the ones that insist are exactly the ones that say so out
     * loud. A `watercourse`, a `sump` and a `ford` do not: they are whatever this place has.
     */
    fill?: CellType;
    /** Prose for the map description. */
    description: string;
}

/** What to ask the element library for, when looking for a part’s designs. */
export const designQuery = (part: DungeonPart) => ({
    kin: kinOf(part.family),
    family: part.family,
    sizeClass: part.sizeClass
});

const FOUNDING_PARTS: DungeonPart[] = [
    // ---- Chambers: what somebody cut out of the rock ----------------------
    {
        id: 'hall',
        name: 'Hall',
        kind: 'chamber',
        family: 'chamber',
        weight: 14,
        depthBias: 0,
        need: 'shelter',
        description: 'Wide, and colder than the passage that led to it.'
    },
    {
        id: 'guardroom',
        name: 'Guardroom',
        kind: 'chamber',
        family: 'chamber',
        weight: 10,
        depthBias: -0.15,
        need: 'defense',
        description: 'A table, a cold fire, and a clear view of the way in.'
    },
    {
        id: 'storeroom',
        name: 'Storeroom',
        kind: 'chamber',
        family: 'works',
        weight: 10,
        depthBias: -0.1,
        need: 'storage',
        description: 'Stacked to the roof with what nobody carried back up.'
    },
    {
        id: 'barracks',
        name: 'Barracks',
        kind: 'chamber',
        family: 'chamber',
        weight: 8,
        depthBias: -0.15,
        need: 'sleep',
        description: 'Bunks, and bedding somebody has used recently.'
    },
    {
        id: 'forge',
        name: 'Forge',
        kind: 'chamber',
        family: 'works',
        weight: 5,
        depthBias: -0.05,
        need: 'crafting',
        environment: { lava: 2.2, crystal: 1.3 },
        description: 'The fire is out. The anvil is not going anywhere.'
    },
    {
        id: 'library',
        name: 'Library',
        kind: 'chamber',
        family: 'study',
        weight: 5,
        depthBias: 0.05,
        need: 'research',
        environment: { water: 0.5, fungi: 0.6 },
        description: 'Somebody wrote it all down, and then nobody came back for it.'
    },
    {
        id: 'cistern',
        name: 'Cistern',
        kind: 'chamber',
        family: 'water',
        weight: 6,
        depthBias: 0.05,
        need: 'water',
        environment: { water: 2.6, cold: 0.7 },
        description: 'Water finds its way in. Somebody made a room of it.'
    },
    {
        id: 'shrine',
        name: 'Shrine',
        kind: 'chamber',
        family: 'sanctum',
        weight: 5,
        depthBias: 0.1,
        need: 'worship',
        description: 'Somebody was worshipped here. It is not clear who.'
    },
    {
        id: 'prison',
        name: 'Cells',
        kind: 'chamber',
        family: 'vault',
        weight: 5,
        depthBias: 0.1,
        need: 'prisoners',
        description: 'Small rooms with doors that lock from the outside.'
    },
    {
        id: 'crypt',
        name: 'Crypt',
        kind: 'chamber',
        family: 'vault',
        weight: 6,
        depthBias: 0.2,
        need: 'burial',
        environment: { cold: 1.6, gas: 1.3 },
        description: 'Older names than anyone still says aloud.'
    },
    {
        id: 'cavern',
        name: 'Cavern',
        kind: 'chamber',
        family: 'hollow',
        weight: 6,
        depthBias: 0.25,
        need: 'shelter',
        environment: { crystal: 1.5, roots: 1.4, fungi: 1.4 },
        description: 'Rock that was never cut, and is older than what was.'
    },
    {
        id: 'chasm',
        name: 'Chasm',
        kind: 'chamber',
        family: 'hollow',
        weight: 4,
        depthBias: 0.25,
        environment: { gas: 1.6, lava: 1.5 },
        description: 'The floor is not where you think it is.'
    },
    {
        id: 'collapse',
        name: 'Collapse',
        kind: 'chamber',
        family: 'hollow',
        weight: 5,
        depthBias: 0.15,
        environment: { roots: 1.3 },
        description: 'It came down a long time ago and nobody dug it out.'
    },

    // ---- Halls: the ways between --------------------------------------
    {
        id: 'passage',
        name: 'Passage',
        kind: 'hall',
        family: 'channel',
        weight: 20,
        depthBias: 0,
        need: 'transport',
        description: 'Worn in the middle, where everyone walks.'
    },
    {
        id: 'junction',
        name: 'Junction',
        kind: 'hall',
        family: 'channel',
        weight: 12,
        depthBias: 0,
        need: 'transport',
        description: 'Where several ways meet, and somebody made something of it.'
    },
    {
        id: 'gallery',
        name: 'Gallery',
        kind: 'hall',
        family: 'channel',
        weight: 8,
        depthBias: 0.05,
        need: 'transport',
        environment: { crystal: 1.3 },
        description: 'A corridor with ambitions.'
    },

    /*
     * ---- The rest of §11 ---------------------------------------------------
     *
     * Fifty-one kinds against the sixteen that owned drawings, and **not one new sketch**.
     * Every one declares a shape family instead (§11.1): a den, a nest and a sleeping chamber
     * are one silhouette with three occupants, and what separates them is the need they answer,
     * the rock they are found in, and what the tenants put in them.
     *
     * A part with no `need` is not an oversight. Dead air, an unstable cavern and a heat
     * chamber answer nothing — they are what the rock did rather than what anybody wanted — so
     * they are equally likely under every resident, which is correct.
     */
    {
        id: 'pool',
        name: 'Pool',
        kind: 'chamber',
        family: 'hollow',
        weight: 5,
        depthBias: 0.05,
        need: 'water',
        environment: { water: 2.6, cold: 1.2 },
        description: 'Still, and deeper than the light goes.'
    },
    {
        id: 'fungal_chamber',
        name: 'Fungal Chamber',
        kind: 'chamber',
        family: 'hollow',
        weight: 5,
        depthBias: 0.1,
        need: 'farming',
        environment: { fungi: 2.8, water: 1.3 },
        description: 'Soft underfoot, and it gives when you stand on it.'
    },
    {
        id: 'root_chamber',
        name: 'Root Chamber',
        kind: 'chamber',
        family: 'hollow',
        weight: 4,
        depthBias: -0.2,
        need: 'shelter',
        environment: { roots: 2.8 },
        description: 'A tree came down this far looking for water.'
    },
    {
        id: 'crystal_chamber',
        name: 'Crystal Chamber',
        kind: 'chamber',
        family: 'hollow',
        weight: 4,
        depthBias: 0.2,
        need: 'mining',
        environment: { crystal: 2.8 },
        description: 'It catches what light there is and gives it back wrong.'
    },
    {
        id: 'lava_chamber',
        name: 'Heat Chamber',
        kind: 'chamber',
        family: 'hollow',
        weight: 3,
        depthBias: 0.25,
        environment: { lava: 2.8, cold: 0.4 },
        description: 'The floor is warm and the air above it shimmers.'
    },
    {
        id: 'gas_pocket',
        name: 'Dead Air',
        kind: 'chamber',
        family: 'hollow',
        weight: 3,
        depthBias: 0.2,
        environment: { gas: 2.6 },
        description: 'Your torch burns low here and nobody knows why.'
    },
    {
        id: 'den',
        name: 'Den',
        kind: 'chamber',
        family: 'hollow',
        weight: 5,
        depthBias: -0.05,
        need: 'shelter',
        description: 'Bedding of a sort, and bones picked clean.'
    },
    {
        id: 'nest',
        name: 'Nest',
        kind: 'chamber',
        family: 'hollow',
        weight: 4,
        depthBias: 0.05,
        need: 'reproduction',
        environment: { fungi: 1.3 },
        description: 'Something has been raising young here.'
    },
    {
        id: 'unstable_cavern',
        name: 'Unstable Cavern',
        kind: 'chamber',
        family: 'hollow',
        weight: 3,
        depthBias: 0.15,
        description: 'Dust comes down when you speak.'
    },
    {
        id: 'common_room',
        name: 'Common Room',
        kind: 'chamber',
        family: 'chamber',
        weight: 6,
        depthBias: -0.05,
        need: 'shelter',
        description: 'Where whoever lives here sits when they are not working.'
    },
    {
        id: 'sleeping_chamber',
        name: 'Sleeping Chamber',
        kind: 'chamber',
        family: 'chamber',
        weight: 6,
        depthBias: -0.05,
        need: 'sleep',
        description: 'Bedding, and the smell of people who have been here a while.'
    },
    {
        id: 'nursery',
        name: 'Nursery',
        kind: 'chamber',
        family: 'chamber',
        weight: 3,
        depthBias: 0.05,
        need: 'reproduction',
        description: 'Small things, and something that objects to you.'
    },
    {
        id: 'chiefs_chamber',
        name: 'Chieftain\'s Chamber',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'large',
        weight: 3,
        depthBias: 0.05,
        need: 'leadership',
        description: 'Better furnished than anything near it, by taking from it.'
    },
    {
        id: 'throne_room',
        name: 'Throne Room',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'large',
        weight: 2,
        depthBias: 0.15,
        need: 'leadership',
        description: 'A seat, raised, for somebody who is no longer sitting in it.'
    },
    {
        id: 'council_chamber',
        name: 'Council Chamber',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'large',
        weight: 3,
        depthBias: 0.05,
        need: 'leadership',
        description: 'Chairs in a ring, and nothing decided for a long while.'
    },
    {
        id: 'war_room',
        name: 'War Room',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'medium',
        weight: 3,
        depthBias: 0.05,
        need: 'defense',
        description: 'A table with something laid out on it, and marks on the wall.'
    },
    {
        id: 'watch_post',
        name: 'Watch Post',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'small',
        weight: 5,
        depthBias: -0.1,
        need: 'warning',
        description: 'A stool, a clear view, and somebody who stopped watching.'
    },
    {
        id: 'kitchen',
        name: 'Cooking Pit',
        kind: 'chamber',
        family: 'chamber',
        weight: 5,
        depthBias: -0.1,
        need: 'cooking',
        description: 'Ash, a spit, and grease on everything within reach.'
    },
    {
        id: 'pens',
        name: 'Pens',
        kind: 'chamber',
        family: 'chamber',
        weight: 3,
        depthBias: -0.1,
        need: 'animals',
        description: 'Something was kept in here, and fed.'
    },
    {
        id: 'infirmary',
        name: 'Infirmary',
        kind: 'chamber',
        family: 'chamber',
        sizeClass: 'medium',
        weight: 3,
        depthBias: 0,
        need: 'healing',
        description: 'Bandaging, and a bucket somebody did not empty.'
    },
    {
        id: 'trap_chamber',
        name: 'Trap Chamber',
        kind: 'chamber',
        family: 'chamber',
        weight: 3,
        depthBias: 0.1,
        need: 'defense',
        description: 'Somebody went to a great deal of trouble over this room.'
    },
    {
        id: 'workshop_d',
        name: 'Workshop',
        kind: 'chamber',
        family: 'works',
        weight: 5,
        depthBias: -0.05,
        need: 'crafting',
        description: 'A bench, and work left half done on it.'
    },
    {
        id: 'mine_head',
        name: 'Mine Head',
        kind: 'chamber',
        family: 'works',
        weight: 4,
        depthBias: 0.2,
        need: 'mining',
        environment: { crystal: 2.0, lava: 1.2 },
        description: 'Rails, a winch, and a hole going down out of the light.'
    },
    {
        id: 'smelting_room',
        name: 'Smelting Room',
        kind: 'chamber',
        family: 'works',
        weight: 3,
        depthBias: 0.15,
        need: 'crafting',
        environment: { lava: 2.4 },
        description: 'Slag heaped against one wall and still faintly warm.'
    },
    {
        id: 'pottery_d',
        name: 'Pottery',
        kind: 'chamber',
        family: 'works',
        weight: 3,
        depthBias: -0.1,
        need: 'crafting',
        environment: { water: 1.4 },
        description: 'A wheel, and shelves of things that did not survive firing.'
    },
    {
        id: 'tannery_d',
        name: 'Tanning Room',
        kind: 'chamber',
        family: 'works',
        weight: 3,
        depthBias: -0.1,
        need: 'crafting',
        description: 'Vats, and a smell that has got into the rock.'
    },
    {
        id: 'armoury',
        name: 'Armoury',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'medium',
        weight: 4,
        depthBias: 0.05,
        need: 'storage',
        description: 'Racks, mostly empty, and one thing nobody took.'
    },
    {
        id: 'treasury',
        name: 'Treasury',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'small',
        weight: 2,
        depthBias: 0.2,
        need: 'treasure',
        description: 'Whatever was worth putting behind a door this heavy.'
    },
    {
        id: 'pantry',
        name: 'Larder',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'small',
        weight: 5,
        depthBias: -0.1,
        need: 'food',
        description: 'Hanging hooks, and what is left of what hung on them.'
    },
    {
        id: 'mushroom_farm',
        name: 'Mushroom Farm',
        kind: 'chamber',
        family: 'works',
        weight: 4,
        depthBias: 0.1,
        need: 'farming',
        environment: { fungi: 2.6, water: 1.4 },
        description: 'Beds of it, in rows, tended by somebody.'
    },
    {
        id: 'refuse_pit',
        name: 'Refuse Pit',
        kind: 'chamber',
        family: 'works',
        weight: 4,
        depthBias: 0,
        need: 'waste',
        environment: { gas: 1.5 },
        description: 'Everything they did not want, in one place, for years.'
    },
    {
        id: 'ancient_tomb',
        name: 'Ancient Tomb',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'large',
        weight: 3,
        depthBias: 0.25,
        need: 'burial',
        environment: { cold: 1.4 },
        description: 'One person, and everything they were buried with.'
    },
    {
        id: 'ossuary',
        name: 'Ossuary',
        kind: 'chamber',
        family: 'vault',
        weight: 3,
        depthBias: 0.2,
        need: 'burial',
        description: 'Stacked, sorted, and not by anybody kind.'
    },
    {
        id: 'sacrificial_chamber',
        name: 'Sacrificial Chamber',
        kind: 'chamber',
        family: 'vault',
        weight: 3,
        depthBias: 0.2,
        need: 'ritual',
        description: 'A channel cut in the floor, running to a drain.'
    },
    {
        id: 'magical_prison',
        name: 'Warded Cell',
        kind: 'chamber',
        family: 'vault',
        weight: 2,
        depthBias: 0.25,
        need: 'prisoners',
        environment: { crystal: 1.5 },
        description: 'The door is not the thing keeping it in.'
    },
    {
        id: 'altar',
        name: 'Altar',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'small',
        weight: 4,
        depthBias: 0.05,
        need: 'worship',
        description: 'Stained, and not with wine.'
    },
    {
        id: 'temple_d',
        name: 'Temple',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'large',
        weight: 2,
        depthBias: 0.2,
        need: 'worship',
        description: 'Built to be entered by more people than could ever have lived here.'
    },
    {
        id: 'ritual_chamber',
        name: 'Ritual Chamber',
        kind: 'chamber',
        family: 'sanctum',
        weight: 3,
        depthBias: 0.2,
        need: 'ritual',
        environment: { crystal: 1.4, gas: 1.2 },
        description: 'Marks on the floor, and the marks are recent.'
    },
    {
        id: 'forgotten_shrine',
        name: 'Forgotten Shrine',
        kind: 'chamber',
        family: 'sanctum',
        weight: 3,
        depthBias: 0.15,
        need: 'worship',
        description: 'Whoever was worshipped here has been forgotten by everybody, including them.'
    },
    {
        id: 'laboratory_d',
        name: 'Laboratory',
        kind: 'chamber',
        family: 'study',
        weight: 3,
        depthBias: 0.15,
        need: 'research',
        environment: { crystal: 1.4, gas: 1.3 },
        description: 'Apparatus, most of it broken, some of it not.'
    },
    {
        id: 'enchanting_room',
        name: 'Enchanting Room',
        kind: 'chamber',
        family: 'study',
        weight: 2,
        depthBias: 0.25,
        need: 'magic',
        environment: { crystal: 2.0 },
        description: 'The air moves in here when nothing else does.'
    },
    {
        id: 'ley_chamber',
        name: 'Ley Chamber',
        kind: 'chamber',
        family: 'study',
        weight: 2,
        depthBias: 0.3,
        need: 'magic',
        environment: { crystal: 2.2, gas: 1.3 },
        description: 'Something passes through this room and always has.'
    },
    {
        id: 'broken_machine',
        name: 'Broken Machine',
        kind: 'chamber',
        family: 'study',
        weight: 2,
        depthBias: 0.2,
        need: 'research',
        description: 'Nobody now alive knows what it was for.'
    },
    {
        id: 'underground_river',
        name: 'Underground River',
        kind: 'chamber',
        /*
         * Moved out of `water` in increment three, and it is the clearest case for why the
         * two families are separate. A river was borrowing the cistern’s silhouette — a tank
         * with a pool in it — which is a room you walk round rather than one you have to get
         * across.
         */
        family: 'flow',
        sizeClass: 'large',
        weight: 4,
        depthBias: 0.05,
        need: 'transport',
        environment: { water: 2.8 },
        description: 'It comes from somewhere and goes somewhere, and neither is here.'
    },
    {
        id: 'waterfall_chamber',
        name: 'Waterfall Chamber',
        kind: 'chamber',
        family: 'water',
        weight: 3,
        depthBias: 0.1,
        need: 'water',
        environment: { water: 2.6 },
        description: 'Loud enough that you would not hear anything coming.'
    },
    {
        id: 'flooded_chamber',
        name: 'Flooded Chamber',
        kind: 'chamber',
        family: 'water',
        weight: 4,
        depthBias: 0.1,
        environment: { water: 2.4, cold: 1.2 },
        description: 'It was a room. The water got in and stayed.'
    },
    {
        id: 'well_d',
        name: 'Well',
        kind: 'chamber',
        family: 'water',
        sizeClass: 'small',
        weight: 4,
        depthBias: 0,
        need: 'water',
        description: 'Somebody cut down to the water rather than carry it.'
    },
    // ---- Flows: a line across the room, and the one place you cross it ----
    /*
     * The part that owns the family’s seven drawings, and the unmarked member of it.
     *
     * Deliberately says nothing about what runs through it, so it takes whatever the floor
     * has — which makes it the kind that turns up on every sort of floor and reads correctly
     * on all of them. The named substances below are the exceptions, not the rule.
     */
    {
        id: 'watercourse',
        name: 'Watercourse',
        kind: 'chamber',
        family: 'flow',
        weight: 7,
        depthBias: 0.05,
        need: 'water',
        environment: { water: 1.8 },
        description: 'It runs through and keeps running. Nobody put it here.'
    },
    {
        id: 'sump',
        name: 'Sump',
        kind: 'chamber',
        family: 'flow',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.12,
        need: 'waste',
        environment: { water: 2.2, gas: 1.6 },
        description: 'Everything above here drains to it, and it drains nowhere.'
    },
    {
        id: 'ford',
        name: 'Ford',
        kind: 'hall',
        family: 'flow',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0,
        need: 'transport',
        environment: { water: 2.0 },
        description: 'Worn shallow by whoever has been crossing here.'
    },
    {
        id: 'lava_tube',
        name: 'Lava Tube',
        kind: 'chamber',
        family: 'flow',
        fill: 'lava',
        weight: 5,
        depthBias: 0.3,
        environment: { lava: 3.2, cold: 0.3, water: 0.4 },
        description: 'The rock ran, and then it stopped running.'
    },
    {
        id: 'frozen_fall',
        name: 'Frozen Fall',
        kind: 'chamber',
        family: 'flow',
        fill: 'ice',
        weight: 4,
        /* Cold is a surface fact and falls away with depth — see `DEPTH_LEAN`. */
        depthBias: -0.22,
        environment: { cold: 3.2, lava: 0.3 },
        description: 'It was falling when it stopped, and it has not moved since.'
    },
    {
        id: 'crystal_seam',
        name: 'Crystal Seam',
        kind: 'chamber',
        family: 'flow',
        fill: 'crystal',
        weight: 4,
        depthBias: 0.24,
        need: 'mining',
        environment: { crystal: 3.4 },
        description: 'It runs through the wall and out the other side, and it is worth money.'
    },
    {
        id: 'root_choke',
        name: 'Root Choke',
        kind: 'chamber',
        family: 'flow',
        fill: 'roots',
        weight: 4,
        /* Roots are the other surface fact. A root cellar stops being one by floor six. */
        depthBias: -0.34,
        environment: { roots: 3.4, water: 1.3 },
        description: 'Something above found its way down here and did not stop.'
    },
    {
        id: 'spore_run',
        name: 'Spore Run',
        kind: 'chamber',
        family: 'flow',
        fill: 'fungus',
        weight: 4,
        depthBias: 0.08,
        need: 'food',
        environment: { fungi: 3.2, water: 1.4 },
        description: 'It has spread along the wet line and blocked it.'
    },
    {
        id: 'river_cavern',
        name: 'River Cavern',
        kind: 'chamber',
        family: 'flow',
        sizeClass: 'large',
        weight: 4,
        depthBias: 0.1,
        need: 'water',
        environment: { water: 3.0 },
        description: 'Loud, cold, and wider than anything anybody cut.'
    },

    // ---- And one that borrows, which is the ordinary case -------------------
    /*
     * §11 names a fungal forest as a kind needing its own drawings and it does not.
     *
     * It is a cavern with growth in it: an existing silhouette plus one of the passes that
     * already runs. The growth is a fill, so the `hollow` family draws the hole and the fill
     * puts the fungus in it.
     *
     * The plan listed throne rooms here too, and checking found one already in the catalogue
     * borrowing the `chamber` family since increment one — which is the answer, and a reminder
     * that "still borrows" in the plan's prose meant *has no drawings of its own*, not *is
     * missing*. Most of the catalogue has no drawings of its own; that is the design.
     */
    {
        id: 'fungal_forest',
        name: 'Fungal Forest',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        fill: 'fungus',
        weight: 4,
        depthBias: 0.1,
        need: 'food',
        environment: { fungi: 3.4, water: 1.5, lava: 0.4 },
        description: 'Tall enough to walk between, and it goes back further than the light.'
    },
    // ---- The rest of §11, and none of it needed a new silhouette ---------
    /*
     * Increment four, and the increment that tests §11.1’s claim rather than extending it.
     *
     * The claim is that ~120 kinds come out of ~30 shapes and nine materials. Twenty-one
     * kinds are added here and **not one drawing**, because every one of them turned out to
     * be an existing silhouette plus one of the three rewrites. That is the claim holding,
     * and it is worth having checked rather than assumed — the honest alternative was an
     * eleventh family for the gatehouses, and it did not survive the test that the other ten
     * had to pass.
     */

    // Barriers: a flow with something built in the channel.
    /*
     * A gate is a line across a room with one way through it, which is a river cavern with
     * masonry where the water is. Drawing a `gatehouse` family would have produced the same
     * seven silhouettes the `flow` family already holds — so the fill says `wall` and the
     * material pass decides whether that is rough rock or dressed stone.
     */
    {
        id: 'gate',
        name: 'Gate',
        kind: 'hall',
        family: 'flow',
        fill: 'wall',
        weight: 6,
        depthBias: -0.05,
        need: 'defense',
        description: 'Everything that comes this way comes through here.'
    },
    {
        id: 'portcullis',
        name: 'Portcullis',
        kind: 'hall',
        family: 'flow',
        fill: 'wall',
        sizeClass: 'small',
        weight: 4,
        depthBias: -0.05,
        need: 'defense',
        description: 'Down, and nobody here remembers what raised it.'
    },
    {
        id: 'barricade',
        name: 'Barricade',
        kind: 'hall',
        family: 'flow',
        fill: 'wall',
        weight: 5,
        depthBias: 0.05,
        need: 'defense',
        description: 'Thrown up in a hurry out of whatever was to hand.'
    },
    {
        id: 'murder_hole',
        name: 'Murder Hole',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'small',
        weight: 3,
        depthBias: -0.05,
        need: 'defense',
        description: 'Narrow, overlooked, and the ceiling is open above it.'
    },

    // Living, and what is kept.
    {
        id: 'kennels',
        name: 'Kennels',
        kind: 'chamber',
        family: 'vault',
        weight: 4,
        depthBias: -0.12,
        need: 'animals',
        description: 'Chains at the right height, and the floor worn in circles.'
    },

    // Food, which is most of what a place this size has to solve.
    {
        id: 'cooking_pit',
        name: 'Cooking Pit',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'small',
        weight: 6,
        depthBias: -0.15,
        need: 'cooking',
        environment: { gas: 0.7 },
        description: 'A ring of stones, and the roof black above it.'
    },
    {
        id: 'granary_d',
        name: 'Granary',
        kind: 'chamber',
        family: 'works',
        weight: 4,
        depthBias: -0.18,
        need: 'storage',
        environment: { water: 0.5 },
        description: 'Dry, high off the floor, and better kept than anywhere anybody sleeps.'
    },
    {
        id: 'underground_garden',
        name: 'Underground Garden',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 3,
        depthBias: -0.1,
        need: 'farming',
        environment: { water: 2.0, roots: 2.4, fungi: 1.6 },
        description: 'Something is growing here, and somebody is making it.'
    },
    {
        id: 'hunting_chamber',
        name: 'Hunting Chamber',
        kind: 'chamber',
        family: 'chamber',
        weight: 4,
        depthBias: 0.05,
        need: 'food',
        description: 'Gear by the door, and a tally scratched beside it.'
    },
    {
        id: 'butchering_room',
        name: 'Butchering Room',
        kind: 'chamber',
        family: 'works',
        weight: 4,
        depthBias: 0,
        need: 'food',
        environment: { water: 1.4 },
        description: 'Hooks, a drain, and a smell that has got into the stone.'
    },

    // Storage, which is what a place keeps when it expects to be here a while.
    {
        id: 'warehouse_d',
        name: 'Warehouse',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'large',
        weight: 4,
        depthBias: -0.08,
        need: 'storage',
        description: 'Aisles, and most of them still full.'
    },
    {
        id: 'equipment_store',
        name: 'Equipment Store',
        kind: 'chamber',
        family: 'works',
        sizeClass: 'small',
        weight: 5,
        depthBias: -0.05,
        need: 'storage',
        description: 'Rope, picks, lamps, and a list nobody has kept up.'
    },

    // Crafting.
    {
        id: 'carpenter_d',
        name: 'Carpenter’s Shop',
        kind: 'chamber',
        family: 'works',
        weight: 4,
        depthBias: -0.2,
        need: 'crafting',
        environment: { roots: 1.5, lava: 0.6 },
        description: 'Shavings underfoot, and everything down here that is not stone came from here.'
    },

    // Spiritual.
    {
        id: 'chapel_d',
        name: 'Chapel',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'small',
        weight: 5,
        depthBias: -0.05,
        need: 'worship',
        description: 'Small, and somebody still sweeps it.'
    },

    // Natural, and what the rock did on its own.
    {
        id: 'fissure',
        name: 'Fissure',
        kind: 'hall',
        family: 'channel',
        weight: 6,
        depthBias: 0.15,
        description: 'The rock split, a long time before anybody was here to see it.'
    },
    {
        id: 'pit_chamber',
        name: 'Pit',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'small',
        weight: 5,
        depthBias: 0.18,
        description: 'It goes down further than a thrown stone reports.'
    },

    // Ancient: what was here before whoever is here now.
    {
        id: 'ruins_d',
        name: 'Ruins',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 5,
        depthBias: 0.2,
        description: 'Somebody built here, and then they did not.'
    },
    {
        id: 'sealed_door',
        name: 'Sealed Door',
        kind: 'hall',
        family: 'flow',
        fill: 'wall',
        sizeClass: 'small',
        weight: 3,
        depthBias: 0.22,
        description: 'Closed from the other side, which is the part worth thinking about.'
    },
    {
        id: 'lost_library',
        name: 'Lost Library',
        kind: 'chamber',
        family: 'study',
        sizeClass: 'large',
        weight: 3,
        depthBias: 0.25,
        need: 'research',
        environment: { water: 0.4, fungi: 0.5 },
        description: 'Everything anybody knew, and nobody has read a word of it since.'
    },
    {
        id: 'ancient_battlefield',
        name: 'Ancient Battlefield',
        kind: 'chamber',
        family: 'hollow',
        sizeClass: 'large',
        weight: 3,
        depthBias: 0.2,
        need: 'burial',
        description: 'They stopped where they fell and nobody came to move them.'
    },

    // Magical.
    {
        id: 'portal',
        name: 'Portal',
        kind: 'chamber',
        family: 'sanctum',
        weight: 3,
        depthBias: 0.3,
        need: 'magic',
        environment: { crystal: 2.2 },
        description: 'A frame with nothing in it, and the air in front of it is wrong.'
    },
    {
        id: 'enchanted_vault',
        name: 'Enchanted Vault',
        kind: 'chamber',
        family: 'vault',
        sizeClass: 'small',
        weight: 3,
        depthBias: 0.28,
        need: 'treasure',
        environment: { crystal: 2.0 },
        description: 'Sealed by somebody who expected to come back for it.'
    },
    {
        id: 'summoning_chamber',
        name: 'Summoning Chamber',
        kind: 'chamber',
        family: 'sanctum',
        sizeClass: 'large',
        weight: 3,
        depthBias: 0.3,
        need: 'ritual',
        environment: { crystal: 1.8, gas: 1.4 },
        description: 'A circle, and the marks outside it are where somebody stood and hoped.'
    },
    {
        id: 'ramp',
        name: 'Ramp',
        kind: 'hall',
        family: 'channel',
        weight: 6,
        depthBias: 0.05,
        need: 'transport',
        description: 'Cut at an angle, for something that could not manage steps.'
    },
    {
        id: 'bridge',
        name: 'Bridge',
        kind: 'hall',
        family: 'channel',
        weight: 4,
        depthBias: 0.15,
        need: 'transport',
        environment: { water: 1.5, gas: 1.3 },
        description: 'Over something you cannot see the bottom of.'
    },
    {
        id: 'defensive_tunnel',
        name: 'Defensive Tunnel',
        kind: 'hall',
        family: 'channel',
        weight: 5,
        depthBias: 0,
        need: 'defense',
        description: 'Narrow, angled, and awkward to fight down.'
    },
    {
        id: 'underground_road',
        name: 'Underground Road',
        kind: 'hall',
        family: 'channel',
        sizeClass: 'large',
        weight: 4,
        depthBias: 0.05,
        need: 'transport',
        description: 'Paved, wide, and going further than this dungeon does.'
    },
    {
        id: 'river_crossing',
        name: 'River Crossing',
        kind: 'hall',
        family: 'channel',
        weight: 3,
        depthBias: 0.1,
        need: 'transport',
        environment: { water: 2.2 },
        description: 'Stepping stones, and the water higher than it was.'
    },

    /*
     * ---- Transportation (§9.1, §11) ---------------------------------------
     *
     * The one family that earned its own drawings — see `Shafts.ts`. Six kinds over seven
     * sketches, and every one of them a way *down* rather than along, which is what the
     * floor graph has needed since it stopped being a stack.
     */
    {
        id: 'shaft',
        name: 'Shaft',
        kind: 'chamber',
        family: 'shaft',
        weight: 5,
        depthBias: 0.15,
        need: 'transport',
        description: 'It goes down further than the light does, and something dropped a stone once.'
    },
    {
        id: 'lift',
        name: 'Lift',
        kind: 'chamber',
        family: 'shaft',
        weight: 3,
        depthBias: 0.2,
        need: 'transport',
        description: 'A platform, a counterweight, and rope somebody should have replaced.'
    },
    {
        id: 'rope_descent',
        name: 'Rope Descent',
        kind: 'chamber',
        family: 'shaft',
        weight: 4,
        depthBias: 0.1,
        need: 'transport',
        description: 'Knotted, frayed, and the only way anybody has been using.'
    },
    {
        id: 'collapsed_stair',
        name: 'Collapsed Stairwell',
        kind: 'chamber',
        family: 'shaft',
        weight: 4,
        depthBias: 0.15,
        need: 'transport',
        description: 'The stair came down. What it opened is more useful than what it was.'
    },
    {
        id: 'chimney',
        name: 'Chimney',
        kind: 'chamber',
        family: 'shaft',
        weight: 4,
        depthBias: 0.05,
        need: 'transport',
        environment: { gas: 1.6, lava: 1.3 },
        description: 'Air moves through here, which is the first good news in a while.'
    },
    {
        id: 'ore_chute',
        name: 'Ore Chute',
        kind: 'chamber',
        family: 'shaft',
        weight: 3,
        depthBias: 0.2,
        need: 'transport',
        environment: { crystal: 1.8 },
        description: 'Smooth-sided, and steeper than anybody would choose to climb.'
    }
];

/**
 * The catalogue, assembled.
 *
 * The hundred and seven above are the founding set — written while the generator was
 * being built, which is why they live in the same file as the type that describes them.
 * Everything after is §11's themed kinds, grouped by the origins added for them:
 * towers and ruins, crypts and ice and the hot rock, wrecks and portals, and what is
 * hidden.
 *
 * Split rather than appended because a single array of two hundred entries is a file
 * nobody reads, and because the modules are the units that get worked on: the question
 * "what is in a wreck" is answered in one place.
 */
/**
 * The lair, in its own list because it is placed by its own pass.
 *
 * It has a weight like every part — the catalogue's rule that nothing is impossible at any
 * depth — but the slot loop never draws it: one lair on a floor is an event, two would be a
 * floor that is nothing but lair, and a slot is sized for a room an eighth of the size. Its
 * depth bias is what `lairChance` reads instead.
 */
export const LAIR_PART: DungeonPart = {
    id: 'lair',
    name: 'Lair',
    kind: 'lair',
    weight: 1,
    depthBias: 0.1,
    need: 'leadership',
    description: 'Something enormous lives here, and everything else on the floor knows it.'
};

export const DUNGEON_PARTS: DungeonPart[] = [
    ...FOUNDING_PARTS,
    ...TOWER_PARTS, ...RUIN_PARTS,
    ...CRYPT_PARTS, ...ICE_PARTS, ...DELVE_PARTS,
    ...WRECK_PARTS, ...PORTAL_PARTS,
    ...SECRET_PARTS, ...GROVE_PARTS,
    LAIR_PART
];

export const DUNGEON_PARTS_BY_ID = new Map(DUNGEON_PARTS.map(part => [part.id, part]));

/**
 * A part's weight at a given depth.
 *
 * Clamped at both ends: nothing is ever impossible and nothing ever dominates. The charter's
 * rule against gating applies downward as well as outward — a guardroom on the bottom floor is
 * worth finding precisely because it is out of place.
 */
export const weightAtDepth = (part: DungeonPart, depth: number): number => {
    const below = Math.max(0, depth - 1);
    return Math.max(1, part.weight * (1 + part.depthBias * below));
};

/**
 * A part’s weight where it actually is: this deep, in this rock, under these tenants.
 *
 * Three multipliers on the one number, and the order they are written in is the order they
 * were built in — depth was already there, the environment says what the place *is*, and the
 * resident says what somebody *wanted*. Step 3 will add a fourth for the territory, which is
 * why this is a function rather than an expression inlined at the one call site.
 *
 * Floored rather than allowed to reach zero. Nothing is impossible anywhere: an orc hold with
 * a library in it is a question the player gets to ask, and the charter’s rule against gating
 * means the generator must leave it on the table.
 */
export const weightFor = (part: DungeonPart, context: {
    depth: number;
    environment?: EnvironmentVector;
    resident?: Resident | null;
}): number => {
    const { depth, environment, resident } = context;

    return Math.max(0.25, weightAtDepth(part, depth)
        * (environment ? environmentFavour(environment, part.environment) : 1)
        * needFavour(resident ?? null, part.need));
};
