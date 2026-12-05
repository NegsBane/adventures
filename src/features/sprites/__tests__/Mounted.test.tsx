/**
 * The party on horseback and afloat: each horse, mule and hull its own drawing, with the rider
 * aboard, standing or under way, turned the way the party is going.
 */

import { render } from '@testing-library/react';
import { MountedFigure } from '../components/MountedFigure';
import { FigureLayer } from '../components/FigureLayer';
import { conveyanceLook } from '../data/Conveyances';
import { CONVEYANCES as ALL_CONVEYANCES } from '../../party/types/Conveyance';
import { classLook } from '../data/Classes';
import { raceLook } from '../data/Races';
import { Figure } from '../utils/Figures';

/* What a party rides or sails. A cart is never ridden, so it is never drawn under anybody. */
const CONVEYANCES = ALL_CONVEYANCES.flatMap(one => (one.kind === 'cart' ? [] : [{ ...one, kind: one.kind }]));

const rider: Figure = { race: raceLook('human'), look: classLook('ranger', 'female'), sex: 'female' };

describe('conveyanceLook', () => {
    it('draws every horse, mule and boat in the catalogue as its own', () => {
        const looks = CONVEYANCES.map(one => conveyanceLook(one.id, one.kind));
        expect(looks.map(look => look.id)).toEqual(CONVEYANCES.map(one => one.id));
        expect(new Set(looks.map(look => look.body)).size).toBe(CONVEYANCES.length);
        CONVEYANCES.forEach(one =>
            expect(conveyanceLook(one.id, one.kind).family).toBe(one.kind === 'boat' ? 'boat' : 'beast'));
    });

    it('draws one added later as its kind rather than nothing', () => {
        expect(conveyanceLook('war_galley', 'boat').id).toBe('fishing_boat');
        expect(conveyanceLook('destrier', 'mount').id).toBe('riding_horse');
    });
});

describe('MountedFigure', () => {
    const draw = (id: string, kind: 'boat' | 'mount', moving: boolean, side: 'left' | 'right') => render(
        <MountedFigure conveyance={{ id, kind }} rider={rider} tile={64} moving={moving} side={side} />
    ).container;

    it('walks under way and stands otherwise', () => {
        expect(draw('riding_horse', 'mount', true, 'left').querySelector('.conveyance-figure.beast.travel .cv-leg-a')).not.toBeNull();
        expect(draw('riding_horse', 'mount', false, 'left').querySelector('.conveyance-figure.beast.idle .cv-head')).not.toBeNull();
        expect(draw('coastal_cog', 'boat', true, 'left').querySelector('.conveyance-figure.boat.travel .cv-wake')).not.toBeNull();
    });

    it('carries the rider, in a saddle or on a deck, without a shadow of their own', () => {
        const horse = draw('riding_horse', 'mount', false, 'left');
        const sprite = horse.querySelector('.cv-body svg.sprite')!;
        expect(sprite.getAttribute('aria-label')).toBe('Human female Ranger, riding');
        expect(sprite.querySelector('[data-layer="shadow"]')).toBeNull();
        expect(draw('fishing_boat', 'boat', false, 'left').querySelector('.cv-body svg.sprite')).not.toBeNull();
    });

    it('faces left as drawn, and is turned round to face right', () => {
        const turned = (container: HTMLElement) =>
            container.querySelector('.conveyance-figure > svg > g')!.getAttribute('transform');
        expect(turned(draw('pack_mules', 'mount', true, 'left'))).toBeNull();
        expect(turned(draw('pack_mules', 'mount', true, 'right'))).toContain('scale(-1 1)');
    });

    it('is drawn empty under a rider the figures cannot draw', () => {
        const { container } = render(
            <MountedFigure conveyance={{ id: 'fishing_boat', kind: 'boat' }} rider={null} tile={64} moving={false} side="left" />
        );
        expect(container.querySelector('.conveyance-figure')).not.toBeNull();
        expect(container.querySelector('svg.sprite')).toBeNull();
    });

    it('rides in the figure layer in place of a standing figure', () => {
        const { container } = render(
            <FigureLayer tile={64} figures={[{
                id: 'leader', figure: rider, at: { x: 2, y: 3 }, animation: 'travel', facing: 'back',
                glideMs: 240, riding: { id: 'riding_horse', kind: 'mount' }, side: 'right'
            }]} />
        );
        expect(container.querySelector('.figure-slot .conveyance-figure.travel svg[data-side="right"]')).not.toBeNull();
        expect(container.querySelector('.figure-slot .character-figure')).toBeNull();
    });
});
