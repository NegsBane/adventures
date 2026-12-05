/**
 * Being taught a spell, and what it costs.
 *
 * Two properties carry most of the weight. The **price curve** is quadratic on purpose and a
 * later simplification to a linear one would look harmless and would not be; and a teacher's
 * offer is **seeded on the week**, so coming back tomorrow is not a re-roll.
 */

import { BUILT_IN_SPELLS } from '../data/BuiltInSpells';
import { setSpellbook, spellsFor } from '../data/Spellbook';
import {
    LESSON_DAYS, MAX_LESSONS, priceOfLesson, lessonsFrom, refusalToLearn, teach
} from '../utils/Teaching';
import { createRng } from '../../../shared/utils/Rng';
import { makeCharacter } from '../../../test/characterFactory';

const worth = (spell: { focus: number }) => {
    const price = priceOfLesson(spell as never);
    return price.gold * 100 + price.silver * 10 + price.copper;
};

beforeAll(() => setSpellbook(BUILT_IN_SPELLS));

describe('what a lesson costs', () => {
    it('takes days as well as coin', () => {
        expect(LESSON_DAYS).toBeGreaterThan(0);
    });

    it('costs more the more the spell costs to cast', () => {
        const atWill = BUILT_IN_SPELLS.find(one => one.focus === 0)!;
        const middling = BUILT_IN_SPELLS.find(one => one.focus === 4)!;
        const dear = BUILT_IN_SPELLS.find(one => one.focus === 8)!;

        expect(worth(atWill)).toBeLessThan(worth(middling));
        expect(worth(middling)).toBeLessThan(worth(dear));
    });

    /**
     * The curve is the point, not the numbers.
     *
     * Focus runs 0 to 8 across the book. Priced **linearly** the top would be eight times
     * the bottom, which is nothing — a party that could afford Fire Bolt could afford
     * Disintegrate by the second town. Squared it is sixty-four times, so the remarkable
     * spells stay out of reach until the party is genuinely wealthy.
     *
     * Asserted as a ratio rather than as figures, so the constants can be tuned without
     * this failing and the shape cannot be flattened without it failing.
     */
    it('rises faster than the focus does', () => {
        const cheap = { focus: 1 };
        const dear = { focus: 8 };

        const ratio = worth(dear) / worth(cheap);
        expect(ratio).toBeGreaterThan(8);
    });

    it('never asks nothing at all, even for an at-will spell', () => {
        const atWill = BUILT_IN_SPELLS.find(one => one.focus === 0)!;
        expect(worth(atWill)).toBeGreaterThan(0);
    });
});

describe('what a teacher is offering', () => {
    const teacher = () => createRng('a-teacher');

    it('offers a few things, not the whole book', () => {
        const offered = lessonsFrom({ rng: teacher(), difficulty: 12 });
        expect(offered.length).toBeGreaterThan(0);
        expect(offered.length).toBeLessThanOrEqual(MAX_LESSONS);
    });

    /**
     * Seeded on the teacher and the week, exactly as a shop's shelf is: coming back the same
     * week is the same offer, and a save reloaded shows what it showed before. A list
     * re-rolled on every visit would be a slot machine, which the charter rules out.
     */
    it('is the same all week and different the next', () => {
        const thisWeek = lessonsFrom({ rng: teacher(), week: 3, difficulty: 8 });
        const again = lessonsFrom({ rng: teacher(), week: 3, difficulty: 8 });
        const nextWeek = lessonsFrom({ rng: teacher(), week: 4, difficulty: 8 });

        expect(again.map(one => one.id)).toEqual(thisWeek.map(one => one.id));
        expect(nextWeek.map(one => one.id)).not.toEqual(thisWeek.map(one => one.id));
    });

    it('is a different offer from a different teacher', () => {
        const one = lessonsFrom({ rng: createRng('teacher-one'), difficulty: 8 });
        const two = lessonsFrom({ rng: createRng('teacher-two'), difficulty: 8 });

        expect(one.map(s => s.id)).not.toEqual(two.map(s => s.id));
    });

    /**
     * A hamlet teaches what a hamlet knows.
     *
     * Without a ceiling the first village the party walks into has a one-in-fifty-five
     * chance of teaching `Disintegrate`, and the price alone is not the answer: the shape of
     * the world should say *go further*.
     */
    it('teaches simpler things in a smaller place', () => {
        const hamlet = lessonsFrom({ rng: teacher(), difficulty: 1 });
        const city = lessonsFrom({ rng: teacher(), difficulty: 14 });

        const hardest = (spells: typeof hamlet) =>
            Math.max(...spells.map(one => one.focus));

        expect(hardest(hamlet)).toBeLessThanOrEqual(hardest(city));
        expect(hardest(hamlet)).toBeLessThanOrEqual(2);
    });
});

describe('sitting through the lesson', () => {
    const spell = () => BUILT_IN_SPELLS.find(one => one.focus === 2)!;

    it('teaches a spell the character did not know', () => {
        const who = makeCharacter({ id: 'pupil', name: 'Wren' });
        who.knownSpells = [];

        expect(refusalToLearn(who, spell())).toBeNull();

        const result = teach(who, spell());
        expect(result.ok).toBe(true);
        expect(spellsFor(who).map(one => one.id)).toContain(spell().id);
    });

    it('refuses one they already know, and says so', () => {
        const who = makeCharacter({ id: 'pupil', name: 'Wren' });
        who.knownSpells = [spell().id];

        const refusal = refusalToLearn(who, spell());
        expect(refusal).toContain('already knows');

        const result = teach(who, spell());
        expect(result.ok).toBe(false);
        expect(result.refusal).toBe(refusal);
    });

    /**
     * Writing to `knownSpells` is the moment a character stops inheriting their class list
     * and starts carrying their own, so the list has to be copied in first — or a caster who
     * is taught one spell forgets the ones they started with.
     */
    it('does not cost them the spells they already had', () => {
        const who = makeCharacter({ id: 'pupil', name: 'Wren' });
        const before = spellsFor(who).map(one => one.id);

        teach(who, spell());

        before.forEach(id => expect(spellsFor(who).map(one => one.id)).toContain(id));
    });
});
