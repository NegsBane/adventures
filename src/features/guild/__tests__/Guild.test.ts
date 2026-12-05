/**
 * Slice 4 — injuries, downtime and the guild roster.
 */

import {
    MAX_ACTIVE_INJURIES,
    activeInjuries,
    scars,
    applyDownedInjury,
    healInjuries,
    needsDowntime,
    describeInjuries,
    injuryAttributePenalty,
    injurySpeedPenalty
} from '../../character-builder/utils/Injuries';
import {
    MAX_ROSTER,
    generateHire,
    generateGuildRoster,
    generateLifeEvent,
    canAfford,
    deduct
} from '../utils/HireGeneration';
import { getMovementBudget } from '../../game-map/utils/Movement';
import { createEnhancedCharacterParticipant } from '../../character-builder/utils/SkillCheckSystem';
import { createRng } from '../../../shared/utils/Rng';
import { makeCharacter } from '../../../test/characterFactory';

const always = createRng('injure');
const never = { ...createRng('x'), bool: () => false } as ReturnType<typeof createRng>;

describe('Injuries', () => {
    it('starts with none', () => {
        const character = makeCharacter();
        expect(activeInjuries(character)).toEqual([]);
        expect(needsDowntime(character)).toBe(false);
    });

    it('injures a downed character', () => {
        const character = makeCharacter();
        const injury = applyDownedInjury(character, createRng('a'), 1);

        expect(injury).not.toBeNull();
        expect(activeInjuries(character)).toHaveLength(1);
        expect(needsDowntime(character)).toBe(true);
    });

    it('sometimes spares them', () => {
        const character = makeCharacter();
        expect(applyDownedInjury(character, never, 0.6)).toBeNull();
        expect(activeInjuries(character)).toEqual([]);
    });

    // Charter: a soft setback must not compound into an unrecoverable run.
    it('caps how many injuries stack', () => {
        const character = makeCharacter();
        for (let i = 0; i < 30; i++) {
            applyDownedInjury(character, createRng(`i${i}`), 1);
        }
        expect(activeInjuries(character).length).toBeLessThanOrEqual(MAX_ACTIVE_INJURIES);
    });

    it('does not stack the same injury twice', () => {
        const character = makeCharacter();
        applyDownedInjury(character, createRng('same'), 1);
        applyDownedInjury(character, createRng('same'), 1);

        const names = activeInjuries(character).map(injury => injury.name);
        expect(new Set(names).size).toBe(names.length);
    });

    it('penalises attributes while active', () => {
        const character = makeCharacter();
        applyDownedInjury(character, always, 1);

        const injury = activeInjuries(character)[0];
        const attribute = Object.keys(injury.attributePenalties)[0] as 'strength';
        expect(injuryAttributePenalty(character, attribute)).toBeLessThan(0);
    });

    it('feeds through to skill checks', () => {
        const healthy = makeCharacter({ attributes: { strength: 12 } });
        const hurt = makeCharacter({ attributes: { strength: 12 } });
        hurt.injuries = [{
            id: 'i', name: 'Torn Shoulder', description: '',
            attributePenalties: { strength: -1 }
        }];

        const healthyParticipant = createEnhancedCharacterParticipant(healthy, 'strength');
        const hurtParticipant = createEnhancedCharacterParticipant(hurt, 'strength');

        expect(hurtParticipant.attribute).toBe(healthyParticipant.attribute - 1);
    });

    it('feeds through to movement', () => {
        const healthy = makeCharacter();
        const hurt = makeCharacter();
        hurt.injuries = [{
            id: 'i', name: 'Bad Leg', description: '',
            attributePenalties: {}, speedPenalty: 1
        }];

        expect(getMovementBudget(hurt, [])).toBe(getMovementBudget(healthy, []) - 1);
    });

    // ADR-001's rule extended: a setback slows, never immobilises.
    it('never reduces movement below the floor', () => {
        const hurt = makeCharacter();
        hurt.race = { ...hurt.race, speed: 1 };
        hurt.injuries = [
            { id: 'a', name: 'Bad Leg', description: '', attributePenalties: {}, speedPenalty: 5 }
        ];

        expect(getMovementBudget(hurt, [])).toBeGreaterThanOrEqual(1);
    });

    describe('downtime', () => {
        it('clears active injuries', () => {
            const character = makeCharacter();
            applyDownedInjury(character, always, 1);

            expect(healInjuries(character)).toBe(1);
            expect(activeInjuries(character)).toEqual([]);
            expect(needsDowntime(character)).toBe(false);
        });

        // Charter: permanent milestones — the history is kept without taxing the character.
        it('leaves a scar rather than erasing the record', () => {
            const character = makeCharacter();
            applyDownedInjury(character, always, 1);
            healInjuries(character);

            expect(scars(character)).toHaveLength(1);
            expect(injuryAttributePenalty(character, 'strength')).toBe(0);
            expect(injurySpeedPenalty(character)).toBe(0);
        });

        it('is a no-op when nothing is wrong', () => {
            expect(healInjuries(makeCharacter())).toBe(0);
        });

        it('describes what is wrong', () => {
            const character = makeCharacter();
            applyDownedInjury(character, always, 1);
            expect(describeInjuries(character)).toBeTruthy();
        });
    });
});

describe('Life events', () => {
    it('produces a readable summary', () => {
        const event = generateLifeEvent(createRng('life'));
        expect(event.summary.length).toBeGreaterThan(10);
        expect(event.summary).not.toContain('{home}');
    });

    it('names a settlement when the template calls for one', () => {
        const events = Array.from({ length: 30 }, (_, i) => generateLifeEvent(createRng(`e${i}`)));
        const withHome = events.filter(event => event.homeName);

        expect(withHome.length).toBeGreaterThan(0);
        withHome.forEach(event => expect(event.summary).toContain(event.homeName!));
    });

    it('is reproducible', () => {
        expect(generateLifeEvent(createRng('fixed')))
            .toEqual(generateLifeEvent(createRng('fixed')));
    });
});

describe('Guild roster', () => {
    /**
     * A roster on a week that actually has somebody, so the tests about *what* a hire is
     * are not silently passing over an empty list.
     */
    const roster = (seed = 'guild', partyLevel = 1) => {
        for (let week = 0; week < 60; week++) {
            const found = generateGuildRoster({
                locationSeed: 1, rng: createRng(seed), partyLevel, day: week * 7
            });
            if (found.length > 0) return found;
        }
        return [];
    };

    /**
     * A guild is not a hiring hall.
     *
     * It used to offer three people on every visit, which made filling a party the work of
     * one afternoon. Companions are meant to be rare: most weeks the books are empty, and
     * when they are not there is one name on them.
     */
    it('offers at most one mercenary', () => {
        ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].forEach(seed => {
            expect(roster(seed).length).toBeLessThanOrEqual(MAX_ROSTER);
        });
    });

    it('usually has nobody at all', () => {
        const weeks = Array.from({ length: 40 }, (_, day) =>
            generateGuildRoster({
                locationSeed: 1, rng: createRng('oakhaven'), partyLevel: 1, day: day * 7
            }));

        const empty = weeks.filter(week => week.length === 0).length;
        expect(empty).toBeGreaterThan(weeks.length / 2);
    });

    /** But not *never* — a guild you can never hire from is a building with no purpose. */
    it('does eventually have somebody', () => {
        const anyone = Array.from({ length: 40 }, (_, day) =>
            generateGuildRoster({
                locationSeed: 1, rng: createRng('oakhaven'), partyLevel: 1, day: day * 7
            })).some(week => week.length > 0);

        expect(anyone).toBe(true);
    });

    /** Coming back is worth it, and the cost of coming back is the days it takes. */
    it('turns its books over as the calendar does', () => {
        const namesOn = (day: number) => generateGuildRoster({
            locationSeed: 1, rng: createRng('oakhaven'), partyLevel: 1, day
        }).map(offer => offer.character.name).join(',');

        const overTime = new Set(
            Array.from({ length: 30 }, (_, week) => namesOn(week * 7))
        );
        expect(overTime.size).toBeGreaterThan(1);
    });

    it('shows the same person all week, so it cannot be re-rolled on the spot', () => {
        const namesOn = (day: number) => generateGuildRoster({
            locationSeed: 1, rng: createRng('oakhaven'), partyLevel: 1, day
        }).map(offer => offer.character.name).join(',');

        expect(namesOn(7)).toBe(namesOn(8));
        expect(namesOn(7)).toBe(namesOn(13));
    });

    it('gives each a life event', () => {
        roster().forEach(offer => {
            expect(offer.character.lifeEvent).toBeDefined();
            expect(offer.character.lifeEvent!.summary).toBeTruthy();
        });
    });

    it('marks hires as AI-controlled companions', () => {
        roster().forEach(offer => expect(offer.character.controlType).toBe('ai'));
    });

    // Charter: deterministic acquisition. The same settlement always offers the same people.
    it('is stable for a settlement across visits', () => {
        const first = roster('oakhaven');
        const second = roster('oakhaven');

        expect(first.map(o => o.character.name)).toEqual(second.map(o => o.character.name));
        expect(first.map(o => o.character.race.id)).toEqual(second.map(o => o.character.race.id));
        expect(first.map(o => o.cost)).toEqual(second.map(o => o.cost));
    });

    it('differs between settlements', () => {
        expect(roster('oakhaven').map(o => o.character.name))
            .not.toEqual(roster('blackmoor').map(o => o.character.name));
    });

    it('scales roughly with the party level', () => {
        const low = roster('lv', 1).map(o => o.character.level);
        const high = roster('lv', 8).map(o => o.character.level);

        const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
        expect(average(high)).toBeGreaterThan(average(low));
    });

    it('never offers a level below 1', () => {
        roster('edge', 1).forEach(offer => expect(offer.character.level).toBeGreaterThanOrEqual(1));
    });

    it('prices hires higher at higher level', () => {
        const cheap = generateHire(createRng('c'), 1).cost.gold;
        const dear = generateHire(createRng('c'), 6).cost.gold;
        expect(dear).toBeGreaterThan(cheap);
    });
});

describe('purse arithmetic', () => {
    it('compares across denominations', () => {
        expect(canAfford({ gold: 1, silver: 0, copper: 0 }, { gold: 0, silver: 9, copper: 9 })).toBe(true);
        expect(canAfford({ gold: 0, silver: 5, copper: 0 }, { gold: 1, silver: 0, copper: 0 })).toBe(false);
    });

    it('deducts and normalises the remainder', () => {
        expect(deduct({ gold: 1, silver: 0, copper: 0 }, { gold: 0, silver: 3, copper: 4 }))
            .toEqual({ gold: 0, silver: 6, copper: 6 });
    });

    it('never goes negative', () => {
        expect(deduct({ gold: 0, silver: 0, copper: 5 }, { gold: 99, silver: 0, copper: 0 }))
            .toEqual({ gold: 0, silver: 0, copper: 0 });
    });
});
