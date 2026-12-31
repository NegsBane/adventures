import { ALL_ITEMS } from '../../items/data';
/**
 * What the game tells the live world: that everybody has a body the engine knows, that maps and
 * country arrive as they are, and that a blow is worth what the rules say.
 */

import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { Character } from '../../character-builder/types/Character';
import { RACES } from '../../character-builder/data/Races';
import { allMonsterRaces } from '../../character-builder/data/Roster';
import { buildMonster, findPlacements } from '../../game-map/utils/Spawning';
import { STARTER_ROOMS, buildStarterSession } from '../../game-map/data/StarterMaps';
import { spoilsOf } from '../../game-map/utils/Spoils';
import { generateWildernessRoom } from '../../game-map/data/WildernessMaps';
import { BUILT_IN_SPELLS } from '../../magic/data/BuiltInSpells';
import { CONVEYANCES } from '../../party/types/Conveyance';
import { Biome } from '../../world/types/Biome';
import { Season, weatherAt } from '../../world/types/Weather';
import { tileAtWorld } from '../../world/utils/ChunkGeneration';
import { createRng } from '../../../shared/utils/Rng';
import { boltOf, healthPart, isThrown, mannerOf, spellBlow, spellToHeal, spellToThrow, strikeBlow } from '../utils/LiveCombat';
import { chunkOrder, heightOf, LAND_LEGEND, roadHour, sailOrder, weatherWord, wordOn } from '../utils/Lands';
import { lookOfCharacter, lookOfMount, lookOfTownsperson } from '../utils/Looks';
import { packEntities, packFor, packRange, packWorth } from '../utils/Packs';
import { anchorBeyond, facing, layoutChanges, layoutOf, MARK_COLORS, marksOrder, openToSky, placeOrder, snowLies, spotsOf, toStage, steadied, STEADY_STEPS } from '../utils/Places';

const person = (race = 'human', job = 'fighter'): Character =>
    CharacterStorage.createBaseCharacter('Wren', 'user', race, job, 'soldier', 'local_hero', 'human_warrior');
const monster = (id: string, level = 1): Character =>
    buildMonster(createRng(7), level, allMonsterRaces().find(one => one.id === id)!);

describe('looks', () => {
    it('gives every playable race a body that can hold things', () => {
        RACES.forEach(race => {
            const { look, arms } = lookOfCharacter(person(race.id));
            expect(look).toHaveProperty('folk');
            expect(look).not.toHaveProperty('creature');
            expect(look.size).toBeGreaterThan(0.3);
            expect(arms).toBeDefined();
        });
    });

    it('gives every monster one body, by the same name each time', () => {
        allMonsterRaces().forEach(race => {
            const one = buildMonster(createRng(3), 1, race);
            const { look } = lookOfCharacter(one);
            expect([race.id, 'folk' in look !== 'creature' in look]).toEqual([race.id, true]);
            expect(lookOfCharacter(one).look).toEqual(look);
        });
    });

    it('never makes a member of the party into something without hands', () => {
        const recruit = { ...monster('dire_wolf'), controlType: 'ai' as Character['controlType'] };
        expect(lookOfCharacter(recruit).look).toHaveProperty('folk');
    });

    it('dresses townsfolk, and finds an animal for everything one rides', () => {
        expect(lookOfTownsperson({ name: 'Ingith Sandwood', role: 'smith' }).look).toHaveProperty('folk');
        CONVEYANCES.forEach(one => expect(lookOfMount(one.id)).toHaveProperty('creature'));
    });
});

describe('packs', () => {
    it('brings many goblins, and one of whatever has a name', () => {
        const goblin = monster('goblin');
        const pack = packFor(goblin, createRng(5));
        expect(pack.count).toBeGreaterThanOrEqual(3);
        expect(pack.others).toHaveLength(pack.count - 1);
        expect(new Set([goblin, ...pack.others].map(one => one.id)).size).toBe(pack.count);
        pack.others.forEach(one => expect(one.race?.id).toBe('goblin'));
        expect(packFor({ ...goblin, name: 'Tiamat, Mother of Dragons' }, createRng(5)).count).toBe(1);
    });

    it('leaves the great ones alone', () => {
        ['tiamat', 'dragon', 'hydra', 'kraken', 'minotaur', 'lich'].forEach(id => {
            const race = allMonsterRaces().find(one => one.id === id);
            if (race) expect([id, packRange(race)]).toEqual([id, [1, 1]]);
        });
    });

    it('stays within the room there is, and marks who belongs together', () => {
        const pack = packFor(monster('goblin'), createRng(5), 2);
        expect(pack.count).toBeLessThanOrEqual(2);
        const entities = packEntities({ id: 'entity_a', characterId: 'a', position: { x: 1, y: 2 }, roomInstanceId: 'r', faction: 'hostile' }, pack);
        entities.forEach(one => expect(one).toMatchObject({ pack: pack.count, position: { x: 1, y: 2 }, faction: 'hostile' }));
        expect(packWorth(1)).toBe(1);
        expect(5 * packWorth(5)).toBeLessThan(3);
    });
});

describe('blows', () => {
    const blow = (more: Partial<Parameters<typeof strikeBlow>[0]> = {}) => strikeBlow({
        attacker: person(), defender: { ...monster('troll'), currentHealth: 500, maxHealth: 500 }, items: [], byParty: true,
        heavy: false, behind: false, shot: false, rollFn: () => 0.5, ...more
    });

    it('is worth half from a bow at arm’s length', () => {
        const archer = { ...person(), equipment: { ranged: '72' } };
        const [far, near] = [false, true].map(one => blow({ attacker: archer, items: ALL_ITEMS, shot: true, near: one, rollFn: () => 0.95 }));
        expect(near.damage).toBeLessThan(far.damage);
        expect(near.lines[0]).toMatch(/too near for the bow/);
    });

    it('is worth half with the shaft of a pole, and says why', () => {
        const [point, shaft] = [blow({ rollFn: () => 0.95 }), blow({ rollFn: () => 0.95, shaft: true })];
        expect(shaft.damage).toBeLessThanOrEqual(point.damage);
        expect(shaft.damage).toBeGreaterThan(0);
        expect(shaft.lines[0]).toMatch(/^Too near for the point: /);
        expect(point.lines[0]).not.toMatch(/point/);
    });

    it('always hurts, and hurts more when it is heavy or comes from behind', () => {
        for (let roll = 0; roll < 1; roll += 0.1) expect(blow({ rollFn: () => roll }).damage).toBeGreaterThan(0);
        expect(blow({ heavy: true }).damage).toBeGreaterThanOrEqual(blow().damage);
        expect(blow({ behind: true }).damage).toBeGreaterThanOrEqual(blow().damage);
    });

    it('comes out the same for the same roll', () => {
        const all = new Set(Array.from({ length: 200 }, () => blow().damage));
        expect(all.size).toBe(1);
    });

    it('says when somebody falls', () => {
        const weak = { ...monster('goblin'), currentHealth: 1 };
        expect(healthPart(weak)).toBeGreaterThan(0);
        expect(blow({ defender: weak }).downed).toBe(true);
        expect(healthPart({ ...weak, currentHealth: 0 })).toBe(0);
    });

    it('has a bolt for every spell, and finds the right one to throw or to heal with', () => {
        BUILT_IN_SPELLS.forEach(spell => {
            const bolt = boltOf(spell);
            expect(bolt.key).toBe(spell.id);
            expect(bolt.color).toMatch(/^#[0-9a-f]{6}$/);
            expect(bolt.own).toBe(!isThrown(spell));
        });
        const wizard = person('elf', 'wizard');
        const cleric = person('dwarf', 'cleric');
        expect(spellToThrow(wizard)).not.toBeNull();
        expect(spellToHeal(cleric)?.id).toBe('mending_touch');
        expect(spellBlow(wizard, spellToThrow(wizard)!, monster('goblin'), false, []).ok).toBe(true);
    });

    it('moves everybody at a pace the engine can animate', () => {
        [person(), monster('goblin'), monster('dragon', 9)].forEach(who => {
            const manner = mannerOf(who, [], null);
            expect(manner.swift).toBeGreaterThan(1.5);
            expect(manner.swift).toBeLessThanOrEqual(5.2);
            expect(manner.skill).toBeLessThanOrEqual(0.95);
        });
    });

    it('pays for a fallen foe the same way each time', () => {
        const pay = (worth = 1) => spoilsOf({ seed: 11, key: 'foe', fallen: monster('goblin', 3), victor: person(), items: [], worth });
        const spoils = pay();
        expect(spoils.victor.experience).toBeGreaterThan(0);
        expect(pay().copper).toBe(spoils.copper);
        expect(pay(0.5).victor.experience).toBeLessThan(spoils.victor.experience);
    });

    it('teaches the whole party, and most whoever struck last', () => {
        const [striker, one, two] = ['a', 'b', 'c'].map(id => ({ ...person(), id, name: id }));
        const spoils = spoilsOf({ seed: 11, key: 'foe', fallen: monster('goblin', 3), victor: striker, beside: [striker, one, two], items: [] });
        expect(spoils.beside.map(who => who.id)).toEqual(['b', 'c']);
        expect(one.experience).toBe(two.experience);
        expect(one.experience).toBe(Math.round(spoils.victor.experience / 2));
        expect(spoils.lines.join(' ')).toMatch(/a gains \d+ XP, and the others \d+\./);
    });
});

describe('places', () => {
    const session = buildStarterSession({ partyId: 'p', seed: 4, memberIds: ['a'], worldId: 'w', worldPosition: { x: 0, y: 0 } });
    const templates = new Map(STARTER_ROOMS.map(room => [room.id, room]));
    const [town, below] = session.mapInstances;

    it('tells every cell of a map once', () => {
        const layout = layoutOf(town, templates);
        const order = placeOrder(town, layout, { x: 6, y: 3 }, { hour: 9 });
        const cells = order.cells as Array<number | [number, number]>;
        expect(cells.reduce<number>((sum, one) => sum + (Array.isArray(one) ? one[1] : 1), 0)).toBe(layout.width * layout.height);
        expect(order).toMatchObject({ do: 'place', w: 13, h: 7, inside: false });
        expect(order.legend).toContain('wall');
    });

    it('says what country lies around a place under the sky, and not around one below the ground', () => {
        const country = { here: 'coast', near: Array(8).fill('ocean'), mid: Array(8).fill('ocean'), far: Array(8).fill('hills') };
        expect(placeOrder(town, layoutOf(town, templates), { x: 6, y: 3 }, { hour: 9 }, [], country).country).toEqual(country);
        expect(placeOrder(town, layoutOf(town, templates), { x: 6, y: 3 }, { hour: 9 }).country).toBeUndefined();
        expect(placeOrder(below, layoutOf(below, templates), { x: 6, y: 3 }, { hour: 9 }, [], country).country).toBeUndefined();
    });

    it('puts a roof over what lies below, and none over the square', () => {
        expect(openToSky(town)).toBe(true);
        expect(openToSky(below)).toBe(false);
    });

    it('offers the way out, and only to those who may leave', () => {
        expect(spotsOf(town, templates, true).map(one => one.id)).toContain('leave:6,0');
        expect(spotsOf(town, templates, false).map(one => one.id)).not.toContain('leave:6,0');
    });

    /* A fight by the road, as the game makes one: a single room. */
    const roadside = (biome: Biome) => {
        const room = generateWildernessRoom(biome, createRng(11));
        const map = { ...town, id: 'road', locationId: 'wilderness', rooms: [{ ...town.rooms[0], roomTemplateId: room.id }] };
        return { map, rooms: new Map([[room.id, room]]) };
    };

    it('lays planks on a deck, with the sea around it', () => {
        const { map, rooms } = roadside(Biome.Ocean);
        const layout = layoutOf(map, rooms);
        expect(layout.kinds).toContain('planks');
        expect(layout.kinds).not.toContain('floor');
        expect(placeOrder(map, layout, { x: 9, y: 6 }, { hour: 12 }).around).toBe('water');
    });

    it('has no gates in open country, and the same ground beyond the map', () => {
        const { map, rooms } = roadside(Biome.Desert);
        const layout = layoutOf(map, rooms);
        expect(layout.kinds).not.toContain('exit');
        expect(placeOrder(map, layout, { x: 9, y: 6 }, { hour: 12 }).around).toBe('sand');
    });

    it('covers the ground of a town by the sea, which is sand', () => {
        const { map, rooms } = roadside(Biome.Coast);
        const bare = layoutOf(map, rooms).kinds;
        expect(bare).toContain('sand');
        expect(layoutOf(map, rooms, true).kinds).toEqual(bare.map(kind => (/^(sand|grass|flowers)$/.test(kind) ? 'snow' : kind)));
    });

    it('covers grass with snow, and nothing else', () => {
        const { map, rooms } = roadside(Biome.Grassland);
        const green = layoutOf(map, rooms);
        const white = layoutOf(map, rooms, true);
        expect(green.kinds).toContain('grass');
        expect(white.kinds).not.toContain('grass');
        expect(white.kinds.map((kind, at) => (kind === 'snow' ? green.kinds[at] : kind))).toEqual(green.kinds);
    });

    it('has snow beyond the map as well, where nothing else is known', () => {
        const layout = { ...layoutOf(town, templates), kinds: layoutOf(town, templates).kinds.map(() => 'wall') };
        expect(placeOrder(town, layout, { x: 6, y: 3 }, { hour: 9, snow: 1 }).around).toBe('snow');
        expect(placeOrder(town, layout, { x: 6, y: 3 }, { hour: 9 }).around).toBe('grass');
    });

    it('has the ground of a town go on beyond it, whatever ring of nothing its map has', () => {
        const laid = (rows: string[]) => ({
            ...layoutOf(town, templates), width: rows[0].length, height: rows.length,
            kinds: rows.flatMap(row => [...row].map(cell => ({ s: 'sand', g: 'grass', w: 'water', '#': 'wall' }[cell] ?? 'void')))
        });
        /* A town on sand with a green in its middle: the country around it is sand, not the grass of a map without an edge. */
        const open = laid(['       ', '  sss  ', ' ssgss ', '  sss  ', '       ']);
        expect(placeOrder(town, open, { x: 3, y: 2 }, { hour: 9 }).around).toBe('sand');
        expect(placeOrder(town, open, { x: 3, y: 2 }, { hour: 9, snow: 1 }).around).toBe('sand');
        /* Behind a wall all around it is what the place is mostly made of, and never its ponds. */
        expect(placeOrder(town, laid(['#####', '#sww#', '#www#', '#####']), { x: 1, y: 1 }, { hour: 9 }).around).toBe('sand');
    });

    it('shows a chest that somebody has opened with its lid up, and lifts the lid of one that is opened now', () => {
        const floor = session.mapInstances.find(one => findPlacements(one, templates).some(marker => marker.placement === 'treasure_chest'))!;
        const marker = findPlacements(floor, templates).find(one => one.placement === 'treasure_chest')!;
        const shut = layoutOf(floor, templates);
        const [x, y] = toStage(shut, marker.position);
        expect(shut.kinds[y * shut.width + x]).toBe('chest');

        /* Opened: the marker is spent, as the play session leaves it. */
        const emptied = {
            ...floor,
            rooms: floor.rooms.map(room => (room.instanceId === marker.roomInstanceId
                ? { ...room, consumedPlacements: [...room.consumedPlacements, marker.id] }
                : room))
        };
        const open = layoutOf(emptied, templates);
        expect(open.kinds[y * open.width + x]).toBe('open_chest');
        /* While the party looks on, that is one cell that changes: the stage lifts the lid. */
        expect(layoutChanges(shut, open)).toEqual([{ do: 'cell', x, y, kind: 'open_chest' }]);
        /* And whoever comes back later finds it open. */
        expect(placeOrder(emptied, open, marker.position, { hour: 9 }).legend).toContain('open_chest');
        expect(spotsOf(emptied, templates, true).map(one => one.id)).not.toContain(`mark:${marker.position.x},${marker.position.y}`);
    });

    it('shows a lever on its wall or on the floor, and its handle on the other side once somebody has pulled it', () => {
        const floor = session.mapInstances.find(one => findPlacements(one, templates).some(marker => marker.placement === 'lever'));
        if (!floor) return; /* no floor of this world has a gate with a lever */
        const marker = findPlacements(floor, templates).find(one => one.placement === 'lever')!;
        const before = layoutOf(floor, templates);
        const [x, y] = toStage(before, marker.position);
        expect(before.kinds[y * before.width + x]).toBe('lever');

        const worked = {
            ...floor,
            rooms: floor.rooms.map(room => (room.instanceId === marker.roomInstanceId
                ? { ...room, consumedPlacements: [...room.consumedPlacements, marker.id] }
                : room))
        };
        const after = layoutOf(worked, templates);
        expect(after.kinds[y * after.width + x]).toBe('pulled_lever');
        /* One cell that changes: the stage moves the handle over, and nothing else is built anew. */
        expect(layoutChanges(before, after)).toContainEqual({ do: 'cell', x, y, kind: 'pulled_lever' });
    });

    it('has snow lie all winter, on the tundra until summer, and anywhere while it falls', () => {
        expect(snowLies(Season.Winter, Biome.Grassland, 'clear')).toBe(true);
        expect(snowLies(Season.Winter, Biome.Coast, 'clear')).toBe(true);
        expect(snowLies(Season.Winter, Biome.Forest, 'fog')).toBe(true);
        /* The country as a whole is white all winter; only the desert itself stays bare until it snows. */
        expect(snowLies(Season.Winter, undefined, 'clear')).toBe(true);
        expect(snowLies(Season.Winter, Biome.Desert, 'clear')).toBe(false);
        expect(snowLies(Season.Winter, Biome.Desert, 'snow')).toBe(true);
        expect(snowLies(Season.Spring, Biome.Grassland, 'rain')).toBe(false);
        expect(snowLies(Season.Spring, Biome.Grassland, 'snow')).toBe(true);
        expect(snowLies(Season.Autumn, Biome.Tundra, 'clear')).toBe(true);
        expect(snowLies(Season.Summer, Biome.Tundra, 'clear')).toBe(false);
        expect(snowLies(Season.Summer, undefined, 'clear')).toBe(false);
    });

    it('does not follow weather that changes at every step along a border', () => {
        /* The fault it mends: the same day and region give other weather on a tile of another kind. */
        const differs = Array.from({ length: 400 }, (_, day) => day).some(day =>
            weatherAt({ worldSeed: 5, day, biome: Biome.Coast, position: { x: 3, y: 3 } }).id
                !== weatherAt({ worldSeed: 5, day, biome: Biome.Grassland, position: { x: 4, y: 3 } }).id);
        expect(differs).toBe(true);

        let seen = steadied<string>(null, 'clear', { x: 0, y: 0 }, 1);
        expect(seen.shown).toBe('clear');
        /* Along a shore: snow, clear, snow, clear. What is shown stays as it was. */
        ['snow', 'clear', 'snow', 'clear', 'snow'].forEach((weather, step) => {
            seen = steadied(seen, weather, { x: step + 1, y: 0 }, 1);
            expect(seen.shown).toBe('clear');
        });
        /* Snow that lasts is shown, after a few tiles of it. */
        seen = steadied(seen, 'snow', { x: 6, y: 0 }, 1);
        expect(seen.shown).toBe('clear');
        seen = steadied(seen, 'snow', { x: 7, y: 0 }, 1);
        expect(STEADY_STEPS).toBe(3);
        expect(seen.shown).toBe('snow');
        /* Asked twice for the same step, it counts it once. */
        seen = steadied(seen, 'fog', { x: 8, y: 0 }, 1);
        expect(steadied(seen, 'fog', { x: 8, y: 0 }, 1)).toBe(seen);
        expect(seen.shown).toBe('snow');
        /* A new day, a jump far away and a change while standing still are shown at once. */
        expect(steadied(seen, 'rain', { x: 9, y: 0 }, 2).shown).toBe('rain');
        expect(steadied(seen, 'rain', { x: 40, y: 0 }, 1).shown).toBe('rain');
        expect(steadied(seen, 'rain', { x: 8, y: 0 }, 1).shown).toBe('rain');
    });

    it('lays what is wide away from whoever places it', () => {
        const wide = (at: { x: number; y: number }) => [at, { x: at.x + 1, y: at.y }];
        const from = { x: 5, y: 5 };
        const put = (ahead: { x: number; y: number }) => anchorBeyond(from, ahead, wide(ahead));
        expect(put({ x: 6, y: 5 })).toEqual({ x: 6, y: 5 });
        expect(put({ x: 4, y: 5 })).toEqual({ x: 3, y: 5 });
        expect(put({ x: 5, y: 4 })).toEqual({ x: 5, y: 4 });
        expect(anchorBeyond(from, { x: 5, y: 4 }, [{ x: 5, y: 4 }, { x: 5, y: 6 }])).toEqual({ x: 5, y: 2 });
    });

    it('frames a cell once, with what is planned there and how far the work on it is', () => {
        const here = { minX: 10, minY: 20 };
        /* A frame alone is three things, as it always was: an engine that knows no more reads it the same. */
        expect(marksOrder(here, [{ key: '12,23', color: MARK_COLORS.planned }])).toEqual({ do: 'marks', cells: [[2, 3, MARK_COLORS.planned]] });
        const order = marksOrder(here, [
            { key: '12,23', color: MARK_COLORS.working, done: 0.456 },
            { key: '12,23', color: MARK_COLORS.planned, shows: 'timber_wall' },
            { key: '13,23', color: MARK_COLORS.wanted, done: 2 },
            { key: '12,23', color: MARK_COLORS.refused }
        ]);
        /* The last mark has the cell and its color; what the earlier ones showed stays. */
        expect(order.cells).toEqual([[2, 3, MARK_COLORS.refused, 'timber_wall', 0.46], [3, 3, MARK_COLORS.wanted, '', 1]]);
        expect(marksOrder(here, [])).toEqual({ do: 'marks', cells: [] });
    });

    it('looks where there is room', () => {
        const layout = layoutOf(town, templates);
        expect(facing(layout, { x: 1, y: 3 })).toBeCloseTo(-1.57);
        expect(facing(layout, { x: 11, y: 3 })).toBeCloseTo(1.57);
        expect(facing(layout, { x: 6, y: 0 })).toBeCloseTo(3.14);
    });


    it('looks at the fire of a camp on arriving, not at the meadow behind it', () => {
        const kinds = Array.from({ length: 9 * 9 }, () => 'grass');
        kinds[2 * 9 + 4] = 'campfire';
        const camp = { width: 9, height: 9, minX: 0, minY: 0, kinds } as unknown as Parameters<typeof facing>[0];
        expect(facing(camp, { x: 4, y: 4 })).toBeCloseTo(0);
        expect(facing(camp, { x: 6, y: 2 })).toBeCloseTo(1.57);
        expect(facing(camp, { x: 2, y: 2 })).toBeCloseTo(-1.57);
    });

    it('sends only what changed, and starts over for another place', () => {
        const layout = layoutOf(town, templates);
        expect(layoutChanges(layout, layout)).toEqual([]);
        const opened = { ...layout, kinds: layout.kinds.map((kind, index) => (index === 14 ? 'rubble' : kind)) };
        expect(layoutChanges(layout, opened)).toEqual([expect.objectContaining({ do: 'cell', x: 1, y: 1, kind: 'rubble' })]);
        expect(layoutChanges(layout, { ...layout, width: 12 })).toBeNull();
    });

    it('dresses the first square, and leaves the way to the stair and the gate free', () => {
        const layout = layoutOf(town, templates);
        const order = placeOrder(town, layout, { x: 6, y: 3 }, { hour: 9 }) as unknown as { w: number; legend: string[]; cells: Array<number | [number, number]> };
        const kinds = order.cells.flatMap(cell => (Array.isArray(cell) ? Array<string>(cell[1]).fill(order.legend[cell[0]]) : [order.legend[cell]]));
        expect(kinds).toHaveLength(layout.kinds.length);
        expect(kinds).toEqual(expect.arrayContaining(['fountain', 'tree', 'bench', 'stairs_down', 'exit']));
        /* Nothing stands before the start, the stair or the gate, nor on what the map has itself. */
        for (let y = 1; y <= 4; y++) expect(kinds[y * order.w + 6]).toBe('cobbles');
        layout.kinds.forEach((kind, i) => { if (kind !== 'floor') expect(kinds[i]).toBe(kind); });
        /* The people of the square have their ground to themselves. */
        [[5, 2], [9, 4]].forEach(([x, y]) => expect(kinds[y * order.w + x]).toBe('cobbles'));
    });
});

describe('country', () => {
    it('gives a party the same ship each time, and another one for another boat', () => {
        expect(sailOrder(true, 'party', 'cog')).toEqual(sailOrder(true, 'party', 'cog'));
        expect(sailOrder(true, 'party', 'cog').luck).not.toBe(sailOrder(true, 'party', 'fishing_boat').luck);
        expect(sailOrder(false, 'party', 'cog')).toEqual({ do: 'sail', on: false });
    });

    it('says which boat it is, so that the world does not show a fishing boat as a great ship', () => {
        /* These are the words that `boatOf` in native/Source/Stage.cpp knows: a new boat needs one there too. */
        const boats = CONVEYANCES.filter(one => one.kind === 'boat').map(one => one.id);
        expect(boats).toEqual(['fishing_boat', 'coastal_cog', 'unireme', 'bireme', 'rowboat', 'canoe']);
        boats.forEach(id => expect(sailOrder(true, 'party', id).ship).toBe(id));
        expect(sailOrder(true, 'party', null)).not.toHaveProperty('ship');
        expect(sailOrder(false, 'party', 'bireme')).not.toHaveProperty('ship');
    });

    it('gives a chunk its 256 tiles, five numbers each, all in range', () => {
        const order = chunkOrder(-1, 2, at => ({ tile: tileAtWorld(at.x, at.y, 99), location: null, node: null }));
        const tiles = order.tiles as number[];
        expect(tiles).toHaveLength(256 * 5);
        for (let i = 0; i < tiles.length; i += 5) {
            expect(tiles[i]).toBeLessThanOrEqual(8);
            expect(tiles[i + 1]).toBeLessThanOrEqual(255);
            expect(tiles[i + 4]).toBeGreaterThanOrEqual(0);
        }
    });

    it('keeps the sea below the land', () => {
        expect(heightOf(0.29)).toBeLessThan(128);
        expect(heightOf(0.31)).toBeGreaterThan(128);
        expect(wordOn({ tile: tileAtWorld(0, 0, 1), location: null, node: null })).toBe('');
        expect(LAND_LEGEND[0]).toBe('');
        expect(Biome.Ocean).toBe('ocean');
    });

    it('has the sun up while they travel, and names every weather', () => {
        for (let part = 0; part < 1; part += 0.125) {
            expect(roadHour(3, part)).toBeGreaterThan(5);
            expect(roadHour(3, part)).toBeLessThan(21);
        }
        expect(['clear', 'overcast', 'rain', 'snow', 'thunderstorm', 'mist'].map(weatherWord))
            .toEqual(['clear', 'dull', 'rain', 'snow', 'storm', 'fog']);
    });
});
