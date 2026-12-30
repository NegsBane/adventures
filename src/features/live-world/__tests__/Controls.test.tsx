/**
 * The first keys: each goes when it was done, and once they are all done or sent away, they are
 * never seen again.
 */

import { act, fireEvent, render, screen } from '@testing-library/react';
import { ControlsHint } from '../components/ControlsHint';
import { PlayedBefore } from '../hooks/PlayedBefore';
import { createLesson, FIRST_MINUTES } from '../utils/Controls';
import { stage } from '../utils/Stage';

const pose = (x: number, yaw = 0) => ({ say: 'pose' as const, x, y: 0, yaw, wind: 100, fight: false, rides: false, wet: 0 });
const says = (report: object) => act(() => (stage as unknown as { hear: (text: string) => void }).hear(JSON.stringify(report)));

describe('what counts as done', () => {
    it('is a few steps, a look around, and the mouse given back after it was held', () => {
        const heard = createLesson();
        expect(heard(pose(0))).toBeNull();
        expect(heard(pose(1))).toBeNull();
        expect(heard(pose(2))).toBe('walk');
        expect(heard(pose(3))).toBeNull();
        expect(heard(pose(3, 0.7))).toBeNull();
        expect(heard(pose(3, 1.4))).toBe('look');
        expect(heard({ say: 'mouse', on: false })).toBeNull();
        heard({ say: 'mouse', on: true });
        expect(heard({ say: 'mouse', on: false })).toBe('mouse');
    });

    it('is not being set down somewhere else', () => {
        const heard = createLesson();
        heard(pose(0));
        expect(heard(pose(40))).toBeNull();
    });
});

describe('the keys to begin with', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        const kept = new Map<string, string>();
        const storage = window.localStorage as unknown as Record<string, jest.Mock>;
        storage.getItem.mockImplementation((key: string) => kept.get(key) ?? null);
        storage.setItem.mockImplementation((key: string, value: string) => kept.set(key, value));
    });
    afterEach(() => jest.useRealTimers());

    it('go one by one as they are used, and stay away', () => {
        const view = render(<ControlsHint playing />);
        expect(screen.getByText('use, open, speak')).toBeInTheDocument();
        says({ say: 'use', what: 'board:1,1' });
        act(() => { jest.advanceTimersByTime(2000); });
        expect(screen.queryByText('use, open, speak')).not.toBeInTheDocument();
        expect(screen.getByText('walk')).toBeInTheDocument();
        view.unmount();
        render(<ControlsHint playing />);
        expect(screen.queryByText('use, open, speak')).not.toBeInTheDocument();
    });

    it('are gone for good when they are closed, or when the first minutes are over', () => {
        const view = render(<ControlsHint playing />);
        fireEvent.click(screen.getByRole('button', { name: /Do not show/ }));
        view.unmount();
        const again = render(<ControlsHint playing />);
        expect(again.container).toBeEmptyDOMElement();
        again.unmount();

        window.localStorage.setItem('adventures.live.controls', 'null');
        const later = render(<ControlsHint playing />);
        expect(later.container).not.toBeEmptyDOMElement();
        act(() => { jest.advanceTimersByTime((FIRST_MINUTES + 10) * 1000); });
        expect(later.container).toBeEmptyDOMElement();
    });
});

describe('who sees the keys, and where', () => {
    it('is nobody who has a base or many days behind them, in a new game either', () => {
        const kept = new Map<string, string>();
        const storage = window.localStorage as unknown as Record<string, jest.Mock>;
        storage.getItem.mockImplementation((key: string) => kept.get(key) ?? null);
        storage.setItem.mockImplementation((key: string, value: string) => kept.set(key, value));

        const old = render(<PlayedBefore.Provider value><ControlsHint playing /></PlayedBefore.Provider>);
        expect(old.container).toBeEmptyDOMElement();
        old.unmount();
        expect(render(<ControlsHint playing />).container).toBeEmptyDOMElement();
    });

    it('is where no card is, and nowhere while there is none', () => {
        window.localStorage.setItem('adventures.live.controls', 'null');
        /* The corner is taken by the work card; the lower edge is free until the log grows over it. */
        const spots: Record<string, [number, number, number, number]> = {
            'work-card': [700, 500, 1000, 700], 'log-card': [0, 0, 0, 0],
            'in-the-corner': [800, 600, 1000, 700], 'along-the-edge': [300, 660, 690, 700], 'at-the-side': [800, 450, 1000, 550]
        };
        jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
            const [left, top, right, bottom] = spots[Object.keys(spots).find(name => this.classList.contains(name)) ?? 'log-card'];
            return { left, top, right, bottom, width: right - left, height: bottom - top } as DOMRect;
        });
        jest.useFakeTimers();
        const card = () => document.querySelector('.live-controls')!;
        render(<><div className="work-card" /><div className="hud-bottom-left"><div className="log-card" /></div><ControlsHint playing /></>);
        expect(card()).toHaveClass('along-the-edge');
        spots['log-card'] = [0, 400, 400, 700];
        act(() => { jest.advanceTimersByTime(400); });
        expect(card()).toHaveClass('no-room');
        jest.useRealTimers();
        jest.restoreAllMocks();
    });
});
