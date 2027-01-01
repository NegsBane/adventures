/**
 * Somebody's appearance (`utils/Looks.ts`): what gets through from outside, and what the engine is told.
 */

import { bodyOf, soundAppearance } from '../utils/Looks';
import { CharacterStorage } from '../utils/CharacterStorage';

describe('an appearance from outside', () => {
    it('keeps numbers, words, colors and layers, and nothing else', () => {
        const picture = 'data:image/png;base64,iVBORw0KGgo=';
        const read = soundAppearance({
            v: 9, seed: 12.7, extra: 1,
            set: {
                'body.height': 180, 'hair.style': 'long', 'hair.color': '#C45A26', 'hair.physics': false,
                'skin.bad': '"/><script>', 'body.weight': Infinity, '<b>': 1, 'body.deep': { a: 1 },
                'deco.tattoos': [{ design: 'rose', size: 0.5, picture, note: 'url(x)' }, 'no', null]
            }
        });
        expect(read).toEqual({
            v: 1, seed: 12,
            set: {
                'body.height': 180, 'hair.style': 'long', 'hair.color': '#C45A26', 'hair.physics': false,
                'deco.tattoos': [{ design: 'rose', size: 0.5, picture }]
            }
        });
    });

    it('is none if there is nothing to read', () => {
        [undefined, null, 5, 'elf', {}, { set: [] }].forEach(one => expect(soundAppearance(one)).toBeUndefined());
    });
});

describe('the body the engine is told of', () => {
    it('is of their race and sex, and stays the same for whoever never chose', () => {
        const old = CharacterStorage.createBaseCharacter('Wren', 'user', 'dwarf', 'fighter', 'soldier', 'soldier', '');
        old.sex = 'male';
        expect(bodyOf(old)).toMatchObject({ v: 1, species: 'dwarf', sex: 'male', set: {} });
        expect(bodyOf(old).seed).toBe(bodyOf({ ...old }).seed);
        /* A fenhorn from then stays green; those who are made now begin blue-gray. */
        const green = CharacterStorage.createBaseCharacter('Fen', 'user', 'fenhorn', 'fighter', 'soldier', 'soldier', '');
        expect(bodyOf(green).set).toMatchObject({ 'skin.tone': '#8fb8ae' });
        expect(bodyOf({ ...green, appearance: { v: 1, seed: 1, set: {} } }).set).toEqual({});
        expect(bodyOf({ ...old, appearance: { v: 1, seed: 3, set: { 'body.muscle': 1 } } })).toMatchObject({ seed: 3, set: { 'body.muscle': 1 } });
    });
});
