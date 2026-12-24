/**
 * Roles, and the workers' catch-up: slots, strength and stacking; Builders finishing what the
 * party started while it is away; Healers and the Cooking team seeing the party off.
 */

import {
    roleSlots, roleRefusal, assignRole, staffOf, roleStrength, memberScore, stacked, isIdle, buildingSlots,
    quartermasterRoom, STACK_FALLOFF, ROLE_SLOT_TILES
} from '../utils/Roles';
import { departureFor, tend, MAX_MEAL_TIER } from '../utils/Departure';
import {
    catchUp, startedBuilds, buildersPerDay, reportLines, NOTHING_TO_BUILD, BUILDER_ACTIONS_PER_DAY, CATCH_UP_BATCH_DAYS
} from '../utils/CatchUp';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, storedTile } from '../utils/BaseTiles';
import { assignPurpose, detectBuildings, purposeRefusal, needsSaid, STOREHOUSE_BASE, STOREHOUSE_PER_TILE } from '../utils/Buildings';
import { buildStep, buildWorkPerAction } from '../utils/Construction';
import { capacityOf, goodsOf, storeItems } from '../utils/Goods';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { WORK } from '../utils/Work';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

/* At an Outpost, where every role may be taken up (`utils/Prestige.ts`). */
const founded = (): Base =>
    ({ ...createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Forest, worldSeed: 12345, day: 3, bases: [] }), prestige: 15 });

const idOf = (name: string): string => ALL_ITEMS.find(item => item.name === name)!.id;
const built = (cell: string, recipe = cell, variant = 'plain'): BaseTile => ({ state: 'built', built: cell, recipe, variant });
const put = (base: Base, at: Position, tile: BaseTile): Base => setTile(base, 0, at, tile);

/** A standing member, with skills. */
const person = (id: string, skills: Record<string, number> = {}, health = 20): Character => ({
    ...makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) }),
    skills: Object.fromEntries(Object.entries(skills).map(([skill, level]) => [skill, { level, experience: 0 } as never])),
    currentHealth: health,
    maxHealth: 20
});

const stationed = (base: Base, ...stations: Array<[string, string | null]>): Base => ({
    ...base,
    stationed: stations.map(([characterId, role]): BaseStation => ({ characterId, since: base.foundedDay, at: { x: 1, y: 1 }, role }))
});

const peopleOf = (...people: Character[]) => new Map(people.map(one => [one.id, one]));

/** A room of timber walls from one corner to the other, with a door in the middle of its south wall. */
const room = (base: Base, from: Position, to: Position): Base => {
    let out = base;
    const door = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) {
        for (let y = from.y; y <= to.y; y++) {
            if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
            out = put(out, { x, y }, x === door.x && y === door.y ? built('door', 'door', 'wood') : built('timber_wall', 'wall', 'timber'));
        }
    }
    return out;
};

/** A storehouse 3×3 inside, from (2,2) to (6,6), with a crate in it. */
const withStorehouse = (base = founded()): Base => {
    const walled = put(room(base, { x: 2, y: 2 }, { x: 6, y: 6 }), { x: 3, y: 3 }, built('crate', 'stockpile', 'wood'));
    return assignPurpose(walled, '3,3', 'storehouse');
};

describe('the new buildings', () => {
    it('a kitchen needs a hearth and a table; an infirmary a bed', () => {
        const walled = room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 });
        const building = detectBuildings(walled)[0];
        expect(needsSaid('kitchen')).toBe('a hearth and a table');
        expect(purposeRefusal(walled, 0, building, 'kitchen')).toMatch(/a hearth and a table/);
        const half = put(walled, { x: 3, y: 3 }, built('hearth', 'hearth', 'stone'));
        expect(purposeRefusal(half, 0, detectBuildings(half)[0], 'kitchen')).not.toBeNull();
        const kitchen = put(half, { x: 4, y: 3 }, built('table', 'table', 'wood'));
        expect(purposeRefusal(kitchen, 0, detectBuildings(kitchen)[0], 'kitchen')).toBeNull();
        const infirmary = put(walled, { x: 3, y: 3 }, built('bed', 'bed', 'wood'));
        expect(purposeRefusal(infirmary, 0, detectBuildings(infirmary)[0], 'infirmary')).toBeNull();
        expect(tileRecipe('hearth')?.materials[0].cell).toBe('hearth');
    });
});

describe('roles', () => {
    it('have slots from their buildings, more the bigger they are; a Builder has no limit', () => {
        expect(roleSlots(founded(), 'quartermaster')).toBe(0);
        expect(roleSlots(founded(), 'builder')).toBe(Infinity);
        expect(roleSlots(withStorehouse(), 'quartermaster')).toBe(1);
        const big = { interior: Array.from({ length: 1 + ROLE_SLOT_TILES * 2 }, (_, x) => ({ x, y: 0 })), doors: [], id: 'x' };
        expect(buildingSlots(big)).toBe(3);
    });

    it('are refused without their building, or with no room left, and say so', () => {
        const none = stationed(founded(), ['ann', null]);
        expect(roleRefusal({ base: none, characterId: 'ann', role: 'quartermaster', name: 'Ann' })).toMatch(/works in a storehouse/);
        expect(roleRefusal({ base: none, characterId: 'ann', role: 'builder', name: 'Ann' })).toBeNull();
        const full = stationed(withStorehouse(), ['ann', 'quartermaster'], ['bo', null]);
        expect(roleRefusal({ base: full, characterId: 'bo', role: 'quartermaster', name: 'Bo' })).toMatch(/room for 1 quartermaster/);
        expect(roleRefusal({ base: full, characterId: 'zed', role: 'builder', name: 'Zed' })).toMatch(/not stationed here/);
    });

    it('are one each: a new role replaces the old', () => {
        const base = assignRole(stationed(withStorehouse(), ['ann', 'builder']), 'ann', 'quartermaster');
        expect(base.stationed?.map(one => one.role)).toEqual(['quartermaster']);
        expect(assignRole(base, 'ann', null).stationed?.[0].role).toBeNull();
    });

    it('grow with the member\'s skill and attribute, and stack with diminishing returns', () => {
        const novice = person('ann');
        const healer = person('bo', { medicine: 20 });
        expect(memberScore(healer, 'healer')).toBeCloseTo(memberScore(novice, 'healer') + 2);
        expect(stacked([2, 1])).toBeCloseTo(2 + STACK_FALLOFF);
        expect(stacked([1, 2])).toBeCloseTo(2 + STACK_FALLOFF);
        expect(stacked([1, 1, 1])).toBeLessThan(3);
        expect(stacked([1, 1, 1])).toBeGreaterThan(stacked([1, 1]));
    });

    it('go idle past their room, or when their building loses its purpose', () => {
        const base = stationed(withStorehouse(), ['ann', 'quartermaster'], ['bo', 'quartermaster']);
        expect(isIdle(base, 'ann')).toBe(false);
        expect(isIdle(base, 'bo')).toBe(true);
        expect(staffOf(base, 'quartermaster', peopleOf(person('ann'), person('bo'))).map(one => one.id)).toEqual(['ann']);
        const lost = assignPurpose(base, '3,3', null);
        expect(isIdle(lost, 'ann')).toBe(true);
        expect(roleStrength(lost, 'quartermaster', peopleOf(person('ann')))).toBe(0);
    });

    it('do not count a member who is down', () => {
        const base = stationed(founded(), ['ann', 'builder']);
        expect(staffOf(base, 'builder', peopleOf(person('ann', {}, 0)))).toEqual([]);
    });

    it('make a Quartermaster\'s storehouses hold more, whoever is looking', () => {
        const base = stationed(withStorehouse(), ['ann', 'quartermaster']);
        const people = peopleOf(person('ann', { investigation: 10 }));
        const without = capacityOf(base, ALL_ITEMS).capacity;
        const withQm = capacityOf(base, ALL_ITEMS, people).capacity;
        expect(withQm - without).toBe(quartermasterRoom(base, people, STOREHOUSE_BASE + STOREHOUSE_PER_TILE * 9));
        expect(withQm).toBeGreaterThan(without);
    });
});

describe('seeing the party off', () => {
    const hurt = { ...person('wren'), currentHealth: 4, injuries: [{ id: 'i', name: 'Cracked rib', description: '', attributePenalties: {} }] };

    it('Healers send the party off whole; without them, nothing changes', () => {
        const infirmary = assignPurpose(put(room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }), { x: 3, y: 3 }, built('bed', 'bed', 'wood')), '3,3', 'infirmary');
        const base = stationed(infirmary, ['bo', 'healer']);
        const off = departureFor({ base, members: [hurt], people: peopleOf(person('bo')), items: ALL_ITEMS });
        expect(off.changed[0].currentHealth).toBe(20);
        expect(off.changed[0].injuries?.every(one => one.scarred)).toBe(true);
        expect(off.entries.join(' ')).toMatch(/Bo sees the party off whole/);
        expect(departureFor({ base: stationed(infirmary, ['bo', null]), members: [hurt], people: peopleOf(person('bo')), items: ALL_ITEMS }).changed).toEqual([]);
        expect(tend([person('whole')])).toEqual([]);
    });

    it('a Cooking team feeds the party from the store, a portion each, while the food lasts', () => {
        let kitchen = put(room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }), { x: 3, y: 3 }, built('hearth', 'hearth', 'stone'));
        kitchen = put(kitchen, { x: 4, y: 3 }, built('table', 'table', 'wood'));
        kitchen = assignPurpose(kitchen, '3,3', 'kitchen');
        const food = ALL_ITEMS.find(item => item.category === 'Food')!;
        const base = storeItems(stationed(kitchen, ['cy', 'cook']), food.id, 1);
        const party = [person('wren'), person('bryn')];
        const off = departureFor({ base, members: party, people: peopleOf(person('cy', { cooking: 30 })), items: ALL_ITEMS });
        expect(off.changed.map(one => one.id)).toEqual(['wren']);
        expect(off.changed[0].fed?.meal?.name).toBe(`${base.name}'s table`);
        expect(off.changed[0].fed?.meal?.tier).toBeLessThanOrEqual(MAX_MEAL_TIER);
        expect(goodsOf(off.base).items[food.id] ?? 0).toBe(0);
        expect(off.entries.join(' ')).toMatch(/send 1 of the party off fed/);
        const bare = departureFor({ base: stationed(kitchen, ['cy', 'cook']), members: party, people: peopleOf(person('cy')), items: ALL_ITEMS });
        expect(bare.entries.join(' ')).toMatch(/no food in the store/);
    });
});

describe('the workers\' catch-up', () => {
    /** A base with a workbench, and a granary (long work, Timber and Stone, at a workbench) started at (5,5). */
    const started = (): Base => {
        const benched = put(founded(), { x: 1, y: 2 }, built('workbench', 'workbench', 'plain'));
        const recipe = tileRecipe('granary')!;
        const choice = materialChoice(recipe, 'wood')!;
        const carrier = { ...person('wren'), inventory: { ...person('wren').inventory, items: [{ itemId: idOf('Timber'), quantity: 4 }, { itemId: idOf('Stone'), quantity: 4 }] } };
        const step = buildStep({ base: benched, depth: 0, position: { x: 5, y: 5 }, recipe, choice, members: [carrier], items: ALL_ITEMS });
        if (step.status !== 'working') throw new Error('not started');
        return step.base;
    };
    const stocked = (base: Base): Base => storeItems(storeItems(base, idOf('Timber'), 4), idOf('Stone'), 4);
    const granaryAt = (base: Base) => storedTile(layerOf(base, 0)!, { x: 5, y: 5 });

    it('does nothing on the day, and records the day it worked to', () => {
        const base = stationed(stocked(started()), ['ann', 'builder']);
        expect(catchUp({ base, today: base.foundedDay, people: peopleOf(person('ann')), items: ALL_ITEMS }).report).toBeNull();
        const later = catchUp({ base, today: base.foundedDay + 1, people: peopleOf(person('ann')), items: ALL_ITEMS });
        expect(later.base.workedDay).toBe(base.foundedDay + 1);
        expect(catchUp({ base: later.base, today: base.foundedDay + 1, people: peopleOf(person('ann')), items: ALL_ITEMS }).report).toBeNull();
    });

    it('has Builders finish what the party started, from the store, at their skill\'s pace', () => {
        const base = stationed(stocked(started()), ['ann', 'builder']);
        expect(startedBuilds(base)).toHaveLength(1);
        const ann = person('ann');
        const perDay = BUILDER_ACTIONS_PER_DAY * buildWorkPerAction(ann, materialChoice(tileRecipe('granary')!, 'wood')!);
        const days = Math.ceil((WORK.long - granaryAt(base)!.progress!) / perDay);

        const short = catchUp({ base, today: base.foundedDay + days - 1, people: peopleOf(ann), items: ALL_ITEMS });
        expect(granaryAt(short.base)?.state).not.toBe('built');
        expect(granaryAt(short.base)?.progress).toBeGreaterThan(granaryAt(base)!.progress!);

        const done = catchUp({ base, today: base.foundedDay + days, people: peopleOf(ann), items: ALL_ITEMS });
        expect(granaryAt(done.base)?.built).toBe('granary');
        expect(goodsOf(done.base).items[idOf('Timber')] ?? 0).toBe(0);
        expect(done.report?.built).toEqual(['Granary']);
        expect(done.base.workNote).toBe(NOTHING_TO_BUILD);
        expect(reportLines(done.base, done.report!)).toEqual([`The builders at ${base.name} finish granary.`]);

        /* A skilled one is quicker, and two together quicker still, but not twice as quick. */
        const choice = materialChoice(tileRecipe('granary')!, 'wood')!;
        const skilled = person('bo', { crafting: 30 });
        expect(buildersPerDay([skilled], choice, base)).toBeGreaterThan(buildersPerDay([ann], choice, base));
        const pair = buildersPerDay([ann, ann], choice, base);
        expect(pair).toBeGreaterThan(buildersPerDay([ann], choice, base));
        expect(pair).toBeLessThan(2 * buildersPerDay([ann], choice, base));
    });

    it('stops when the store is short, says why, and never draws on a pack', () => {
        const ann = { ...person('ann'), inventory: { ...person('ann').inventory, items: [{ itemId: idOf('Timber'), quantity: 9 }, { itemId: idOf('Stone'), quantity: 9 }] } };
        const base = stationed(started(), ['ann', 'builder']);
        const result = catchUp({ base, today: base.foundedDay + 30, people: peopleOf(ann), items: ALL_ITEMS });
        expect(result.report?.built).toEqual([]);
        expect(result.base.workNote).toMatch(/waiting for .*Timber.*in the store, for a granary/);
        expect(granaryAt(result.base)?.state).not.toBe('built');
        expect(result.changed).toEqual([]);
    });

    it('works nothing without Builders, and has no note', () => {
        const base = stationed(stocked(started()), ['ann', null]);
        const result = catchUp({ base, today: base.foundedDay + 30, people: peopleOf(person('ann')), items: ALL_ITEMS });
        expect(granaryAt(result.base)).toEqual(granaryAt(base));
        expect(result.base.workNote).toBeNull();
    });

    it('catches up any absence, however long, in batches, and opens no new ground', () => {
        const base = stationed(stocked(started()), ['ann', 'builder']);
        const before = Object.values(layerOf(base, 0)!.chunks).reduce((sum, chunk) => sum + Object.keys(chunk.tiles ?? {}).length, 0);
        const result = catchUp({ base, today: base.foundedDay + CATCH_UP_BATCH_DAYS * 400, people: peopleOf(person('ann')), items: ALL_ITEMS });
        expect(granaryAt(result.base)?.built).toBe('granary');
        expect(result.base.workedDay).toBe(base.foundedDay + CATCH_UP_BATCH_DAYS * 400);
        const after = Object.values(layerOf(result.base, 0)!.chunks).reduce((sum, chunk) => sum + Object.keys(chunk.tiles ?? {}).length, 0);
        expect(after).toBe(before);
        expect(result.base.dens).toEqual(base.dens);
    });

    it('passes over a tile somebody is standing on', () => {
        const base = stationed(stocked(started()), ['ann', 'builder']);
        const result = catchUp({ base, today: base.foundedDay + 30, people: peopleOf(person('ann')), items: ALL_ITEMS, occupied: new Set(['5,5']) });
        expect(granaryAt(result.base)?.state).not.toBe('built');
        expect(result.base.workNote).toMatch(/Somebody is standing there/);
    });

    it('has Healers tend everybody stationed here, a day at a time', () => {
        const infirmary = assignPurpose(put(room(founded(), { x: 2, y: 2 }, { x: 6, y: 6 }), { x: 3, y: 3 }, built('bed', 'bed', 'wood')), '3,3', 'infirmary');
        const base = stationed(infirmary, ['bo', 'healer'], ['ann', 'builder']);
        const people = peopleOf(person('bo'), person('ann', {}, 0));
        const result = catchUp({ base, today: base.foundedDay + 1, people, items: ALL_ITEMS });
        expect(result.changed.map(one => [one.id, one.currentHealth])).toEqual([['ann', 20]]);
        expect(result.report?.tended).toEqual(['Ann']);
    });
});
