/**
 * The figure rig: which parts are drawn, in what order, inside which bones, and how they move —
 * for every race, class and sex.
 */

import { render, screen } from '@testing-library/react';
import { assemble, animationCss, chainOf, scopeOf, facingFor, viewOf, LAYERS } from '../utils/Rig';
import { Sprite } from '../components/Sprite';
import { RACE_LOOKS, raceLook } from '../data/Races';
import { CLASS_DESIGNS, classLook } from '../data/Classes';
import { SpriteAnimationName, SpriteSex, View } from '../types';

const SEXES: SpriteSex[] = ['female', 'male'];
const ANIMATIONS: SpriteAnimationName[] = ['idle', 'travel', 'melee', 'cast', 'skill'];

describe('the rig', () => {
    it('hangs a part from every bone above its own, root first', () => {
        expect(chainOf('sparkleA')).toEqual(['body', 'armFront', 'held', 'sparkleA']);
        expect(chainOf('hairBack')).toEqual(['body', 'head', 'hairBack']);
        expect(chainOf('shadow')).toEqual(['shadow']);
    });

    it('lays the race’s head and the class’s body together, back to front', () => {
        const order = assemble(raceLook('human'), 'female', classLook('sorcerer', 'female')).map(part => part.layer);
        expect(order).toEqual(LAYERS.map(one => one.layer).filter(layer => order.includes(layer)));
        /* Long hair behind the body, the face in front of it. */
        expect(order.indexOf('hairBack')).toBeLessThan(order.indexOf('torso'));
        expect(order.indexOf('head')).toBeGreaterThan(order.indexOf('torso'));
    });

    it('draws every race, class and sex with a head, a body and both arms', () => {
        RACE_LOOKS.forEach(race => CLASS_DESIGNS.forEach(design => SEXES.forEach(sex => {
            const layers = assemble(race, sex, classLook(design.id, sex)).map(part => part.layer);
            expect(layers).toEqual(expect.arrayContaining(['head', 'eyes', 'torso', 'robe', 'armFront', 'armBack', 'legFront']));
        })));
    });

    it('cuts a class differently for her and for him, and a head too', () => {
        CLASS_DESIGNS.forEach(design => {
            expect(classLook(design.id, 'female').parts.front.torso).not.toBe(classLook(design.id, 'male').parts.front.torso);
        });
        RACE_LOOKS.forEach(race => expect(race.heads.female.front.head).not.toBe(race.heads.male.front.head));
    });

    it('gives every class all five animations', () => {
        CLASS_DESIGNS.forEach(design => SEXES.forEach(sex => {
            const look = classLook(design.id, sex);
            ANIMATIONS.forEach(name => expect(look.animations[name].tracks.length).toBeGreaterThan(0));
        }));
    });

    it('fights the way the class does: a swing, a shot, a punch', () => {
        const bones = (id: string) => classLook(id, 'male').animations.melee.tracks.map(track => track.bone);
        expect(bones('fighter')).toContain('slash');
        expect(bones('ranger')).toContain('arrow');
        expect(classLook('ranger', 'male').parts.front.arrow).toBeDefined();
        expect(classLook('monk', 'male').animations.melee.duration).toBe(1000);
    });

    it('writes keyframes for each moving bone, on every group for it, and stills them for reduced motion', () => {
        const css = animationCss('sprite-x', classLook('sorcerer', 'female').animations.idle);
        expect(css).toContain('@keyframes sprite-x-head');
        expect(css).toContain('.sprite-x .bone-eyes { animation: sprite-x-eyes 4300ms linear 0ms infinite; }');
        expect(css).toContain('.sprite-x .bone-sparkleB { animation: sprite-x-sparkleB 1800ms ease-out -900ms infinite; }');
        expect(css).toContain('transform-origin: 16px 19px');
        expect(css).toContain('prefers-reduced-motion');
    });

    it('keeps a sword’s magic out of sight until it is called on, and turns it where it glows', () => {
        const look = classLook('fighter', 'male');
        const css = animationCss('sprite-f', look.animations.idle, { pivots: look.pivots.front, glowsAtRest: false });
        expect(css).toMatch(/\.sprite-f \.bone-glow, \.sprite-f \.bone-sparkleA, \.sprite-f \.bone-sparkleB \{ opacity: 0; \}/);
        expect(css).toContain(`.sprite-f .bone-glow { transform-box: view-box; transform-origin: ${look.pivots.front.glow![0]}px`);
    });

    it('keeps a loop in time with the clock, so a figure drawn afresh carries on mid-stride', () => {
        const walk = classLook('fighter', 'male').animations.travel;
        const css = animationCss('sprite-w', walk, { clock: 480_240 });
        /* 480,240 ms is a thousand 480 ms cycles and 240 ms more: half-way through the stride. */
        expect(css).toContain('.sprite-w .bone-legFront { animation: sprite-w-legFront 480ms ease-in-out -240ms infinite; }');
        expect(animationCss('sprite-w', walk)).toContain('sprite-w-legFront 480ms ease-in-out 0ms infinite');
    });

    it('makes a usable CSS name out of a React id', () => {
        expect(scopeOf(':r1:')).toBe('sprite-r1');
    });
});

describe('facing the way it goes', () => {
    const VIEWS: View[] = ['front', 'back', 'side'];

    it('faces down, up, or in profile for anything with a sideways part', () => {
        expect(facingFor(0, 1)).toBe('front');
        expect(facingFor(0, -1)).toBe('back');
        expect(facingFor(-1, 0)).toBe('left');
        expect(facingFor(1, -1)).toBe('right');
        expect(facingFor(-1, 1)).toBe('left');
    });

    it('draws the back turned round and the right profile as the left one mirrored', () => {
        expect(viewOf('back')).toEqual({ view: 'back', mirrored: true });
        expect(viewOf('left')).toEqual({ view: 'side', mirrored: false });
        expect(viewOf('right')).toEqual({ view: 'side', mirrored: true });
    });

    it('has every race, class and sex from every side, with no face from behind', () => {
        RACE_LOOKS.forEach(race => CLASS_DESIGNS.forEach(design => SEXES.forEach(sex => VIEWS.forEach(view => {
            const layers = assemble(race, sex, classLook(design.id, sex), view).map(part => part.layer);
            expect(layers).toEqual(expect.arrayContaining(['head', 'torso', 'robe', 'armFront', 'legFront']));
            expect(layers.includes('eyes')).toBe(view !== 'back');
        }))));
    });

    it('hangs long hair and a cloak over the back from behind, and behind the body from the front', () => {
        const order = (view: View) => assemble(raceLook('human'), 'female', classLook('ranger', 'female'), view)
            .map(part => part.layer);
        expect(order('front').indexOf('hairBack')).toBeLessThan(order('front').indexOf('torso'));
        expect(order('back').indexOf('hairBack')).toBeGreaterThan(order('back').indexOf('torso'));
        expect(order('back').indexOf('cape')).toBeGreaterThan(order('back').indexOf('torso'));
    });

    it('walks with its legs striding in profile', () => {
        const side = classLook('fighter', 'male').walks.side;
        const legs = side.tracks.find(track => track.bone === 'legFront')!;
        expect(Math.max(...legs.keys.map(key => Math.abs(key.rotate ?? 0)))).toBeGreaterThanOrEqual(20);
    });

    it('turns and mirrors the figure for a walk to the right, and looks ahead from the front otherwise', () => {
        const { container, rerender } = render(<Sprite race={raceLook('elf')} sex="male"
            look={classLook('wizard', 'male')} animation="travel" facing="right" width={64} />);
        expect(container.querySelector('svg')!.getAttribute('data-facing')).toBe('right');
        expect(container.querySelector('svg > g')!.getAttribute('transform')).toContain('scale(-0.94 1.04)');
        rerender(<Sprite race={raceLook('elf')} sex="male" look={classLook('wizard', 'male')}
            animation="idle" facing="right" width={64} />);
        expect(container.querySelector('svg')!.getAttribute('data-facing')).toBe('front');
    });
});

describe('the figure', () => {
    it('draws a human female sorcerer, idle, with every part inside its bones', () => {
        const { container } = render(
            <Sprite race={raceLook('human')} sex="female" look={classLook('sorcerer', 'female')} width={64} />);
        expect(screen.getByRole('img', { name: 'Human female Sorcerer, idle' })).toBeInTheDocument();
        expect(container.querySelector('svg')!.getAttribute('height')).toBe('80');
        const held = container.querySelector('[data-layer="held"]')!;
        expect(held.closest('.bone-held')!.parentElement!.closest('.bone-armFront')).not.toBeNull();
    });

    it('stands a dwarf shorter and broader, from the feet', () => {
        const { container } = render(
            <Sprite race={raceLook('dwarf')} sex="male" look={classLook('fighter', 'male')} animation="melee" width={64} />);
        expect(container.querySelector('svg > g')!.getAttribute('transform')).toContain('scale(1.12 0.84)');
        expect(screen.getByRole('img', { name: 'Dwarf male Fighter, melee' })).toBeInTheDocument();
    });
});
