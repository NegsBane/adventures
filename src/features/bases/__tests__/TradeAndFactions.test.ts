/**
 * Trade and factions at a base, and the Cooking team's comfort: the holder and the party's
 * standing with it; supply contracts as quests, posted by standing, delivered from the store;
 * traders by the road and a town, by standing, and the holder's goods; and meals in every room.
 */

import {
    holderOf, holderStanding, contractsPosted, contractFor, deliverContract, contractsAt, contractStock, isContract,
    CONTRACT_CHANCE, MOST_CONTRACTS, FACTION_GOODS, TRADER_BY_STANDING
} from '../utils/Contracts';
import { arrivalsOver, chanceOf, waresOf, nearTown, CHANCE, ROAD_TOWN_DRAW, TOWN_NEAR, TRADER_WARES } from '../utils/Visitors';
import { comfortOf, cooksAtWork, MEALS_COMFORT } from '../utils/Comfort';
import { detectBuildings, assignPurpose } from '../utils/Buildings';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { storeItems } from '../utils/Goods';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { FactionId, FACTIONS, StandingRecord } from '../../factions/types/Faction';
import { baseFactionAt } from '../../factions/utils/Territory';
import { locationsForRegion } from '../../world/utils/ChunkGeneration';
import { completeQuest, acceptQuest } from '../../quests/utils/QuestProgress';
import { Position } from '../../room-editor/types/Room';
import { ALL_ITEMS } from '../../items/data';
import { Character } from '../../character-builder/types/Character';

const SEED = 12345;
const founded = (prestige = 15, position: Position = { x: 40, y: -12 }): Base =>
    ({ ...createBase({ partyId: 'p', position, biome: Biome.Grassland, worldSeed: SEED, day: 0, bases: [] }), prestige });
const holder = (base: Base) => holderOf(base)!;
const standing = (base: Base, value: number): StandingRecord => ({ [holder(base)]: value });
const built = (recipe: string, variant?: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    const choice = variant ? materialChoice(def, variant)! : def.materials[0];
    return { state: 'built', built: choice.cell, recipe, variant: choice.id };
};

describe('The holder', () => {
    it('is worked out from where the base stands, and the base reads the party’s standing with it', () => {
        const base = founded();
        expect(holderOf(base)).toBe(baseFactionAt(SEED, base.position));
        expect(holderStanding(base, {})).toBe('neutral');
        expect(holderStanding(base, standing(base, 30))).toBe('trusted');
        expect(holderStanding(base, standing(base, 10))).toBe('warm');
        expect(holderStanding(base, standing(base, -10))).toBe('cold');
        expect(holderStanding(base, standing(base, -40))).toBe('hostile');
    });
});

describe('Supply contracts', () => {
    it('are ordinary quests with one supply step, no deadline, from the holder', () => {
        const base = founded();
        const quest = contractFor(base, 7, holder(base), ALL_ITEMS);
        expect(isContract(quest)).toBe(true);
        expect(quest.status).toBe('offered');
        expect(quest.giver).toMatchObject({ faction: holder(base), locationId: base.id });
        expect(quest.steps[0]).toMatchObject({ kind: 'supply', progress: 0 });
        expect(ALL_ITEMS.some(item => item.name === quest.steps[0].commodityName)).toBe(true);
        expect(quest.goldReward).toBeGreaterThan(0);
        expect(Object.keys(quest)).not.toContain('deadline');
        expect(contractFor(base, 7, holder(base), ALL_ITEMS)).toEqual(quest);
    });

    it('are posted from the seed by the party’s standing with the holder: often when Trusted, seldom when Cold, never when Hostile or to a camp', () => {
        const base = founded();
        const posts = (value: number) => {
            let count = 0;
            for (let day = 0; day < 2000; day++) count += contractsPosted({ base, from: day, to: day + 1, standings: standing(base, value), quests: [], items: ALL_ITEMS }).length;
            return count;
        };
        const [trusted, warm, neutral, cold, hostile] = [30, 10, 0, -10, -40].map(posts);
        expect(trusted).toBeGreaterThan(warm);
        expect(warm).toBeGreaterThan(neutral);
        expect(neutral).toBeGreaterThan(cold);
        expect(hostile).toBe(0);
        expect(Math.abs(trusted / 2000 - CONTRACT_CHANCE.trusted)).toBeLessThan(0.03);
        expect(contractsPosted({ base: founded(0), from: 0, to: 400, standings: standing(base, 30), quests: [], items: ALL_ITEMS })).toEqual([]);
        /* No more than the most open at once. */
        const many = contractsPosted({ base, from: 0, to: 400, standings: standing(base, 30), quests: [], items: ALL_ITEMS });
        expect(many).toHaveLength(MOST_CONTRACTS);
        expect(contractsAt(base, many)).toHaveLength(MOST_CONTRACTS);
        expect(contractsPosted({ base, from: 400, to: 800, standings: standing(base, 30), quests: many, items: ALL_ITEMS })).toEqual([]);
    });

    it('are delivered from the store once taken on and stocked, and handed in as any quest', () => {
        const base = founded();
        const offered = contractFor(base, 3, holder(base), ALL_ITEMS);
        const step = offered.steps[0];
        expect(deliverContract(base, offered, ALL_ITEMS)).toMatch(/Take the contract on first/);
        const active = acceptQuest([offered], offered.id, 3).find(one => one.id === offered.id)!;
        expect(deliverContract(base, active, ALL_ITEMS)).toMatch(new RegExp(`has 0 of the ${step.required}`));
        const good = ALL_ITEMS.find(item => item.name === step.commodityName)!;
        const stocked = storeItems(base, good.id, step.required + 5);
        expect(contractStock(stocked, active, ALL_ITEMS)).toBe(step.required + 5);
        const done = deliverContract(stocked, active, ALL_ITEMS);
        if (typeof done === 'string') throw new Error(done);
        expect(done.base.goods!.items[good.id]).toBe(5);
        const handed = completeQuest({ quests: [done.quest], dispositions: {}, questId: offered.id, day: 9 });
        expect(handed?.goldAwarded).toBe(offered.goldReward);
        expect(handed?.quests[0].status).toBe('completed');
    });
});

describe('Traders', () => {
    it('come oftener on the road near a town, half as often when Cold with the holder, and never when Hostile', () => {
        const base = founded(60);
        expect(chanceOf(base, 'trader')).toBe(CHANCE.trader);
        expect(chanceOf(base, 'trader', { roadTown: true })).toBeCloseTo(CHANCE.trader * ROAD_TOWN_DRAW);
        expect(chanceOf(base, 'trader', { standing: 'cold' })).toBeCloseTo(CHANCE.trader * TRADER_BY_STANDING.cold);
        expect(chanceOf(base, 'trader', { standing: 'hostile' })).toBe(0);
        const hostile = arrivalsOver({ base, from: 0, to: 1000, standings: standing(base, -40) });
        expect(hostile.came.some(one => one.kind === 'trader')).toBe(false);
    });

    it('carry the holder’s goods when the party is Trusted with it', () => {
        const base = founded(60);
        const trusted = arrivalsOver({ base, from: 0, to: 400, standings: standing(base, 30) });
        const trader = trusted.came.find(one => one.kind === 'trader')!;
        expect(trader.faction).toBe(holder(base));
        const wares = waresOf(base, trader, ALL_ITEMS, new Map<string, Character>()).map(one => one.item.name);
        expect(wares).toEqual(expect.arrayContaining(FACTION_GOODS[holder(base)]));
        Object.values(FACTION_GOODS).flat().forEach(name => expect(ALL_ITEMS.some(item => item.name === name)).toBe(true));
        const plain = arrivalsOver({ base, from: 0, to: 400, standings: {} }).came.find(one => one.kind === 'trader')!;
        expect(plain.faction).toBeUndefined();
        expect(waresOf(base, plain, ALL_ITEMS, new Map())).toHaveLength(TRADER_WARES.length);
    });

    it('know a town near: one within reach on the overland', () => {
        const city = [-1, 0, 1].flatMap(rx => [-1, 0, 1].flatMap(ry => locationsForRegion(rx, ry, SEED))).find(one => one.kind === 'city')!;
        expect(nearTown(founded(60, { x: city.position.x + 3, y: city.position.y }))).toBe(true);
        /* Far off, the same answer as counting the towns round it by hand. */
        const far = { x: city.position.x + 200, y: city.position.y + 200 };
        const rx = Math.floor(far.x / 64), ry = Math.floor(far.y / 64);
        const towns = [-1, 0, 1].flatMap(dx => [-1, 0, 1].flatMap(dy => locationsForRegion(rx + dx, ry + dy, SEED)))
            .filter(one => one.kind === 'city' && Math.max(Math.abs(one.position.x - far.x), Math.abs(one.position.y - far.y)) <= TOWN_NEAR);
        expect(nearTown(founded(60, far))).toBe(towns.length > 0);
        expect(nearTown(founded(60, { x: city.position.x + TOWN_NEAR + 1, y: city.position.y + TOWN_NEAR + 1 }))).toBe(
            [-1, 0, 1].flatMap(dx => [-1, 0, 1].flatMap(dy => locationsForRegion(Math.floor((city.position.x + TOWN_NEAR + 1) / 64) + dx, Math.floor((city.position.y + TOWN_NEAR + 1) / 64) + dy, SEED)))
                .some(one => one.kind === 'city' && Math.max(Math.abs(one.position.x - city.position.x - TOWN_NEAR - 1), Math.abs(one.position.y - city.position.y - TOWN_NEAR - 1)) <= TOWN_NEAR));
    });
});

describe('The Cooking team', () => {
    it('raises the comfort of every room while it works in a kitchen', () => {
        let base = founded();
        for (let x = 1; x <= 5; x++) for (let y = 1; y <= 5; y++) {
            if (x !== 1 && x !== 5 && y !== 1 && y !== 5) continue;
            base = setTile(base, 0, { x, y }, x === 3 && y === 5 ? built('door') : built('wall', 'timber'));
        }
        base = setTile(setTile(setTile(base, 0, { x: 2, y: 2 }, built('hearth')), 0, { x: 3, y: 3 }, built('table')), 0, { x: 4, y: 2 }, built('wall_torch'));
        const room = detectBuildings(base)[0];
        const kitchen = assignPurpose(base, room.id, 'kitchen');
        const cook = (morale: number): Base => ({ ...kitchen, stationed: [{ characterId: 'c', since: 0, at: { x: 3, y: 2 }, role: 'cook', morale } as BaseStation] });
        expect(cooksAtWork(kitchen)).toBe(false);
        expect(cooksAtWork(cook(5))).toBe(true);
        expect(comfortOf(cook(5), 0, room).comfort - comfortOf(kitchen, 0, room).comfort).toBe(MEALS_COMFORT);
        expect(comfortOf(cook(5), 0, room).notes).toContain(`meals ${MEALS_COMFORT}`);
        /* A Cook too low in spirits to work feeds nobody. */
        expect(cooksAtWork(cook(1))).toBe(false);
        expect(FACTIONS[FactionId.Crown].name).toBe('The Crown');
    });
});
