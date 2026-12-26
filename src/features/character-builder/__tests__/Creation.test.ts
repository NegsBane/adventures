/**
 * The logic of making a character (`utils/Creation.ts`): a draft that is always whole, what
 * follows what, the names, the quick ways, what is kept, and what the creator says about the
 * character — held to the data it speaks about.
 */

import {
    Draft, NAMELESS, NAME_LIMIT, REVIEW, STEPS, anotherName, attributeChanges, attributeLines, characterOf, choose, firstDraft,
    forgetDraft, fromReadyMade, keepDraft, keptDraft, nameProblem, named, raceGifts, readyMadeOf, soundDraft, suggestName, suitedTo,
    summaryOf, surprise
} from '../utils/Creation';
import { RACES } from '../data/Races';
import { CLASSES } from '../data/Classes';
import { PROFESSIONS } from '../data/Professions';
import { BACKGROUNDS } from '../data/Backgrounds';
import { CLASS_GUIDES } from '../data/Guidance';
import { NAMES, namesFor } from '../data/Names';
import { READY_MADE } from '../data/ReadyMade';

const ids = (list: Array<{ id: string }>) => list.map(one => one.id);

/** Numbers from a list, round and round: a roll that can be foreseen. */
const rolls = (...values: number[]) => {
    let at = 0;
    return () => values[at++ % values.length];
};

describe('a draft', () => {
    it('is whole from the start: a character can be made of it at once', () => {
        const draft = firstDraft();
        expect(draft.name).toBe('');
        const character = characterOf(draft);
        expect(character.name).toBe(NAMELESS);
        expect(character.race.id).toBe(RACES[0].id);
        expect(character.characterClass.id).toBe(CLASSES[0].id);
        expect(character.controlType).toBe('user');
        expect(character.sex).toBe('female');
        expect(character.maxHealth).toBeGreaterThan(0);
    });

    it('brings the profession and the background along with the class, until they are chosen', () => {
        const ranger = choose(firstDraft(), { classId: 'ranger' });
        expect(ranger).toMatchObject({ classId: 'ranger', ...suitedTo('ranger') });

        /* A profession of one's own stays; the background still follows. */
        const innkeeper = choose(ranger, { professionId: 'innkeeper' });
        const wizard = choose(innkeeper, { classId: 'wizard' });
        expect(wizard.professionId).toBe('innkeeper');
        expect(wizard.backgroundId).toBe(suitedTo('wizard').backgroundId);

        const noble = choose(wizard, { backgroundId: 'noble' });
        expect(choose(noble, { classId: 'monk' })).toMatchObject({ professionId: 'innkeeper', backgroundId: 'noble' });
    });

    it('changes nothing else when the race, the figure or the name is chosen', () => {
        const before = choose(firstDraft(), { classId: 'druid' });
        const after = choose(before, { raceId: 'fenhorn', sex: 'male', name: 'Moss' });
        expect(after).toEqual({ ...before, raceId: 'fenhorn', sex: 'male', name: 'Moss' });
    });

    it('has a profession and a background that exist for every class', () => {
        CLASSES.forEach(one => {
            expect(CLASS_GUIDES[one.id]).toBeDefined();
            const suited = suitedTo(one.id);
            expect(ids(PROFESSIONS)).toContain(suited.professionId);
            expect(ids(BACKGROUNDS)).toContain(suited.backgroundId);
            /* And the one the guide names is the one that is used: no silent fallback. */
            expect(suited).toEqual({ professionId: CLASS_GUIDES[one.id].profession, backgroundId: CLASS_GUIDES[one.id].background });
        });
    });

    it('is refused from storage unless everything in it still exists', () => {
        expect(soundDraft(null)).toBeNull();
        expect(soundDraft('elf')).toBeNull();
        expect(soundDraft({ ...firstDraft(), raceId: 'unicorn' })).toBeNull();
        expect(soundDraft({ ...firstDraft(), classId: undefined })).toBeNull();
        const read = soundDraft({ ...firstDraft(), name: 'x'.repeat(80), sex: 'other', ownProfession: 'yes' });
        expect(read).toMatchObject({ sex: 'female', ownProfession: false });
        expect(read!.name).toHaveLength(NAME_LIMIT);
    });
});

describe('names', () => {
    it('are there for every race and both figures, without repeats', () => {
        RACES.forEach(race => (['female', 'male'] as const).forEach(sex => {
            const names = namesFor(race.id, sex);
            expect(NAMES[race.id]).toBeDefined();
            expect(names.length).toBeGreaterThanOrEqual(6);
            expect(new Set(names).size).toBe(names.length);
            names.forEach(name => expect(nameProblem(name)).toBeNull());
        }));
    });

    it('suit the race and the figure, and are the same for the same luck', () => {
        const draft = { raceId: 'dwarf', sex: 'male' as const };
        expect(namesFor('dwarf', 'male')).toContain(suggestName(draft, 3));
        expect(suggestName(draft, 3)).toBe(suggestName(draft, 3));
        expect(namesFor('elf', 'female')).toContain(suggestName({ raceId: 'elf', sex: 'female' }, 12345));
    });

    it('give another name when the suggestion is the one already there', () => {
        const draft = { raceId: 'human', sex: 'female' as const, name: suggestName({ raceId: 'human', sex: 'female' }, 4) };
        expect(anotherName(draft, 4)).not.toBe(draft.name);
        expect(anotherName({ ...draft, name: 'Somebody Else' }, 4)).toBe(draft.name);
    });

    it('are asked for, in plain words, when there is none', () => {
        expect(nameProblem('')).toMatch(/need a name/);
        expect(nameProblem('   ')).toMatch(/need a name/);
        expect(nameProblem('x'.repeat(NAME_LIMIT + 1))).toMatch(/too long/);
        expect(nameProblem(' Wren ')).toBeNull();
    });

    it('are only suggested where none was typed', () => {
        expect(named({ ...firstDraft(), name: 'Wren' }, 5).name).toBe('Wren');
        expect(namesFor('human', 'female')).toContain(named(firstDraft(), 5).name);
    });
});

describe('the quick ways', () => {
    it('offers ready-made characters that can all be made, each different', () => {
        expect(READY_MADE.length).toBeGreaterThanOrEqual(4);
        expect(new Set(ids(READY_MADE)).size).toBe(READY_MADE.length);
        expect(new Set(READY_MADE.map(made => made.classId)).size).toBe(READY_MADE.length);
        READY_MADE.forEach(made => {
            const draft = fromReadyMade(made, '', 2);
            expect(soundDraft(draft)).toEqual(draft);
            expect(namesFor(made.raceId, made.sex)).toContain(draft.name);
            const character = characterOf(draft);
            expect(character.race.id).toBe(made.raceId);
            expect(character.characterClass.id).toBe(made.classId);
            expect(readyMadeOf(draft)).toBe(made);
        });
    });

    it('keeps a name that was typed before a ready-made character was taken', () => {
        expect(fromReadyMade(READY_MADE[1], 'Wilmot', 9).name).toBe('Wilmot');
    });

    it('is no longer the ready-made character once something was changed', () => {
        const draft = fromReadyMade(READY_MADE[0], '', 0);
        expect(readyMadeOf(choose(draft, { raceId: 'orc' }))).toBeUndefined();
    });

    it('surprises with somebody who can be made, named for their people', () => {
        for (let i = 0; i < 40; i++) {
            const draft = surprise(Math.random);
            expect(soundDraft(draft)).toEqual(draft);
            expect(namesFor(draft.raceId, draft.sex)).toContain(draft.name);
            expect(() => characterOf(draft)).not.toThrow();
        }
    });

    it('surprises by the roll: the same rolls, the same character', () => {
        const one = surprise(rolls(0.1, 0.7, 0.3, 0.9, 0.2, 0.6));
        const two = surprise(rolls(0.1, 0.7, 0.3, 0.9, 0.2, 0.6));
        expect(one).toEqual(two);
        /* The highest roll there is still lands inside every list. */
        expect(soundDraft(surprise(() => 0.999999))).not.toBeNull();
        expect(surprise(Math.random, 'Wren').name).toBe('Wren');
    });
});

describe('what is kept when the page is left', () => {
    /* The tests' storage remembers nothing by itself (`test/setup.ts`): here it does. */
    const stored = new Map<string, string>();
    beforeEach(() => {
        stored.clear();
        (window.localStorage.getItem as jest.Mock).mockImplementation((key: string) => stored.get(key) ?? null);
        (window.localStorage.setItem as jest.Mock).mockImplementation((key: string, value: string) => { stored.set(key, value); });
        (window.localStorage.removeItem as jest.Mock).mockImplementation((key: string) => { stored.delete(key); });
    });
    afterAll(() => {
        (['getItem', 'setItem', 'removeItem'] as const).forEach(name => (window.localStorage[name] as jest.Mock).mockReset());
    });

    it('comes back as it was', () => {
        const draft: Draft = choose(choose(firstDraft(), { classId: 'bard', name: 'Linnet' }), { professionId: 'sailor' });
        keepDraft({ draft, step: 3 });
        expect(keptDraft()).toEqual({ draft, step: 3 });
    });

    it('is nothing when nothing was kept, when it was forgotten, or when it is not a draft any more', () => {
        expect(keptDraft()).toBeNull();
        keepDraft({ draft: firstDraft(), step: 1 });
        forgetDraft();
        expect(keptDraft()).toBeNull();
        window.localStorage.setItem('adventures.creator.draft', '{"draft":{"raceId":"gone"},"step":2}');
        expect(keptDraft()).toBeNull();
        window.localStorage.setItem('adventures.creator.draft', 'not json');
        expect(keptDraft()).toBeNull();
    });

    it('is simply not kept where storage refuses', () => {
        (window.localStorage.setItem as jest.Mock).mockImplementation(() => { throw new Error('full'); });
        expect(() => keepDraft({ draft: firstDraft(), step: 1 })).not.toThrow();
        expect(keptDraft()).toBeNull();
    });

    it('never comes back on a step that is not there', () => {
        keepDraft({ draft: firstDraft(), step: 99 });
        expect(keptDraft()!.step).toBe(REVIEW);
        expect(STEPS[REVIEW].id).toBe('review');
    });
});

describe('what the creator says about a character', () => {
    it('says where every attribute comes from, and the parts add up', () => {
        const character = characterOf({ ...firstDraft(), raceId: 'elf', backgroundId: 'noble' });
        const lines = attributeLines(character);
        expect(lines).toHaveLength(6);
        lines.forEach(line => {
            const sum = line.from.reduce((total, part) => total + parseInt(part, 10), 0);
            expect(sum).toBe(line.value);
            expect(line.value).toBe(character.attributes[line.key]);
            expect(line.use.length).toBeGreaterThan(5);
        });
        expect(lines.find(line => line.key === 'dexterity')!.from).toEqual(['1 to begin with', '+2 Elf']);
        expect(lines.find(line => line.key === 'charisma')!.from).toEqual(['1 to begin with', '+1 Noble']);
        expect(lines.find(line => line.key === 'constitution')!.from).toEqual(['1 to begin with', '-1 Elf']);
    });

    it('says a race\'s changes in words, the better before nothing and the worse with a minus', () => {
        expect(attributeChanges({ dexterity: 2, intuition: 1, constitution: -1 })).toEqual(['+2 Dexterity', '-1 Constitution', '+1 Intuition']);
        expect(attributeChanges(undefined)).toEqual([]);
        expect(attributeChanges({ strength: 0 })).toEqual([]);
    });

    it('names a gift only where a rule answers to it', () => {
        expect(raceGifts({ specialAbilities: [], size: 'medium', speed: 6 })).toEqual([]);
        const dwarf = RACES.find(race => race.id === 'dwarf')!;
        expect(raceGifts(dwarf).join(' ')).toMatch(/Tough: \d+ less/);
        expect(raceGifts(dwarf).join(' ')).toMatch(/Sees in the dark: \d+ cells/);
        expect(raceGifts(RACES.find(race => race.id === 'halfling')!)).toContain('Small.');
    });

    it('sums up what the made character really has', () => {
        const fighter = summaryOf(characterOf({ ...firstDraft(), name: 'Wren' }));
        expect(fighter.kind).toBe('Human Fighter');
        expect(fighter.skills).toEqual(expect.arrayContaining(['Melee Weapons']));
        expect(fighter.spells).toEqual([]);
        expect(fighter.outfit.worn.length).toBeGreaterThanOrEqual(3);
        expect(fighter.gold).toBe(PROFESSIONS.find(one => one.id === suitedTo('fighter').professionId)!.startingGold);

        const wizard = characterOf(choose(firstDraft(), { classId: 'wizard' }));
        const said = summaryOf(wizard);
        expect(said.spells).toHaveLength(wizard.knownSpells!.length);
        said.spells.forEach(spell => expect(spell.does.length).toBeGreaterThan(5));
        expect(said.health).toBe(wizard.maxHealth);
        expect(said.health).toBeLessThan(fighter.health);
    });

    /* The lines in `Guidance.ts` are promises about the data: these hold them to it. */
    it('tells the truth about the classes it describes', () => {
        const made = (classId: string) => {
            const character = characterOf(choose(firstDraft(), { classId }));
            return { character, said: summaryOf(character) };
        };
        const health = CLASSES.map(one => made(one.id).said.health);
        expect(made('barbarian').said.health).toBe(Math.max(...health));
        expect(made('wizard').said.health).toBe(Math.min(...health));
        expect(made('fighter').said.outfit.worn.join(' ')).toMatch(/Sword/i);
        expect(made('fighter').said.outfit.worn.join(' ')).toMatch(/Shield|Buckler/i);
        expect(made('ranger').said.outfit.worn.join(' ')).toMatch(/bow/i);
        expect(made('monk').said.outfit.worn.join(' ')).not.toMatch(/mail|leather|armou?r|plate/i);
        const spells = (classId: string) => made(classId).said.spells.map(spell => spell.name).join(', ');
        expect(spells('cleric')).toMatch(/Mending Touch/);
        expect(spells('cleric')).toMatch(/Bless/);
        expect(spells('paladin')).toMatch(/Searing Word/);
        expect(spells('druid')).toMatch(/Web/);
        expect(spells('warlock')).toMatch(/Shadow Bolt/);
        ['fighter', 'rogue', 'barbarian', 'monk'].forEach(classId => expect(spells(classId)).toBe(''));
        CLASSES.forEach(one => expect(CLASS_GUIDES[one.id].play.length).toBeGreaterThan(20));
    });
});
