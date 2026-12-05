/**
 * Bases in their own store.
 *
 * `fake-indexeddb` rather than a mock, for the reason `SpellStorage.test.ts` gives: what is in
 * doubt is whether a record written in one session comes back in the next — here, a base with
 * the tiles the party changed.
 */

import 'fake-indexeddb/auto';

import { BaseStorage } from '../utils/BaseStorage';
import { createBase } from '../utils/Founding';
import { setTile, layerOf } from '../utils/BaseTiles';
import { Biome } from '../../world/types/Biome';
import { SCHEMA } from '../../../shared/utils/StorageSchema';

const founded = (partyId: string, x: number) =>
    createBase({ partyId, position: { x, y: 0 }, biome: Biome.Hills, worldSeed: 9, day: 1, bases: [] });

beforeEach(() => BaseStorage.clearAll());

it('is declared in the schema, keyed on id', () => {
    expect(SCHEMA.stores.find(store => store.name === 'bases')?.keyPath).toBe('id');
});

it('gives back a base exactly as it was saved, with its changed tiles and its dates', async () => {
    const base = setTile(founded('p', 0), 0, { x: -1, y: 3 }, { state: 'built', built: 'fence' });
    await BaseStorage.saveBase(base);

    const back = await BaseStorage.getBaseById(base.id);
    expect(back?.layers).toEqual(base.layers);
    expect(layerOf(back!, 0)!.chunks['-1,0'].tiles).toEqual({ '15,3': { state: 'built', built: 'fence' } });
    expect(back?.createdAt).toBeInstanceOf(Date);
});

it('keeps the newest save of a base when it changes again', async () => {
    const base = founded('p', 0);
    await BaseStorage.saveBase(base);
    await BaseStorage.saveBase(setTile(base, 0, { x: 16, y: 1 }, { state: 'cleared' }));

    const all = await BaseStorage.getAllBases();
    expect(all).toHaveLength(1);
    expect(layerOf(all[0], 0)!.chunks['1,0'].tiles).toEqual({ '0,1': { state: 'cleared' } });
});

it('lists one party\'s bases, and deletes them with their game, leaving other parties\' alone', async () => {
    await BaseStorage.saveBase(founded('p', 0));
    await BaseStorage.saveBase(founded('p', 10));
    await BaseStorage.saveBase(founded('q', 0));

    expect(await BaseStorage.getBasesForParty('p')).toHaveLength(2);
    await BaseStorage.deleteBasesForParty('p');
    expect(await BaseStorage.getBasesForParty('p')).toHaveLength(0);
    expect(await BaseStorage.getBasesForParty('q')).toHaveLength(1);
});
