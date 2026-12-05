/**
 * Infinite, position-addressed noise.
 *
 * ## Why not the previous field-based approach
 *
 * The first terrain generator built a fixed grid of random values and sampled it over
 * normalised [0,1] coordinates. That is inherently finite — it cannot answer "what is at
 * tile (10_000, -4_200)?" without allocating everything in between.
 *
 * These functions are pure functions of absolute world coordinates: `noise(x, y, seed)`
 * is defined everywhere, costs the same to evaluate anywhere, and allocates nothing. That
 * is what lets chunks generate independently and still line up seamlessly — two adjacent
 * chunks sample the *same* function either side of their shared border, so there is no
 * seam to hide.
 */

/** Murmur3 finalizer — same mixer used by the seeded PRNG. */
const mix32 = (value: number): number => {
    let h = value >>> 0;
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
};

/**
 * Hash a lattice point to a value in [0, 1).
 * Handles negative coordinates, since the world extends in every direction.
 */
export const hashLattice = (x: number, y: number, seed: number): number => {
    const h = mix32(
        (seed >>> 0) ^
        Math.imul(x | 0, 0x27d4eb2d) ^
        Math.imul(y | 0, 0x165667b1)
    );
    return h / 4294967296;
};

/** Smoothstep, to remove the grid seams linear interpolation leaves. */
const smooth = (t: number): number => t * t * (3 - 2 * t);

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Value noise at an arbitrary real coordinate.
 * Continuous everywhere, so chunk borders are invisible.
 */
export const valueNoise2D = (x: number, y: number, seed: number): number => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const tx = smooth(x - x0);
    const ty = smooth(y - y0);

    const top = lerp(hashLattice(x0, y0, seed), hashLattice(x0 + 1, y0, seed), tx);
    const bottom = lerp(hashLattice(x0, y0 + 1, seed), hashLattice(x0 + 1, y0 + 1, seed), tx);
    return lerp(top, bottom, ty);
};

export interface FractalOptions {
    /** Number of octaves. More detail, linearly more cost. */
    octaves?: number;
    /** Lattice spacing of the first octave, in world tiles. Larger = broader features. */
    scale?: number;
    /** Frequency multiplier between octaves. */
    lacunarity?: number;
    /** Amplitude multiplier between octaves. */
    gain?: number;
}

/**
 * Fractal (fBm) value noise — broad shapes from the low octaves, detail from the high ones.
 * Returns [0, 1).
 */
export const fractalNoise2D = (
    x: number,
    y: number,
    seed: number,
    options: FractalOptions = {}
): number => {
    const { octaves = 4, scale = 64, lacunarity = 2, gain = 0.5 } = options;

    let frequency = 1 / scale;
    let amplitude = 1;
    let total = 0;
    let normaliser = 0;

    for (let octave = 0; octave < octaves; octave++) {
        // Each octave gets its own seed so octaves are independent rather than correlated.
        total += valueNoise2D(x * frequency, y * frequency, mix32(seed + octave * 0x9e3779b9)) * amplitude;
        normaliser += amplitude;
        frequency *= lacunarity;
        amplitude *= gain;
    }

    return total / normaliser;
};

/**
 * Ridged noise, for mountain spines.
 * Folds the noise around its midpoint so ridges form sharp lines rather than blobs.
 */
export const ridgedNoise2D = (
    x: number,
    y: number,
    seed: number,
    options: FractalOptions = {}
): number => {
    const base = fractalNoise2D(x, y, seed, options);
    return 1 - Math.abs(base * 2 - 1);
};
