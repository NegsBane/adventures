/**
 * Greenhouses: a building with glass in its walls round tilled ground, found by what it is made
 * of — a cold frame, a greenhouse, a heated greenhouse, a conservatory — whose fields grow under
 * glass, in winter too; crops from away under the glass that lets them; and fields underground
 * growing only where a placed light reaches.
 */

import { detectGreenhouses, shelteredRate, COLD_FRAME_PACE, FULL_PACE, GreenhouseTier } from '../utils/Greenhouses';
import { sowingRefusal } from '../utils/Farming';
import { produce } from '../utils/Production';
import { openLayerBelow } from '../utils/Layers';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { fieldRecipeId, seasonGrowth, CROPS } from '../data/Crops';
import { Base, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Season, seasonForDay } from '../../world/types/Weather';
import { Position } from '../../room-editor/types/Room';
import { ALL_ITEMS } from '../../items/data';

const founded = (biome = Biome.Grassland): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 0, bases: [] });
const built = (recipe: string, variant?: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    const choice = variant ? materialChoice(def, variant)! : def.materials[0];
    return { state: 'built', built: choice.cell, recipe, variant: choice.id };
};
/** Walls round from one corner to the other, a door in the south, the north wall of `north`. */
const house = (base: Base, from: Position, to: Position, walls: string, north = walls): Base => {
    let out = base;
    const door = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) {
        if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
        const tile = x === door.x && y === door.y ? built('door') : built('wall', y === from.y ? north : walls);
        out = setTile(out, 0, { x, y }, tile);
    }
    return out;
};
const tilled = (base: Base, at: Position) => setTile(base, 0, at, built('tilled_soil'));
const tierAt = (base: Base): GreenhouseTier | undefined => detectGreenhouses(base)[0]?.tier;
const dayIn = (season: Season): number => Array.from({ length: 400 }, (_, day) => day).find(day => seasonForDay(day) === season)!;

describe('Finding a greenhouse', () => {
    it('is a building with glass in its walls round tilled ground, and nothing less', () => {
        const stone = house(founded(), { x: 1, y: 1 }, { x: 7, y: 7 }, 'stone');
        expect(tierAt(tilled(stone, { x: 3, y: 3 }))).toBeUndefined();
        const glazed = house(founded(), { x: 1, y: 1 }, { x: 7, y: 7 }, 'stone', 'glass');
        expect(tierAt(glazed)).toBeUndefined();
        expect(tierAt(tilled(glazed, { x: 3, y: 3 }))).toBe('greenhouse');
    });

    it('is a cold frame in timber, 3 by 3 at most; a greenhouse in stone; heated with a brazier; a conservatory in crystal glass', () => {
        expect(tierAt(tilled(house(founded(), { x: 1, y: 1 }, { x: 5, y: 5 }, 'timber', 'glass'), { x: 3, y: 3 }))).toBe('cold_frame');
        expect(tierAt(tilled(house(founded(), { x: 1, y: 1 }, { x: 7, y: 7 }, 'timber', 'glass'), { x: 3, y: 3 }))).toBeUndefined();
        const greenhouse = tilled(house(founded(), { x: 1, y: 1 }, { x: 7, y: 7 }, 'stone', 'glass'), { x: 3, y: 3 });
        expect(tierAt(greenhouse)).toBe('greenhouse');
        expect(tierAt(setTile(greenhouse, 0, { x: 5, y: 5 }, built('brazier')))).toBe('heated');
        /* A conservatory wants a Keep (`Prestige.KEEP`): below it, crystal glass is a greenhouse's glass. */
        const crystal = tilled(house(founded(), { x: 1, y: 1 }, { x: 7, y: 7 }, 'stone', 'crystal_glass'), { x: 3, y: 3 });
        expect(tierAt(crystal)).toBe('greenhouse');
        expect(tierAt({ ...crystal, prestige: 110 })).toBe('conservatory');
    });
});

describe('Growing under glass', () => {
    it('grows out of season and under no snow, by the tier', () => {
        const winter = seasonGrowth(CROPS.grain, Season.Winter, Biome.Grassland);
        expect(winter).toBe(0);
        expect(shelteredRate(winter, null)).toBe(0);
        expect(shelteredRate(winter, 'cold_frame')).toBe(COLD_FRAME_PACE);
        expect(shelteredRate(winter, 'greenhouse')).toBe(1);
        expect(shelteredRate(winter, 'heated')).toBe(FULL_PACE);
        expect(shelteredRate(1.25, 'greenhouse')).toBe(1.25);
    });

    it('grows a field inside through the winter, where the same field outside lies fallow', () => {
        const at = { x: 3, y: 3 };
        const outside = { x: 10, y: 10 };
        let base = house(founded(), { x: 1, y: 1 }, { x: 7, y: 7 }, 'stone', 'glass');
        base = setTile(setTile(base, 0, at, built(fieldRecipeId('grain'))), 0, outside, built(fieldRecipeId('grain')));
        const winter = dayIn(Season.Winter);
        const ran = produce({ base, from: winter, to: winter + 5, people: new Map(), items: ALL_ITEMS });
        expect(ran.base.production?.[`0:${at.x},${at.y}`]?.growth).toBeCloseTo(5);
        expect(ran.base.production?.[`0:${at.x},${at.y}`]?.note).toMatch(/in a greenhouse/);
        expect(ran.base.production?.[`0:${outside.x},${outside.y}`]?.growth ?? 0).toBe(0);
        expect(ran.base.production?.[`0:${outside.x},${outside.y}`]?.note).toBe('Snow lies on it: fallow until spring.');
    });
});

describe('Crops from away', () => {
    /* A tundra base: neither grain (grassland, hills) nor desert fruit grows there. */
    const tundra = () => founded(Biome.Tundra);
    const at = { x: 3, y: 3 };

    it('are sown in a heated greenhouse, one other land’s, and anywhere in a conservatory; not outside or in a plain one', () => {
        expect(sowingRefusal(tundra(), 0, at, fieldRecipeId('desert_fruit'))).toBe('Desert fruit grows only in desert, not tundra.');
        const plain = tilled(house(tundra(), { x: 1, y: 1 }, { x: 7, y: 7 }, 'stone', 'glass'), at);
        expect(sowingRefusal(plain, 0, at, fieldRecipeId('desert_fruit'))).toContain('not even in a greenhouse');
        const heated = setTile(plain, 0, { x: 5, y: 5 }, built('brazier'));
        expect(sowingRefusal(heated, 0, at, fieldRecipeId('desert_fruit'))).toBeNull();
        /* With desert fruit in it, grain is another land's: refused; vegetables share grain's land. */
        const withFruit = setTile(heated, 0, at, built(fieldRecipeId('desert_fruit')));
        const next = { x: 4, y: 3 };
        expect(sowingRefusal(tilled(withFruit, next), 0, next, fieldRecipeId('grain'))).toContain('one other land');
        const withGrain = setTile(heated, 0, at, built(fieldRecipeId('grain')));
        expect(sowingRefusal(tilled(withGrain, next), 0, next, fieldRecipeId('vegetables'))).toBeNull();
        const conservatory = { ...tilled(house(tundra(), { x: 1, y: 1 }, { x: 7, y: 7 }, 'stone', 'crystal_glass'), at), prestige: 110 };
        expect(sowingRefusal(conservatory, 0, at, fieldRecipeId('desert_fruit'))).toBeNull();
    });

    it('stop growing when the glass that let them goes', () => {
        let base = setTile(house(tundra(), { x: 1, y: 1 }, { x: 7, y: 7 }, 'stone', 'glass'), 0, { x: 5, y: 5 }, built('brazier'));
        base = setTile(base, 0, at, built(fieldRecipeId('desert_fruit')));
        const spring = dayIn(Season.Spring);
        const grows = produce({ base, from: spring, to: spring + 3, people: new Map(), items: ALL_ITEMS });
        expect(grows.base.production?.[`0:${at.x},${at.y}`]?.growth).toBeGreaterThan(0);
        /* The brazier taken out: a plain greenhouse, which does not let desert fruit grow in tundra. */
        const cold = setTile(base, 0, { x: 5, y: 5 }, null);
        const stops = produce({ base: cold, from: spring, to: spring + 3, people: new Map(), items: ALL_ITEMS });
        expect(stops.base.production?.[`0:${at.x},${at.y}`]?.growth ?? 0).toBe(0);
        expect(stops.base.production?.[`0:${at.x},${at.y}`]?.note).toContain('Out of its own land');
    });
});

describe('Underground', () => {
    it('grows a field only where a placed light reaches it', () => {
        const stairs = { x: 10, y: 10 };
        let base = openLayerBelow(founded(Biome.Forest), 0, stairs, 'stairs');
        const field = { x: 11, y: 11 };
        base = setTile(base, 1, field, built(fieldRecipeId('mushrooms')));
        const spring = dayIn(Season.Spring);
        const dark = produce({ base, from: spring, to: spring + 3, people: new Map(), items: ALL_ITEMS });
        expect(dark.base.production?.[`1:${field.x},${field.y}`]?.note).toBe('Too dark to grow: put a light within reach of it.');
        expect(dark.base.production?.[`1:${field.x},${field.y}`]?.growth ?? 0).toBe(0);
        const lit = setTile(base, 1, { x: 9, y: 9 }, built('wall_torch'));
        const grows = produce({ base: lit, from: spring, to: spring + 3, people: new Map(), items: ALL_ITEMS });
        expect(grows.base.production?.[`1:${field.x},${field.y}`]?.growth).toBeGreaterThan(0);
    });
});
