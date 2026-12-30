import React from 'react';
import { act, render } from '@testing-library/react';
import { announceGains, GAIN_MS, GAIN_STAGGER_MS, GainNews } from '../../utils/Gains';
import { GainLayer, gainsOnLand, gainsOnPlace, useGainFloats } from '../GainFloats';

const TILE = 40;
const PARTY = { x: 2, y: 3 };

/** A flat map's part of it: what was gained a moment ago, over the party. */
const Shown: React.FC = () => <GainLayer tile={TILE} gains={gainsOnLand(useGainFloats(), PARTY, () => true)} />;

const one = (where: GainNews['where'], key = 1): GainNews => ({ key, where, lines: [{ text: '+1 Rope', tone: 'item' }] });

describe('what was gained, on a flat map', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('shows a line for each kind, one after the other, and takes them away again', () => {
        const view = render(<Shown />);
        expect(view.container.querySelector('.gain-layer')).toBeNull();

        act(() => announceGains([{ name: 'Iron ore', count: 3 }, { name: 'Coal', count: 1 }, { copper: 1200 }]));
        const lines = [...view.container.querySelectorAll('.gain-float')] as HTMLElement[];
        expect(lines.map(line => line.textContent)).toEqual(['+3 Iron ore', '+1 Coal', '+12 gold']);
        expect(lines.map(line => line.style.animationDelay)).toEqual(['0ms', `${GAIN_STAGGER_MS}ms`, `${2 * GAIN_STAGGER_MS}ms`]);
        expect(lines[2].className).toContain('coin');
        /* Only for the eye: the log has it for those who cannot see it. */
        expect(view.container.querySelector('.gain-layer')?.getAttribute('aria-hidden')).toBe('true');

        act(() => { jest.advanceTimersByTime(GAIN_MS); });
        expect(view.container.querySelectorAll('.gain-float')).toHaveLength(3);
        act(() => { jest.advanceTimersByTime(2 * GAIN_STAGGER_MS + 100); });
        expect(view.container.querySelector('.gain-layer')).toBeNull();
    });

    it('stands in a slot the size of a cell, at the cell it came from', () => {
        const view = render(<Shown />);
        act(() => announceGains([{ name: 'Timber', count: 2 }], { tile: { x: -4, y: 7 } }));
        const slot = view.container.querySelector('.gain-slot') as HTMLElement;
        expect(slot.style.transform).toBe(`translate(${-4 * TILE}px, ${7 * TILE}px)`);
        expect(slot.style.width).toBe(`${TILE}px`);
    });

    it('keeps a later gain until its own time is up', () => {
        const view = render(<Shown />);
        act(() => announceGains([{ name: 'Rope', count: 1 }]));
        act(() => { jest.advanceTimersByTime(GAIN_MS - 400); });
        act(() => announceGains([{ name: 'Bread', count: 2 }]));
        act(() => { jest.advanceTimersByTime(500); });
        expect([...view.container.querySelectorAll('.gain-float')].map(line => line.textContent)).toEqual(['+2 Bread']);
        act(() => { jest.advanceTimersByTime(GAIN_MS); });
        expect(view.container.querySelector('.gain-layer')).toBeNull();
    });

    it('puts two gains at the same cell above each other in one slot', () => {
        const view = render(<Shown />);
        act(() => announceGains([{ name: 'Rope', count: 1 }]));
        act(() => announceGains([{ name: 'Bread', count: 2 }]));
        expect(view.container.querySelectorAll('.gain-slot')).toHaveLength(1);
        expect([...view.container.querySelectorAll('.gain-float')].map(line => line.textContent)).toEqual(['+1 Rope', '+2 Bread']);
    });

    it('hears nothing more once it is gone', () => {
        const view = render(<Shown />);
        view.unmount();
        expect(() => act(() => announceGains([{ name: 'Rope', count: 1 }]))).not.toThrow();
    });
});

describe('where on a place it is shown', () => {
    const LEADER = { x: 2, y: 3 };
    const whereIs = (id: string) => (id === 'entity_goblin' ? { x: 5, y: 5 } : undefined);

    it('is over the cell it names', () => {
        expect(gainsOnPlace([one({ cell: { x: 4, y: 3 } })], whereIs, LEADER).map(group => group.at)).toEqual([{ x: 4, y: 3 }]);
    });

    it('is over whoever it names while they are on the map, and over the leader when they are not', () => {
        expect(gainsOnPlace([one({ over: 'entity_goblin' })], whereIs, LEADER)[0].at).toEqual({ x: 5, y: 5 });
        expect(gainsOnPlace([one({ over: 'entity_gone' })], whereIs, LEADER)[0].at).toEqual(LEADER);
    });

    it('is over the leader when it names no place, and nowhere when nobody is led', () => {
        expect(gainsOnPlace([one({})], whereIs, LEADER)[0].at).toEqual(LEADER);
        expect(gainsOnPlace([one({ tile: { x: 9, y: 9 } })], whereIs, LEADER)[0].at).toEqual(LEADER);
        expect(gainsOnPlace([one({})], whereIs, undefined)).toEqual([]);
    });

    it('gathers what belongs to the same cell', () => {
        const groups = gainsOnPlace([one({ cell: { x: 4, y: 3 } }, 1), one({}, 2), one({ cell: { x: 4, y: 3 } }, 3)], whereIs, LEADER);
        expect(groups.map(group => group.news.map(news => news.key))).toEqual([[1, 3], [2]]);
    });
});

describe('where on the overland it is shown', () => {
    const shown = (at: { x: number; y: number }) => Math.abs(at.x) < 5 && Math.abs(at.y) < 5;

    it('is over the tile of the node, and over the party when that tile is not on the map', () => {
        expect(gainsOnLand([one({ tile: { x: 1, y: 0 } })], PARTY, shown)[0].at).toEqual({ x: 1, y: 0 });
        expect(gainsOnLand([one({ tile: { x: 40, y: 0 } })], PARTY, shown)[0].at).toEqual(PARTY);
    });

    it('is over the party for everything else', () => {
        expect(gainsOnLand([one({})], PARTY, shown)[0].at).toEqual(PARTY);
        expect(gainsOnLand([one({ over: 'foe' })], PARTY, shown)[0].at).toEqual(PARTY);
    });
});
