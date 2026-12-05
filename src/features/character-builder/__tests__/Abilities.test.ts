/**
 * What a creature's abilities actually do.
 *
 * `Abilities.ts` reads nine facets off nearly two hundred ability names by keyword, and a
 * keyword table is exactly the kind of thing that rots silently: a rule widened for one race
 * quietly re-reads forty others, and nothing anywhere says so. The arithmetic simply comes out
 * different, in a fight, for a reason nobody can see.
 *
 * So three properties, each of which caught a real fault when it was first measured, and none
 * of which is about a particular monster:
 *
 *   1. **A defence never becomes an attack.** `Fire Immunity` contains the word the affliction
 *      rules look for, so without the guard a creature that merely shrugs off fire is handed
 *      a burning touch.
 *   2. **The numbers stay inside `TRAIT_LIMITS`, however many abilities stack.** Three
 *      abilities that each mean *tough* describe one tough creature three times; they do not
 *      make it three times as tough.
 *   3. **The player roster gains nothing unintended.** This is the check that caught
 *      `Darkvision`: five of the eight player races have it, so reading it as keen senses
 *      handed most parties a free answer to every elusive creature in the game.
 *
 * Measured over the whole roster rather than asserted of examples, because the fault these are
 * made to catch is *breadth* — one rule, forty creatures, none of them the one being edited.
 */

import {
    traitsFrom, traitsOf, TRAIT_LIMITS, NO_TRAITS, Traits, hasTraits
} from '../utils/Abilities';
import { MONSTER_RACES } from '../data/MonsterRaces';
import { RACES } from '../data/Races';
import { Race } from '../types/Character';

/** Every ability name the game ships, on both sides of the fight. */
const EVERY_ABILITY: string[] = [...new Set(
    [...MONSTER_RACES, ...RACES].flatMap(race => race.specialAbilities ?? [])
)];

const asCharacter = (race: Race) => ({ race }) as Parameters<typeof traitsOf>[0];

describe('the ability table', () => {
    it('has a roster broad enough for the questions below to mean anything', () => {
        expect(EVERY_ABILITY.length).toBeGreaterThan(150);
        expect(MONSTER_RACES.length).toBeGreaterThan(40);
    });

    /**
     * Anything that matches nothing stays display text, which is what it already was.
     *
     * Not a rule so much as a floor: this is here so the count below is visible when the
     * table changes, rather than to hold it at a number.
     */
    it('reads a mechanical meaning off most of them, and leaves the rest as prose', () => {
        const read = EVERY_ABILITY.filter(one => hasTraits(traitsFrom([one])));
        expect(read.length).toBeGreaterThan(EVERY_ABILITY.length / 3);
        expect(read.length).toBeLessThan(EVERY_ABILITY.length);
    });
});

describe('a defence never becomes an attack', () => {
    /**
     * The named case, kept by name.
     *
     * Every one of these contains a word an affliction rule looks for, and every one of them
     * is a creature that *withstands* the thing rather than dealing it.
     */
    it.each([
        'Fire Immunity',
        'Cold Immunity',
        'Fire Resistance',
        'Poison Immunity',
        'Acid Resistance',
        'Draconic Resistance',
        'Hellish Resistance',
        'Lightning Absorption'
    ])('%s confers nothing to lay on anybody', ability => {
        expect(traitsFrom([ability]).afflicts).toBeNull();
    });

    /**
     * And across the whole roster: nothing that reads as withstanding a thing deals it.
     *
     * The example above is one line of a regular expression. This is the property.
     */
    it('holds for every shipped ability that reads as withstanding something', () => {
        const wrong = EVERY_ABILITY
            .filter(one => /immun|resist|proof|absorb/i.test(one))
            .filter(one => traitsFrom([one]).afflicts !== null);

        expect(wrong).toEqual([]);
    });

    /**
     * The control.
     *
     * Every assertion above would pass against a table that read no afflictions at all —
     * which is, roughly, the state this replaced.
     */
    it('still reads an affliction off an ability that is an attack', () => {
        expect(traitsFrom(['Fire Breath']).afflicts).toBe('burning');
        expect(traitsFrom(['Poison Sting']).afflicts).toBe('venom');
        expect(traitsFrom(['Constrict']).afflicts).toBe('entangled');
    });
});

describe('the numbers stay inside their ceilings', () => {
    /** Every numeric facet, with the ceiling it answers to. */
    const CEILINGS: Array<[keyof Traits, number]> = [
        ['regenerates', TRAIT_LIMITS.REGENERATES],
        ['toughness', TRAIT_LIMITS.TOUGHNESS],
        ['packTactics', TRAIT_LIMITS.PACK_TACTICS],
        ['drains', TRAIT_LIMITS.DRAINS],
        ['elusive', TRAIT_LIMITS.ELUSIVE],
        ['charges', TRAIT_LIMITS.CHARGES],
        ['burstsOnDeath', TRAIT_LIMITS.BURSTS_ON_DEATH],
        ['extraAttacks', TRAIT_LIMITS.EXTRA_ATTACKS]
    ];

    it('holds for every creature the game ships', () => {
        const over: string[] = [];

        [...MONSTER_RACES, ...RACES].forEach(race => {
            const traits = traitsOf(asCharacter(race));

            CEILINGS.forEach(([facet, ceiling]) => {
                const value = traits[facet] as number;
                if (value > ceiling) over.push(`${race.name}: ${facet} ${value} > ${ceiling}`);
            });

            if (Math.abs(traits.wards) > TRAIT_LIMITS.WARDS) {
                over.push(`${race.name}: wards ${traits.wards}`);
            }
        });

        expect(over).toEqual([]);
    });

    /**
     * And it holds when *everything* stacks, which no creature does and an author might.
     *
     * The editor lets somebody write any list of abilities they like. Handing the table all
     * two hundred at once is the worst case it can ever be asked, and the ceilings have to
     * survive it — because a creature that shrugged off every blow would be the hard fail the
     * charter rules out, arrived at by typing.
     */
    it('holds when every ability in the game is piled onto one creature', () => {
        const traits = traitsFrom(EVERY_ABILITY);

        CEILINGS.forEach(([facet, ceiling]) => {
            expect(traits[facet] as number).toBeLessThanOrEqual(ceiling);
        });

        expect(Math.abs(traits.wards)).toBeLessThanOrEqual(TRAIT_LIMITS.WARDS);
    });

    /**
     * Largest wins, never the sum.
     *
     * Three abilities that all mean *tough* are one tough creature described three times.
     */
    it('takes the largest contribution rather than adding them up', () => {
        const one = traitsFrom(['Thick Hide']);
        const three = traitsFrom(['Thick Hide', 'Bone Armor', 'Natural Armor']);

        expect(one.toughness).toBeGreaterThan(0);
        expect(three.toughness).toBe(one.toughness);
    });
});

describe('the player roster gains nothing unintended', () => {
    /**
     * Darkvision is not keen senses, and this is the check that found it.
     *
     * Five of the eight player races have darkvision. Reading it as keen senses handed most
     * parties a free answer to every elusive creature in the game — and the reading was wrong
     * anyway: seeing in the dark is not seeing through a blur. What defeats a blur is not
     * needing eyes.
     */
    it('does not read darkvision as keen senses', () => {
        expect(traitsFrom(['Darkvision']).keenSenses).toBe(false);

        const withDarkvision = RACES.filter(
            race => (race.specialAbilities ?? []).includes('Darkvision'));

        expect(withDarkvision.length).toBeGreaterThan(3);
        expect(withDarkvision.filter(race => traitsOf(asCharacter(race)).keenSenses)).toEqual([]);
    });

    /**
     * And no player race reads as anything a monster is for.
     *
     * A party member who afflicts on every blow, strikes back on every miss, drains, or
     * explodes when they go down is not a party member the rest of the game was designed
     * against. If one of those ever becomes true it should be a decision, not a keyword.
     */
    it('gives no player race a monster facet by accident', () => {
        const unintended: string[] = [];

        RACES.forEach(race => {
            const traits = traitsOf(asCharacter(race));

            if (traits.afflicts !== null) unintended.push(`${race.name} afflicts ${traits.afflicts}`);
            if (traits.drains > 0) unintended.push(`${race.name} drains`);
            if (traits.ripostes) unintended.push(`${race.name} ripostes`);
            if (traits.burstsOnDeath > 0) unintended.push(`${race.name} bursts on death`);
            if (traits.extraAttacks > 0) unintended.push(`${race.name} swings twice`);
        });

        expect(unintended).toEqual([]);
    });

    /**
     * The control again: the player races are not simply invisible to the table.
     *
     * A dwarf's stonecunning and a halfling's nimbleness are read, which is the point — the
     * charter's no-weak-link line would be hard to defend if the roster's abilities only ever
     * worked for the other side.
     */
    it('still reads something off the player races', () => {
        const read = RACES.filter(race => hasTraits(traitsOf(asCharacter(race))));
        expect(read.length).toBeGreaterThan(0);
    });

    /** An ability list nobody wrote anything into reads as nothing at all. */
    it('reads nothing off nothing', () => {
        expect(traitsFrom([])).toEqual(NO_TRAITS);
        expect(traitsFrom(['A Nice Hat'])).toEqual(NO_TRAITS);
    });
});
