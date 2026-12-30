import { NODE_KINDS } from '../../gathering/data/Nodes';
import { withThoseAway } from '../utils/Company';
import { workOf, workOrder } from '../utils/Work';

/** The kinds `native/Source/Work.cpp` knows. */
const KNOWN = ['chop', 'mine', 'dig', 'reap', 'pick', 'pluck', 'fish', 'kneel', 'take'];

describe('the work that is seen at a node', () => {
    it('is one the stage knows, for every kind of node', () => {
        NODE_KINDS.forEach(kind => expect(KNOWN).toContain(workOf(kind)));
    });

    it('fits what is worked', () => {
        const of = (id: string) => workOf(NODE_KINDS.find(one => one.id === id)!);
        expect(of('timber_stand')).toBe('chop');
        expect(of('deadfall')).toBe('chop');
        expect(of('iron_deposit')).toBe('mine');
        expect(of('stone_outcrop')).toBe('mine');
        expect(of('clay_bank')).toBe('dig');
        expect(of('herb_patch')).toBe('pick');
        expect(of('mushroom_ring')).toBe('pick');
        expect(of('berry_thicket')).toBe('pluck');
        expect(of('fishing_spot')).toBe('fish');
        expect(of('game_trail')).toBe('kneel');
        expect(of('grain_field')).toBe('reap');
        expect(of('oasis')).toBe('take');
    });

    it('turns the leader to the tile of the node', () => {
        const kind = NODE_KINDS.find(one => one.id === 'timber_stand')!;
        expect(workOrder({ kind, position: { x: 12, y: -3 } })).toEqual({ do: 'work', kind: 'chop', at: [12, -3] });
    });
});

describe('those of the party who are not on the stage', () => {
    it('go where the leader goes, and the others stay where the stage said', () => {
        const cells = new Map([['a', { x: 1, y: 1 }], ['b', { x: 2, y: 1 }]]);
        const all = withThoseAway(cells, new Set(['c', 'd']), { x: 5, y: 6 });
        expect(all.get('a')).toEqual({ x: 1, y: 1 });
        expect(all.get('b')).toEqual({ x: 2, y: 1 });
        expect(all.get('c')).toEqual({ x: 5, y: 6 });
        expect(all.get('d')).toEqual({ x: 5, y: 6 });
        expect(cells.has('c')).toBe(false);
    });

    it('is the same map when everybody is there', () => {
        const cells = new Map([['a', { x: 1, y: 1 }]]);
        expect(withThoseAway(cells, new Set(), { x: 5, y: 6 })).toBe(cells);
    });
});
