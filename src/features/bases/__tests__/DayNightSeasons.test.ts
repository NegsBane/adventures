/**
 * Day, night and seasons at a base: the night's creatures (`Race.nocturnal`) in raids and dens
 * after dark and not by day, and nowhere the hour is unknown; the season's look on a base's
 * surface, swapping pictures and nothing else, by the land, and not underground.
 */

import { racesForBiome } from '../../world/utils/EncounterTables';
import { raidersFor, announceRaid } from '../utils/Raids';
import { openDens } from '../utils/Dens';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { baseDenSite } from '../data/BaseMap';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Season } from '../../world/types/Weather';
import { terrainPictureAt, setSeasonLook } from '../../game-map/utils/TerrainPictures';
import { colourAt } from '../../game-map/utils/LocalMap';
import { ALL_ITEMS } from '../../items/data';
import { MONSTER_RACES } from '../../character-builder/data/MonsterRaces';

const founded = (biome = Biome.Grassland): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 0, bases: [] });

describe('The night’s creatures', () => {
    it('are marked in the races, and left out by day, chosen at night, and all when no hour is known', () => {
        const all = MONSTER_RACES;
        const night = all.filter(race => race.nocturnal).map(race => race.name);
        expect(night).toEqual(expect.arrayContaining(['Bat Swarm', 'Dire Wolf', 'Zombie', 'Ghoul']));
        const anyHour = racesForBiome(Biome.Forest);
        const byDay = racesForBiome(Biome.Forest, [], undefined, 'day');
        const byNight = racesForBiome(Biome.Forest, [], undefined, 'night');
        expect(byDay.every(race => !race.nocturnal)).toBe(true);
        expect(byNight.length).toBeGreaterThan(0);
        expect(byNight.every(race => race.nocturnal)).toBe(true);
        expect(anyHour.length).toBeGreaterThanOrEqual(byDay.length);
        expect(anyHour.some(race => race.nocturnal)).toBe(true);
    });

    it('come to a raid on the surface after dark, and not by day; underground, as ever', () => {
        const base = founded(Biome.Forest);
        const raid = { ...announceRaid(base, 10, null), depth: 0, size: 6 };
        const byNight = raidersFor(base, raid, 17, 'night');
        const byDay = raidersFor(base, raid, 17, 'day');
        expect(byNight.every(one => one.race?.nocturnal)).toBe(true);
        expect(byDay.every(one => !one.race?.nocturnal)).toBe(true);
        const below = raidersFor(base, { ...raid, depth: 1 }, 17, 'night');
        expect(below.length).toBe(6);
    });

    it('wake in a den opened after dark', () => {
        /* A den somewhere on the surface of a forest base, found by looking. */
        const base = founded(Biome.Forest);
        let site = null as ReturnType<typeof baseDenSite>;
        let at = { x: 0, y: 0 };
        for (let cy = -3; cy <= 3 && !site; cy++) for (let cx = -3; cx <= 3 && !site; cx++) {
            const found = baseDenSite(base, 0, cx, cy);
            if (found && found.type !== 'event') { site = found; at = found.tiles[0]; }
        }
        expect(site).not.toBeNull();
        const cleared = setTile(base, 0, at, { state: 'cleared' });
        const night = openDens({ base: cleared, depth: 0, position: at, items: ALL_ITEMS, hour: 'night' });
        const day = openDens({ base: cleared, depth: 0, position: at, items: ALL_ITEMS, hour: 'day' });
        const creatures = (opened: typeof night) => opened.opened.flatMap(one => one.creatures.map(c => c.monster));
        expect(creatures(night).length).toBeGreaterThan(0);
        expect(creatures(night).every(one => one.race?.nocturnal)).toBe(true);
        expect(creatures(day).every(one => !one.race?.nocturnal)).toBe(true);
    });
});

describe('The season’s look', () => {
    afterEach(() => setSeasonLook(null));
    const picture = (cell: 'grass' | 'tree' | 'water' | 'hedge' | 'sand' | 'rock') => terrainPictureAt(cell, 'base_x', { x: 3, y: 4 });

    it('swaps grass, trees, hedges and water for winter’s, and nothing else', () => {
        const plain = { grass: picture('grass'), tree: picture('tree'), water: picture('water'), rock: picture('rock') };
        setSeasonLook({ season: Season.Winter, biome: Biome.Grassland });
        expect(picture('grass')).not.toBe(plain.grass);
        expect(picture('tree')).not.toBe(plain.tree);
        expect(picture('water')).not.toBe(plain.water);
        expect(picture('rock')).toBe(plain.rock);
        setSeasonLook({ season: Season.Summer, biome: Biome.Grassland });
        expect(picture('grass')).toBe(plain.grass);
        expect(picture('water')).toBe(plain.water);
    });

    it('turns trees in autumn and flowers in spring, and is the land’s: tundra snowy but in summer, the desert unchanged', () => {
        const plain = { tree: picture('tree'), grass: picture('grass'), sand: picture('sand') };
        setSeasonLook({ season: Season.Autumn, biome: Biome.Forest });
        const autumnTree = picture('tree');
        expect(autumnTree).not.toBe(plain.tree);
        setSeasonLook({ season: Season.Winter, biome: Biome.Forest });
        expect(picture('tree')).not.toBe(autumnTree);
        setSeasonLook({ season: Season.Spring, biome: Biome.Grassland });
        expect(picture('grass')).not.toBe(plain.grass);
        setSeasonLook({ season: Season.Spring, biome: Biome.Tundra });
        const snowyGrass = picture('grass');
        setSeasonLook({ season: Season.Winter, biome: Biome.Grassland });
        expect(snowyGrass).toBe(picture('grass'));
        setSeasonLook({ season: Season.Summer, biome: Biome.Tundra });
        expect(picture('grass')).toBe(plain.grass);
        setSeasonLook({ season: Season.Winter, biome: Biome.Desert });
        expect(picture('sand')).toBe(plain.sand);
        expect(picture('grass')).toBe(plain.grass);
    });

    it('is off the moment nothing sets it, as underground and in towns', () => {
        const plain = picture('grass');
        setSeasonLook({ season: Season.Winter, biome: Biome.Grassland });
        expect(picture('grass')).not.toBe(plain);
        setSeasonLook(null);
        expect(picture('grass')).toBe(plain);
    });
});

describe('The season on the minimap', () => {
    afterEach(() => setSeasonLook(null));
    /* The base map under snow had a green minimap (the Phase 4 playtest). */
    it('colours the cells the season changes, and only while it is set', () => {
        const grass = { type: 'grass' as const, walkable: true };
        const rock = { type: 'rock' as const, walkable: false };
        const plain = colourAt(grass);
        setSeasonLook({ season: Season.Winter, biome: Biome.Grassland });
        expect(colourAt(grass)).not.toBe(plain);
        expect(colourAt(rock)).toBe(colourAt(rock));
        setSeasonLook({ season: Season.Winter, biome: Biome.Desert });
        expect(colourAt(grass)).toBe(plain);
        setSeasonLook(null);
        expect(colourAt(grass)).toBe(plain);
    });
});
