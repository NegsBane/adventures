import { huntAround, quarryNear } from '../utils/Quarry';
import { Quest } from '../types/Quest';

const hunt = (extra: object = {}): Quest => ({
    id: 'q', status: 'active', at: 0, giver: { id: 'g', name: 'Edda', locationId: 'town', locationName: 'Wolfhaven' },
    steps: [{ kind: 'defeat', description: '', required: 4, progress: 0, targetRaceId: 'crow_flock', ...extra }]
} as unknown as Quest);
const townAt = (id: string) => (id === 'town' ? { x: 10, y: 10 } : null);

it('looks for the quarry of a job without a place around the town it was asked for in', () => {
    expect(huntAround(hunt())).toEqual({ id: 'town', name: 'Wolfhaven' });
    expect(quarryNear([hunt()], { x: 14, y: 5 }, townAt)).toBe('crow_flock');
    expect(quarryNear([hunt()], { x: 40, y: 10 }, townAt)).toBeNull();
});

it('leaves alone a job that names its place, one not taken, and one that is done', () => {
    expect(huntAround(hunt({ locationId: 'ruin' }))).toBeNull();
    expect(huntAround({ ...hunt(), status: 'offered' } as unknown as Quest)).toBeNull();
    expect(quarryNear([hunt({ kind: 'collect' })], { x: 10, y: 10 }, townAt)).toBeNull();
});
