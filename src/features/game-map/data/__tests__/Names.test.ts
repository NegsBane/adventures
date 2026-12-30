/**
 * Names, and what they say of whoever has them.
 *
 * "Wulfgilssson" had one s too many, a woman was somebody's *son*, and a pedlar called Edda was "he"
 * in the note on her cart. The names are built from parts, so all of it can be asked of thousands.
 */

import { createRng } from '../../../../shared/utils/Rng';
import { SERVICE_ROLES, serviceFor } from '../../../trade/utils/Services';
import { leaningOfName, personName, sexOfName } from '../Names';
import { pronounOf, saidOf } from '../Pronouns';

const names = Array.from({ length: 4000 }, (_, at) => personName(createRng(`name:${at}`)));

it('never doubles the s of a father whose name ends in one', () => {
    expect(names.filter(name => /s{3}/.test(name))).toEqual([]);
    expect(names.some(name => /gilsson$|gilsdottir$/.test(name))).toBe(true);
});

it('calls a daughter a daughter, and a son a son', () => {
    names.forEach(name => {
        if (/dottir$/.test(name)) expect([name, leaningOfName(name)]).toEqual([name, 'feminine']);
        if (/sson$/.test(name)) expect([name, leaningOfName(name)]).not.toEqual([name, 'feminine']);
    });
});

it('reads off a name whether it is a woman’s or a man’s, as it was made', () => {
    (['feminine', 'masculine'] as const).forEach(leaning => {
        for (let at = 0; at < 1500; at++) {
            const name = personName(createRng(`${leaning}:${at}`), [], leaning);
            expect([name, leaningOfName(name)]).toEqual([name, leaning]);
        }
    });
});

it('leaves only a few names that say neither, and those are always the same person', () => {
    expect(names.filter(name => leaningOfName(name) === undefined).length).toBeLessThan(names.length * 0.03);
    expect(sexOfName('Fen Ashby')).toBe(sexOfName('Fen Ashby'));
});

it('says he, she or they of the person it is said of', () => {
    const text = '{They} [buys|buy] game, and {their} dog knows {them}.';
    expect(saidOf(text, { name: 'Edda Ashby' })).toBe('She buys game, and her dog knows her.');
    expect(saidOf(text, { name: 'Wulfstan Ashby' })).toBe('He buys game, and his dog knows him.');
    expect(saidOf(text)).toBe('They buy game, and their dog knows them.');
    expect(pronounOf({ name: 'Wulfstan', title: 'a woman with a basket' })).toBe('female');
});

/** Every trade's note is read about a woman and about somebody unknown: no "he" may be left in it. */
it('has no trade whose keeper is always a man', () => {
    SERVICE_ROLES.forEach(role => {
        const note = serviceFor(role)!.note;
        [saidOf(note, { name: 'Edda Ashby' }), saidOf(note)].forEach(said => {
            expect(said).not.toMatch(/\b([Hh]e|[Hh]is|[Hh]im)\b/);
            expect(said).not.toMatch(/[{}[\]]/);
        });
    });
});
