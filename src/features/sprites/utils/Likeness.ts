/**
 * The flat figure of somebody who has looks of their own (`Character.appearance`): the drawings of
 * their race, with their colors, the nearest of the drawn hairstyles, their beard, horns and tusks,
 * and as tall and broad as they are.
 *
 * A drawing of 32 by 40 has no nose to change, so most of what can be chosen is not seen here. What
 * is seen has to agree with the figure in the world: one with red braids there has red braids here.
 *
 * Every color ends in markup. The catalog has read them all once, and they are looked at again here:
 * what is not a plain color never gets into a drawing.
 */

import { Traits } from '../../../shared/customization';
import { traitsOf } from '../../character-builder/data/Customization';
import { Character } from '../../character-builder/types/Character';
import { headsFor, Hair, RACE_DESIGNS, RaceDesign } from '../data/Races';
import { RaceLook, SpriteSex } from '../types';
import { tint } from './Tint';

const COLOR = /^#[0-9a-f]{6}$/i;
const colorOr = (said: string, otherwise: string): string => (COLOR.test(said) ? said : otherwise);

/** The nearest drawing to each hairstyle of the catalog. One that is not here is drawn as the race's own. */
const HAIR: Record<string, Hair> = {
    none: 'none', shaved: 'none',
    buzz: 'short', crop: 'short', short: 'short', shortMessy: 'short', sidePart: 'short', sweptBack: 'short', undercut: 'short',
    monk: 'short', cornrows: 'short',
    mohawk: 'mohawk', crest: 'mohawk',
    bob: 'bob', shag: 'bob', wavyBob: 'bob', shoulder: 'bob',
    long: 'long', longLayered: 'long', longStraight: 'long', halfUp: 'long', locs: 'long', ringlets: 'long',
    ponytail: 'ponytail', highPonytail: 'ponytail', sideTail: 'ponytail', braid: 'ponytail', sideBraid: 'ponytail',
    topKnot: 'bun', bun: 'bun', twinBuns: 'bun', crownBraid: 'bun',
    braids: 'braids', warriorBraids: 'braids',
    afro: 'curly', curls: 'curly',
    wild: 'wild', spiky: 'wild'
};

const HORNS: Record<string, RaceDesign['hornShape']> = {
    short: 'short', unicorn: 'single', antlers: 'antlers', antlersYoung: 'antlers', antlersBroad: 'antlers'
};

const EARS: Record<string, RaceDesign['ears']> = { round: 'round', short: 'pointed', pointed: 'pointed' };

/** Lips by the paint on them; without any, by how pale or red they are. */
const lipsOf = (traits: Traits): string | undefined =>
    (traits.is('makeup.lips', 'none') ? undefined : traits.color('makeup.lipsColor'));

/** Two colors mixed: 0 the first, 1 the second. */
const mixed = (from: string, to: string, share: number): string => {
    const part = (color: string, shift: number) => (parseInt(color.slice(1), 16) >> shift) & 0xff;
    return `#${[16, 8, 0].map(shift => Math.round(part(from, shift) * (1 - share) + part(to, shift) * share).toString(16).padStart(2, '0')).join('')}`;
};

const skinOf = (traits: Traits, usual: string): string => {
    let skin = colorOr(traits.color('skin.tone'), usual);
    skin = tint(skin, traits.number('skin.brightness') * 0.25 + traits.number('skin.pale') * 0.2);
    skin = mixed(skin, tint(skin, -0.35), traits.number('skin.tan') * 0.7);
    /* Horned folk can have scales as well. From here they are only the color of the skin. */
    const scales = traits.number('skin.scales') * traits.number('skin.scalesHead');
    return mixed(skin, colorOr(traits.color('skin.scaleColor'), skin), scales * 0.8);
};

const hairOf = (traits: Traits, usual: string): string => {
    const hair = tint(colorOr(traits.color('hair.color'), usual), traits.number('hair.intensity') * 0.3);
    /* Age makes it gray by itself, from about where a face has lines. */
    const aged = Math.min(1, Math.max(0, (traits.aged() - 0.5) / 0.4));
    return mixed(hair, '#c4c0ba', Math.max(traits.number('hair.gray'), aged) * 0.9);
};

/** How far a slider is from the usual, as a factor of the size. */
const sized = (traits: Traits, id: string, most: number): number => 1 + traits.share(id) * most;

const between = (least: number, value: number, most: number): number => Math.round(Math.min(most, Math.max(least, value)) * 1000) / 1000;

/** The race's drawing, changed to how this one looks. */
export const designOf = (base: RaceDesign, sex: SpriteSex, traits: Traits): RaceDesign => {
    const race = base.hair[sex];
    const color = hairOf(traits, race.colour || '#4a3020');
    const curls = traits.number('hair.curly') > 0.6 && ['short', 'crop', 'shortMessy'].includes(traits.choice('hair.style'));
    const style = curls ? 'curly' : HAIR[traits.choice('hair.style')] ?? race.style;
    const hair = {
        style, colour: color,
        shine: traits.number('hair.highlights') > 0.3 ? colorOr(traits.color('hair.highlightColor'), tint(color, 0.22)) : tint(color, 0.22)
    };

    const [beard, goatee, mustache] = ['hair.beard', 'hair.goatee', 'hair.mustache'].map(id => traits.choice(id));
    const bearded = beard && !['none', 'stubble', 'chinStrap'].includes(beard);
    const some = bearded || [goatee, mustache].some(one => one && one !== 'none');
    const beardColor = traits.on('hair.beardOwnColor') ? colorOr(traits.color('hair.beardColor'), color) : color;

    const skin = skinOf(traits, base.skin);
    const horned = traits.choice('species.horns') || 'none';
    const hornColor = colorOr(traits.color('species.hornColor'), '#e0d4b8');
    const eyes = colorOr(traits.color('eyes.color'), base.eyes);
    const large = traits.share('face.eyeSize');
    const scales = colorOr(traits.color('skin.scaleColor'), '#4a4248');
    const looks = { scales, shade: tint(scales, -0.28), belly: colorOr(traits.color('skin.scaleBelly'), '#e89050') };

    return {
        ...base,
        skin,
        shade: tint(skin, -0.12),
        ears: EARS[traits.choice('face.earStyle')] ?? base.ears,
        eyes,
        leftEye: traits.on('eyes.different') ? colorOr(traits.color('eyes.color2'), eyes) : undefined,
        bigEyes: base.bigEyes ? large > -0.6 : large > 0.6,
        solidEyes: traits.is('eyes.pupil', 'none'),
        hair: { female: hair, male: hair },
        beard: some ? { colour: beardColor, size: bearded && beard !== 'short' && beard !== 'pointed' ? 'full' : 'small', anyone: true } : undefined,
        tusks: !['none', ''].includes(traits.choice('eyes.tusks')),
        horns: base.dragon || horned === 'none' ? undefined : hornColor,
        hornShape: HORNS[horned],
        dragon: base.dragon ? { female: looks, male: looks, horns: hornColor, hornless: horned === 'none' } : undefined,
        freckles: traits.number('skin.freckles') > 0.25,
        mouth: colorOr(lipsOf(traits) ?? '', '#9a4a3a'),
        build: {
            height: between(base.build.height * 0.85, base.build.height * sized(traits, 'body.height', 0.12), base.build.height * 1.15),
            width: between(
                base.build.width * 0.82,
                base.build.width * sized(traits, 'body.weight', 0.16) * sized(traits, 'body.build', 0.07) * sized(traits, 'body.muscle', 0.04),
                base.build.width * 1.28)
        }
    };
};

/** Drawings that were made already. A slider that is dragged makes many, so the oldest go. */
const drawn = new Map<string, RaceLook>();
const MOST_DRAWN = 240;

/** Their race's share of a figure in their own looks, or null for whoever has none: they are drawn as the race is. */
export const ownLook = (character: Pick<Character, 'race' | 'appearance'>, sex: SpriteSex): RaceLook | null => {
    const base = character.appearance && RACE_DESIGNS.find(one => one.id === character.race?.id);
    const traits = base && traitsOf(base.id, sex, character.appearance!);
    if (!base || !traits) return null;
    const design = designOf(base, sex, traits);
    const key = JSON.stringify([sex, design]);
    const before = drawn.get(key);
    if (before) return before;
    const heads = headsFor(design, sex);
    const look: RaceLook = { id: base.id, name: base.name, heads: { female: heads, male: heads }, build: design.build, skin: design.dragon?.[sex].scales ?? design.skin };
    if (drawn.size >= MOST_DRAWN) drawn.delete(drawn.keys().next().value!);
    drawn.set(key, look);
    return look;
};
