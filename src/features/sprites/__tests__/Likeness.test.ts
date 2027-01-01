/**
 * The flat figures of people with looks of their own (`utils/Likeness.ts`): what of the looks is seen in
 * them, and that nothing gets into a drawing that is not a plain color.
 */

import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { AppearanceValue } from '../../character-builder/types/Appearance';
import { chanceLooks } from '../../character-builder/utils/Appearances';
import { adjustment } from '../../../test/looks';
import { RACE_DESIGNS } from '../data/Races';
import { figureOf } from '../utils/Figures';

const one = (raceId: string, sex: 'female' | 'male', set?: Record<string, AppearanceValue>) => {
    const made = CharacterStorage.createBaseCharacter('Wren', 'user', raceId, 'fighter', 'soldier', 'soldier', '');
    made.sex = sex;
    if (set) made.appearance = { v: 1, seed: 1, set };
    return figureOf(made)!;
};
const drawing = (figure: ReturnType<typeof one>, view: 'front' | 'back' | 'side' = 'front') => Object.values(figure.race.heads[figure.sex][view]).join('');

describe('a flat figure with looks of its own', () => {
    it('is drawn as its race for whoever never chose', () => {
        expect(one('elf', 'female').race).toBe(one('elf', 'female').race);
        expect(one('elf', 'female').race.skin).toBeUndefined();
    });

    it('has their skin, on the face and on the hands, their hair and their eyes, from every side', () => {
        const figure = one('human', 'female', { 'skin.tone': '#6a3e27', 'hair.color': '#2f6b4a', 'hair.style': 'mohawk', 'eyes.different': true, 'eyes.color': '#2c5a9a', 'eyes.color2': '#c42a2a' });
        ['#6a3e27', '#2f6b4a', '#2c5a9a', '#c42a2a'].forEach(color => expect(drawing(figure)).toContain(color));
        expect(drawing(figure, 'back')).toContain('#2f6b4a');
        expect(drawing(figure, 'side')).toContain('#6a3e27');
        expect(Object.values(figure.look.parts.front).join('')).toContain('#6a3e27');
        expect(figure.race.heads.female.front.hairBack).toBeUndefined();
    });

    it('has a beard on whoever wants one, and none on a dwarf who does not', () => {
        const beard = 'C9.6 19.6 12 24.4 16 25.4';
        expect(drawing(one('elf', 'female', { 'hair.beard': 'long' }))).toContain(beard);
        expect(drawing(one('dwarf', 'male'))).toContain(beard);
        expect(drawing(one('dwarf', 'male', { 'hair.beard': 'none', 'hair.mustache': 'none' }))).not.toContain(beard);
        expect(drawing(one('dwarf', 'male', {}))).toContain(beard);
    });

    it('has horns, tusks and scales as they are', () => {
        expect(drawing(one('fenhorn', 'male', { 'species.horns': 'none' }))).not.toContain('#e0d4b8');
        expect(drawing(one('fenhorn', 'male', { 'species.horns': 'antlers', 'species.hornColor': '#8a7454' }))).toMatch(/stroke="#8a7454"/);
        expect(drawing(one('orc', 'male', {}))).toContain('#f4ecd8');
        expect(drawing(one('orc', 'male', { 'eyes.tusks': 'none' }))).not.toContain('#f4ecd8');
        const dragon = one('cinderscale', 'male', { 'skin.scaleColor': '#2c5a7a', 'species.horns': 'none' });
        expect(drawing(dragon)).toContain('#2c5a7a');
        expect(drawing(dragon)).not.toContain('#4a3a30');
        expect(dragon.race.skin).toBe('#2c5a7a');
    });

    it('is as tall and as broad as they are, but still of their people', () => {
        const { max, default: middle, min } = adjustment('elf', 'male', 'body.height');
        const [tall, usual, short] = [max, middle as number, min].map(height => one('elf', 'male', { 'body.height': height }).race.build);
        const elf = RACE_DESIGNS.find(design => design.id === 'elf')!.build;
        expect(usual).toEqual(elf);
        expect(tall.height).toBeGreaterThan(elf.height);
        expect(short.height).toBeLessThan(elf.height);
        expect(one('elf', 'male', { 'body.weight': adjustment('elf', 'male', 'body.weight').max, 'body.build': 1 }).race.build.width).toBeGreaterThan(elf.width);
    });

    it('goes gray with age', () => {
        const young = one('human', 'male', { 'hair.color': '#1a1512' });
        const old = one('human', 'male', { 'hair.color': '#1a1512', 'general.age': 90 });
        expect(drawing(young)).toContain('#1a1512');
        expect(drawing(old)).not.toContain('#1a1512');
    });

    it('never has anything in it that is not a color', () => {
        const bad = '"/><script>alert(1)</script>';
        const figure = one('fenhorn', 'female', Object.fromEntries(
            ['skin.tone', 'hair.color', 'eyes.color', 'species.hornColor', 'hair.style', 'makeup.lips', 'makeup.lipsColor', 'skin.scaleColor', 'body.height', 'hair.beardColor'].map(id => [id, bad])));
        expect(drawing(figure)).not.toContain('script');
        expect(drawing(figure)).not.toMatch(/NaN|undefined/);
    });

    it('can draw everybody that chance makes', () => {
        RACE_DESIGNS.forEach(({ id }) => (['female', 'male'] as const).forEach(sex => {
            for (let seed = 1; seed < 12; seed++) {
                const figure = one(id, sex, chanceLooks({ raceId: id, sex }, seed, 1).set);
                (['front', 'back', 'side'] as const).forEach(view => expect(drawing(figure, view)).not.toMatch(/NaN|undefined/));
            }
        }));
    });
});
