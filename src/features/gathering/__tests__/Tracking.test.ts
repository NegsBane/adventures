/**
 * Naming a resource to mark on the minimap: a kind of node, or a thing nodes give.
 */

import { GATHERED_ITEMS, trackItem, trackKind, trackedKinds, trackedLabel } from '../utils/Tracking';

describe('a marked resource', () => {
    it('is one kind of node, named by its id', () => {
        expect(trackedKinds(trackKind('tar_seep')).map(kind => kind.name)).toEqual(['Tar Seep']);
        expect(trackedLabel(trackKind('tar_seep'))).toBe('Tar Seep');
    });

    it('is every kind that gives a thing, named by the thing', () => {
        const timber = trackedKinds(trackItem('Timber')).map(kind => kind.id);
        expect(timber).toEqual(expect.arrayContaining(['timber_stand', 'deadfall', 'fruit_tree', 'nut_tree']));
        expect(timber).not.toContain('tar_seep');
        expect(trackedLabel(trackItem('Timber'))).toBe('Timber');
    });

    it('is nothing when unset, or when nothing gives it', () => {
        expect(trackedKinds(null)).toEqual([]);
        expect(trackedKinds(trackItem('Pulley system'))).toEqual([]);
    });

    it('offers everything a node gives, once each, A to Z', () => {
        expect(GATHERED_ITEMS).toContain('Tar');
        expect(new Set(GATHERED_ITEMS).size).toBe(GATHERED_ITEMS.length);
        expect([...GATHERED_ITEMS].sort((a, b) => a.localeCompare(b))).toEqual(GATHERED_ITEMS);
    });
});
