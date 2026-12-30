/**
 * The compass on the overland's minimap: its arithmetic, that it turns with the camera, and that
 * it is there only where the player can look around.
 */

import { act, render, screen } from '@testing-library/react';
import { Compass } from '../Compass';
import { MiniMap } from '../MiniMap';
import { bearingOf, needleTurn, turnedToward, wayOf } from '../../utils/Compass';
import { MiniMapSource } from '../../utils/MiniMap';
import { stage } from '../../../live-world/utils/Stage';
import { Report } from '../../../live-world/types';
import { Biome } from '../../../world/types/Biome';

const QUARTER = Math.PI / 2;

/** What the stage says of the camera: the listeners hear it as they would from the engine. */
const look = (yaw: number) => act(() => {
    (stage as unknown as { listeners: Set<(report: Report) => void> }).listeners
        .forEach(hear => hear({ say: 'pose', x: 0, y: 0, yaw, wind: 1, fight: false, rides: false, wet: 0 }));
});

const source: MiniMapSource = { explored: () => true, biomeAt: () => Biome.Grassland, locations: [] };

describe('the compass', () => {
    /* No 2D context under jsdom, said quietly: the minimap already bails without one. */
    beforeEach(() => {
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    });
    afterAll(() => jest.restoreAllMocks());

    it('knows the way the camera looks: a quarter turn to the left is west', () => {
        expect(bearingOf(0)).toBe(0);
        expect(bearingOf(QUARTER)).toBeCloseTo(270);
        expect(bearingOf(-QUARTER)).toBeCloseTo(90);
        expect(bearingOf(Math.PI)).toBeCloseTo(180);
        /* However often the camera has gone around, and whatever is not a number. */
        expect(bearingOf(-QUARTER - 6 * Math.PI)).toBeCloseTo(90);
        expect(bearingOf(Number.NaN)).toBe(0);

        expect(wayOf(0)).toBe('north');
        expect(wayOf(QUARTER)).toBe('west');
        expect(wayOf(-QUARTER)).toBe('east');
        expect(wayOf(Math.PI)).toBe('south');
        expect(wayOf(-QUARTER / 2)).toBe('north-east');
        expect(wayOf(-0.05)).toBe('north');
        expect(wayOf(0.05 - 2 * Math.PI)).toBe('north');
    });

    it('turns its needle to where north lies from there', () => {
        /* Looking north it points up; looking west north is to the right; looking east, to the left. */
        expect(needleTurn(0)).toBe(0);
        expect(needleTurn(QUARTER)).toBeCloseTo(90);
        expect(needleTurn(-QUARTER)).toBeCloseTo(270);
        expect(needleTurn(Math.PI)).toBeCloseTo(180);
    });

    it('goes the short way around', () => {
        expect(turnedToward(350, 10)).toBe(370);
        expect(turnedToward(370, 350)).toBe(350);
        expect(turnedToward(10, 350)).toBe(-10);
        expect(turnedToward(0, 90)).toBe(90);
        expect(turnedToward(725, 0)).toBe(720);
    });

    it('turns as the stage tells where the camera looks, and says the way in words', () => {
        const { container } = render(<Compass />);
        const rose = container.querySelector<SVGGElement>('.compass-rose')!;
        expect(screen.getByRole('img', { name: 'Compass: you are looking north.' })).toBeTruthy();
        expect(rose.style.transform).toBe('rotate(0deg)');

        look(QUARTER);
        expect(screen.getByRole('img', { name: 'Compass: you are looking west.' })).toBeTruthy();
        expect(rose.style.transform).toBe('rotate(90deg)');
        /* The letter stays upright as the needle carries it around. */
        expect(container.querySelector<SVGTextElement>('.compass-letter')!.style.transform).toBe('rotate(-90deg)');

        look(-QUARTER);
        expect(screen.getByRole('img', { name: 'Compass: you are looking east.' })).toBeTruthy();
    });

    it('is on the minimap only where it is asked for: the overland of the live world', () => {
        const flat = render(<MiniMap source={source} partyPosition={{ x: 0, y: 0 }} />);
        expect(flat.container.querySelector('.minimap-compass')).toBeNull();
        flat.unmount();

        const live = render(<MiniMap source={source} partyPosition={{ x: 0, y: 0 }} compass />);
        const compass = live.container.querySelector('.minimap-compass');
        expect(compass).not.toBeNull();
        /* In the corner of the map's own figure, and nothing in it that could take a click. */
        expect(compass!.parentElement!.classList.contains('minimap-figure')).toBe(true);
        expect(compass!.querySelector('button, a, [tabindex]')).toBeNull();
    });
});
