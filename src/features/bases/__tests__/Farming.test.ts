/**
 * Farming: tilling with a hoe, sowing a field of a crop from its seed where the crop grows, the
 * crop growing over days by season (and fallow under snow), faster with water near, its harvest
 * brought in by Farmhands or waiting to be gathered by hand, and seeds from clearing and in town.
 */

import { CROPS, CROP_IDS, cropOfRecipe, fieldRecipeId, seasonGrowth } from '../data/Crops';
import { growField, isWatered, sowingRefusal, WATERED_GROWTH } from '../utils/Farming';
import { buildStep, buildRefusal, digRefusal } from '../utils/Construction';
import { produce, gatherAt } from '../utils/Production';
import { seedFoundAt, SEED_CHANCE } from '../utils/Clearing';
import { roleSlots, PRODUCER_SLOTS } from '../utils/Roles';
import { goodsOf } from '../utils/Goods';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { tileRecipe } from '../data/TileRecipes';
import { tileKind } from '../data/TileKinds';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Season, seasonForDay } from '../../world/types/Weather';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { serviceFor } from '../../trade/utils/Services';
import { makeCharacter } from '../../../test/characterFactory';

const founded = (biome = Biome.Grassland): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 0, bases: [] });
const built = (recipe: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    return { state: 'built', built: def.materials[0].cell, recipe, variant: def.materials[0].id };
};
const person = (id: string, items: string[] = []): Character => {
    const made = makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) });
    return {
        ...made, currentHealth: 20, maxHealth: 20,
        inventory: { ...made.inventory, items: items.map(name => ({ itemId: ALL_ITEMS.find(item => item.name === name)!.id, quantity: 1 })) }
    };
};
/* A day of each season, found from the calendar. */
const dayIn = (season: Season): number => Array.from({ length: 400 }, (_, day) => day).find(day => seasonForDay(day) === season)!;

describe('Tilling and sowing', () => {
    it('tills cleared ground with a hoe, and not without one', () => {
        const recipe = tileRecipe('tilled_soil')!;
        const base = founded();
        expect(digRefusal(recipe, 0, { base, members: [person('wren')], items: ALL_ITEMS })).toContain('takes a hoe');
        expect(digRefusal(recipe, 0, { base, members: [person('wren', ['Hoe'])], items: ALL_ITEMS })).toBeNull();
        const step = buildStep({ base, members: [person('wren', ['Hoe'])], items: ALL_ITEMS, depth: 0, position: { x: 3, y: 3 }, recipe, choice: recipe.materials[0] });
        expect(step.status).not.toBe('refused');
    });

    it('sows a field of a crop over tilled soil, from its seed, only where the crop grows', () => {
        const grain = tileRecipe(fieldRecipeId('grain'))!;
        const choice = grain.materials[0];
        expect(choice.consumes).toEqual([{ item: 'Seed Grain', count: 1 }]);
        expect(choice.foundation).toEqual(['tilled_soil']);
        const tilled = setTile(founded(), 0, { x: 3, y: 3 }, built('tilled_soil'));
        expect(buildRefusal({ base: founded(), depth: 0, position: { x: 3, y: 3 }, recipe: grain, choice })).toContain('stand on');
        expect(buildRefusal({ base: tilled, depth: 0, position: { x: 3, y: 3 }, recipe: grain, choice })).toBeNull();
        const desert = setTile(founded(Biome.Desert), 0, { x: 3, y: 3 }, built('tilled_soil'));
        expect(buildRefusal({ base: desert, depth: 0, position: { x: 3, y: 3 }, recipe: grain, choice })).toBe('Grain grows only in grassland and hills, not desert.');
        expect(sowingRefusal(desert, 0, { x: 3, y: 3 }, fieldRecipeId('desert_fruit'))).toBeNull();
    });

    it('has a seed in the catalogue for every crop, and a field and a yield it names that exist', () => {
        CROP_IDS.forEach(id => {
            const crop = CROPS[id];
            expect(ALL_ITEMS.some(item => item.name === crop.seed)).toBe(true);
            crop.yields.forEach(([name]) => expect(ALL_ITEMS.some(item => item.name === name)).toBe(true));
            expect(cropOfRecipe(fieldRecipeId(id))).toBe(crop);
        });
    });
});

describe('Growing', () => {
    const grain = CROPS.grain;

    it('grows by the season, stops out of it, and lies fallow under snow but not in the desert', () => {
        expect(seasonGrowth(grain, Season.Summer, Biome.Grassland)).toBe(1.25);
        expect(seasonGrowth(grain, Season.Winter, Biome.Grassland)).toBe(0);
        expect(seasonGrowth(CROPS.desert_fruit, Season.Winter, Biome.Desert)).toBe(1);
        const winter = growField({ crop: grain, biome: Biome.Grassland, watered: false, growth: 2, from: dayIn(Season.Winter), days: 5, waiting: false, worked: true });
        expect(winter.growth).toBe(2);
        expect(winter.note).toBe('Snow lies on it: fallow until spring.');
        const mushrooms = growField({ crop: CROPS.mushrooms, biome: Biome.Forest, watered: false, growth: 0, from: dayIn(Season.Winter), days: 1, waiting: false, worked: true });
        expect(mushrooms.note).toBe('Snow lies on it: fallow until spring.');
    });

    it('ripens over its days into harvests, faster with water near', () => {
        const spring = dayIn(Season.Spring);
        const dry = growField({ crop: grain, biome: Biome.Grassland, watered: false, growth: 0, from: spring, days: 10, waiting: false, worked: true });
        const wet = growField({ crop: grain, biome: Biome.Grassland, watered: true, growth: 0, from: spring, days: 10, waiting: false, worked: true });
        expect(dry.harvests).toBe(1);
        expect(dry.growth).toBeCloseTo(10 * 1.25 - grain.growDays);
        expect(wet.growth).toBeCloseTo(10 * 1.25 * WATERED_GROWTH - grain.growDays);
        expect(dry.note).toMatch(/^Growing: \d+ of 12 days\.$/);
        expect(wet.note).toMatch(/watered/);
        /* With nobody to bring it in, one harvest waits, and the field grows no more. */
        const idle = growField({ crop: grain, biome: Biome.Grassland, watered: false, growth: 0, from: spring, days: 40, waiting: false, worked: false });
        expect(idle.harvests).toBe(1);
        expect(idle.note).toBe('Ripe, and waiting to be gathered: nobody works it.');
    });

    it('is watered by a well or a channel within reach, not without', () => {
        const base = founded();
        expect(isWatered(base, 0, { x: 5, y: 5 })).toBe(false);
        expect(isWatered(setTile(base, 0, { x: 7, y: 5 }, built('irrigation_channel')), 0, { x: 5, y: 5 })).toBe(true);
        expect(isWatered(setTile(base, 0, { x: 5, y: 8 }, built('well')), 0, { x: 5, y: 5 })).toBe(true);
        expect(isWatered(setTile(base, 0, { x: 5, y: 9 }, built('well')), 0, { x: 5, y: 5 })).toBe(false);
    });
});

describe('The harvest', () => {
    const at = { x: 4, y: 4 };
    const field = (base: Base) => setTile(base, 0, at, built(fieldRecipeId('vegetables')));
    const people = new Map([['hob', person('hob')]]);
    const staffed = (base: Base): Base =>
        ({ ...base, stationed: [{ characterId: 'hob', since: 0, at: { x: 2, y: 2 }, role: 'farmhand' } as BaseStation] });

    it('gives a Farmhand a place at each field, and is brought in by them into the store', () => {
        expect(roleSlots(field(founded()), 'farmhand')).toBe(PRODUCER_SLOTS);
        const base = staffed(field(founded()));
        const spring = dayIn(Season.Spring);
        const ran = produce({ base, from: spring, to: spring + 7, people, items: ALL_ITEMS });
        const total = [...ran.made.values()].reduce((sum, one) => sum + one, 0);
        expect(total).toBeGreaterThanOrEqual(CROPS.vegetables.harvest);
        [...ran.made.keys()].forEach(name => expect(CROPS.vegetables.yields.map(([one]) => one)).toContain(name));
        expect(Object.values(goodsOf(ran.base).items).reduce((sum, one) => sum + one, 0)).toBe(total);
    });

    it('waits in the field with nobody working it, to be gathered by hand, then grows on', () => {
        const spring = dayIn(Season.Spring);
        const ran = produce({ base: field(founded()), from: spring, to: spring + 20, people, items: ALL_ITEMS });
        expect(ran.made.size).toBe(0);
        const gathered = gatherAt({ base: ran.base, position: at, depth: 0, items: ALL_ITEMS });
        expect('found' in gathered).toBe(true);
        if ('found' in gathered) {
            expect([...gathered.found.values()].reduce((sum, one) => sum + one, 0)).toBe(CROPS.vegetables.harvest);
            const again = produce({ base: gathered.base, from: spring + 20, to: spring + 24, people, items: ALL_ITEMS });
            expect(again.base.production?.[`0:${at.x},${at.y}`]?.growth ?? 0).toBeGreaterThan(0);
        }
    });
});

describe('Seeds', () => {
    it('come now and then from wild plants cleared, of a crop that grows there, and never from rock', () => {
        const base = founded();
        const brush = tileKind('brush')!;
        const found = Array.from({ length: 2000 }, (_, i) => seedFoundAt(base, 0, { x: i % 50, y: Math.floor(i / 50) }, brush)).filter(Boolean);
        expect(found.length / 2000).toBeGreaterThan(SEED_CHANCE - 0.04);
        expect(found.length / 2000).toBeLessThan(SEED_CHANCE + 0.04);
        const grassland = CROP_IDS.map(id => CROPS[id]).filter(crop => crop.biomes.includes(Biome.Grassland)).map(crop => crop.seed);
        found.forEach(name => expect(grassland).toContain(name));
        expect(seedFoundAt(base, 0, { x: 1, y: 1 }, tileKind('boulder')!)).toBeNull();
    });

    it('are always on the greengrocer’s stall', () => {
        expect(serviceFor('greengrocer')?.stocks).toEqual(CROP_IDS.map(id => CROPS[id].seed));
    });
});
