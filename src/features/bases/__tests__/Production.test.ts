/**
 * Passive production: production tiles, the roles that work them, and what they make into the
 * store a day at a time — staffing, season, biome, capacity, quality, mines, workshops, loads,
 * and gathering by hand.
 */

import {
    produce, producersOf, crewsOf, dailyRate, fineChance, gatherAt, UNFIT_RATE, STOCK_CAP, crewStrength
} from '../utils/Production';
import { roleSlots, roleRefusal, PRODUCER_SLOTS } from '../utils/Roles';
import { catchUp, reportLines } from '../utils/CatchUp';
import { createBase } from '../utils/Founding';
import { setTile, layerOf, isCleared } from '../utils/BaseTiles';
import { buildRefusal, besideWater } from '../utils/Construction';
import { goodsOf, storeItems, OVER_CAPACITY_RATE } from '../utils/Goods';
import { generatedTileAt } from '../data/BaseMap';
import { PRODUCERS, ProducerId } from '../data/Producers';
import { tileRecipe, TILE_RECIPES } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { seasonForDay, Season } from '../../world/types/Weather';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

/* At an Outpost, where every role may be taken up (`utils/Prestige.ts`). */
const founded = (biome = Biome.Hills, x = 40): Base =>
    ({ ...createBase({ partyId: 'p', position: { x, y: -12 }, biome, worldSeed: 12345, day: 3, bases: [] }), prestige: 15 });

const idOf = (name: string): string => ALL_ITEMS.find(item => item.name === name)!.id;
const stored = (base: Base, name: string): number => goodsOf(base).items[idOf(name)] ?? 0;
const producer = (id: ProducerId): BaseTile => ({ state: 'built', built: id, recipe: id, variant: tileRecipe(id)!.materials[0].id });
const at = (base: Base, position: Position, id: ProducerId): Base => setTile(base, 0, position, producer(id));

const person = (id: string, skills: Record<string, number> = {}): Character => ({
    ...makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) }),
    skills: Object.fromEntries(Object.entries(skills).map(([skill, level]) => [skill, { level, experience: 0 } as never])),
    currentHealth: 20,
    maxHealth: 20
});
const staffed = (base: Base, ...stations: Array<[string, string]>): Base => ({
    ...base,
    stationed: stations.map(([characterId, role]): BaseStation => ({ characterId, since: base.foundedDay, at: { x: 1, y: 1 }, role }))
});
const peopleOf = (...people: Character[]) => new Map(people.map(one => [one.id, one]));

/** The first day from `from` on that falls in this season. */
const dayIn = (season: Season, from = 0): number => {
    for (let day = from; day < from + 400; day++) if (seasonForDay(day) === season) return day;
    throw new Error('no such season');
};

describe('production tiles', () => {
    it('are tile recipes, under Production and Utility', () => {
        const ids = TILE_RECIPES.filter(one => one.category === 'production' || one.category === 'utility').map(one => one.id);
        Object.keys(PRODUCERS).forEach(id => expect(ids).toContain(id));
    });

    it('give their role two places each, and the role is refused without one', () => {
        const base = staffed(founded(), ['ann', 'miner']);
        expect(roleSlots(base, 'miner')).toBe(0);
        expect(roleRefusal({ base, characterId: 'ann', role: 'lumberjack', name: 'Ann' })).toMatch(/works at a lumber yard\. Build one first/);
        const quarried = at(base, { x: 3, y: 3 }, 'quarry');
        expect(roleSlots(quarried, 'miner')).toBe(PRODUCER_SLOTS);
        expect(roleSlots(at(quarried, { x: 5, y: 3 }, 'clay_pit'), 'miner')).toBe(PRODUCER_SLOTS * 2);
    });

    it('put a mine only where ore was, and a pier only beside open water', () => {
        const base = founded(Biome.Mountains);
        const mine = tileRecipe('mine')!;
        expect(buildRefusal({ base, depth: 0, position: { x: 3, y: 3 }, recipe: mine, choice: mine.materials[0] })).toMatch(/where an ore vein was cleared/);
        const pier = tileRecipe('fishing_pier')!;
        expect(buildRefusal({ base, depth: 0, position: { x: 3, y: 3 }, recipe: pier, choice: pier.materials[0] })).toMatch(/beside open water/);

        /* Find ore and water in the land past the camp, clear a tile there, and both will go. */
        const coast = founded(Biome.Swamp, 70);
        let water: Position | null = null;
        for (let y = -16; y < 32 && !water; y++) {
            for (let x = 16; x < 48 && !water; x++) {
                if (generatedTileAt(coast, 0, { x, y }).cell === 'water' && generatedTileAt(coast, 0, { x: x - 1, y }).cell !== 'water') water = { x, y };
            }
        }
        expect(water).not.toBeNull();
        const shore = { x: water!.x - 1, y: water!.y };
        const cleared = setTile(coast, 0, shore, { state: 'cleared' });
        expect(isCleared(layerOf(cleared, 0)!, shore)).toBe(true);
        expect(besideWater(cleared, 0, shore)).toBe(true);
    });
});

describe('making goods', () => {
    const quarry = () => at(founded(Biome.Hills), { x: 3, y: 3 }, 'quarry');

    it('makes nothing with nobody working, though a little builds up to gather', () => {
        const result = produce({ base: quarry(), from: 3, to: 13, people: new Map(), items: ALL_ITEMS });
        expect(stored(result.base, 'Stone')).toBe(0);
        const [only] = producersOf(result.base);
        expect(result.base.production?.[only.key]).toMatchObject({ stock: STOCK_CAP, note: expect.stringMatching(/Nobody works it/) });
    });

    it('makes its rate × crew × season × fit a day into the store, fractions carried over', () => {
        const ann = person('ann');
        const base = staffed(quarry(), ['ann', 'miner']);
        const people = peopleOf(ann);
        const [one] = producersOf(base);
        const crew = crewsOf(base, people).get(one.key)!;
        expect(crew.map(who => who.id)).toEqual(['ann']);
        const rate = dailyRate({ base, def: PRODUCERS.quarry, crew, day: 3, over: false });
        expect(rate).toBeCloseTo(PRODUCERS.quarry.perDay * crewStrength(crew, PRODUCERS.quarry));

        const made = produce({ base, from: 3, to: 13, people, items: ALL_ITEMS });
        const total = stored(made.base, 'Stone') + stored(made.base, 'Rough Gems');
        expect(total).toBe(Math.floor(rate * 10));
        expect(made.made.get('Stone')).toBe(stored(made.base, 'Stone'));

        /* The same quarry in a forest makes half. */
        const forest = staffed(at(founded(Biome.Forest), { x: 3, y: 3 }, 'quarry'), ['ann', 'miner']);
        const forestRate = dailyRate({ base: forest, def: PRODUCERS.quarry, crew, day: 3, over: false });
        expect(forestRate).toBeCloseTo(rate * UNFIT_RATE);
    });

    it('slows over capacity, but never stops', () => {
        const base = staffed(storeItems(quarry(), idOf('Stone'), 5000), ['ann', 'miner']);
        const crew = [person('ann')];
        expect(dailyRate({ base, def: PRODUCERS.quarry, crew, day: 3, over: true }))
            .toBeCloseTo(dailyRate({ base, def: PRODUCERS.quarry, crew, day: 3, over: false }) * OVER_CAPACITY_RATE);
        const made = produce({ base, from: 3, to: 13, people: peopleOf(person('ann')), items: ALL_ITEMS });
        expect(stored(made.base, 'Stone') + stored(made.base, 'Rough Gems')).toBeGreaterThan(5000);
    });

    it('follows the seasons: a garden makes nothing in winter', () => {
        const base = staffed(at(founded(Biome.Grassland), { x: 3, y: 3 }, 'garden_plot'), ['ann', 'farmhand']);
        const winter = dayIn(Season.Winter);
        const summer = dayIn(Season.Summer);
        expect(dailyRate({ base, def: PRODUCERS.garden_plot, crew: [person('ann')], day: winter, over: false })).toBe(0);
        const grown = produce({ base, from: summer, to: summer + 10, people: peopleOf(person('ann')), items: ALL_ITEMS });
        expect([...grown.made.values()].reduce((sum, n) => sum + n, 0)).toBeGreaterThan(0);
    });

    it('turns up finer things the better the crew: the quality of what it makes', () => {
        expect(fineChance(1)).toBe(0);
        expect(fineChance(3)).toBeGreaterThan(fineChance(2));
        const skilled = person('ann', { mining: 60 });
        const base = staffed(quarry(), ['ann', 'miner']);
        const made = produce({ base, from: 3, to: 103, people: peopleOf(skilled), items: ALL_ITEMS });
        expect(stored(made.base, 'Rough Gems')).toBeGreaterThan(0);
    });

    it('works a mine\'s vein dry, then a trickle as it fills back', () => {
        const base = staffed(at(founded(Biome.Mountains), { x: 3, y: 3 }, 'mine'), ['ann', 'miner'], ['bo', 'miner']);
        const people = peopleOf(person('ann', { mining: 30 }), person('bo', { mining: 30 }));
        const long = produce({ base, from: 3, to: 203, people, items: ALL_ITEMS });
        const [mine] = producersOf(long.base);
        const total = [...long.made.values()].reduce((sum, n) => sum + n, 0);
        const { size, refillDays } = PRODUCERS.mine.deposit!;
        expect(total).toBeLessThanOrEqual(size + Math.ceil(200 / refillDays));
        expect(long.base.production?.[mine.key].note).toMatch(/worked out for now/);
    });

    it('makes trade loads: a clay pit\'s peat', () => {
        const base = staffed(at(founded(Biome.Swamp), { x: 3, y: 3 }, 'clay_pit'), ['ann', 'miner']);
        const summer = dayIn(Season.Summer);
        const made = produce({ base, from: summer, to: summer + 30, people: peopleOf(person('ann')), items: ALL_ITEMS });
        expect(made.loads.get('peat')).toBeGreaterThan(0);
        expect(goodsOf(made.base).loads.peat).toBe(made.loads.get('peat'));
    });
});

describe('workshops', () => {
    const smelter = (iron: number, coal: number) =>
        staffed(storeItems(storeItems(at(founded(), { x: 3, y: 3 }, 'smelter'), idOf('Iron Ore'), iron), idOf('Coal'), coal), ['ann', 'artisan']);

    it('work the Crafting tab\'s recipes from the store, and say what they wait for', () => {
        const made = produce({ base: smelter(4, 10), from: 3, to: 13, people: peopleOf(person('ann')), items: ALL_ITEMS });
        expect(stored(made.base, 'Iron ingots / Bars')).toBeGreaterThanOrEqual(2);
        expect(stored(made.base, 'Iron Ore')).toBe(0);
        const [one] = producersOf(made.base);
        expect(made.base.production?.[one.key].note).toMatch(/Waiting for .*in the store/);
    });

    it('leave what the player says to keep', () => {
        const kept = { ...smelter(10, 10), keep: { Coal: 9 } };
        const made = produce({ base: kept, from: 3, to: 13, people: peopleOf(person('ann')), items: ALL_ITEMS });
        expect(stored(made.base, 'Coal')).toBe(9);
        expect(stored(made.base, 'Iron ingots / Bars')).toBe(1);
    });
});

describe('gathering by hand', () => {
    it('takes what has built up into the store, and says when there is nothing yet', () => {
        const base = at(founded(), { x: 3, y: 3 }, 'well');
        expect(gatherAt({ base, position: { x: 3, y: 3 }, depth: 0, items: ALL_ITEMS })).toEqual({ refused: expect.stringMatching(/Nothing to gather at the well yet/) });
        const grown = produce({ base, from: 3, to: 6, people: new Map(), items: ALL_ITEMS }).base;
        const gathered = gatherAt({ base: grown, position: { x: 3, y: 3 }, depth: 0, items: ALL_ITEMS });
        if ('refused' in gathered) throw new Error(gathered.refused);
        expect(gathered.found.get('Fresh Water')).toBe(STOCK_CAP);
        expect(stored(gathered.base, 'Fresh Water')).toBe(STOCK_CAP);
        expect(gatherAt({ base: gathered.base, position: { x: 3, y: 3 }, depth: 0, items: ALL_ITEMS })).toHaveProperty('refused');
        expect(gatherAt({ base, position: { x: 4, y: 4 }, depth: 0, items: ALL_ITEMS })).toEqual({ refused: 'There is nothing here to gather.' });
    });
});

describe('the catch-up', () => {
    it('works production over the days away, and says what came in', () => {
        const base = staffed(at(founded(Biome.Hills), { x: 3, y: 3 }, 'quarry'), ['ann', 'miner']);
        const result = catchUp({ base, today: base.foundedDay + 10, people: peopleOf(person('ann')), items: ALL_ITEMS });
        expect(stored(result.base, 'Stone')).toBeGreaterThan(0);
        expect(reportLines(result.base, result.report!).join(' ')).toMatch(/The workers at .* bring in \d+ Stone/);
    });
});
