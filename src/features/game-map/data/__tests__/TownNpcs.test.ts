/**
 * The people in a town, and how rarely any of them join you.
 */

import {
    describeNpc,
    RECRUIT_CHANCE,
    WILDERNESS_RECRUIT_CHANCE
} from '../TownNpcs';
import { TOWN_PARTS, TOWN_ROLES, TOWN_PARTS_BY_ID, partsFitting } from '../TownElements';
import { createRng } from '../../../../shared/utils/Rng';
import { leaningOf, personName, SHORT_FEMININE, TAILS_SOFT } from '../Names';
import { voiceFor } from '../TownVoices';

describe('the town catalogue', () => {
    it('has no duplicate ids', () => {
        const ids = TOWN_PARTS.map(part => part.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('gives every part a workable footprint', () => {
        TOWN_PARTS.forEach(part => {
            expect(part.minWidth).toBeGreaterThan(0);
            expect(part.maxWidth).toBeGreaterThanOrEqual(part.minWidth);
            expect(part.minHeight).toBeGreaterThan(0);
            expect(part.maxHeight).toBeGreaterThanOrEqual(part.minHeight);
        });
    });

    /** A building needs an interior. Below 3×3 there is nothing inside the walls. */
    it('makes every building big enough to have a room in it', () => {
        TOWN_PARTS.filter(part => part.kind === 'building').forEach(part => {
            expect(part.minWidth).toBeGreaterThanOrEqual(3);
            expect(part.minHeight).toBeGreaterThanOrEqual(3);
        });
    });

    it('gives every part something to say for itself', () => {
        TOWN_PARTS.forEach(part => {
            expect(part.name.length).toBeGreaterThan(0);
            expect(part.description.length).toBeGreaterThan(15);
        });
    });

    /**
     * A house is wanted from the first settler; a town hall is not wanted until there is a town.
     *
     * This used to compare relative *weights*. Step 5 of the town plan replaced those with the
     * population at which a part first makes sense, which says the same thing about the world
     * and a much more useful thing about any particular settlement.
     */
    it('wants a house from the first settler and a town hall only from a town', () => {
        expect(TOWN_PARTS_BY_ID.get('house')!.threshold)
            .toBeLessThan(TOWN_PARTS_BY_ID.get('town_hall')!.threshold);
    });

    /** A settlement is where you regroup — the generator must have nothing hostile to place. */
    it('never carries a spawn point', () => {
        TOWN_PARTS.forEach(part => {
            expect(part.contents ?? []).not.toContain('spawn_point');
        });
    });

    it('offers both buildings and open features', () => {
        const kinds = new Set(TOWN_PARTS.map(part => part.kind));
        expect(kinds).toContain('building');
        expect(kinds).toContain('feature');
    });

    it('names the trades a town can contain', () => {
        expect(TOWN_ROLES.length).toBeGreaterThan(8);
        expect(TOWN_ROLES).toContain('innkeeper');
        expect(TOWN_ROLES).toContain('smith');
    });

    describe('partsFitting', () => {
        it('offers nothing for a plot too small for anything', () => {
            expect(partsFitting(1, 1)).toEqual([]);
        });

        it('offers more as a plot grows', () => {
            expect(partsFitting(10, 5).length).toBeGreaterThan(partsFitting(4, 3).length);
        });

        it('never offers a part that would not fit', () => {
            partsFitting(5, 3).forEach(part => {
                expect(part.minWidth).toBeLessThanOrEqual(5);
                expect(part.minHeight).toBeLessThanOrEqual(3);
            });
        });
    });
});

describe('describeNpc', () => {
    it('gives everybody a name and something to say', () => {
        for (let i = 0; i < 30; i++) {
            const npc = describeNpc(createRng(`n${i}`), {});
            expect(npc.name.length).toBeGreaterThan(0);
            expect(npc.line.length).toBeGreaterThan(0);
            expect(npc.title.length).toBeGreaterThan(0);
        }
    });

    it('has a tradesperson speak as their trade', () => {
        const innkeeper = describeNpc(createRng('inn'), { role: 'innkeeper' });
        expect(innkeeper.title).toContain('innkeeper');
    });

    it('falls back gracefully for a role it does not know', () => {
        const npc = describeNpc(createRng('x'), { role: 'lamplighter' });
        expect(npc.title).toBe('a townsperson');
        expect(npc.line.length).toBeGreaterThan(0);
    });

    /** Deterministic acquisition: who will join cannot be re-rolled by walking away. */
    it('is fixed for a given marker', () => {
        expect(describeNpc(createRng('fixed'), { role: 'smith' }))
            .toEqual(describeNpc(createRng('fixed'), { role: 'smith' }));
    });

    it('varies between markers', () => {
        const names = new Set(
            Array.from({ length: 20 }, (_, i) => describeNpc(createRng(`m${i}`), {}).name)
        );
        expect(names.size).toBeGreaterThan(3);
    });
});

/**
 * The change the request asked for in one number.
 *
 * Every `npc_location` used to hand over a companion, so a party filled itself in one
 * afternoon's walk around a market. A companion should be an event you remember.
 */
describe('how rarely anybody joins', () => {
    const sampleRecruits = (chance: number, samples = 3000) =>
        Array.from({ length: samples }, (_, i) =>
            describeNpc(createRng(`s${i}`), { recruitChance: chance }).recruitable
        ).filter(Boolean).length;

    it('is rare in a town', () => {
        const recruits = sampleRecruits(RECRUIT_CHANCE);
        // Around 4% — comfortably under one in ten, and not zero.
        expect(recruits).toBeGreaterThan(0);
        expect(recruits / 3000).toBeLessThan(0.1);
    });

    it('is rarer still out in the world', () => {
        expect(WILDERNESS_RECRUIT_CHANCE).toBeLessThan(RECRUIT_CHANCE);
    });

    /** Somebody minding a shop has a reason to stay where they are. */
    it('is rarer for someone with a trade than for a stranger in the street', () => {
        const samples = 3000;

        const tradesfolk = Array.from({ length: samples }, (_, i) =>
            describeNpc(createRng(`t${i}`), { role: 'smith' }).recruitable
        ).filter(Boolean).length;

        const strangers = Array.from({ length: samples }, (_, i) =>
            describeNpc(createRng(`t${i}`), {}).recruitable
        ).filter(Boolean).length;

        expect(tradesfolk).toBeLessThan(strangers);
    });

    /**
     * A whole town should usually yield nobody. Twelve people at 4% is a bit over a third of
     * a companion — so most settlements are worth talking to and worth leaving.
     */
    it('means a typical town offers nobody at all, more often than not', () => {
        const towns = Array.from({ length: 200 }, (_, town) =>
            Array.from({ length: 12 }, (_, person) =>
                describeNpc(createRng(`town${town}:${person}`), {}).recruitable
            ).some(Boolean)
        );

        const withNobody = towns.filter(found => !found).length;
        expect(withNobody).toBeGreaterThan(towns.length / 2);
    });
});

describe('the woman with the basket', () => {
    /**
     * Her voice has four lines and only the last points anywhere — *ask at the guildhall*.
     * She used to say one seeded line for ever; now each word with her is the next.
     */
    it('says everything she has to say, one conversation at a time', () => {
        const { lines } = voiceFor('witness');
        const heard = new Set(Array.from({ length: lines.length }, (_, turn) =>
            describeNpc(createRng('square').derive('marker:w'), { role: 'witness', turn }).line));

        expect(heard).toEqual(new Set(lines));
    });

    it('is the same person every time she is spoken to', () => {
        const first = describeNpc(createRng('square').derive('marker:w'), { role: 'witness' });
        const third = describeNpc(createRng('square').derive('marker:w'), { role: 'witness', turn: 2 });

        expect(third.name).toBe(first.name);
        expect(third.recruitable).toBe(first.recruitable);
    });

    /** She was called Dunstan once, and Vig on another seed. */
    it('has a name that agrees with her title, on every seed', () => {
        for (let seed = 0; seed < 200; seed++) {
            const { name } = describeNpc(createRng(`s${seed}`), { role: 'witness' });
            const given = name.split(' ')[0];
            expect(SHORT_FEMININE.includes(given) || TAILS_SOFT.some(tail => given.endsWith(tail)))
                .toBe(true);
        }
    });
});

describe('leaningOf', () => {
    it('reads a title for who it describes, and leaves the rest alone', () => {
        expect(leaningOf('a woman with a basket')).toBe('feminine');
        expect(leaningOf('the ferryman\u2019s widow')).toBe('feminine');
        expect(leaningOf('a watchman')).toBeUndefined();
        expect(leaningOf('the old man at the well')).toBe('masculine');
        expect(leaningOf('the innkeeper')).toBeUndefined();
    });
});

describe('personName', () => {
    it('almost never names two people in a street of sixteen alike', () => {
        /* Before 2026-10-10 a town of sixteen had a repeated name about half the time. */
        let repeated = 0;
        for (let town = 0; town < 400; town++) {
            const rng = createRng(`street:${town}`);
            const names = Array.from({ length: 16 }, (_, at) => personName(rng.derive(`${at}`)));
            if (new Set(names).size < names.length) repeated++;
        }
        expect(repeated).toBeLessThanOrEqual(2);
    });

    it('never joins a part to itself', () => {
        const rng = createRng('doubles');
        for (let at = 0; at < 5000; at++) {
            personName(rng.derive(`${at}`)).split(/[\s-]+/).forEach(word => {
                expect(word).not.toMatch(/^(\w{3,})\1/i);
            });
        }
    });
});
