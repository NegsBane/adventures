import { createRng, deriveSeed, hashSeed } from '../Rng';

describe('Rng', () => {
    describe('determinism', () => {
        it('reproduces an identical sequence from the same seed', () => {
            const a = createRng('oakhaven');
            const b = createRng('oakhaven');
            const seqA = Array.from({ length: 50 }, () => a.next());
            const seqB = Array.from({ length: 50 }, () => b.next());
            expect(seqA).toEqual(seqB);
        });

        it('produces different sequences for different seeds', () => {
            const a = Array.from({ length: 20 }, (_, i) => createRng('seed-a').next() + i * 0);
            const b = Array.from({ length: 20 }, (_, i) => createRng('seed-b').next() + i * 0);
            expect(a[0]).not.toEqual(b[0]);
        });

        it('accepts numeric seeds', () => {
            expect(createRng(12345).next()).toEqual(createRng(12345).next());
            expect(createRng(12345).next()).not.toEqual(createRng(54321).next());
        });

        it('hashes similar phrases to well-separated seeds', () => {
            // Weak hashes map "seed1"/"seed2" to adjacent values, which correlates streams.
            const seeds = ['seed1', 'seed2', 'seed3', 'seed4'].map(hashSeed);
            expect(new Set(seeds).size).toBe(4);
            const firstDraws = seeds.map(s => createRng(s).next());
            expect(new Set(firstDraws).size).toBe(4);
        });

        it('survives a save/restore round trip mid-stream', () => {
            const original = createRng('run-42');
            original.next();
            original.next();
            const state = original.getState();
            const expected = [original.next(), original.next(), original.next()];

            const resumed = createRng('run-42', state);
            expect([resumed.next(), resumed.next(), resumed.next()]).toEqual(expected);
        });
    });

    describe('derive', () => {
        it('is deterministic for the same parent seed and label', () => {
            const first = createRng('world').derive('location:dungeon_04').next();
            const second = createRng('world').derive('location:dungeon_04').next();
            expect(first).toEqual(second);
        });

        it('gives different labels independent streams', () => {
            const parent = createRng('world');
            expect(parent.derive('quests').next()).not.toEqual(parent.derive('dungeons').next());
        });

        it('is unaffected by how far the parent has advanced (ADR-005)', () => {
            // The core guarantee: generating extra dungeon content must not shift quests.
            const untouched = createRng('world');
            const advanced = createRng('world');
            for (let i = 0; i < 1000; i++) advanced.next();

            expect(advanced.derive('quests').next()).toEqual(untouched.derive('quests').next());
        });

        it('nests to arbitrary depth deterministically', () => {
            const path = (seed: string) =>
                createRng(seed).derive('location:a').derive('room:12').derive('loot').next();
            expect(path('world')).toEqual(path('world'));
            expect(path('world')).not.toEqual(path('other-world'));
        });

        it('exposes deriveSeed as a pure function', () => {
            expect(deriveSeed(123, 'alpha')).toEqual(deriveSeed(123, 'alpha'));
            expect(deriveSeed(123, 'alpha')).not.toEqual(deriveSeed(123, 'beta'));
            expect(deriveSeed(123, 'alpha')).not.toEqual(deriveSeed(124, 'alpha'));
        });
    });

    describe('ranges', () => {
        it('next() stays within [0, 1)', () => {
            const rng = createRng('range');
            for (let i = 0; i < 2000; i++) {
                const value = rng.next();
                expect(value).toBeGreaterThanOrEqual(0);
                expect(value).toBeLessThan(1);
            }
        });

        it('int() is inclusive of both bounds', () => {
            const rng = createRng('ints');
            const seen = new Set<number>();
            for (let i = 0; i < 2000; i++) seen.add(rng.int(1, 6));
            expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
        });

        it('int() handles a single-value range', () => {
            expect(createRng('x').int(7, 7)).toBe(7);
        });

        it('int() tolerates reversed bounds', () => {
            const value = createRng('x').int(10, 2);
            expect(value).toBeGreaterThanOrEqual(2);
            expect(value).toBeLessThanOrEqual(10);
        });

        it('float() stays within the requested range', () => {
            const rng = createRng('floats');
            for (let i = 0; i < 500; i++) {
                const value = rng.float(-5, 5);
                expect(value).toBeGreaterThanOrEqual(-5);
                expect(value).toBeLessThan(5);
            }
        });

        it('bool() honours extreme probabilities', () => {
            const rng = createRng('bools');
            expect(Array.from({ length: 50 }, () => rng.bool(0))).toEqual(Array(50).fill(false));
            expect(Array.from({ length: 50 }, () => rng.bool(1))).toEqual(Array(50).fill(true));
        });
    });

    describe('collections', () => {
        it('pick() returns a member of the list', () => {
            const items = ['a', 'b', 'c'];
            const rng = createRng('pick');
            for (let i = 0; i < 100; i++) expect(items).toContain(rng.pick(items));
        });

        it('pick() throws on an empty list rather than returning undefined', () => {
            expect(() => createRng('x').pick([])).toThrow(/empty/);
        });

        it('pickWeighted() never returns a zero-weight entry', () => {
            const rng = createRng('weighted');
            const entries = [
                { value: 'never', weight: 0 },
                { value: 'sometimes', weight: 1 },
                { value: 'often', weight: 9 }
            ];
            const results = Array.from({ length: 500 }, () => rng.pickWeighted(entries));
            expect(results).not.toContain('never');
            expect(new Set(results)).toEqual(new Set(['sometimes', 'often']));
        });

        it('pickWeighted() respects the weighting', () => {
            const rng = createRng('weighted-dist');
            const entries = [
                { value: 'rare', weight: 1 },
                { value: 'common', weight: 99 }
            ];
            const results = Array.from({ length: 2000 }, () => rng.pickWeighted(entries));
            const commonCount = results.filter(r => r === 'common').length;
            expect(commonCount).toBeGreaterThan(1800);
        });

        it('pickWeighted() throws when nothing has a positive weight', () => {
            expect(() => createRng('x').pickWeighted([{ value: 'a', weight: 0 }])).toThrow(/positive weight/);
        });

        it('shuffle() preserves every element and does not mutate the input', () => {
            const original = [1, 2, 3, 4, 5, 6, 7, 8];
            const frozen = [...original];
            const shuffled = createRng('shuffle').shuffle(original);
            expect(original).toEqual(frozen);
            expect([...shuffled].sort((a, b) => a - b)).toEqual(frozen);
        });

        it('shuffle() is deterministic per seed', () => {
            const items = [1, 2, 3, 4, 5, 6, 7, 8];
            expect(createRng('s').shuffle(items)).toEqual(createRng('s').shuffle(items));
        });

        it('sample() returns distinct items', () => {
            const items = ['a', 'b', 'c', 'd', 'e'];
            const picked = createRng('sample').sample(items, 3);
            expect(picked).toHaveLength(3);
            expect(new Set(picked).size).toBe(3);
            picked.forEach(p => expect(items).toContain(p));
        });

        it('sample() rejects taking more than the pool holds', () => {
            expect(() => createRng('x').sample(['a'], 2)).toThrow(/cannot take 2 from 1/);
        });
    });

    describe('distribution sanity', () => {
        it('int() is roughly uniform across a d6', () => {
            const rng = createRng('uniform');
            const counts = new Array(6).fill(0);
            const rolls = 12000;
            for (let i = 0; i < rolls; i++) counts[rng.int(1, 6) - 1]++;
            const expected = rolls / 6;
            counts.forEach(count => {
                expect(Math.abs(count - expected) / expected).toBeLessThan(0.12);
            });
        });
    });
});
