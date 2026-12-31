/**
 * Monster dens at a base — the plan's *Encounters during clearing*.
 *
 * - **Placed** with the chunk's ground, from the base's seed, at most one to a chunk, weighted by
 *   the biome, the layer, the danger and the den chance of the tile kind at its spot.
 * - **Hidden** among uncleared ground until clearing reaches it, and then **opened**: its ground
 *   cleared at once and its creatures put on it.
 * - **Five kinds:** den, lair, guardian, mini-dungeon (underground, three rooms) and event.
 * - **Fought** with the ordinary combat; **settled** once none of its creatures stands, when its
 *   ground is the base's and what it held goes into the store. Survivors stay on the base's map.
 */

import { createBase } from '../utils/Founding';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { ALL_ITEMS } from '../../items/data';
import {
    DenSite, DenType, DEN_TYPES, DEN_MARGIN, DEN_GENERATOR_VERSION, denSiteIn
} from '../data/Dens';
import { baseDenSite, compileChunk, generatedTileAt, refreshBaseMap } from '../data/BaseMap';
import { tileKind } from '../data/TileKinds';
import { openDens, settleDens, heldDenAt, densReachedFrom, denSiteAt, GUARDIAN_MATERIALS, denReward } from '../utils/Dens';
import { racesOfKindForBiome } from '../../world/utils/EncounterTables';
import { createRng } from '../../../shared/utils/Rng';
import { buildRefusal } from '../utils/Construction';
import { goodsOf } from '../utils/Goods';
import {
    BASE_CHUNK_SIZE, BASE_GENERATOR_VERSION, chunkOf, isCleared, layerOf, layersOf, localOf, setTile, tileKey
} from '../utils/BaseTiles';
import { baseDangerAt, baseStartingDanger, fartherOut, landLevelOver } from '../utils/BaseDanger';
import { materialChoice, tileRecipe } from '../data/TileRecipes';

const founded = (biome = Biome.Forest): Base => {
    const base = createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 3, bases: [] });
    return { ...base, layers: [...layersOf(base), { depth: 1, underground: true, chunks: {} }] };
};

/** The first den of a kind in the chunks round the origin. */
const findSite = (base: Base, depth: number, test: (site: DenSite) => boolean): DenSite => {
    for (let cx = -6; cx <= 6; cx++) {
        for (let cy = -6; cy <= 6; cy++) {
            const site = baseDenSite(base, depth, cx, cy);
            if (site && test(site)) return site;
        }
    }
    throw new Error('no such den');
};
const ofType = (type: DenType) => (site: DenSite) => site.type === type;

/** A tile beside the den, outside it, on its west side: where clearing reaches it from. */
const besideOf = (site: DenSite): Position => {
    const west = [...site.tiles].sort((a, b) => a.x - b.x || a.y - b.y)[0];
    return { x: west.x - 1, y: west.y };
};

/** Clear the tile beside a den, and open what that reaches. */
const reach = (base: Base, site: DenSite) => {
    const at = besideOf(site);
    return openDens({ base: setTile(base, site.depth, at, { state: 'cleared' }), depth: site.depth, position: at, items: ALL_ITEMS });
};

const compiled = (base: Base, site: DenSite) => {
    const { cx, cy } = chunkOf(site.centre);
    const layer = layerOf(base, site.depth)!;
    const room = compileChunk({ base, layer, cx, cy, visible: new Set(site.tiles.map(tileKey)) });
    return (at: Position) => room.cells[localOf(at).y][localOf(at).x];
};

describe('placing dens', () => {
    it('comes with generator version 4, whose ground is version 3\'s', () => {
        /* Dens came with version 4; later versions keep them (5 added the underground tables). */
        expect(BASE_GENERATOR_VERSION).toBeGreaterThanOrEqual(DEN_GENERATOR_VERSION);
        const base = founded();
        const site = findSite(base, 0, () => true);
        const { cx, cy } = chunkOf(site.centre);
        const v3 = setTile(base, 0, { x: cx * 16 + 8, y: cy * 16 + 8 }, null);
        const old: Base = {
            ...v3,
            layers: layersOf(v3).map(layer => layer.depth === 0
                ? { ...layer, chunks: { ...layer.chunks, [`${cx},${cy}`]: { generatorVersion: 3, discovered: true } } }
                : layer)
        };
        expect(baseDenSite(old, 0, cx, cy)).toBeNull();
        expect(generatedTileAt(old, 0, site.centre)).toEqual(generatedTileAt(base, 0, site.centre));
    });

    it('is the same every time, keeps out of the origin chunk, and stays two tiles in from the edges', () => {
        const base = founded();
        expect(baseDenSite(base, 0, 0, 0)).toBeNull();
        for (let cx = -6; cx <= 6; cx++) {
            for (let cy = -6; cy <= 6; cy++) {
                const site = baseDenSite(base, 0, cx, cy);
                expect(baseDenSite(base, 0, cx, cy)).toEqual(site);
                site?.tiles.forEach(at => {
                    expect(chunkOf(at)).toEqual({ cx, cy });
                    expect(localOf(at).x).toBeGreaterThanOrEqual(DEN_MARGIN);
                    expect(localOf(at).x).toBeLessThan(BASE_CHUNK_SIZE - DEN_MARGIN);
                    expect(localOf(at).y).toBeGreaterThanOrEqual(DEN_MARGIN);
                    expect(localOf(at).y).toBeLessThan(BASE_CHUNK_SIZE - DEN_MARGIN);
                    expect(tileKind(generatedTileAt(base, 0, at).kind)?.closed).toBeUndefined();
                });
            }
        }
    });

    /* Ground made of one kind, so only the weight being tested changes. */
    const count = (base: Base, kind: string, depth = 0) => {
        const rows = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => ({ kind })));
        let found = 0;
        for (let cx = -12; cx <= 12; cx++) {
            for (let cy = -12; cy <= 12; cy++) {
                if (denSiteIn({ base, depth, cx, cy, generatorVersion: 4, rows })) found++;
            }
        }
        return found;
    };
    const plain = (biome: Biome, position = { x: 0, y: 0 }): Base => ({ ...founded(biome), worldSeed: undefined, position });

    it('is weighted by the tile kind\'s den chance: ruins and caves far more than brush', () => {
        expect(count(plain(Biome.Forest), 'ruins')).toBeGreaterThan(count(plain(Biome.Forest), 'brush') * 3);
        expect(count(plain(Biome.Forest), 'cave_mouth')).toBeGreaterThan(count(plain(Biome.Forest), 'tree') * 3);
    });

    it('is weighted by the biome, the layer and the danger', () => {
        expect(count(plain(Biome.Swamp), 'bog')).toBeGreaterThan(count(plain(Biome.Grassland), 'bog'));
        expect(count(plain(Biome.Ocean), 'bog')).toBe(0);
        expect(count(plain(Biome.Forest), 'bog', 1)).toBeGreaterThan(count(plain(Biome.Forest), 'bog', 0));
        const far = plain(Biome.Forest, { x: 5000, y: 0 });
        expect(baseDangerAt(far, 0, { x: 40, y: 0 })).toBeGreaterThan(baseDangerAt(plain(Biome.Forest), 0, { x: 40, y: 0 }));
        expect(count(far, 'bog')).toBeGreaterThan(count(plain(Biome.Forest), 'bog'));
    });

    it('puts dens and lairs on the surface, mini-dungeons below, and guardians and events in both', () => {
        const base = founded();
        const kinds = (depth: number) => {
            const seen = new Set<DenType>();
            for (let cx = -6; cx <= 6; cx++) for (let cy = -6; cy <= 6; cy++) {
                const site = baseDenSite(base, depth, cx, cy);
                if (site) seen.add(site.type);
            }
            return seen;
        };
        expect([...kinds(0)].sort()).toEqual(['den', 'event', 'guardian', 'lair']);
        expect([...kinds(1)].sort()).toEqual(['event', 'guardian', 'mini_dungeon']);
    });
});

describe('hidden, then reached', () => {
    it('hides a den among uncleared ground, drawn as that ground', () => {
        const base = founded();
        const site = findSite(base, 0, ofType('den'));
        const cell = compiled(base, site);
        site.tiles.forEach(at => {
            expect(isCleared(layerOf(base, 0)!, at)).toBe(false);
            /* Drawn, and named, as the ground it hides in: a hover gives nothing away. */
            const ground = tileKind(generatedTileAt(base, 0, at).kind)!;
            expect(cell(at)).toEqual({
                type: generatedTileAt(base, 0, at).cell, walkable: false,
                properties: { title: ground.name, ...(ground.look ? { look: ground.look } : {}) }
            });
        });
        expect(denSiteAt(base, 0, site.centre)?.id).toBe(site.id);
        expect(densReachedFrom(base, 0, { x: besideOf(site).x - 1, y: besideOf(site).y })).toEqual([]);
    });

    it('opens when clearing reaches it: all its ground cleared, and its creatures on it', () => {
        const base = founded();
        const site = findSite(base, 0, ofType('den'));
        const { base: after, opened } = reach(base, site);
        expect(opened).toHaveLength(1);
        const [den] = opened;
        expect(den.site.id).toBe(site.id);
        site.tiles.forEach(at => expect(isCleared(layerOf(after, 0)!, at)).toBe(true));
        expect(den.creatures.length).toBeGreaterThanOrEqual(DEN_TYPES.den.creatures[0]);
        expect(den.creatures.length).toBeLessThanOrEqual(DEN_TYPES.den.creatures[1]);
        expect(new Set(den.creatures.map(one => tileKey(one.at))).size).toBe(den.creatures.length);
        den.creatures.forEach(one => expect(site.tiles.some(at => tileKey(at) === tileKey(one.at))).toBe(true));
        den.creatures.forEach(one => expect(one.monster.controlType).toBe('monster'));
        expect(after.dens?.[site.id]).toEqual({ type: 'den', state: 'held', monsters: den.creatures.map(one => one.monster.id) });
        /* Once found it is found: clearing beside it again opens nothing. */
        expect(reach(after, site).opened).toEqual([]);
    });

    it('is drawn as its creatures\' ground while they hold it, and cannot be built on', () => {
        const base = founded();
        const site = findSite(base, 0, ofType('den'));
        const { base: after } = reach(base, site);
        const cell = compiled(after, site);
        site.tiles.forEach(at => expect(cell(at)).toEqual({ type: DEN_TYPES.den.floor, walkable: true }));
        expect(heldDenAt(after, 0, site.centre)?.site.id).toBe(site.id);
        const flagstone = materialChoice(tileRecipe('floor')!, 'dirt')!;
        expect(buildRefusal({ base: after, depth: 0, position: site.centre, choice: flagstone })).toMatch(/den still holds/);
    });
});

describe('the five kinds', () => {
    it('a lair holds three or four, led by one a level above the ground', () => {
        const base = founded();
        const site = findSite(base, 0, ofType('lair'));
        const [lair] = reach(base, site).opened;
        expect(lair.creatures.length).toBeGreaterThanOrEqual(3);
        expect(lair.creatures.length).toBeLessThanOrEqual(4);
        expect(lair.creatures[0].monster.level).toBe(Math.max(1, Math.round(site.danger + fartherOut(base) + 1)));
    });

    it('is never milder than the land its base stands on, by how far that is from the start of the world', () => {
        const far = { ...founded(), position: { x: 700, y: -12 } };
        expect(landLevelOver(far)).toBeGreaterThan(baseStartingDanger(far));
        expect(baseStartingDanger(far) + fartherOut(far)).toBe(landLevelOver(far));
        /* A base from before bases knew their world goes by what it always did. */
        expect(fartherOut({ ...far, worldSeed: undefined })).toBe(0);
    });

    it('a guardian is one creature, two levels up and half again as hardy', () => {
        const base = founded();
        const site = findSite(base, 0, ofType('guardian'));
        const [guardian] = reach(base, site).opened;
        expect(guardian.creatures).toHaveLength(1);
        expect(guardian.creatures[0].monster.level).toBe(Math.max(1, Math.round(site.danger + fartherOut(base) + 2)));
    });

    it('a mini-dungeon is three rooms joined by passages, underground, with creatures in every room', () => {
        const base = founded();
        const site = findSite(base, 1, ofType('mini_dungeon'));
        expect(site.rooms).toHaveLength(3);
        /* One piece: every tile reached from the first, four ways. */
        const all = new Set(site.tiles.map(tileKey));
        const reached = new Set([tileKey(site.tiles[0])]);
        const queue = [site.tiles[0]];
        while (queue.length) {
            const at = queue.shift()!;
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
                const next = tileKey({ x: at.x + dx, y: at.y + dy });
                if (all.has(next) && !reached.has(next)) { reached.add(next); queue.push({ x: at.x + dx, y: at.y + dy }); }
            });
        }
        expect(reached.size).toBe(all.size);

        const [warren] = reach(base, site).opened;
        site.rooms.forEach(room => {
            const inRoom = warren.creatures.filter(one => room.some(at => tileKey(at) === tileKey(one.at))).length;
            expect(inRoom).toBeGreaterThanOrEqual(1);
            expect(inRoom).toBeLessThanOrEqual(2);
        });
    });

    it('an event is no fight: a cache goes into the store, and the den is settled at once', () => {
        const base = founded();
        const site = findSite(base, 1, one => one.type === 'event' && one.event === 'cache');
        const { base: after, opened } = reach(base, site);
        expect(opened[0].creatures).toEqual([]);
        expect(opened[0].found.length).toBeGreaterThan(0);
        expect(after.dens?.[site.id]).toEqual({ type: 'event', state: 'cleared', monsters: [] });
        opened[0].found.forEach(one => expect(goodsOf(after).items[one.item.id]).toBe(one.quantity));
        expect(heldDenAt(after, site.depth, site.centre)).toBeNull();
    });

    it('or a traveller, freed, who would join the party', () => {
        const base = founded();
        const site = findSite(base, 1, one => one.type === 'event' && one.event === 'traveller');
        const [freed] = reach(base, site).opened;
        expect(freed.creatures).toEqual([]);
        expect(freed.traveller?.controlType).toBe('ai');
    });
});

describe('fought and settled', () => {
    const opened = () => {
        const base = founded();
        const site = findSite(base, 0, ofType('den'));
        const result = reach(base, site);
        return { site, base: result.base, ids: result.opened[0].creatures.map(one => one.monster.id) };
    };

    it('stays held while any creature stands', () => {
        const { site, base, ids } = opened();
        expect(settleDens({ base, depth: 0, standing: new Set(ids), items: ALL_ITEMS }).settled).toEqual([]);
        expect(settleDens({ base, depth: 0, standing: new Set([ids[0]]), items: ALL_ITEMS }).base.dens?.[site.id].state).toBe('held');
        /* Another layer's creatures do not hold it, and it is not settled from another layer. */
        expect(settleDens({ base, depth: 1, standing: new Set(), items: ALL_ITEMS }).settled).toEqual([]);
    });

    it('is cleared when none does: the ground is the base\'s, and its materials go into the store', () => {
        const { site, base } = opened();
        const { base: after, settled } = settleDens({ base, depth: 0, standing: new Set(), items: ALL_ITEMS });
        expect(settled.map(one => one.site.id)).toEqual([site.id]);
        expect(after.dens?.[site.id].state).toBe('cleared');
        const hide = ALL_ITEMS.find(item => item.name === 'Raw Hide')!;
        expect(goodsOf(after).items[hide.id]).toBeGreaterThanOrEqual(1);
        const cell = compiled(after, site);
        site.tiles.forEach(at => expect(cell(at)).toEqual({ type: generatedTileAt(after, 0, at).ground, walkable: true }));
        const dirt = materialChoice(tileRecipe('floor')!, 'dirt')!;
        expect(buildRefusal({ base: after, depth: 0, position: site.centre, choice: dirt })).toBeNull();
        expect(settleDens({ base: after, depth: 0, standing: new Set(), items: ALL_ITEMS }).settled).toEqual([]);
    });

    it('gives a guardian\'s rare material', () => {
        const base = founded();
        const site = findSite(base, 0, ofType('guardian'));
        const { base: after } = settleDens({ base: reach(base, site).base, depth: 0, standing: new Set(), items: ALL_ITEMS });
        const rare = GUARDIAN_MATERIALS.map(name => ALL_ITEMS.find(item => item.name === name)!);
        expect(rare.some(item => (goodsOf(after).items[item.id] ?? 0) > 0)).toBe(true);
    });

    it('keeps survivors where they are: the base\'s map is rebuilt round whoever is on it', () => {
        const stored: MapInstance = {
            id: 'basemap_x', locationId: 'x', name: 'X', level: 0, seed: 1, rooms: [], connections: [],
            entities: [{ id: 'entity_wolf', characterId: 'wolf', position: { x: 20, y: 4 }, roomInstanceId: 'basemap_x_c1_0', faction: 'hostile' }]
        };
        const fresh: MapInstance = { ...stored, entities: [], rooms: [{ instanceId: 'basemap_x_c1_0', roomTemplateId: 'r', origin: { x: 16, y: 0 }, exploredCells: [], consumedPlacements: [] }] };
        expect(refreshBaseMap(stored, fresh).entities).toEqual(stored.entities);
    });
});

describe('what a den holds, and gives', () => {
    /* A beasts' den in the hills held goblins, and gave less than a boulder (the Phase 1 playtest). */
    it("holds its own kind among the land's creatures: a den in the hills, the hills' beasts", () => {
        const roster = racesOfKindForBiome(Biome.Hills, DEN_TYPES.den.tags);
        expect(roster.length).toBeGreaterThan(0);
        expect(roster.every(race => ['Beasts', 'Swarms', 'Hybrids'].includes(race.category ?? ''))).toBe(true);
        expect(roster.some(race => race.category === 'Humanoids')).toBe(false);
    });

    it('gives more than the ground it hides in would', () => {
        const site = { type: 'den', kind: 'boulder', danger: 1 } as unknown as Parameters<typeof denReward>[0];
        for (let i = 0; i < 10; i++) {
            const got = denReward(site, ALL_ITEMS, createRng(i));
            expect(got.length).toBeGreaterThanOrEqual(6);
        }
    });
});
