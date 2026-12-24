/**
 * Visitors (`utils/Visitors.ts`): who comes, when, from the base's seed; that they wait and
 * accumulate; what each offers and at what price; the Trader at the market stall; the
 * specialist's makings; envoys and wanderers; where they stand.
 */

import {
    arrivalsOver, canCome, chanceOf, sendOn, waresOf, traderPrice, buyingPrice, recipesOffered, hearWanderer, hearEnvoy,
    visitorSpots, rumourFor, TRADER_WARES, SPECIALIST_WARES, SPECIALIST_RECIPES, MOST_WAITING, CHANCE, STALL_DRAW, TRADING_POST_DRAW,
    TRADER_ROLE_CUT, SELL_SHARE, Visitor
} from '../utils/Visitors';
import { decorRefusal } from '../utils/Construction';
import { goodWorth } from '../utils/Contracts';
import { createBase } from '../utils/Founding';
import { setTile, startingLayout } from '../utils/BaseTiles';
import { roleSlots } from '../utils/Roles';
import { ROLES } from '../data/Roles';
import { TILE_RECIPES } from '../data/TileRecipes';
import { Base, BaseStation } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { FactionId } from '../../factions/types/Faction';
import { ALL_ITEMS } from '../../items/data';
import { Character } from '../../character-builder/types/Character';

const founded = (): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Grassland, worldSeed: 12345, day: 0, bases: [] });
const OUTPOST_AT = 15;
const HOLDFAST_AT = 50;
const STRONGHOLD_AT = 200;
const at = (prestige: number, more: Partial<Base> = {}): Base => ({ ...founded(), prestige, ...more });
const nobody = new Map<string, Character>();

describe('Who comes, and when', () => {
    it('comes by level: nobody to a camp, wanderers to an Outpost, traders to a Holdfast, specialists with a specialization, envoys to a Stronghold the party stands well with', () => {
        const camp = founded();
        (['trader', 'specialist', 'envoy', 'wanderer'] as const).forEach(kind => expect(canCome(camp, kind)).toBe(false));
        expect(canCome(at(OUTPOST_AT), 'wanderer')).toBe(true);
        expect(canCome(at(OUTPOST_AT), 'trader')).toBe(false);
        expect(canCome(at(HOLDFAST_AT), 'trader')).toBe(true);
        expect(canCome(at(HOLDFAST_AT), 'specialist')).toBe(false);
        expect(canCome(at(HOLDFAST_AT, { specializations: ['trading'] }), 'specialist')).toBe(true);
        expect(canCome(at(HOLDFAST_AT), 'envoy', { [FactionId.Crown]: 5 })).toBe(false);
        expect(canCome(at(STRONGHOLD_AT), 'envoy', {})).toBe(false);
        expect(canCome(at(STRONGHOLD_AT), 'envoy', { [FactionId.Crown]: 5 })).toBe(true);
    });

    it('arrives on the calendar from the seed: the same days whenever it is worked out, and in one go or day by day', () => {
        const base = at(STRONGHOLD_AT, { specializations: ['trading'] });
        const standings = { [FactionId.Crown]: 5 };
        const once = arrivalsOver({ base, from: 0, to: 120, standings });
        const again = arrivalsOver({ base, from: 0, to: 120, standings });
        expect(once.came).toEqual(again.came);
        expect(once.came.length).toBeGreaterThan(0);
        /* Day by day comes to the same, until the waiting is full. */
        let stepped = base;
        const came: Visitor[] = [];
        for (let day = 0; day < 120; day++) {
            const step = arrivalsOver({ base: stepped, from: day, to: day + 1, standings });
            stepped = step.base;
            came.push(...step.came);
        }
        expect(came).toEqual(once.came);
        const envoy = once.came.find(one => one.kind === 'envoy');
        if (envoy) expect(envoy.faction).toBe(FactionId.Crown);
    });

    it('waits however long the party is away, and accumulates, up to the most that wait', () => {
        const base = at(STRONGHOLD_AT, { specializations: ['trading'] });
        const first = arrivalsOver({ base, from: 0, to: 40 });
        expect(first.came.length).toBeGreaterThan(0);
        const years = arrivalsOver({ base: first.base, from: 40, to: 4000 });
        first.came.forEach(one => expect(years.base.visitors).toContainEqual(one));
        expect(years.base.visitors).toHaveLength(MOST_WAITING);
        /* Seen and sent on, they are gone, and room is made for the next. */
        const gone = sendOn(years.base, years.base.visitors![0].id);
        expect(gone.visitors).toHaveLength(MOST_WAITING - 1);
    });

    it('brings traders oftener to a market stall, and oftener still to a Trading post', () => {
        const base = at(HOLDFAST_AT);
        expect(chanceOf(base, 'trader')).toBe(CHANCE.trader);
        const stall = setTile(base, 0, { x: 3, y: 3 }, { state: 'built', built: 'counter', recipe: 'market_stall', variant: 'wood' });
        expect(roleSlots(stall, 'trader')).toBeGreaterThan(0);
        expect(chanceOf(stall, 'trader')).toBeCloseTo(CHANCE.trader * STALL_DRAW);
        expect(chanceOf({ ...stall, specializations: ['trading'] }, 'trader')).toBeCloseTo(CHANCE.trader * STALL_DRAW * TRADING_POST_DRAW);
    });
});

describe('What they offer', () => {
    it('sells what is in the catalogue, every time: no item or making is offered once only', () => {
        [...TRADER_WARES, ...SPECIALIST_WARES].forEach(name => expect(ALL_ITEMS.some(item => item.name === name)).toBe(true));
        const base = at(HOLDFAST_AT);
        const trader: Visitor = { id: 'v1', kind: 'trader', arrivedDay: 0 };
        const later: Visitor = { id: 'v2', kind: 'trader', arrivedDay: 90 };
        expect(waresOf(base, trader, ALL_ITEMS, nobody).map(one => one.item.id)).toEqual(waresOf(base, later, ALL_ITEMS, nobody).map(one => one.item.id));
        expect(waresOf(base, trader, ALL_ITEMS, nobody)).toHaveLength(TRADER_WARES.length);
        /* A making not bought stays on offer with every specialist; bought, it is not offered again. */
        const specialist: Visitor = { id: 'v3', kind: 'specialist', arrivedDay: 0 };
        expect(recipesOffered(specialist)).toEqual(SPECIALIST_RECIPES);
        expect(recipesOffered(specialist, [SPECIALIST_RECIPES[0]])).not.toContain(SPECIALIST_RECIPES[0]);
        expect(recipesOffered({ ...specialist, kind: 'wanderer' })).toEqual([]);
    });

    it('asks less with a Trader at the stall, and pays half what a good is worth, more with one', () => {
        const base = setTile(at(HOLDFAST_AT), 0, { x: 3, y: 3 }, { state: 'built', built: 'counter', recipe: 'market_stall', variant: 'wood' });
        const seeds = ALL_ITEMS.find(item => item.name === TRADER_WARES[0])!;
        const plain = traderPrice(base, seeds, nobody);
        const keeper = { id: 'k', name: 'Kit', attributes: { charisma: 14 }, skills: { persuasion: 3 }, currentHealth: 10, maxHealth: 10 } as unknown as Character;
        const kept: Base = { ...base, stationed: [{ characterId: 'k', since: 0, at: { x: 3, y: 3 }, role: 'trader' } as BaseStation] };
        const cheaper = traderPrice(kept, seeds, new Map([['k', keeper]]));
        expect(cheaper).toBeLessThanOrEqual(Math.ceil(plain * TRADER_ROLE_CUT));
        expect(buyingPrice(base, seeds, nobody)).toBe(Math.max(1, Math.floor(goodWorth(seeds) * SELL_SHARE)));
        expect(buyingPrice(kept, seeds, new Map([['k', keeper]]))).toBeGreaterThan(buyingPrice(base, seeds, nobody));
    });

    it('keeps the specialist’s makings locked until bought', () => {
        const base = at(HOLDFAST_AT);
        const recipe = TILE_RECIPES.find(one => one.id === SPECIALIST_RECIPES[0])!;
        expect(decorRefusal(base, recipe, {}, [])).toMatch(/specialist merchant/);
        expect(decorRefusal(base, recipe, {}, [recipe.id])).toBeNull();
    });

    it('has a wanderer tell of the nearest place not found, once, and keeps it on the base', () => {
        const base = at(OUTPOST_AT, { visitors: [{ id: 'w1', kind: 'wanderer', arrivedDay: 3 }, { id: 'w2', kind: 'wanderer', arrivedDay: 5 }] });
        const first = hearWanderer(base, 'w1', 12345, [], 10);
        expect(first.base.visitors!.map(one => one.id)).toEqual(['w2']);
        expect(first.base.rumours).toHaveLength(1);
        const told = first.base.rumours![0];
        expect(first.said).toContain(told.name);
        expect(told.locationId).toBe(rumourFor(base, 12345, [])!.id);
        /* The next tells of another place. */
        const second = hearWanderer(first.base, 'w2', 12345, [], 11);
        expect(second.base.rumours).toHaveLength(2);
        expect(second.base.rumours![1].locationId).not.toBe(told.locationId);
    });

    it('has an envoy carry the faction’s word, and go', () => {
        const base = at(STRONGHOLD_AT, { visitors: [{ id: 'e1', kind: 'envoy', arrivedDay: 1, faction: FactionId.Covenant }] });
        const heard = hearEnvoy(base, 'e1');
        expect(heard.faction).toBe(FactionId.Covenant);
        expect(heard.base.visitors).toEqual([]);
    });
});

describe('The Trader, and where visitors stand', () => {
    it('adds a Trader role kept at the market stall', () => {
        expect(ROLES.trader.posts).toEqual(['market_stall']);
        expect(TILE_RECIPES.some(one => one.id === 'market_stall')).toBe(true);
    });

    it('stands visitors along the road in from the way out, and beside it where there is none', () => {
        const exit = startingLayout().exit;
        const bare = visitorSpots(founded(), 3);
        bare.forEach(spot => expect(Math.max(Math.abs(spot.x - exit.x), Math.abs(spot.y - exit.y))).toBeLessThanOrEqual(2));
        let roaded = founded();
        for (let step = 1; step <= 4; step++) {
            roaded = setTile(roaded, 0, { x: exit.x - step, y: exit.y }, { state: 'built', built: 'gravel', recipe: 'road', variant: 'gravel' });
        }
        const spots = visitorSpots(roaded, 3);
        expect(spots).toEqual([1, 2, 3].map(step => ({ x: exit.x - step, y: exit.y })));
    });

    it('never stands a visitor where a member is stationed or anybody stands, as the 2026-11-13 playtest found', () => {
        const exit = startingLayout().exit;
        const bare = visitorSpots(founded(), 3);
        const member = bare[1];
        const kept: Base = { ...founded(), stationed: [{ characterId: 'corin', since: 0, at: member, role: null } as BaseStation] };
        const party = new Set([`${bare[0].x},${bare[0].y}`]);
        const spots = visitorSpots(kept, 6, party);
        expect(spots).toHaveLength(6);
        spots.forEach(spot => {
            expect(spot).not.toEqual(member);
            expect(spot).not.toEqual(bare[0]);
            expect(spot).not.toEqual(exit);
        });
        expect(new Set(spots.map(one => `${one.x},${one.y}`)).size).toBe(6);
    });
});
