/**
 * A base founded before bases knew their world, given it (`Overland.adoptWorld`): it takes in the
 * overland tiles its cleared ground already reaches, keeps the ground it had drawn exactly as
 * drawn, and from then on what it uncovers follows the overland, the sea included.
 */

import { adoptWorld, covers, landAt, isPinnedLand } from '../utils/Overland';
import { createBase } from '../utils/Founding';
import { setTile, BASE_CHUNK_SIZE } from '../utils/BaseTiles';
import { generatedTileAt } from '../data/BaseMap';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { createChunkManager } from '../../world/utils/ChunkManager';
import { Position } from '../../room-editor/types/Room';

const SEED = 20260930;
const manager = createChunkManager(SEED);

/* A coastal tile with coast south of it and then the sea: as the playtest's Coast Camp. */
const coastAt = ((): Position => {
    for (let y = -80; y <= 80; y++) for (let x = -80; x <= 80; x++) {
        const at = { x, y };
        if (manager.biomeAt(at) === Biome.Coast && manager.isPassable(at) && !manager.locationAt(at)
            && manager.biomeAt({ x, y: y + 1 }) !== Biome.Ocean && !manager.locationAt({ x, y: y + 1 })
            && manager.biomeAt({ x, y: y + 2 }) === Biome.Ocean) return at;
    }
    throw new Error('no coast');
})();

/* Founded before bases knew their world: no seed of it, nothing absorbed. A corridor dug south to 514. */
const old = (): Base => {
    const { worldSeed: _seed, ...made } = createBase({ partyId: 'p', position: coastAt, biome: manager.biomeAt(coastAt), worldSeed: SEED, day: 0, bases: [] });
    void _seed;
    let base = made as Base;
    for (let y = 16; y <= 514; y++) base = setTile(base, 0, { x: 7, y }, { state: 'cleared' });
    return base;
};

describe('A base given its world', () => {
    it('without it, is its own ground all the way out, and takes nothing in', () => {
        const base = old();
        expect(base.worldSeed).toBeUndefined();
        expect(landAt(base, { x: 7, y: 514 }).kind).toBe('founding');
        expect(base.absorbed ?? []).toEqual([]);
    });

    it('knows its world, and takes in the overland tiles its cleared ground reaches', () => {
        const base = adoptWorld(old(), SEED);
        expect(base.worldSeed).toBe(SEED);
        expect(covers(base, { x: coastAt.x, y: coastAt.y + 1 })).toBe(true);
        expect(covers(base, { x: coastAt.x, y: coastAt.y + 2 })).toBe(true);
        expect(covers(base, { x: coastAt.x, y: coastAt.y - 1 })).toBe(false);
    });

    it('keeps every chunk it had drawn as it was, and follows the overland past them: the sea', () => {
        const before = old();
        const base = adoptWorld(before, SEED);
        /* The corridor's chunks, and the ring round them, as they were drawn. */
        const corridor = { x: 6, y: 500 };
        expect(isPinnedLand(base, 0, Math.floor(500 / BASE_CHUNK_SIZE))).toBe(true);
        expect(generatedTileAt(base, 0, corridor)).toEqual(generatedTileAt(before, 0, corridor));
        /* Past them, new ground: the open water of the sea tile two south. */
        const beyond = { x: 7, y: 560 };
        expect(isPinnedLand(base, 0, Math.floor(560 / BASE_CHUNK_SIZE))).toBe(false);
        expect(generatedTileAt(base, 0, beyond).kind).toBe('open_water');
        /* And the same to the east of the founding tile, where nothing was dug. */
        expect(isPinnedLand(base, 3, 0)).toBe(false);
    });

    it('leaves a tile another base covers to it, and a base that knows its world as it was', () => {
        const other = { ...createBase({ partyId: 'q', position: { x: coastAt.x, y: coastAt.y + 2 }, biome: Biome.Ocean, worldSeed: SEED, day: 0, bases: [] }), id: 'other' };
        const base = adoptWorld(old(), SEED, [other]);
        expect(covers(base, { x: coastAt.x, y: coastAt.y + 1 })).toBe(true);
        expect(covers(base, { x: coastAt.x, y: coastAt.y + 2 })).toBe(false);
        const known = adoptWorld(old(), SEED);
        expect(adoptWorld(known, SEED + 1)).toBe(known);
    });
});
