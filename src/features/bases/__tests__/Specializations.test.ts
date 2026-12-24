/**
 * Specializations: earned by what a base has built, one at an Outpost and two at a Keep, kept in
 * the order earned and lost when what earned it goes; each one's bonus, and more in its best
 * biomes.
 */

import {
    earned, updateSpecializations, specializationRoom, specialRate, findsBonus, regrowFactor, animalRate, costOf,
    raidRelief, militiaBonus, SPECIAL_SHARE, FIT_BONUS, MINING_FINDS, LUMBER_REGROW, SpecializationId
} from '../utils/Specializations';
import { dailyRate } from '../utils/Production';
import { raidStrength } from '../utils/Raids';
import { militiaArmour } from '../utils/Defenders';
import { assignPurpose, detectBuildings } from '../utils/Buildings';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { PRODUCERS } from '../data/Producers';
import { fieldRecipeId } from '../data/Crops';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { roadFromRegion } from '../../world/utils/Roads';
import { createChunkManager } from '../../world/utils/ChunkManager';
import { makeCharacter } from '../../../test/characterFactory';

const OUTPOST = 15;
const KEEP = 110;
const founded = (biome = Biome.Grassland, prestige = OUTPOST): Base =>
    ({ ...createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 0, bases: [] }), prestige });
const built = (recipe: string, variant?: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    const choice = variant ? materialChoice(def, variant)! : def.materials[0];
    return { state: 'built', built: choice.cell, recipe, variant: choice.id };
};
const put = (base: Base, ...tiles: Array<[string, Position]>): Base => tiles.reduce((out, [recipe, at]) => setTile(out, 0, at, built(recipe)), base);
/** Walls round from one corner to the other, a door in the south side. */
const walled = (base: Base, from: Position, to: Position, door = true): Base => {
    let out = base;
    const gap = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) {
        if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
        out = setTile(out, 0, { x, y }, door && x === gap.x && y === gap.y ? built('door') : built('wall', 'timber'));
    }
    return out;
};
const purpose = (base: Base, inside: Position, what: 'barracks' | 'storehouse'): Base => {
    const building = detectBuildings(base).find(one => one.interior.some(at => at.x === inside.x && at.y === inside.y))!;
    return assignPurpose(base, building.id, what);
};
const artisans = (base: Base, n: number): Base =>
    ({ ...base, stationed: Array.from({ length: n }, (_, i) => ({ characterId: `a${i}`, since: 0, at: { x: 1, y: 1 }, role: 'artisan' }) as BaseStation) });

/* What earns each, at an Outpost. */
const mining = (biome = Biome.Hills) => put(founded(biome), ['quarry', { x: 2, y: 2 }], ['quarry', { x: 4, y: 2 }], ['smelter', { x: 6, y: 2 }]);
const fields = (base: Base, n: number) => put(base, ...Array.from({ length: n }, (_, i): [string, Position] => [fieldRecipeId('grain'), { x: 2 + i, y: 12 }]));

describe('Earning one', () => {
    it('is a Mining outpost by 2 quarries or mines and a smelter, and not by less', () => {
        expect(earned(mining(), 'mining')).toBe(true);
        expect(earned(put(founded(), ['quarry', { x: 2, y: 2 }], ['smelter', { x: 6, y: 2 }]), 'mining')).toBe(false);
    });

    it('is a Lumber camp by 2 lumber yards and a sawmill', () => {
        expect(earned(put(founded(), ['lumber_yard', { x: 2, y: 2 }], ['lumber_yard', { x: 4, y: 2 }], ['sawmill', { x: 6, y: 2 }]), 'lumber')).toBe(true);
        expect(earned(put(founded(), ['lumber_yard', { x: 2, y: 2 }], ['sawmill', { x: 6, y: 2 }]), 'lumber')).toBe(false);
    });

    it('is a Farmstead by 6 fields, a coop or pen, and a granary; a greenhouse counts two fields more', () => {
        const farm = put(fields(founded(), 6), ['coop', { x: 2, y: 2 }], ['granary', { x: 4, y: 2 }]);
        expect(earned(farm, 'farmstead')).toBe(true);
        expect(earned(put(fields(founded(), 5), ['coop', { x: 2, y: 2 }], ['granary', { x: 4, y: 2 }]), 'farmstead')).toBe(false);
        /* Four fields outside and a greenhouse with one inside: 5 + 2. */
        let glass = walled(founded(), { x: 1, y: 1 }, { x: 5, y: 5 });
        glass = setTile(glass, 0, { x: 1, y: 3 }, built('wall', 'glass'));
        glass = put(fields(glass, 4), [fieldRecipeId('grain'), { x: 3, y: 3 }], ['coop', { x: 9, y: 2 }], ['granary', { x: 11, y: 2 }]);
        expect(earned(glass, 'farmstead')).toBe(true);
    });

    it('is a Forge town by a forge, a smelter and 2 Artisans', () => {
        const forge = put(founded(), ['forge', { x: 2, y: 2 }], ['smelter', { x: 6, y: 2 }]);
        expect(earned(artisans(forge, 2), 'forge')).toBe(true);
        expect(earned(artisans(forge, 1), 'forge')).toBe(false);
    });

    it('is a Fortress by the camp walled in, a watchtower and a barracks', () => {
        let fort = walled(founded(), { x: 1, y: 1 }, { x: 14, y: 14 });
        fort = walled(fort, { x: 2, y: 2 }, { x: 6, y: 6 });
        fort = put(fort, ['bed', { x: 3, y: 3 }], ['bed', { x: 4, y: 3 }], ['watchtower', { x: 12, y: 3 }]);
        fort = purpose(fort, { x: 3, y: 4 }, 'barracks');
        expect(earned(fort, 'fortress')).toBe(true);
        /* A gap in the outer wall, and the camp is not walled in. */
        expect(earned(setTile(fort, 0, { x: 14, y: 9 }, null), 'fortress')).toBe(false);
    });

    it('is a Trading post by a storehouse, a road from it to the way out, and the overland road', () => {
        const manager = createChunkManager(20260930);
        const road = [-1, 0, 1].flatMap(ry => [-1, 0, 1].flatMap(rx => [roadFromRegion(20260930, rx, ry, 'east'), roadFromRegion(20260930, rx, ry, 'south')]))
            .find(one => one && one.length > 6)!;
        const at = road.find(p => !manager.locationAt(p))!;
        let post: Base = { ...createBase({ partyId: 'p', position: at, biome: manager.biomeAt(at), worldSeed: 20260930, day: 0, bases: [] }), prestige: OUTPOST };
        post = walled(post, { x: 1, y: 1 }, { x: 5, y: 5 });
        post = purpose(put(post, ['stockpile', { x: 2, y: 2 }]), { x: 3, y: 3 }, 'storehouse');
        expect(earned(post, 'trading')).toBe(false);
        const paved = [{ x: 3, y: 6 }, { x: 4, y: 7 }, { x: 5, y: 8 }, { x: 6, y: 9 }, { x: 7, y: 10 }]
            .reduce((out, p) => setTile(out, 0, p, built('road', 'gravel')), post);
        expect(earned(paved, 'trading')).toBe(true);
    });
});

describe('Holding them', () => {
    it('holds none at a Camp, one at an Outpost, two at a Keep, in the order earned', () => {
        const both = put(fields(mining(), 6), ['coop', { x: 2, y: 5 }], ['granary', { x: 4, y: 5 }]);
        expect(specializationRoom({ ...both, prestige: 0 })).toBe(0);
        expect(updateSpecializations({ ...both, prestige: 0 }).specializations ?? []).toEqual([]);
        expect(updateSpecializations(both).specializations).toEqual(['mining']);
        expect(updateSpecializations({ ...both, prestige: KEEP }).specializations).toEqual(['mining', 'farmstead']);
        /* The one it holds is kept first, though another comes earlier in the list. */
        const farmFirst = updateSpecializations({ ...both, specializations: ['farmstead'] });
        expect(farmFirst.specializations).toEqual(['farmstead']);
    });

    it('loses one when what earned it goes', () => {
        const held = updateSpecializations(mining());
        expect(held.specializations).toEqual(['mining']);
        expect(updateSpecializations(setTile(held, 0, { x: 6, y: 2 }, null)).specializations).toEqual([]);
    });
});

describe('What they give', () => {
    const hold = (base: Base, ...ids: SpecializationId[]): Base => ({ ...base, specializations: ids });
    const crew = [{ ...makeCharacter({ id: 'w', name: 'W' }), currentHealth: 20, maxHealth: 20 }] as Character[];

    it('gives a Mining outpost more from its tiles, more again in the hills, and finer finds', () => {
        expect(specialRate(hold(founded(Biome.Desert), 'mining'), 'quarry')).toBeCloseTo(1 + SPECIAL_SHARE);
        expect(specialRate(hold(founded(Biome.Hills), 'mining'), 'quarry')).toBeCloseTo(1 + SPECIAL_SHARE + FIT_BONUS);
        expect(specialRate(hold(founded(Biome.Hills), 'mining'), 'lumber_yard')).toBe(1);
        expect(findsBonus(hold(founded(), 'mining'), 'mine')).toBe(MINING_FINDS);
        const plain = dailyRate({ base: founded(Biome.Hills), def: PRODUCERS.quarry, crew, day: 100, over: false });
        const held = dailyRate({ base: hold(founded(Biome.Hills), 'mining'), def: PRODUCERS.quarry, crew, day: 100, over: false });
        expect(held / plain).toBeCloseTo(1 + SPECIAL_SHARE + FIT_BONUS);
    });

    it('gives a Lumber camp more Timber, regrowing faster; a Farmstead more crops and animal goods', () => {
        expect(specialRate(hold(founded(Biome.Forest), 'lumber'), 'lumber_yard')).toBeCloseTo(1 + SPECIAL_SHARE + FIT_BONUS);
        expect(regrowFactor(hold(founded(), 'lumber'), 'lumber_yard')).toBe(LUMBER_REGROW);
        expect(specialRate(hold(founded(Biome.Grassland), 'farmstead'), fieldRecipeId('grain'))).toBeCloseTo(1 + SPECIAL_SHARE + FIT_BONUS);
        expect(animalRate(hold(founded(Biome.Desert), 'farmstead'))).toBeCloseTo(1 + SPECIAL_SHARE);
        expect(animalRate(founded())).toBe(1);
    });

    it('gives a Forge town a quarter less metal, rounded down, never less than one, and the rest as it was', () => {
        const wall = materialChoice(tileRecipe('wall')!, 'iron_banded')!;
        expect(costOf(founded(), wall)).toEqual([{ item: 'Timber', count: 3 }, { item: 'Iron ingots / Bars', count: 2 }]);
        expect(costOf(hold(founded(), 'forge'), wall)).toEqual([{ item: 'Timber', count: 3 }, { item: 'Iron ingots / Bars', count: 1 }]);
        const brazier = materialChoice(tileRecipe('brazier')!, 'iron')!;
        expect(costOf(hold(founded(), 'forge'), brazier).find(one => /iron/i.test(one.item))!.count).toBe(1);
    });

    it('gives a Fortress one raider fewer, and its Militia more armour', () => {
        const base = { ...founded(), prestige: 200 };
        expect(raidRelief(hold(base, 'fortress'))).toBe(1);
        expect(raidStrength(hold(base, 'fortress')).size).toBe(raidStrength(base).size - 1);
        expect(militiaBonus(hold(base, 'fortress'))).toBe(1);
        const posted = put(base, ['guard_post', { x: 3, y: 3 }]);
        const people = new Map([['m', { ...makeCharacter({ id: 'm', name: 'M' }), currentHealth: 20, maxHealth: 20 } as Character]]);
        const militia = (b: Base) => ({ ...b, stationed: [{ characterId: 'm', since: 0, at: { x: 2, y: 2 }, role: 'militia' } as BaseStation] });
        expect(militiaArmour(militia(hold(posted, 'fortress')), 'm', people)).toBe(militiaArmour(militia(posted), 'm', people) + 1);
    });
});
