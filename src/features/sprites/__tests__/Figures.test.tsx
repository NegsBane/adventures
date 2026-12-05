/**
 * Party members as figures in the game: who gets one, which cut, and what it is doing.
 */

import { renderHook, act } from '@testing-library/react';
import { figureOf, figureSexOf } from '../utils/Figures';
import { useFigureMotion, SETTLE_MS, FigureAction } from '../hooks/useFigureMotion';
import { makeCharacter } from '../../../test/characterFactory';
import { Character } from '../../character-builder/types/Character';

const sorcerer = (overrides: Partial<Character> = {}): Character => {
    const one = makeCharacter({ id: 'mira', name: 'Mira' });
    return {
        ...one,
        race: { ...one.race, id: 'human', name: 'Human' },
        characterClass: { ...one.characterClass, id: 'sorcerer', name: 'Sorcerer' },
        ...overrides
    };
};

describe('figureOf', () => {
    it('draws a playable race and class, in the cut chosen', () => {
        const figure = figureOf(sorcerer({ sex: 'male' }))!;
        expect(figure.race.id).toBe('human');
        expect(figure.look.id).toBe('sorcerer');
        expect(figure.sex).toBe('male');
    });

    it('leaves anyone it cannot draw yet to their token', () => {
        const goblin = sorcerer();
        expect(figureOf({ ...goblin, race: { ...goblin.race, id: 'grey_ooze' } })).toBeNull();
    });

    it('gives someone made before the choice existed a cut that stays the same for them', () => {
        const old = sorcerer();
        expect(old.sex).toBeUndefined();
        expect(figureSexOf(old)).toBe(figureSexOf({ ...old }));
        const cuts = new Set(Array.from({ length: 40 }, (_, i) => figureSexOf({ id: `c${i}` })));
        expect(cuts).toEqual(new Set(['female', 'male']));
    });
});

describe('useFigureMotion', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date('2026-10-14T12:00:00Z'));
    });
    afterEach(() => jest.useRealTimers());

    type Props = { at: { x: number; y: number }; actions?: Record<string, FigureAction> };
    const mount = (at: { x: number; y: number }) => renderHook(
        ({ at: where, actions }: Props) => useFigureMotion([{ id: 'e', position: where }], actions),
        { initialProps: { at } as Props }
    );

    it('stands idle, facing the player, until it moves', () => {
        const view = mount({ x: 5, y: 5 });
        expect(view.result.current('e')).toEqual({ animation: 'idle', facing: 'front', side: 'left' });
    });

    it('walks the way it went, and stands at rest again a moment after', () => {
        const view = mount({ x: 5, y: 5 });
        view.rerender({ at: { x: 5, y: 4 } });
        expect(view.result.current('e')).toMatchObject({ animation: 'travel', facing: 'back', step: { dx: 0, dy: -1 } });
        view.rerender({ at: { x: 4, y: 5 } });
        expect(view.result.current('e')).toMatchObject({ animation: 'travel', facing: 'left', step: { dx: -1, dy: 1 } });
        view.rerender({ at: { x: 5, y: 6 } });
        expect(view.result.current('e').facing).toBe('right');
        act(() => { jest.advanceTimersByTime(SETTLE_MS + 50); });
        expect(view.result.current('e')).toEqual({ animation: 'idle', facing: 'front', side: 'right' });
    });

    it('keeps the way it last went left or right through steps straight up and down', () => {
        const view = mount({ x: 5, y: 5 });
        view.rerender({ at: { x: 6, y: 5 } });
        expect(view.result.current('e').side).toBe('right');
        view.rerender({ at: { x: 6, y: 4 } });
        expect(view.result.current('e')).toMatchObject({ facing: 'back', side: 'right' });
        view.rerender({ at: { x: 5, y: 5 } });
        expect(view.result.current('e').side).toBe('left');
        view.rerender({ at: { x: 5, y: 6 } });
        expect(view.result.current('e')).toMatchObject({ facing: 'front', side: 'left' });
    });

    it('plays a blow through once, then goes back to what it was doing', () => {
        const view = mount({ x: 5, y: 5 });
        view.rerender({ at: { x: 5, y: 5 }, actions: { e: { kind: 'melee', at: Date.now() } } });
        expect(view.result.current('e').animation).toBe('melee');
        act(() => { jest.advanceTimersByTime(1400); });
        expect(view.result.current('e').animation).toBe('idle');
    });
});
