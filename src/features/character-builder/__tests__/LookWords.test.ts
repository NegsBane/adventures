/** What a slider says (`utils/LookWords.ts`), in words for players. */

import { Feature } from '../../../shared/customization';
import { adjustment } from '../../../test/looks';
import { sliderWords, stepOf } from '../utils/LookWords';

const slider = (over: Partial<Feature>): Feature => ({ ...adjustment('human', 'female', 'body.fat'), min: -1, max: 1, default: 0, step: 0, unit: '', low: '', high: '', ...over });

it('says sizes in centimeters and kilograms, and in feet and pounds besides', () => {
    expect(sliderWords(slider({ unit: 'cm', min: 100, max: 220 }), 183)).toEqual({ text: '183 cm', also: '6 ft 0 in' });
    expect(sliderWords(slider({ unit: 'kg', min: 20, max: 220 }), 70)).toEqual({ text: '70 kg', also: '154 lb' });
    expect(sliderWords(slider({ unit: 'years', min: 18, max: 90 }), 30).text).toBe('30 years');
    expect(sliderWords(slider({ unit: '°', min: -180, max: 180 }), -20).text).toBe('-20°');
});

it('says how far from the usual, and calls the ends by their names', () => {
    const wide = slider({ low: 'Slight', high: 'Massive', default: 0.5 });
    expect([-1, -0.25, 0.5, 0.75, 1].map(value => sliderWords(wide, value).text)).toEqual(['Slight', '−50', 'Usual', '+50', 'Massive']);
    const share = slider({ min: 0, default: 0.2 });
    expect([0, 0.2, 0.35, 1].map(value => sliderWords(share, value).text)).toEqual(['None', 'Usual', '35%', '100%']);
    expect(sliderWords(slider({ min: 0.05, max: 3, default: 1 }), 1.5).text).toBe('150%');
});

it('has steps that can be felt', () => {
    expect(stepOf(slider({ step: 1 }))).toBe(1);
    expect(stepOf(slider({}))).toBe(0.01);
    expect(stepOf(slider({ min: 0 }))).toBe(0.01);
});
