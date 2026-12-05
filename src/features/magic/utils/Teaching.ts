/**
 * Being taught a spell, by somebody who knows one.
 *
 * ## Why this is not scribing
 *
 * `Learning.ts` already has the other road to the same place: a scroll is found, spent, and
 * the spell is known. That is the road the **world** offers — you go somewhere dangerous and
 * come back with something. This is the road a **town** offers, and the two should not feel
 * alike or there is no reason to have both.
 *
 * A scroll is luck. A lesson is a decision: the hedgewitch has three things she will teach
 * this week, they are priced, and you can see all of it before you spend anything. What you
 * are trading is coin and **days** — which is the currency this game actually runs on, since
 * quests expire, guild rosters turn over weekly and the seasons move.
 *
 * ## No roll, for the reason scribing has no roll
 *
 * The charter's deterministic-acquisition line lands hardest here: a spell is the most
 * durable thing a character can gain and the one a player would reload a save to get. So
 * paying for a lesson teaches the spell. There is nothing to fail.
 *
 * ## And no lesson makes a caster of anybody
 *
 * The same caveat `Learning.ts` records. Casting rolls against `arcana`, `religion` or
 * `alchemy`, so a fighter who pays for Fireball can cast Fireball and will be bad at it —
 * which is the charter's *creative builds are viable* line honoured honestly rather than by a
 * class check that says no.
 */

import { Character } from '../../character-builder/types/Character';
import { Price } from '../../items/types/Item';
import { Rng } from '../../../shared/utils/Rng';
import { Spell } from '../types/Spell';
import { spellbook, spellsFor } from '../data/Spellbook';
import { remember } from './Learning';

/**
 * Days a lesson takes.
 *
 * Two, which is a night at the inn either side of a day of work. Long enough that a party
 * with three casters thinks about which of them is learning; short enough that it is not a
 * season.
 */
export const LESSON_DAYS = 2;

/**
 * What a lesson costs, in copper, before the region's own opinion of prices.
 *
 * **The base, not the asking price.** The region is applied by whoever is doing the asking —
 * `NpcPanel` puts this through `priceFor` with `LEARNING_TAG`, which leaves the biome out of
 * it and keeps the faction levy and the party's standing. This module has no business
 * importing the trade model to do that itself, and for a while nobody did it at all, which
 * made a lesson the one purchase in a town that the world had no opinion about.
 *
 * Quadratic in focus rather than linear, and that is the whole shape of it. Focus is what a
 * spell costs to *cast* and it runs 0 to 8 across the book — four at-will spells at the
 * bottom and `Disintegrate` alone at the top. Priced linearly, the top of the book would be
 * eight times the bottom, which is nothing: a party that can afford Fire Bolt could afford
 * Disintegrate by the second town.
 *
 * Squared, the same range is sixty-four times, so the remarkable spells stay out of reach
 * until the party is genuinely wealthy — and the charter is satisfied on the other side too,
 * because nothing here is needed to survive. A lesson is the clearest case in the game of
 * gold buying luxury.
 */
export const priceOfLesson = (spell: Spell): Price => {
    const copper = 60 + spell.focus * spell.focus * 45;
    return {
        gold: Math.floor(copper / 100),
        silver: Math.floor((copper % 100) / 10),
        copper: copper % 10
    };
};

/**
 * Most a teacher will offer at once.
 *
 * Three, for the reason a shop keeps eight lines: somebody who could teach you the whole
 * book removes the reason to ever find another teacher, and the point of a town is that it
 * is one town among many.
 */
export const MAX_LESSONS = 3;

/**
 * What this teacher is offering this week.
 *
 * Seeded on the teacher and the week, exactly as `shopStock` is and for the same three
 * reasons: a teacher who cannot teach Fireball today cannot teach it all week, coming back
 * costs the days it takes, and a save reloaded offers the same three lessons it offered
 * before. A list re-rolled on every visit would be a slot machine, which the charter forbids
 * outright.
 *
 * Sorted by id before sampling so the pool is stable whatever order the catalogue is in —
 * otherwise renaming a spell would quietly change what every teacher in the world offers.
 */
export const lessonsFrom = (options: {
    /** Stream for this particular teacher — derive it from the marker, not from the run. */
    rng: Rng;
    /** Pass `Math.floor(day / 7)`. */
    week?: number;
    /** How deep in the world this settlement is. A frontier hamlet teaches the simple things. */
    difficulty?: number;
    /** The book to teach out of. Defaults to whatever is loaded. */
    catalogue?: Spell[];
}): Spell[] => {
    const { rng, week = 0, difficulty = 1, catalogue = spellbook() } = options;

    /*
     * A ceiling on what can be taught here, rather than a flat draw from the whole book.
     *
     * Without it, the first village the party walks into has a one-in-fifty-five chance of
     * offering `Disintegrate` — and the price alone is not enough of an answer, because the
     * charter's objection is not to it being cheap. It is that the shape of the world should
     * say *go further*, and a hamlet that can teach you everything says the opposite.
     */
    const ceiling = 1 + Math.floor(difficulty / 2);

    const teachable = catalogue
        .filter(spell => spell.focus <= ceiling)
        .sort((a, b) => a.id.localeCompare(b.id));

    if (teachable.length === 0) return [];

    return rng.derive(`lessons:${week}`).sample(
        teachable, Math.min(MAX_LESSONS, teachable.length)
    );
};

/**
 * Why this character cannot be taught this, in the words to show them.
 *
 * A sentence rather than a boolean, for the reason every refusal in this feature is one: a
 * greyed control with no explanation reads as broken.
 */
export const refusalToLearn = (who: Character, spell: Spell): string | null =>
    spellsFor(who).some(known => known.id === spell.id)
        ? `${who.name} already knows ${spell.name}.`
        : null;

export interface LessonResult {
    ok: boolean;
    /** Why not, when it did not happen. */
    refusal?: string;
    entry: string;
}

/**
 * Teach it.
 *
 * **Mutates** `who`, like the rest of this feature, and leaves persistence and the purse to
 * the caller — the same division `scribe` keeps.
 */
export const teach = (who: Character, spell: Spell): LessonResult => {
    const refusal = refusalToLearn(who, spell);
    if (refusal) return { ok: false, refusal, entry: refusal };

    remember(who, spell);

    return {
        ok: true,
        entry: `${who.name} is taught ${spell.name}. It takes ${LESSON_DAYS} days.`
    };
};
