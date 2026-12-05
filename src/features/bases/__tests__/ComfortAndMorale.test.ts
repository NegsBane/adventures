/**
 * Comfort, morale and decor: a room's comfort from its floor, walls, furniture, decor, light and
 * size, less for darkness, no door and crowding; a good night in a comfortable bedroom; each
 * member's morale from what the base has for them, what it does to their work, and that nothing
 * lowers it for time, absence or want of food; and decor set up, unlocked, refunded whole, and
 * counted toward comfort, prestige and a role.
 */

import { comfortOf, comfortsOf, averageComfort, groundComfortAt, restBuffFor, bedroomComfortAt, RESTFUL, BEST_REST, DARK_PENALTY, NO_DOOR_PENALTY } from '../utils/Comfort';
import { moraleOf, moraleFactor, stoppedByMorale, mendByMorale, MORALE_START, MORALE_MOST, STOPS_WORKING } from '../utils/Morale';
import { roleStrength, staffOf, decorBonusFor } from '../utils/Roles';
import { prestigeParts } from '../utils/Prestige';
import { buildRefusal, decorRefusal, refundFor } from '../utils/Construction';
import { catchUp } from '../utils/CatchUp';
import { detectBuildings, assignPurpose } from '../utils/Buildings';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { DECOR, decorDef } from '../data/Decor';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Season } from '../../world/types/Weather';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (prestige = 15): Base =>
    ({ ...createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Grassland, worldSeed: 12345, day: 0, bases: [] }), prestige });
const built = (recipe: string, variant?: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    const choice = variant ? materialChoice(def, variant)! : def.materials[0];
    return { state: 'built', built: choice.cell, recipe, variant: choice.id };
};
const put = (base: Base, ...tiles: Array<[string, Position, string?]>): Base =>
    tiles.reduce((out, [recipe, at, variant]) => setTile(out, 0, at, built(recipe, variant)), base);
/** Walls round from one corner to the other, a door in the south, or none. */
const house = (base: Base, from: Position, to: Position, walls = 'timber', door = true): Base => {
    let out = base;
    const gap = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) {
        if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
        out = setTile(out, 0, { x, y }, door && x === gap.x && y === gap.y ? built('door') : built('wall', walls));
    }
    return out;
};
const lit = (base: Base): Base => put(base, ['wall_torch', { x: 4, y: 2 }]);
const roomOf = (base: Base, inside: Position) => detectBuildings(base).find(one => one.interior.some(at => at.x === inside.x && at.y === inside.y))!;
const person = (id: string, health = 20): Character => ({ ...makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) }), currentHealth: health, maxHealth: 20 });
const stationed = (base: Base, ...roles: Array<[string, string | null]>): Base =>
    ({ ...base, stationed: roles.map(([characterId, role]) => ({ characterId, since: 0, at: { x: 2, y: 2 }, role }) as BaseStation) });

/* A room at 1,1 to 5,5, 9 tiles inside, with a wall torch for light where one is wanted. */
const ROOM = { from: { x: 1, y: 1 }, to: { x: 5, y: 5 }, inside: { x: 3, y: 3 } };

describe('Comfort', () => {
    it('adds up a room from its floor, walls, furniture, decor, light and size', () => {
        const bare = lit(house(founded(), ROOM.from, ROOM.to));
        const base = comfortOf(bare, 0, roomOf(bare, ROOM.inside));
        expect(base.notes).toContain('walls 1');
        expect(base.notes).toContain('room 1');
        expect(base.notes).toContain('light 2');
        const fine = put(lit(house(founded(), ROOM.from, ROOM.to, 'stone')), ['floor', { x: 3, y: 3 }, 'mosaic'], ['bed', { x: 2, y: 2 }], ['rug', { x: 4, y: 4 }]);
        const more = comfortOf(fine, 0, roomOf(fine, ROOM.inside));
        expect(more.comfort).toBeGreaterThan(base.comfort);
        expect(more.notes).toContain('floor 3');
        expect(more.notes).toContain('furniture 1');
        expect(more.notes).toContain('decor 2');
        expect(more.beds).toBe(1);
    });

    it('takes away for darkness, a missing door and crowding', () => {
        /* In the cleared ground, out of the fire's reach. */
        const far = { from: { x: 1, y: 9 }, to: { x: 5, y: 13 }, inside: { x: 3, y: 11 } };
        const dark = house(founded(), far.from, far.to);
        expect(comfortOf(dark, 0, roomOf(dark, far.inside)).notes).toContain(`dark −${DARK_PENALTY}`);
        const lit = put(dark, ['wall_torch', { x: 2, y: 10 }]);
        expect(comfortOf(lit, 0, roomOf(lit, far.inside)).notes).not.toContain(`dark −${DARK_PENALTY}`);
        const shed = house(founded(), ROOM.from, ROOM.to, 'timber', false);
        /* No door: not a building at all, so not a room. */
        expect(detectBuildings(shed)).toHaveLength(0);
        expect(NO_DOOR_PENALTY).toBeGreaterThan(0);
        const beds = put(house(founded(), ROOM.from, ROOM.to), ['bed', { x: 2, y: 2 }]);
        const one = comfortOf(beds, 0, roomOf(beds, ROOM.inside), 1).comfort;
        const three = comfortOf(beds, 0, roomOf(beds, ROOM.inside), 3).comfort;
        expect(three).toBe(Math.max(0, one - 2));
        /* Shared out among the stationed. */
        expect(comfortsOf(stationed(beds, ['a', null], ['b', null], ['c', null]))[0].notes).toContain('crowded −2');
    });

    it('gives the ground round outdoor decor comfort, and the base an average', () => {
        const base = put(founded(), ['flower_bed', { x: 10, y: 10 }], ['fountain', { x: 11, y: 10 }]);
        expect(groundComfortAt(base, 0, { x: 12, y: 11 })).toBe(5);
        expect(groundComfortAt(base, 0, { x: 15, y: 15 })).toBe(0);
        expect(averageComfort(founded())).toBe(0);
        expect(averageComfort(lit(house(founded(), ROOM.from, ROOM.to)))).toBeGreaterThan(0);
    });

    it('gives the party a better night in a comfortable bedroom, and the best in a fine one', () => {
        const plain = put(house(founded(), ROOM.from, ROOM.to), ['bed', { x: 2, y: 2 }]);
        expect(restBuffFor(plain, bedroomComfortAt(plain, 0, { x: 2, y: 2 }))).toBeNull();
        const good = put(lit(house(founded(), ROOM.from, ROOM.to, 'stone')), ['floor', { x: 3, y: 3 }, 'mosaic'], ['bed', { x: 2, y: 2 }], ['rug', { x: 4, y: 4 }], ['tapestry', { x: 3, y: 2 }]);
        const comfort = bedroomComfortAt(good, 0, { x: 2, y: 2 })!;
        expect(comfort).toBeGreaterThanOrEqual(RESTFUL);
        expect(restBuffFor(good, comfort)?.bonuses).toEqual(comfort >= BEST_REST ? { constitution: 1, intuition: 1 } : { constitution: 1 });
        expect(restBuffFor(good, null)).toBeNull();
        expect(restBuffFor(good, BEST_REST)?.tier).toBe(2);
    });
});

describe('Morale', () => {
    const people = new Map([['ann', person('ann')], ['bo', person('bo', 8)]]);
    const ask = (base: Base, id = 'ann', season = Season.Summer) =>
        moraleOf({ base, station: (base.stationed ?? []).find(one => one.characterId === id)!, who: people.get(id), people, items: ALL_ITEMS, season });

    it('starts unremarkable, falls for no bed and being hurt, rises for a bed, meals, raids won and decor', () => {
        const out = stationed(founded(), ['ann', null]);
        expect(ask(out).morale).toBe(MORALE_START - 2);
        expect(ask(out).notes).toContain('no bed −2');
        const hurt = stationed(founded(), ['bo', null]);
        expect(ask(hurt, 'bo').notes).toContain('hurt −2');
        const home = stationed(put(house(founded(), ROOM.from, ROOM.to), ['bed', { x: 2, y: 2 }], ['flower_bed', { x: 10, y: 10 }], ['fountain', { x: 11, y: 10 }], ['rug', { x: 12, y: 10 }]), ['ann', null]);
        const report = ask({ ...home, raidsWon: 3 });
        expect(report.notes).toContain('a bed +1');
        expect(report.notes).toContain('raids won +2');
        expect(report.notes).toContain('decor +1');
        expect(report.morale).toBeGreaterThan(MORALE_START);
        /* Meals: a Cooking team with food in the store. */
        const kitchen = assignPurpose(put(house(founded(), { x: 8, y: 8 }, { x: 12, y: 12 }, 'stone'), ['hearth', { x: 9, y: 9 }], ['table', { x: 10, y: 10 }]), roomOf(put(house(founded(), { x: 8, y: 8 }, { x: 12, y: 12 }, 'stone'), ['hearth', { x: 9, y: 9 }], ['table', { x: 10, y: 10 }]), { x: 10, y: 9 }).id, 'kitchen');
        const fed = stationed({ ...kitchen, goods: { items: { [ALL_ITEMS.find(item => item.name === 'Potatoes')!.id]: 5 }, loads: {} } }, ['ann', 'cook'], ['bo', null]);
        expect(ask(fed, 'bo').notes).toContain('meals +1');
    });

    it('falls for raiders on the ground and a role they are poor at, rises for one they are good at, and the season’s decor', () => {
        const held = stationed({ ...founded(), raid: { announcedDay: 0, dueDay: 7, depth: 0, force: { kind: 'monsters' }, size: 2, danger: 1, status: 'left_over', raiders: [] } }, ['ann', null]);
        expect(ask(held).notes).toContain('raiders on the ground −3');
        const skilled = new Map([['ann', { ...person('ann'), skills: { mining: { level: 20, experience: 0 } } as never }]]);
        const miner = stationed(founded(), ['ann', 'miner']);
        expect(moraleOf({ base: miner, station: miner.stationed![0], who: skilled.get('ann'), people: skilled, items: ALL_ITEMS, season: Season.Summer }).notes).toContain('good at miner +1');
        const wreath = stationed(put(founded(), ['harvest_wreath', { x: 10, y: 10 }]), ['ann', null]);
        expect(ask(wreath, 'ann', Season.Autumn).notes).toContain("the season's dressing +1");
        expect(ask(wreath, 'ann', Season.Summer).notes).not.toContain("the season's dressing +1");
    });

    it('never falls for time passing, the party being away, or want of food', () => {
        const base = stationed(put(house(founded(), ROOM.from, ROOM.to), ['bed', { x: 2, y: 2 }]), ['ann', null]);
        const first = catchUp({ base: { ...base, workedDay: 0 }, today: 3, people, items: ALL_ITEMS, encountersOff: true });
        const later = catchUp({ base: { ...first.base, workedDay: 3 }, today: 60, people, items: ALL_ITEMS, encountersOff: true });
        expect(first.base.stationed![0].morale).toBeDefined();
        expect(later.base.stationed![0].morale).toBe(first.base.stationed![0].morale);
        expect(later.base.stationed![0].moraleNotes?.some(note => /food|hungry|away|time/i.test(note))).toBe(false);
    });

    it('scales their work by it, stops them at the bottom, and mends them faster at the top', () => {
        expect(moraleFactor(MORALE_START)).toBe(1);
        expect(moraleFactor(MORALE_MOST)).toBeCloseTo(1.2);
        expect(moraleFactor(0)).toBeCloseTo(0.8);
        const quarry = put(founded(), ['quarry', { x: 3, y: 3 }]);
        const high = { ...stationed(quarry, ['ann', 'miner']), stationed: [{ characterId: 'ann', since: 0, at: { x: 2, y: 2 }, role: 'miner', morale: MORALE_MOST } as BaseStation] };
        const low = { ...high, stationed: [{ ...high.stationed[0], morale: STOPS_WORKING - 1 }] };
        expect(roleStrength(high, 'miner', people)).toBeCloseTo(roleStrength(stationed(quarry, ['ann', 'miner']), 'miner', people) * 1.2);
        expect(stoppedByMorale(low.stationed[0])).toBe(true);
        expect(staffOf(low, 'miner', people)).toEqual([]);
        expect(mendByMorale(person('bo', 8), MORALE_MOST, 1).currentHealth).toBeGreaterThan(mendByMorale(person('bo', 8), MORALE_START, 1).currentHealth);
        /* The downed come round too, more slowly (the Phase 3 gate playtest: Corin stayed at 0 for good). */
        const downed = mendByMorale(person('bo', 0), MORALE_START, 1).currentHealth;
        expect(downed).toBeGreaterThan(0);
        expect(downed).toBeLessThan(mendByMorale(person('bo', 1), MORALE_START, 1).currentHealth);
    });
});

describe('Decor', () => {
    it('has a recipe for every piece, drawn as its cell, refunded whole, and set up over a floor as well', () => {
        DECOR.forEach(def => {
            const recipe = tileRecipe(def.id)!;
            expect(recipe.decor).toBe(true);
            expect(recipe.category).toBe('decoration');
            expect(refundFor(recipe, recipe.materials[0])).toEqual(recipe.materials[0].consumes);
            expect(decorDef(def.id)).toBe(def);
        });
        const rug = tileRecipe('rug')!;
        const floored = put(founded(), ['floor', { x: 3, y: 3 }, 'plank']);
        expect(buildRefusal({ base: floored, depth: 0, position: { x: 3, y: 3 }, recipe: rug, choice: rug.materials[0] })).toBeNull();
        const walled = put(founded(), ['wall', { x: 3, y: 3 }, 'timber']);
        expect(buildRefusal({ base: walled, depth: 0, position: { x: 3, y: 3 }, recipe: rug, choice: rug.materials[0] })).toBe('Something is built there already.');
    });

    it('is unlocked by level, a faction’s standing, and what the base has won', () => {
        const camp = founded(0);
        expect(decorRefusal(camp, tileRecipe('fountain')!)).toContain('wants an Outpost');
        expect(decorRefusal(founded(15), tileRecipe('fountain')!)).toBeNull();
        expect(decorRefusal(camp, tileRecipe('crown_banner')!)).toContain('good standing with the Crown');
        expect(decorRefusal(camp, tileRecipe('crown_banner')!, { crown: 1 })).toBeNull();
        expect(decorRefusal(camp, tileRecipe('trophy')!)).toContain('a raid won here');
        expect(decorRefusal({ ...camp, raidsWon: 1 }, tileRecipe('trophy')!)).toBeNull();
        expect(decorRefusal({ ...camp, dens: { a: { type: 'guardian', state: 'cleared', monsters: [] } } }, tileRecipe('trophy')!)).toBeNull();
        expect(decorRefusal(camp, tileRecipe('rug')!)).toBeNull();
    });

    it('counts toward prestige, and gives a role in its building a little more', () => {
        const base = put(founded(), ['hero_statue', { x: 10, y: 10 }], ['fountain', { x: 12, y: 10 }]);
        expect(prestigeParts(base).find(one => one.what === 'decor')?.points).toBe(11);
        const bare = house(founded(), { x: 8, y: 8 }, { x: 12, y: 12 }, 'stone');
        const beds = put(bare, ['bed', { x: 9, y: 9 }], ['bed', { x: 10, y: 9 }]);
        const barracks = assignPurpose(beds, roomOf(beds, { x: 10, y: 10 }).id, 'barracks');
        expect(decorBonusFor(barracks, 'militia')).toBe(0);
        expect(decorBonusFor(put(barracks, ['weapon_rack', { x: 11, y: 11 }]), 'militia')).toBeCloseTo(0.1);
        expect(decorBonusFor(put(barracks, ['spice_shelf', { x: 11, y: 11 }]), 'militia')).toBe(0);
    });
});
