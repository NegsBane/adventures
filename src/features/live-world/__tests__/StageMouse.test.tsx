/**
 * The world holds the mouse while one plays, and nobody else's page may lose it: after a death the
 * creator's small picture took it, and no button could be pressed.
 */

import { act, render } from '@testing-library/react';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { LiveFigure } from '../components/LiveFigure';
import { Breath } from '../components/Breath';
import { stage } from '../utils/Stage';
import type { Order } from '../types';

const inner = stage as unknown as { load: () => Promise<void>; become: (state: string) => void; hear: (text: string) => void };
const says = (report: object) => act(() => inner.hear(JSON.stringify(report)));

describe('the mouse, and who may take it', () => {
    let told: Order[] = [];
    const asked = () => told.some(order => order.do === 'pause' && order.mouse === true);

    beforeAll(() => {
        jest.spyOn(inner, 'load').mockResolvedValue(undefined);
        act(() => inner.become('ready'));
    });
    beforeEach(() => {
        told = [];
        const tell = Object.getPrototypeOf(stage).tell as (...orders: Order[]) => void;
        jest.spyOn(stage, 'tell').mockImplementation((...orders) => { told.push(...orders); tell.apply(stage, orders); });
    });
    afterEach(() => stage.endRun());

    it('is taken again by a button that moves the party, and by nothing where there is no world', () => {
        stage.takeUp();
        expect(asked()).toBe(false);
        const place = document.createElement('div');
        document.body.appendChild(place);
        const letGo = stage.show(place);
        told = [];
        stage.takeUp();
        expect(asked()).toBe(true);
        /* The camp's view follows before the engine has said that it holds the mouse. */
        letGo();
        told = [];
        stage.show(view())();
        expect(asked()).toBe(true);
        place.remove();
    });

    const view = () => {
        const box = document.createElement('div');
        document.body.appendChild(box);
        return box;
    };

    it('goes on from one view of a run to the next', () => {
        const leave = stage.show(view());
        says({ say: 'mouse', on: true });
        leave();
        told = [];
        stage.show(view())();
        expect(asked()).toBe(true);
    });

    it('is not taken by the picture of a new character, even if the run before still held it', () => {
        const leave = stage.show(view());
        says({ say: 'mouse', on: true });
        leave();
        told = [];
        const page = render(<LiveFigure character={CharacterStorage.createBaseCharacter('Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior')} />);
        says({ say: 'mouse', on: false });
        expect(asked()).toBe(false);
        page.unmount();
        told = [];
        stage.show(view())();
        expect(asked()).toBe(false);
    });

    it('is let go for good when the run is over', () => {
        const leave = stage.show(view());
        says({ say: 'mouse', on: true });
        leave();
        stage.endRun();
        told = [];
        stage.show(view())();
        expect(asked()).toBe(false);
    });
});

describe('the breath', () => {
    const bar = () => document.querySelector<HTMLElement>('.live-wind > span')?.style.width ?? null;
    const breathes = (wind: number) => says({ say: 'pose', x: 0, y: 0, yaw: 0, wind, fight: false, rides: false, wet: 0 });

    it('is said by the stage as 0 to 100, and shown whenever it is not full', () => {
        render(<Breath />);
        breathes(100);
        expect(bar()).toBeNull();
        breathes(40);
        expect(bar()).toBe('40%');
        breathes(100);
        expect(bar()).toBeNull();
    });
});
