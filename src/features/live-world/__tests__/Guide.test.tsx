/**
 * One way is shown at a time, on the ground it belongs to, and it ends when somebody has got there.
 */

import { act, renderHook } from '@testing-library/react';
import { MapInstance } from '../../world/types/World';
import { Order, Report } from '../types';
import { useGuide, useGuideOnStage } from '../hooks/useGuide';
import { endWay, legTo, OPEN_COUNTRY, wayNow } from '../utils/Guide';

const mockOrders: Order[] = [];
const mockListeners = new Set<(report: Report) => void>();
jest.mock('../utils/Stage', () => ({
    stage: {
        tell: (...orders: Order[]) => { mockOrders.push(...orders); },
        listen: (listener: (report: Report) => void) => { mockListeners.add(listener); return () => mockListeners.delete(listener); }
    }
}));
const guides = () => mockOrders.filter(order => order.do === 'guide');

beforeEach(() => { mockOrders.length = 0; act(() => endWay()); });

describe('the way that is shown', () => {
    it('is told where it belongs, again for a new stage, and nowhere else', () => {
        const country = renderHook(({ standing }) => useGuideOnStage(OPEN_COUNTRY, standing, at => [at.x, at.y]), { initialProps: { standing: false } });
        const town = renderHook(() => useGuideOnStage('city_1', true, at => [at.x - 10, at.y - 10]));
        const job = renderHook(() => useGuide('job', OPEN_COUNTRY));
        act(() => job.result.current.lead({ x: 4, y: 5 }, 'Yewdale'));
        expect(guides()).toEqual([]);
        country.rerender({ standing: true });
        expect(guides()).toEqual([{ do: 'guide', to: [4, 5], label: 'Yewdale' }]);
        country.rerender({ standing: false });
        country.rerender({ standing: true });
        expect(guides()).toHaveLength(2);
        town.unmount();
        country.unmount();
        expect(guides()[2]).toEqual({ do: 'guide' });
    });

    it('ends in any room of a building', () => {
        const town = renderHook(() => useGuideOnStage('city_1', true, at => [at.x, at.y]));
        const ask = renderHook(() => useGuide('town', 'city_1'));
        act(() => ask.result.current.lead({ x: 7, y: 8 }, 'Guesthouse', true));
        expect(guides()).toEqual([{ do: 'guide', to: [7, 8], label: 'Guesthouse', inside: true }]);
        town.unmount();
    });

    it('is the one asked for last, and a switch takes back only its own', () => {
        const stageHook = renderHook(() => useGuideOnStage('city_1', true, at => [at.x, at.y]));
        const job = renderHook(() => useGuide('job', 'city_1'));
        const town = renderHook(() => useGuide('town', 'city_1'));
        act(() => job.result.current.lead({ x: 1, y: 1 }, 'the guildmaster'));
        act(() => town.result.current.lead({ x: 2, y: 2 }, 'Una'));
        expect(job.result.current.leading).toBe(false);
        act(() => job.result.current.stop());
        expect(wayNow()?.label).toBe('Una');
        /* There: the stage has ended it by itself, so it is not told once more. */
        const before = guides().length;
        act(() => mockListeners.forEach(listener => listener({ say: 'guided' })));
        expect(wayNow()).toBeNull();
        expect(guides()).toHaveLength(before);
        stageHook.unmount();
    });
});

describe('somebody in another quarter', () => {
    const quarter = (id: string, connections: MapInstance['connections']): MapInstance => ({
        id, locationId: 'loc_city_0_0', name: id, level: 0, seed: 1, entities: [], connections,
        rooms: [{ instanceId: `${id}_r0`, roomTemplateId: `${id}_room`, origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }]
    });
    const street = (a: string, at: [number, number], b: string, to: [number, number]) => ({
        id: `${a}-${b}`, kind: 'district' as const, fromRoomId: `${a}_room`, fromCell: { x: at[0], y: at[1] }, toRoomId: `${b}_room`, toCell: { x: to[0], y: to[1] }
    });
    const [toMiddle, toEast] = [street('west', [9, 4], 'middle', [0, 4]), street('middle', [9, 5], 'east', [0, 5])];
    const town = [quarter('west', [toMiddle]), quarter('middle', [toMiddle, toEast]), quarter('east', [toEast])];

    it('is reached by the street that leads towards them, in either direction', () => {
        expect(legTo(town, 'west', { mapId: 'east', at: { x: 3, y: 3 } })).toEqual({ x: 9, y: 4 });
        expect(legTo(town, 'east', { mapId: 'west', at: { x: 3, y: 3 } })).toEqual({ x: 0, y: 5 });
        expect(legTo(town, 'east', { mapId: 'east', at: { x: 3, y: 3 } })).toEqual({ x: 3, y: 3 });
        expect(legTo([town[0]], 'west', { mapId: 'east', at: { x: 3, y: 3 } })).toBeNull();
    });
});
