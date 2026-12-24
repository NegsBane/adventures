/**
 * Seeded, deterministic random number generation.
 *
 * Per ADR-005 (docs/Development-Plan.md), anything that generates world state — terrain,
 * locations, dungeons, encounters, loot tables, quests — MUST draw from a seeded stream
 * rather than Math.random(), so a seed reproduces a world exactly.
 *
 * Combat rolls are deliberately NOT seeded: `rollD100` in SkillCheckSystem stays on
 * Math.random() so that fights are not replayable.
 *
 * ## Hierarchical derivation
 *
 * Subsystems must not share one global stream. If they did, generating one more room in a
 * dungeon would shift every subsequent quest. Instead each subsystem derives a labelled
 * child stream:
 *
 *     const world = createRng(worldSeed);
 *     const dungeon = world.derive('location:dungeon_04');
 *     const loot = dungeon.derive('room:12:loot');
 *
 * `derive` is a pure function of the stream's ORIGINAL seed and the label — never of how
 * far the parent has been advanced. So the order and number of parent calls cannot affect
 * any child, which is the entire point.
 */

/** Murmur3 finalizer — cheap, strong avalanche. */
const mix32 = (value: number): number => {
    let h = value >>> 0;
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
};

/** FNV-1a (32-bit) over a string, finished with a strong mix. */
const hashString = (input: string): number => {
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return mix32(h);
};

/** Normalise any user-supplied seed (a typed phrase, or a number) to a uint32. */
export const hashSeed = (seed: string | number): number => {
    if (typeof seed === 'number') {
        return Number.isFinite(seed) ? mix32(Math.trunc(seed)) : mix32(0);
    }
    return hashString(seed);
};

/**
 * Derive a child seed from a parent seed and a label.
 * Deterministic, and independent of any stream's position.
 */
export const deriveSeed = (parentSeed: number, label: string): number => {
    const labelHash = hashString(label);
    return mix32(Math.imul(labelHash ^ (parentSeed >>> 0), 0x01000193));
};

export interface Rng {
    /** The uint32 seed this stream was created from. Stable; not affected by use. */
    readonly seed: number;
    /** Current internal position. Capture with `getState`, restore via `createRng(seed, state)`. */
    getState(): number;
    /** Next float in [0, 1). */
    next(): number;
    /** Integer in [min, max], inclusive both ends. */
    int(min: number, max: number): number;
    /** Float in [min, max). */
    float(min: number, max: number): number;
    /** True with the given probability (default 0.5). */
    bool(probability?: number): boolean;
    /** Uniform choice. Throws on an empty list rather than returning undefined. */
    pick<T>(items: readonly T[]): T;
    /** Weighted choice. Entries with weight <= 0 are ignored. */
    pickWeighted<T>(entries: ReadonlyArray<{ value: T; weight: number }>): T;
    /** Fisher-Yates. Returns a new array; does not mutate the input. */
    shuffle<T>(items: readonly T[]): T[];
    /** `count` distinct items, without replacement. Throws if count exceeds the pool. */
    sample<T>(items: readonly T[], count: number): T[];
    /** An independent labelled child stream. Pure w.r.t. this stream's seed. */
    derive(label: string): Rng;
}

/**
 * Create a seeded stream.
 *
 * @param seed  A phrase or number. Phrases are hashed, so "oakhaven" is a valid world seed.
 * @param state Optional saved position from `getState()`, to resume a stream mid-run.
 */
export const createRng = (seed: string | number, state?: number): Rng => {
    const rootSeed = hashSeed(seed);
    // mulberry32 — small, fast, and statistically sound for game use.
    let position = state === undefined ? rootSeed : state >>> 0;

    const next = (): number => {
        position = (position + 0x6d2b79f5) >>> 0;
        let t = position;
        t = Math.imul(t ^ (t >>> 15), 1 | t);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const int = (min: number, max: number): number => {
        if (max < min) [min, max] = [max, min];
        const lo = Math.ceil(min);
        const hi = Math.floor(max);
        return lo + Math.floor(next() * (hi - lo + 1));
    };

    const pick = <T>(items: readonly T[]): T => {
        if (items.length === 0) {
            throw new Error('Rng.pick: cannot pick from an empty list');
        }
        return items[int(0, items.length - 1)];
    };

    const pickWeighted = <T>(entries: ReadonlyArray<{ value: T; weight: number }>): T => {
        const usable = entries.filter(entry => entry.weight > 0);
        if (usable.length === 0) {
            throw new Error('Rng.pickWeighted: no entries with a positive weight');
        }
        const total = usable.reduce((sum, entry) => sum + entry.weight, 0);
        let roll = next() * total;
        for (const entry of usable) {
            roll -= entry.weight;
            if (roll < 0) return entry.value;
        }
        // Only reachable through floating point drift on the final entry.
        return usable[usable.length - 1].value;
    };

    const shuffle = <T>(items: readonly T[]): T[] => {
        const result = [...items];
        for (let i = result.length - 1; i > 0; i--) {
            const j = int(0, i);
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    };

    const sample = <T>(items: readonly T[], count: number): T[] => {
        if (count < 0) throw new Error('Rng.sample: count must not be negative');
        if (count > items.length) {
            throw new Error(`Rng.sample: cannot take ${count} from ${items.length} item(s)`);
        }
        return shuffle(items).slice(0, count);
    };

    return {
        seed: rootSeed,
        getState: () => position,
        next,
        int,
        float: (min: number, max: number) => min + next() * (max - min),
        bool: (probability = 0.5) => next() < probability,
        pick,
        pickWeighted,
        shuffle,
        sample,
        // Derived from rootSeed, NOT from `position` — see the module comment.
        derive: (label: string) => createRng(deriveSeed(rootSeed, label))
    };
};
