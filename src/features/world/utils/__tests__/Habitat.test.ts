/**
 * Water creatures only where there is water. A Piranha Shoal set upon the party in a snowy forest,
 * because it is a swarm and every wood was handed every swarm.
 */

import { allMonsterRaces } from '../../../character-builder/data/Roster';
import { Race } from '../../../character-builder/types/Character';
import { createRng } from '../../../../shared/utils/Rng';
import { STARTER_ROOMS, buildStarterSession } from '../../../game-map/data/StarterMaps';
import { kinFor } from '../../../game-map/utils/Summoning';
import { spawnHostiles } from '../../../game-map/utils/Spawning';
import { Room } from '../../../room-editor/types/Room';
import { Biome } from '../../types/Biome';
import { racesForBiome, racesOfKindForBiome } from '../EncounterTables';
import { goalFor } from '../DungeonGoals';
import { belongsIn, fitFor, waterNeedOf } from '../Habitat';
import { pickByThreat } from '../Threat';

const race = (id: string): Race => allMonsterRaces().find(one => one.id === id)!;
const DRY = [Biome.Grassland, Biome.Forest, Biome.Hills, Biome.Mountains, Biome.Desert, Biome.Tundra];
const EVERY_TAG = ['aquatic', 'humanoid', 'bandit', 'beast', 'fey', 'giant', 'draconic', 'undead', 'elemental', 'aberration'];

describe('what needs water', () => {
    it('is read off what a creature can do', () => {
        ['piranha_shoal', 'megalodon', 'giant_jellyfish', 'kraken', 'sea_serpent', 'scylla', 'bake_kujira'].forEach(id => expect([id, waterNeedOf(race(id))]).toEqual([id, 'lives']));
        ['merrow', 'kappa', 'giant_crocodile', 'giant_leech', 'undine'].forEach(id => expect([id, waterNeedOf(race(id))]).toEqual([id, 'near']));
        ['goblin', 'dire_wolf', 'water_elemental', 'boitata', 'tiamat', 'crow_flock'].forEach(id => expect([id, waterNeedOf(race(id))]).toEqual([id, 'none']));
    });

    it('says so of every creature of the water kind', () => {
        allMonsterRaces().filter(one => one.category === 'Aquatic').forEach(one => expect([one.id, waterNeedOf(one)]).not.toEqual([one.id, 'none']));
    });
});

describe('where they are met', () => {
    it('is never on dry land, whatever the weather or a den adds', () => {
        DRY.forEach(biome => [racesForBiome(biome, EVERY_TAG), ...EVERY_TAG.map(tag => racesOfKindForBiome(biome, [tag]))]
            .forEach(table => {
                expect(table.length).toBeGreaterThan(0);
                expect(table.filter(one => waterNeedOf(one) !== 'none').map(one => one.id)).toEqual([]);
            }));
    });

    it('is on the shore and in the fen for those who come out of it, and at sea for all', () => {
        [Biome.Coast, Biome.Swamp].forEach(biome => {
            const table = racesForBiome(biome, EVERY_TAG);
            expect(table.some(one => one.id === 'merrow')).toBe(true);
            expect(table.filter(one => waterNeedOf(one) === 'lives')).toEqual([]);
        });
        expect(racesForBiome(Biome.Ocean).map(one => one.id)).toEqual(expect.arrayContaining(['kraken', 'piranha_shoal', 'merrow']));
        expect(belongsIn(race('goblin'), Biome.Desert)).toBe(true);
    });

    it('is not a cellar, nor anywhere that does not say who lives there', () => {
        for (let seed = 0; seed < 300; seed++) expect(waterNeedOf(pickByThreat(createRng(seed), 1 + (seed % 12)))).toBe('none');
        expect(fitFor([race('giant_leech'), race('piranha_shoal'), race('goblin')], false).map(one => one.id)).toEqual(['goblin']);
        expect(fitFor([race('giant_leech'), race('piranha_shoal'), race('goblin')], true).map(one => one.id)).toEqual(['giant_leech', 'goblin']);
    });

    it('is not the bottom of a dry dungeon, and every other boss stays who it was', () => {
        const roster = allMonsterRaces().filter(one => one.faction === undefined);
        const onlyWater = roster.filter(one => waterNeedOf(one) !== 'none');
        let moved = 0;
        for (let seed = 0; seed < 400; seed++) {
            const place = { id: `loc_dungeon_${seed}_0`, kind: 'dungeon', seed, difficulty: 1 + (seed % 12) };
            const boss = goalFor(place, roster)?.boss;
            if (boss) expect(waterNeedOf(race(boss.raceId))).toBe('none');
            /* With nothing else to choose it is one of them after all, rather than nobody. */
            if (goalFor(place, onlyWater)?.boss) moved++;
        }
        expect(moved).toBeGreaterThan(0);
    });

    it('is not called up out of the floor of a barrow', () => {
        const undead = { count: 1, kin: 'undead', below: 2 };
        expect(kinFor(undead, race('wight')).some(one => one.id === 'bake_kujira')).toBe(false);
        expect(kinFor(undead, race('wight')).length).toBeGreaterThan(0);
    });
});

describe('the first cellar of a run', () => {
    it('holds one weak foe, always the same, who has learned nothing and brings nobody', () => {
        const templates = new Map<string, Room>(STARTER_ROOMS.map(room => [room.id, room]));
        for (let seed = 1; seed < 60; seed++) {
            const session = buildStarterSession({ partyId: 'p', seed, memberIds: ['a'], worldId: 'w', worldPosition: { x: 0, y: 0 } });
            const cellar = session.mapInstances.find(map => map.level === 1)!;
            const { monsters, entities } = spawnHostiles({ instance: cellar, templates, rng: createRng(seed), difficulty: 1 });
            expect(monsters).toHaveLength(1);
            expect(monsters[0]).toMatchObject({ name: 'Kobold', level: 1, knownSpells: [], equipment: {} });
            expect(monsters[0].maxHealth).toBeLessThanOrEqual(5);
            /* A pack of one, counted: the live world calls no others (\`usePlaySession.reinforce\`). */
            expect(entities[0].pack).toBe(1);
        }
    });
});
