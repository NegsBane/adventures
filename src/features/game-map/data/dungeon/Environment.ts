/**
 * What the rock itself is doing.
 *
 * Step 1 of `docs/Dungeon-Generation-Plan.md`, and the dungeon's answer to the town's
 * `SettlementTraits`. §9 of the framework: seven pressures — water, lava, fungi, crystal,
 * roots, cold, gas — that decide what a place *has to deal with*, and so what gets cut into it.
 *
 * ## Why this is the same shape as a town's traits
 *
 * Because it is the same idea, and the sibling plans say so: whichever side builds a shared
 * mechanism first, the other reuses it. A bias is written as **the multiplier at 5** and reads
 * linearly through 1 at the average, so `lava: 2.2` on a forge means "two and a bit times as
 * likely where the rock is hot" and, from the same number read backwards, "less likely where it
 * is not". A scheme that could only reward would have every dungeon drifting to the same mean.
 *
 * ## Where the numbers come from
 *
 * Biome and depth, plus a seeded wobble for what neither can know.
 *
 * - **Biome** is what is above: a swamp drains into what is under it, a mountain is where the
 *   crystal and the heat are, a forest pushes roots down as far as they will go.
 * - **Depth** is the strongest single dial and it does not pull one way. Lava, crystal and gas
 *   rise with it; roots and cold fall away, because both belong to the surface. That is what
 *   makes floor eight feel unlike floor one for a reason rather than by decoration.
 * - **The wobble** is what stops two dungeons in the same forest being the same dungeon. It is
 *   seeded, so a place is always itself (ADR-005).
 *
 * Origin joins this in Step 4 — a flooded mine and a natural fissure should not have the same
 * water pressure — and the signature already takes it as an optional argument so that landing
 * is a value rather than a rewrite.
 */

import { Biome } from '../../../world/types/Biome';
import { CellType } from '../../../room-editor/types/Room';
import { FILL_SOURCE } from '../elements/Fills';
import { createRng, deriveSeed } from '../../../../shared/utils/Rng';

export const DUNGEON_ENVIRONMENTS = [
    'water', 'lava', 'fungi', 'crystal', 'roots', 'cold', 'gas'
] as const;

export type DungeonEnvironment = (typeof DUNGEON_ENVIRONMENTS)[number];

/** Every pressure, 0–5. 2 is unremarkable. */
export type EnvironmentVector = Record<DungeonEnvironment, number>;

/** How a part's chances move with a pressure. The value is the multiplier at 5. */
export type EnvironmentBias = Partial<Record<DungeonEnvironment, number>>;

export const AVERAGE_ENVIRONMENT = 2;
export const MAX_ENVIRONMENT = 5;

const flat = (value: number): EnvironmentVector =>
    Object.fromEntries(DUNGEON_ENVIRONMENTS.map(key => [key, value])) as EnvironmentVector;

/**
 * What the ground above leans towards.
 *
 * Offsets from the average, not absolutes, so a biome nudges the vector rather than dictating
 * it — two mountain dungeons still differ, they simply both have more crystal than a meadow.
 */
const BIOME_LEAN: Partial<Record<Biome, EnvironmentBias>> = {
    [Biome.Ocean]: { water: 3, cold: 1, gas: 1 },
    [Biome.Coast]: { water: 2, fungi: 1 },
    [Biome.Swamp]: { water: 2, fungi: 2, gas: 2, roots: 1 },
    [Biome.Forest]: { roots: 2, fungi: 2 },
    [Biome.Hills]: { crystal: 1, roots: 1 },
    [Biome.Mountains]: { crystal: 2, lava: 2, cold: 1 },
    [Biome.Tundra]: { cold: 3, water: -1 },
    [Biome.Desert]: { lava: 1, gas: 1, water: -2, roots: -1 },
    [Biome.Grassland]: { roots: 1 }
};

/**
 * How each pressure moves per floor descended.
 *
 * The two negatives are the interesting ones. Roots and cold are *surface* facts — a tree can
 * only reach so far and the deep rock is warm — so a dungeon that starts as a root cellar stops
 * being one by floor six. Without them descending would only ever add, and the bottom of every
 * dungeon would have everything.
 */
const DEPTH_LEAN: Record<DungeonEnvironment, number> = {
    water: 0.05,
    lava: 0.22,
    fungi: 0.06,
    crystal: 0.16,
    roots: -0.30,
    cold: -0.14,
    gas: 0.14
};

export interface EnvironmentSource {
    /** The dungeon's own seed. Everything here derives from it (ADR-005). */
    seed: number;
    /** The land above. Absent for a dungeon saved before this existed. */
    biome?: Biome;
    /** 1 is the entrance floor. */
    depth?: number;
    /**
     * What the place was cut for, once origins exist (Step 4).
     *
     * Taken now and ignored now, so the call sites do not move when it starts to matter.
     */
    origin?: string;
}

const clamp = (value: number): number =>
    Math.max(0, Math.min(MAX_ENVIRONMENT, value));

/**
 * The environment of one dungeon at one depth.
 *
 * Pure in its inputs, so a floor rebuilds identically on every visit and after every reload.
 */
export const deriveEnvironment = (source: EnvironmentSource): EnvironmentVector => {
    const { seed, biome, depth = 1 } = source;
    const below = Math.max(0, depth - 1);
    const lean = (biome !== undefined ? BIOME_LEAN[biome] : undefined) ?? {};

    const vector = flat(AVERAGE_ENVIRONMENT);

    DUNGEON_ENVIRONMENTS.forEach(key => {
        /*
         * One stream per pressure, not one stream read seven times.
         *
         * Sharing would make the pressures correlated in a way nobody chose: adding an eighth
         * would shift the seven before it, and every dungeon in the world would change.
         */
        const wobble = createRng(deriveSeed(seed, `environment:${key}`)).float(-1.2, 1.2);

        vector[key] = clamp(Math.round(
            AVERAGE_ENVIRONMENT + (lean[key] ?? 0) + DEPTH_LEAN[key] * below + wobble
        ));
    });

    return vector;
};

/**
 * How much likelier a part is, given what the rock is doing.
 *
 * Never zero. A forge on a floor with no heat in it is a surprise and not a bug — the charter's
 * rule against gating holds downward as much as outward.
 */
export const environmentFavour = (
    environment: EnvironmentVector,
    bias?: EnvironmentBias
): number => {
    if (!bias) return 1;

    const multiplier = (Object.keys(bias) as DungeonEnvironment[]).reduce((total, key) => {
        const strength = bias[key];
        if (strength === undefined) return total;
        const at = environment[key] ?? AVERAGE_ENVIRONMENT;
        return total * (1 + ((at - AVERAGE_ENVIRONMENT) * (strength - 1)) / 3);
    }, 1);

    return Math.max(0.15, multiplier);
};

/** What the place leads with, strongest first. For descriptions, and for reading a test. */
export const dominantEnvironments = (
    environment: EnvironmentVector,
    howMany = 2
): DungeonEnvironment[] =>
    [...DUNGEON_ENVIRONMENTS]
        .filter(key => environment[key] > AVERAGE_ENVIRONMENT)
        .sort((a, b) => environment[b] - environment[a])
        .slice(0, howMany);

/** One clause for the floor description, or nothing when the rock is unremarkable. */
const ENVIRONMENT_PROSE: Record<DungeonEnvironment, string> = {
    water: 'water runs somewhere below',
    lava: 'the rock is warm to the touch',
    fungi: 'everything smells of spores',
    crystal: 'seams of crystal catch what light there is',
    roots: 'roots have come down through the ceiling',
    cold: 'the cold gets into everything',
    gas: 'the air is thick and does not move'
};

export const describeEnvironment = (environment: EnvironmentVector): string =>
    dominantEnvironments(environment)
        .map(key => ENVIRONMENT_PROSE[key])
        .join(', and ');

/**
 * What this floor has in its channels.
 *
 * The half of the fill pass that knows what a dungeon is — `elements/Fills.ts` holds the
 * other half, which knows only that some cell types are interchangeable. A drawing says `~`
 * and means "something nobody can cross"; this decides what that turned out to be.
 *
 * ## Water unless the rock insists
 *
 * A pressure has to reach `FILL_THRESHOLD` to displace it, and that bar is the whole design
 * rather than a tuning knob. Taking the highest pressure would put lava in the channels of
 * any floor that happened to be a shade warmer than the next, and the feature would read as
 * noise — every floor different, none of them *about* anything.
 *
 * At four and above the pressure is already the floor’s defining fact: it is what picked the
 * rooms, through `environmentFavour`. So the fill agrees with the rooms rather than arguing
 * with them, and a lava tube turns up on the floor that also chose the forge.
 *
 * The **strongest** qualifying pressure wins rather than the first one listed, and the order
 * below is only the tie-break. Taking the first was the first draft and it made deep floors
 * monotonous: lava rises fastest with depth (`DEPTH_LEAN`), so once it saturates it wins every
 * floor below about ten — including floors where crystal and fungus were just as strong and
 * rather more interesting. A tie still has to break the same way every time (ADR-005), and at
 * equal pressure molten rock is the better answer than damp roots.
 */
export const FILL_THRESHOLD = 4;

const FILL_ORDER: Array<[DungeonEnvironment, CellType]> = [
    ['lava', 'lava'],
    ['crystal', 'crystal'],
    ['cold', 'ice'],
    ['fungi', 'fungus'],
    ['roots', 'roots'],
    ['water', 'water']
];

export const fillFor = (environment: EnvironmentVector): CellType => {
    const winner = FILL_ORDER
        .filter(([pressure]) => environment[pressure] >= FILL_THRESHOLD)
        .sort((a, b) => environment[b[0]] - environment[a[0]])[0];

    return winner ? winner[1] : FILL_SOURCE;
};
