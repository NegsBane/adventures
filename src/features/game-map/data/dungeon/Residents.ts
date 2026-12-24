/**
 * Who lives here, and what that means they had to dig.
 *
 * Step 1 of `docs/Dungeon-Generation-Plan.md`. §5.2 of the framework calls the need table the
 * most useful thing in it, and the reason is that it answers the question a dungeon usually
 * cannot: **why is this room here?** A guardroom exists because something wants warning. A
 * larder exists because something eats. A crypt exists because something buries its dead — and
 * a resident that does none of those three has none of those rooms, which is what makes a
 * goblin warren read differently from a barrow.
 *
 * ## Why this is simpler than the town's pressure model
 *
 * A settlement's wants are a function of thirteen traits and a population, and the model has to
 * work out what it can afford. A resident's needs are **a fixed list it brought with it**. Orcs
 * need a place to sleep and a place to fight out of wherever they are; they do not develop the
 * need for a library at scale. So this is a table rather than an equation, and it is the one
 * place in the dungeon generator where a designer states an intent directly.
 *
 * ## What a resident declares, and what each part of it is for
 *
 * - **`needs`** — the multiplier for a part that satisfies it, at full strength. Read exactly
 *   like an environment bias: above 1 wants, below 1 avoids, absent is indifferent.
 * - **`construction`** — §10's material level, 0 natural through 8 wrong. Unused until Step 2
 *   applies materials, declared now because it belongs to the resident rather than the floor.
 * - **`architecture`** — how the place is laid out. Unused until territories (Step 3).
 * - **`races`** — what the party actually meets. **Deliberately not wired up in this step**: the
 *   plan's own verification says Step 1 biases *rooms*, not monsters, and moving spawn selection
 *   is Step 3's job precisely because that is where the threat ceiling is most likely to break.
 *   Declared here so the roster is written down once, and checked against `MonsterRaces.ts`.
 *
 * The ids in `races` must exist in `character-builder/data/MonsterRaces.ts`. That is two files
 * that have to agree, which is the drift recorded under Findings in `Bugs.md` — worth knowing
 * before a third joins them.
 */

import { CellType, CELL_TYPES } from '../../../room-editor/types/Room';
import { EnvironmentBias, EnvironmentVector, environmentFavour } from './Environment';
import { Rng } from '../../../../shared/utils/Rng';

/** §5.2's table, as a vocabulary. Every part worth building satisfies one of these. */
export const DUNGEON_NEEDS = [
    'shelter', 'sleep', 'food', 'water', 'cooking', 'waste',
    'defense', 'warning', 'storage', 'crafting', 'worship', 'leadership',
    'treasure', 'animals', 'mining', 'farming', 'trade', 'healing',
    'magic', 'research', 'burial', 'ritual', 'reproduction', 'transport', 'prisoners'
] as const;

export type DungeonNeed = (typeof DUNGEON_NEEDS)[number];

/** How a resident's wants move a part's chances. The value is the multiplier when it applies. */
export type NeedMap = Partial<Record<DungeonNeed, number>>;

/** How a resident arranges what it holds. Used from Step 3; declared here. */
export type Architecture = 'warren' | 'barracks' | 'hall' | 'natural' | 'ruin' | 'nest';

export interface Resident {
    id: string;
    /** What the place is called while they hold it. */
    name: string;
    needs: NeedMap;
    /** §10's material level, 0 natural through 8 wrong. Applied from Step 2. */
    construction: number;
    architecture: Architecture;
    /** Where this resident is at home. Read as an environment bias. */
    environment?: EnvironmentBias;
    /** How far down they are usually found. Below this they are rare, not absent. */
    fromDepth?: number;
    /**
     * What this resident does to the fittings of a room it takes over (§11.1, Step 7).
     *
     * A rewrite of cell types, exactly like a construction level — and for exactly the
     * same safety reason. **Every pair must have the same walkability**, checked by
     * `furnishingIsSafe()`, because this runs after connectivity is settled and a rewrite
     * that made a cell impassable would sever a corridor behind the back of the pass that
     * certified it.
     *
     * It is what makes one drawing read three ways. A barracks is a barracks, but under
     * the undead its bunks are graves, under the delvers its tables are machinery, and
     * under the fungal grove its shelves are something growing on the wall. The shape
     * family gives a room its silhouette; the material gives it its stone; this gives it
     * its tenants.
     *
     * Absent means the room is left as drawn, which is right for anything that lives the
     * way the last occupant did.
     */
    furnishing?: Partial<Record<CellType, CellType>>;
    /** Monster race ids. Not used for spawning until Step 3 — see the header. */
    races: string[];
    description: string;
}

/**
 * The residents, weakest claim to deepest.
 *
 * Eleven, which is enough for a floor to have a character and few enough that each one is
 * distinct in the need table rather than in its description. The test of whether a resident
 * earns a place is whether it changes what gets *built* — `nobody` and `beasts` both build
 * almost nothing, and they differ in what they leave lying around, so they are one entry short
 * of being the same entry and are kept apart deliberately.
 */
export const DUNGEON_RESIDENTS: Resident[] = [
    {
        id: 'nobody',
        name: 'Empty',
        needs: { shelter: 1.4, transport: 1.3, burial: 0.6, crafting: 0.4, leadership: 0.3 },
        construction: 1,
        architecture: 'natural',
        furnishing: { bed: 'rock', table: 'rock', counter: 'rock' },
        races: ['rat_swarm', 'bat_swarm', 'insect_swarm', 'giant_rat', 'grave_moss', 'rat_king', 'giant_leech', 'viper_nest'],
        description: 'Nobody holds this place. Whatever is here wandered in.'
    },
    {
        id: 'beasts',
        name: 'A lair',
        needs: {
            shelter: 2.2, reproduction: 1.8, food: 1.4, animals: 1.4,
            crafting: 0.2, research: 0.1, trade: 0.1, leadership: 0.3
        },
        construction: 0,
        architecture: 'nest',
        environment: { roots: 1.4, fungi: 1.3 },
        furnishing: { bed: 'rock', table: 'rock', shelf: 'rock', counter: 'rock', machine: 'grave' },
        races: ['dire_wolf', 'cave_bear', 'giant_spider', 'boar', 'giant_toad', 'palehorn',
            'furrowmaw', 'doldrum_lynx', 'stitchwing', 'gulon', 'leucrotta', 'scolopendra', 'catoblepas', 'nemean_lion',
            'giant_scorpion', 'giant_stag_beetle', 'giant_porcupine', 'sabre_tooth', 'giant_vampire_bat', 'chupacabra'],
        description: 'Something denned here and has not been argued with.'
    },
    {
        id: 'kobolds',
        name: 'A kobold warren',
        needs: {
            defense: 2.0, mining: 1.9, shelter: 1.6, warning: 1.6, transport: 1.5,
            storage: 1.2, leadership: 1.2, research: 0.3, healing: 0.4
        },
        construction: 2,
        architecture: 'warren',
        environment: { crystal: 1.4 },
        furnishing: { table: 'crate', bed: 'rock', counter: 'shelf', statue: 'sign' },
        races: ['kobold', 'kobold_shaman', 'giant_rat', 'knocker'],
        description: 'Narrow, and everything in it is a little too small.'
    },
    {
        id: 'goblins',
        name: 'A goblin warren',
        needs: {
            shelter: 1.9, cooking: 1.9, sleep: 1.7, waste: 1.6, storage: 1.4,
            defense: 1.4, leadership: 1.2, prisoners: 1.2, research: 0.2, healing: 0.3
        },
        construction: 2,
        architecture: 'warren',
        furnishing: { table: 'crate', shelf: 'crate', counter: 'crate', statue: 'sign' },
        races: ['goblin', 'goblin_sapper', 'hobgoblin', 'cynocephalus', 'redcap'],
        description: 'Smoke, noise, and more of them than you first counted.'
    },
    {
        id: 'bandits',
        name: 'A hideout',
        needs: {
            treasure: 2.2, storage: 2.0, sleep: 1.7, cooking: 1.5, warning: 1.5,
            prisoners: 1.4, trade: 1.3, burial: 0.5, ritual: 0.3, mining: 0.3
        },
        construction: 3,
        architecture: 'barracks',
        fromDepth: 1,
        furnishing: { shelf: 'crate', machine: 'barrel', altar: 'table', grave: 'crate' },
        races: ['bandit_captain', 'orc_archer', 'hobgoblin', 'mudfolk', 'berserker'],
        description: 'Somebody has been living well down here on somebody else\'s money.'
    },
    {
        id: 'orcs',
        name: 'An orc hold',
        needs: {
            defense: 2.1, sleep: 1.9, crafting: 1.7, cooking: 1.5, leadership: 1.5,
            prisoners: 1.4, animals: 1.3, research: 0.2, healing: 0.4, farming: 0.4
        },
        construction: 3,
        architecture: 'barracks',
        environment: { lava: 1.4 },
        fromDepth: 2,
        furnishing: { shelf: 'barrel', counter: 'table', statue: 'sign', grave: 'rock' },
        races: ['orc', 'orc_archer', 'hobgoblin', 'ogre', 'cynocephalus'],
        description: 'Held, openly, by people who expect to be attacked.'
    },
    {
        id: 'fungal',
        name: 'A myconid grove',
        needs: {
            farming: 2.4, water: 1.8, reproduction: 1.8, shelter: 1.4,
            crafting: 0.3, defense: 0.5, treasure: 0.2, cooking: 0.2
        },
        construction: 0,
        architecture: 'natural',
        environment: { fungi: 2.6, water: 1.5, roots: 1.3 },
        fromDepth: 2,
        furnishing: { bed: 'hedge', table: 'hedge', shelf: 'hedge', crate: 'hedge', barrel: 'hedge' },
        races: ['grave_moss', 'insect_swarm', 'cobwright', 'giant_toad', 'stitchwing', 'mandrake', 'giant_leech', 'lou_carcolh', 'myrmex'],
        description: 'The walls are soft, and they are breathing.'
    },
    {
        id: 'cult',
        name: 'A cult sanctum',
        needs: {
            ritual: 2.6, worship: 2.4, magic: 2.0, burial: 1.6, prisoners: 1.5,
            research: 1.4, leadership: 1.3, trade: 0.3, farming: 0.2
        },
        construction: 5,
        architecture: 'hall',
        environment: { crystal: 1.4, gas: 1.3 },
        fromDepth: 3,
        furnishing: { table: 'altar', bed: 'bench', shelf: 'statue', counter: 'altar' },
        races: ['imp', 'demon_brute', 'succubus', 'hell_hound', 'shadow', 'archdemon', 'chort', 'empusa', 'cerberus',
            'rakshasa', 'kishi', 'jersey_devil', 'ammit'],
        description: 'Somebody is still doing something down here, on a schedule.'
    },
    {
        id: 'delvers',
        name: 'An old delving',
        needs: {
            mining: 2.5, crafting: 2.0, storage: 1.8, transport: 1.7, water: 1.4,
            defense: 1.3, farming: 0.3, reproduction: 0.3
        },
        construction: 6,
        architecture: 'hall',
        environment: { crystal: 1.8, lava: 1.3 },
        fromDepth: 3,
        furnishing: { table: 'machine', bed: 'bench', barrel: 'crate', hearth: 'machine' },
        races: ['golem', 'hollow_armor', 'stitched_man', 'gargoyle', 'earth_elemental', 'homunculus', 'spartoi',
            'khalkotauros', 'talos', 'lamassu', 'bulgasari'],
        description: 'Cut square, by people who knew exactly what they were doing.'
    },
    {
        id: 'undead',
        name: 'A restless barrow',
        needs: {
            burial: 2.8, ritual: 1.8, worship: 1.6, treasure: 1.5, magic: 1.4,
            cooking: 0.1, food: 0.1, farming: 0.1, waste: 0.1, reproduction: 0.1, healing: 0.2
        },
        construction: 4,
        architecture: 'ruin',
        environment: { cold: 1.6, gas: 1.3 },
        fromDepth: 2,
        furnishing: { bed: 'grave', table: 'altar', shelf: 'grave', counter: 'altar', barrel: 'grave' },
        races: ['zombie', 'skeleton_warrior', 'skeleton_archer', 'skeleton_captain', 'ghoul',
            'wight', 'wraith', 'mummy', 'crawling_hand', 'shadow', 'oathbound_knight', 'draugr', 'nachzehrer', 'fext',
            'bloody_bones', 'ankou', 'dullahan', 'jiangshi', 'nukekubi'],
        description: 'The dead were put here on purpose, and did not stay put.'
    },
    {
        id: 'aberrant',
        name: 'Something older',
        needs: {
            magic: 2.4, research: 2.2, prisoners: 1.8, ritual: 1.6, water: 1.4,
            cooking: 0.2, trade: 0.1, animals: 0.5, leadership: 0.6
        },
        construction: 7,
        architecture: 'natural',
        environment: { water: 1.5, gas: 1.5, crystal: 1.4 },
        fromDepth: 5,
        furnishing: { bed: 'statue', table: 'statue', hearth: 'statue', shelf: 'statue' },
        races: ['midnight_preacher', 'bellwraith', 'benthic_bloom', 'basilisk', 'shadow', 'drekavac', 'gorgon', 'lamia', 'tsuchigumo', 'mothman', 'olgoi_khorkhoi'],
        description: 'The angles are wrong and they were meant to be.'
    }
];

export const RESIDENTS_BY_ID = new Map(DUNGEON_RESIDENTS.map(one => [one.id, one]));

/**
 * How much a resident wants a part that satisfies a given need.
 *
 * Indifferent by default rather than hostile: a resident that has not said anything about
 * storage still gets store rooms at the rate the depth table gives them. Only an explicit
 * number moves it, which keeps a resident's declaration short and readable.
 */
export const needFavour = (resident: Resident | null, need?: DungeonNeed): number => {
    if (!resident || need === undefined) return 1;
    return resident.needs[need] ?? 1;
};

/**
 * Who holds this floor.
 *
 * Weighted rather than picked: depth says who is *plausible* and the environment says who is at
 * home, and the draw keeps everything on the table. A myconid grove above a fungal seam is
 * likely; one in dry rock is a surprise, which is the same rule every other table here follows.
 *
 * `fromDepth` is a soft floor. Something found far above where it belongs is one of the better
 * things that can happen in a dungeon, so it costs a fifth of the weight rather than all of it.
 */
export const pickResident = (
    rng: Rng,
    environment: EnvironmentVector,
    depth = 1
): Resident => rng.pickWeighted(DUNGEON_RESIDENTS.map(resident => {
    const early = Math.max(0, (resident.fromDepth ?? 1) - depth);

    return {
        value: resident,
        weight: Math.max(
            0.05,
            environmentFavour(environment, resident.environment) * Math.pow(0.2, early)
        )
    };
}));

/**
 * Every refurnishing preserves walkability.
 *
 * The same claim `materialsAreSafe()` makes about construction levels, and it rests on the
 * same fact: this pass runs after the spanning tree, the dug corridors and the seal, so a
 * rewrite that changed what can be walked on would sever a route behind their backs —
 * silently, and the seal pass would then wall off half a floor.
 *
 * Returns the offenders rather than a boolean, so a failure names the pair.
 */
export const furnishingIsSafe = (): string[] => {
    const broken: string[] = [];

    DUNGEON_RESIDENTS.forEach(resident => {
        Object.entries(resident.furnishing ?? {}).forEach(([from, to]) => {
            const before = CELL_TYPES[from as CellType];
            const after = CELL_TYPES[to as CellType];

            if (before.walkable !== after.walkable) {
                broken.push(`${resident.id}: ${from} (${before.walkable})`
                    + ` → ${to} (${after.walkable})`);
            }
        });
    });

    return broken;
};

/** One cell, as this resident would have it. Anything unlisted is left as drawn. */
export const furnishedBy = (resident: Resident | null, type: CellType): CellType =>
    resident?.furnishing?.[type] ?? type;
