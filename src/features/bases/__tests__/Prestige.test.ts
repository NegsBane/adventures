/**
 * Prestige and levels: prestige from buildings and their materials, greenhouses, raids won, dens
 * cleared, layers opened, members and their roles; the level it reaches; kept, never falling; and
 * what a level opens: roles at an Outpost, the base waypoint, a place more at a Holdfast; and
 * bigger raids.
 */

import { prestigeParts, prestigeNow, prestigeOf, levelOf, levelFor, nextLevel, recordPrestige, BASE_LEVELS } from '../utils/Prestige';
import { roleRefusal, roleSlots, PRODUCER_SLOTS } from '../utils/Roles';
import { buildRefusal } from '../utils/Construction';
import { raidStrength, PRESTIGE_PER_RAIDER } from '../utils/Raids';
import { catchUp } from '../utils/CatchUp';
import { openLayerBelow } from '../utils/Layers';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';

const founded = (): Base => createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Grassland, worldSeed: 12345, day: 0, bases: [] });
const built = (recipe: string, variant?: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    const choice = variant ? materialChoice(def, variant)! : def.materials[0];
    return { state: 'built', built: choice.cell, recipe, variant: choice.id };
};
/** Walls of a material round from one corner to the other, a door in the south. */
const house = (base: Base, from: Position, to: Position, walls: string): Base => {
    let out = base;
    const door = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) {
        if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
        out = setTile(out, 0, { x, y }, x === door.x && y === door.y ? built('door') : built('wall', walls));
    }
    return out;
};
const points = (base: Base, what: string) => prestigeParts(base).find(one => one.what === what)?.points ?? 0;
const stationed = (base: Base, ...roles: Array<string | null>): Base =>
    ({ ...base, stationed: roles.map((role, i) => ({ characterId: `m${i}`, since: 0, at: { x: 2, y: 2 }, role }) as BaseStation) });

describe('Prestige', () => {
    it('is nothing at a new camp', () => {
        expect(prestigeNow(founded())).toBe(0);
        expect(levelOf(founded())).toMatchObject({ level: 1, name: 'Camp' });
    });

    it('comes from buildings, more for finer walls', () => {
        const timber = house(founded(), { x: 1, y: 1 }, { x: 4, y: 4 }, 'timber');
        const iron = house(founded(), { x: 1, y: 1 }, { x: 4, y: 4 }, 'iron_banded');
        expect(points(timber, 'buildings')).toBe(4 + 2 * 1);
        expect(points(iron, 'buildings')).toBe(4 + 2 * 3);
    });

    it('comes from raids won, dens cleared, layers opened, and members and their roles', () => {
        const base: Base = {
            ...openLayerBelow(founded(), 0, { x: 10, y: 10 }, 'stairs'),
            raidsWon: 2,
            dens: { a: { type: 'den', state: 'cleared', monsters: [] }, b: { type: 'den', state: 'held', monsters: [] } } as never
        };
        expect(points(base, 'raids won')).toBe(16);
        expect(points(base, 'dens cleared')).toBe(4);
        expect(points(base, 'layers opened')).toBe(6);
        expect(points(stationed(founded(), 'builder', null), 'members and their roles')).toBe(2 + 2 + 2);
    });

    it('comes from greenhouses, besides their building', () => {
        let base = house(founded(), { x: 1, y: 1 }, { x: 5, y: 5 }, 'stone');
        base = setTile(setTile(base, 0, { x: 1, y: 2 }, built('wall', 'glass')), 0, { x: 3, y: 3 }, built('tilled_soil'));
        expect(points(base, 'greenhouses')).toBe(4);
    });
});

describe('Levels', () => {
    it('rise at their thresholds, and say what the next one is', () => {
        expect(BASE_LEVELS.map(one => one.name)).toEqual(['Camp', 'Outpost', 'Holdfast', 'Keep', 'Stronghold']);
        expect(levelFor(14).level).toBe(1);
        expect(levelFor(15).level).toBe(2);
        expect(levelFor(50).level).toBe(3);
        expect(levelFor(110).level).toBe(4);
        expect(levelFor(1000).level).toBe(5);
        expect(nextLevel(founded())?.name).toBe('Outpost');
        expect(nextLevel({ ...founded(), prestige: 999 })).toBeNull();
    });

    it('never fall: the best reached is kept, though a building comes down', () => {
        const big = stationed(house(house(founded(), { x: 1, y: 1 }, { x: 4, y: 4 }, 'iron_banded'), { x: 6, y: 1 }, { x: 9, y: 4 }, 'iron_banded'), 'builder');
        const kept = recordPrestige(big);
        expect(kept.prestige).toBe(prestigeNow(big));
        expect(levelOf(kept).level).toBe(2);
        const razed: Base = { ...kept, layers: founded().layers, stationed: [] };
        expect(prestigeNow(razed)).toBe(0);
        expect(prestigeOf(razed)).toBe(kept.prestige);
        expect(levelOf(razed).level).toBe(2);
    });

    it('are kept by the catch-up as the days pass', () => {
        const base = { ...stationed(house(founded(), { x: 1, y: 1 }, { x: 4, y: 4 }, 'timber'), 'builder'), workedDay: 0 };
        const caught = catchUp({ base, today: 2, people: new Map(), items: [], encountersOff: true });
        expect(caught.base.prestige).toBe(prestigeNow(base));
    });
});

describe('What a level opens', () => {
    it('gives a Camp Builders and Militia, and an Outpost every role', () => {
        const camp = stationed(setTile(founded(), 0, { x: 3, y: 3 }, built('quarry')), null);
        expect(roleRefusal({ base: camp, characterId: 'm0', role: 'builder', name: 'Ann' })).toBeNull();
        expect(roleRefusal({ base: camp, characterId: 'm0', role: 'miner', name: 'Ann' }))
            .toBe(`${camp.name} is a Camp: a Miner wants an Outpost (level 2, 15 prestige).`);
        expect(roleRefusal({ base: { ...camp, prestige: 15 }, characterId: 'm0', role: 'miner', name: 'Ann' })).toBeNull();
    });

    it('gives an Outpost the base waypoint', () => {
        const recipe = tileRecipe('base_waypoint')!;
        const choice = recipe.materials[0];
        expect(buildRefusal({ base: founded(), depth: 0, position: { x: 3, y: 3 }, recipe, choice })).toContain('wants an Outpost');
        expect(buildRefusal({ base: { ...founded(), prestige: 15 }, depth: 0, position: { x: 3, y: 3 }, recipe, choice })).toBeNull();
    });

    it('gives a Holdfast a place more at every tile a role works', () => {
        const quarry = setTile(founded(), 0, { x: 3, y: 3 }, built('quarry'));
        expect(roleSlots({ ...quarry, prestige: 15 }, 'miner')).toBe(PRODUCER_SLOTS);
        expect(roleSlots({ ...quarry, prestige: 50 }, 'miner')).toBe(PRODUCER_SLOTS + 1);
    });

    it('draws bigger raids with more prestige', () => {
        const base = founded();
        expect(raidStrength({ ...base, prestige: PRESTIGE_PER_RAIDER * 2 }).size).toBe(raidStrength(base).size + 2);
    });
});
