/**
 * Two saves made from the same copy of the run (`Rebase.ts`): the second must not take back what
 * the first one did.
 */

import { rebaseSession } from '../Rebase';
import { createGameSession, GameSession, updateMapInstance } from '../../types/GameSession';
import { MapEntity, MapInstance } from '../../../world/types/World';

const entity = (id: string, x = 0): MapEntity => ({
    id, characterId: `who_${id}`, position: { x, y: 0 }, roomInstanceId: 'r', faction: 'hostile'
});

const floor = (id: string, entities: MapEntity[]): MapInstance => ({
    id, locationId: 'delve', name: id, level: 1, seed: 1, rooms: [], connections: [], entities
} as MapInstance);

const run = (...floors: MapInstance[]): GameSession => ({
    ...createGameSession({ partyId: 'p', worldId: 'w', worldPosition: { x: 0, y: 0 }, seed: 1 }),
    mapInstances: floors
});

const ids = (session: GameSession, at = 0): string[] => session.mapInstances[at].entities.map(one => one.id);

describe('a save made from an older copy of the run', () => {
    const base = run(floor('bottom', [entity('rat'), entity('bat')]), floor('top', []));
    const [bottom, top] = base.mapInstances;

    it('keeps the boss that was put on the floor in the same moment as the packs', () => {
        const withBoss = updateMapInstance(base, { ...bottom, entities: [...bottom.entities, entity('boss')] });
        const packed = updateMapInstance(base, {
            ...bottom, entities: [{ ...bottom.entities[0], pack: 2 } as MapEntity, entity('rat_2'), bottom.entities[1]]
        });
        const both = rebaseSession(base, withBoss, packed);
        expect(ids(both)).toEqual(['rat', 'rat_2', 'bat', 'boss']);
        expect(both.mapInstances[0].entities[0].pack).toBe(2);
    });

    it('keeps both of two that fell at once, and where each had moved to', () => {
        const down = (id: string) => updateMapInstance(base, {
            ...bottom, entities: bottom.entities.map(one => (one.id === id ? { ...one, incapacitated: true } : one))
        });
        const both = rebaseSession(base, down('rat'), down('bat'));
        expect(both.mapInstances[0].entities.every(one => one.incapacitated)).toBe(true);

        const moved = updateMapInstance(base, { ...bottom, entities: [entity('rat', 5), bottom.entities[1]] });
        const rat = rebaseSession(base, moved, down('rat')).mapInstances[0].entities[0];
        expect(rat).toMatchObject({ incapacitated: true, position: { x: 5 } });
    });

    it('leaves gone who was taken away by either', () => {
        const without = (id: string) => updateMapInstance(base, {
            ...bottom, entities: bottom.entities.filter(one => one.id !== id)
        });
        expect(ids(rebaseSession(base, without('rat'), without('bat')))).toEqual([]);
    });

    it('takes nothing back that it did not touch', () => {
        const paid = { ...updateMapInstance(base, { ...top, name: 'changed' }), dayNumber: 4 };
        const mine = updateMapInstance(base, { ...bottom, name: 'mine' });
        const both = rebaseSession(base, paid, mine);
        expect(both.dayNumber).toBe(4);
        expect(both.mapInstances.map(one => one.name)).toEqual(['mine', 'changed']);
    });

    it('is as it was when nothing was saved in between, and between two games', () => {
        const mine = { ...base, dayNumber: 2 };
        expect(rebaseSession(base, base, mine)).toBe(mine);
        expect(rebaseSession(base, null, mine)).toBe(mine);
        expect(rebaseSession(base, { ...base, id: 'another' }, mine)).toBe(mine);
    });
});
