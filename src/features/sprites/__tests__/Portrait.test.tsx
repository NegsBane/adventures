/**
 * Portraits drawn from the figure; figures gliding from cell to cell over the map, and the map
 * gliding as the camera follows — so a walk is one steady glide rather than a jump and a wait.
 */

import { render, renderHook, screen } from '@testing-library/react';
import { CharacterPortrait } from '../components/CharacterPortrait';
import { FigureLayer } from '../components/FigureLayer';
import { useCamera, useGlides } from '../../game-map/hooks/useCamera';
import { WALK_STEP_MS } from '../data/Animations';
import { makeCharacter } from '../../../test/characterFactory';
import { Character } from '../../character-builder/types/Character';
import { figureOf } from '../utils/Figures';

const sorcerer = (): Character => {
    const one = makeCharacter({ id: 'mira', name: 'Mira' });
    return {
        ...one,
        race: { ...one.race, id: 'human', name: 'Human' },
        characterClass: { ...one.characterClass, id: 'sorcerer', name: 'Sorcerer' },
        sex: 'female'
    };
};

describe('CharacterPortrait', () => {
    it('is the figure from the shoulders up, standing still', () => {
        const { container } = render(<CharacterPortrait character={sorcerer()} />);
        const svg = container.querySelector('.character-portrait svg')!;
        expect(svg.getAttribute('viewBox')).toBe('4 0.5 24 24');
        expect(container.querySelector('[class^="bone-head"], .bone-head')).not.toBeNull();
        expect(container.querySelector('style')!.textContent).not.toContain('@keyframes');
        expect(screen.getByRole('img', { name: 'Mira' })).toBeInTheDocument();
    });

    it('keeps the avatar for anyone the figures cannot draw yet', () => {
        const goblin = {
            ...sorcerer(),
            race: { ...sorcerer().race, id: 'grey_ooze' },
            avatar: { id: 'g', name: 'Goblin', category: 'monster', imageData: '<svg viewBox="0 0 30 30"></svg>' }
        };
        const { container } = render(<CharacterPortrait character={goblin} />);
        expect(container.querySelector('.character-portrait')).toBeNull();
        expect(container.querySelector('.picture.token-face')).not.toBeNull();
    });
});

describe('the figure layer', () => {
    it('keeps each figure in a cell-sized slot at its cell, lower ones in front, gliding as told', () => {
        const { container } = render(
            <FigureLayer tile={64} figures={[
                { id: 'a', figure: figureOf(sorcerer())!, at: { x: 3, y: 5 }, animation: 'travel', facing: 'left', glideMs: WALK_STEP_MS },
                { id: 'b', figure: figureOf({ ...sorcerer(), id: 'b' })!, at: { x: 3, y: 6 }, animation: 'idle', facing: 'front', glideMs: 0 }
            ]} />);
        const [first, second] = [...container.querySelectorAll('.figure-slot')] as HTMLElement[];
        expect(first.style.transform).toBe('translate(192px, 320px)');
        expect(first.style.transition).toBe(`transform ${WALK_STEP_MS}ms linear`);
        expect(second.style.transition).toBe('none');
        expect(Number(second.style.zIndex)).toBeGreaterThan(Number(first.style.zIndex));
    });
});

describe('useGlides and useCamera', () => {
    it('glides a step of a cell or so over a step, keeps gliding through a render mid-step, and snaps a long jump', () => {
        const { result, rerender } = renderHook(({ x }) =>
            useGlides([{ id: 'a', at: { x, y: 0 } }], WALK_STEP_MS, 64).get('a'), { initialProps: { x: 10 } });
        expect(result.current).toBe(0);
        rerender({ x: 11 });
        expect(result.current).toBe(WALK_STEP_MS);
        rerender({ x: 11 });
        expect(result.current).toBe(WALK_STEP_MS);
        rerender({ x: 13 });
        expect(result.current).toBe(WALK_STEP_MS * 2);
        rerender({ x: 40 });
        expect(result.current).toBe(0);
    });

    it('places the grid at its window and moves the world the other way, so the window is on screen', () => {
        const { result, rerender } = renderHook(({ x }) => useCamera({ x, y: 2 }, 64, WALK_STEP_MS),
            { initialProps: { x: 10 } });
        expect(result.current.place).toEqual({ left: 640, top: 128 });
        expect(result.current.world.transform).toBe('translate(-640px, -128px)');
        expect(result.current.world.transition).toBe('none');
        rerender({ x: 11 });
        expect(result.current.world.transform).toBe('translate(-704px, -128px)');
        expect(result.current.world.transition).toBe(`transform ${WALK_STEP_MS}ms linear`);
    });
});
