/**
 * Looks as the game uses them (`utils/Appearances.ts`, `data/Customization.ts`): the catalog with what this
 * game adds to it, what stays of somebody who becomes somebody else, and chance.
 */

import { validate } from '../../../shared/customization';
import { createRng } from '../../../shared/utils/Rng';
import { adjustment } from '../../../test/looks';
import { customization, customizationText, GAME_CUSTOMIZATION, traitsOf } from '../data/Customization';
import { RACES } from '../data/Races';
import { READY_MADE } from '../data/ReadyMade';
import { carriedOver, chanceLooks, configOf, hasLooks, looksFor, usualLooks, withOwnLooks, withSex } from '../utils/Appearances';
import { CharacterStorage } from '../utils/CharacterStorage';
import { characterOf, choose, firstDraft, fromReadyMade, soundDraft, surprise } from '../utils/Creation';

const SEXES = ['female', 'male'] as const;
const tallest = (raceId: string, sex: 'female' | 'male') => adjustment(raceId, sex, 'body.height').max;
const everybody = RACES.flatMap(race => SEXES.map(sex => ({ raceId: race.id, sex })));

describe('the catalog of this game', () => {
    it('is without a mistake, and knows every race that can be played', () => {
        expect(customization().problems).toEqual([]);
        RACES.forEach(race => expect(hasLooks(race.id)).toBe(true));
        expect(hasLooks('goblin')).toBe(false);
        expect(traitsOf('goblin', 'female', usualLooks())).toBeNull();
    });

    it('gives the engine the same text that is read here', () => {
        expect(JSON.parse(customizationText())).toEqual(GAME_CUSTOMIZATION);
    });

    it('has the usual looks that this game has always drawn', () => {
        const hair = (raceId: string, sex: string) => traitsOf(raceId, sex, usualLooks())!.color('hair.color');
        expect(hair('human', 'female')).toBe('#7a3b1f');
        expect(hair('dwarf', 'female')).toBe('#b5542a');
        expect(hair('dwarf', 'male')).toBe('#8a4a22');
        expect(traitsOf('orc', 'male', usualLooks())!.choice('hair.style')).toBe('mohawk');
    });
});

describe('looks from outside', () => {
    it('keep only what somebody of this race can have, in its range', () => {
        const read = looksFor({ raceId: 'human', sex: 'female' }, {
            v: 1, seed: 5,
            set: { 'body.height': 9000, 'hair.style': 'braid', 'hair.color': '#C45A26', 'species.horns': 'ram', 'eyes.color': 'url(x)', 'no.such': 1 }
        });
        expect(read).toEqual({ v: 1, seed: 5, set: { 'body.height': tallest('human', 'female'), 'hair.style': 'braid', 'hair.color': '#c45a26' } });
        expect(looksFor({ raceId: 'human', sex: 'female' }, 'elf')).toBeUndefined();
        expect(looksFor({ raceId: 'goblin', sex: 'female' }, usualLooks())).toBeUndefined();
    });
});

describe('somebody who becomes somebody else', () => {
    const elf = { raceId: 'elf', sex: 'female' as const };

    it('stays tall among others, and keeps the hair but not the ears', () => {
        const looks = { v: 1 as const, seed: 9, set: { 'body.height': tallest('elf', 'female'), 'hair.color': '#2f6b4a', 'face.earStyle': 'leaf' } };
        const dwarf = carriedOver(looks, elf, { raceId: 'dwarf', sex: 'female' });
        expect(dwarf).toEqual({ v: 1, seed: 9, set: { 'body.height': tallest('dwarf', 'female'), 'hair.color': '#2f6b4a' } });
        expect(carriedOver(looks, elf, elf)).toBe(looks);
    });

    it('follows the race and the figure in a draft, and is left alone by everything else', () => {
        const draft = choose(choose(firstDraft(), { raceId: 'elf' }), { appearance: { v: 1, seed: 9, set: { 'body.height': tallest('elf', 'female') } } });
        expect(choose(draft, { classId: 'wizard', name: 'Ash' }).appearance).toBe(draft.appearance);
        expect(choose(draft, { sex: 'male' }).appearance.set).toEqual({ 'body.height': tallest('elf', 'male') });
        expect(choose(draft, { raceId: 'gnome' }).appearance.set).toEqual({ 'body.height': tallest('gnome', 'female') });
        /* The editor says both at once: then the looks are those of the other figure already. */
        const both = { v: 1 as const, seed: 9, set: { 'body.height': 190 } };
        expect(choose(draft, { sex: 'male', appearance: both }).appearance).toBe(both);
    });

    it('is drawn as the other sex from the sheet, with what still suits them', () => {
        const one = characterOf({ ...firstDraft(), appearance: { v: 1, seed: 3, set: { 'body.height': tallest('human', 'female'), 'hair.beard': 'full' } } });
        const other = withSex(one, 'female', 'male');
        expect(other.sex).toBe('male');
        expect(other.appearance!.set).toEqual({ 'body.height': tallest('human', 'male'), 'hair.beard': 'full' });
        const old = { ...one, appearance: undefined };
        expect('appearance' in withSex(old, 'female', 'male') && withSex(old, 'female', 'male').appearance).toBeFalsy();
    });
});

describe('chance', () => {
    it('gives the same person for the same seed, and another for another', () => {
        everybody.forEach(kin => {
            expect(chanceLooks(kin, 77)).toEqual(chanceLooks(kin, 77));
            expect(chanceLooks(kin, 78).set).not.toEqual(chanceLooks(kin, 77).set);
        });
    });

    it('makes nobody who cannot be, and nobody who bleeds', () => {
        everybody.forEach(kin => {
            for (let seed = 0; seed < 25; seed++) {
                const looks = chanceLooks(kin, seed * 7919, 1);
                expect(validate(configOf(kin, looks), customization())).toEqual([]);
                expect(looksFor(kin, looks)).toEqual(looks);
                ['skin.wounds', 'skin.blood'].forEach(id => expect(looks.set[id]).toBeUndefined());
            }
        });
    });

    it('gives whoever the world makes looks of their own by its stream, and moves that stream not at all', () => {
        const made = () => {
            const rng = createRng('somebody');
            const one = CharacterStorage.createBaseCharacter('Bram', 'ai', 'orc', 'fighter', 'soldier', 'soldier', '');
            one.sex = 'male';
            withOwnLooks(one, rng);
            return { looks: one.appearance, next: rng.next() };
        };
        expect(made()).toEqual(made());
        expect(made().next).toBe(createRng('somebody').next());
        expect(Object.keys(made().looks!.set).length).toBeGreaterThan(20);
    });
});

describe('a character that is made', () => {
    it('has the looks of the draft, and a draft from before there were any has the usual ones', () => {
        const draft = surprise(Math.random);
        expect(characterOf(draft).appearance).toBe(draft.appearance);
        expect(soundDraft({ ...firstDraft(), appearance: undefined })).toEqual(firstDraft());
        expect(soundDraft({ ...firstDraft(), appearance: { set: { 'body.height': '9', 'x"': 1 } } })!.appearance.set).toEqual({});
    });

    it('is ready with a face of their own, in which everything means something', () => {
        READY_MADE.forEach(made => {
            const { appearance } = fromReadyMade(made, '', 0);
            expect(Object.keys(appearance.set)).toEqual(Object.keys(made.looks.set));
            expect(validate(configOf(made, appearance), customization())).toEqual([]);
            expect(Object.keys(appearance.set).length).toBeGreaterThan(12);
        });
        expect(new Set(READY_MADE.map(made => made.looks.seed)).size).toBe(READY_MADE.length);
    });
});
