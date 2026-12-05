/**
 * A town you can do business in: services, shelves and bulk cargo.
 */

import { serviceFor, SERVICE_BY_ROLE, SERVICE_ROLES } from '../utils/Services';
import {
    shopStock, buyPriceFor, offerPriceFor, willBuy, canPay, pay, receive,
    tradeTagFor, MAX_STOCK_LINES
} from '../utils/Shops';
import {
    COMMODITIES, COMMODITY_BY_TAG, buyPrice, salePrice, buyCargo, sellCargo,
    cargoLoad, cargoSpace, loadsOf, cargoValueHere, CARGO_CAPACITY
} from '../utils/Cargo';
import { toCopper } from '../utils/Pricing';
import { Item, ItemCategory, Price } from '../../items/types/Item';
import { Biome } from '../../world/types/Biome';
import { FactionId } from '../../factions/types/Faction';
import { createRng } from '../../../shared/utils/Rng';
import { TOWN_PARTS } from '../../game-map/data/TownElements';

const context = (biome = Biome.Grassland, faction = FactionId.Crown) =>
    ({ biome, faction, standings: {} });

const coin = (gold = 0, silver = 0, copper = 0): Price => ({ gold, silver, copper });

const item = (id: string, category: ItemCategory, silver = 5): Item => ({
    id,
    name: id.replace(/_/g, ' '),
    weight: 1,
    category,
    price: coin(0, silver, 0)
});

const catalog: Item[] = [
    item('sword', 'Weapon'), item('axe', 'Weapon'), item('mace', 'Weapon'),
    item('mail', 'Armor'), item('helm', 'Armor'), item('shield', 'Armor'),
    item('bread', 'Food'), item('cheese', 'Food'), item('ale', 'Food'),
    item('salve', 'Medical Supplies'), item('bandage', 'Medical Supplies'),
    item('rope', 'Survival Gear'), item('tent', 'Survival Gear'),
    item('lens', 'Exploration Tools')
];

describe('town services', () => {
    it('gives the trades the request named something to do', () => {
        ['innkeeper', 'smith', 'apothecary', 'trader', 'taverner']
            .forEach(role => expect(serviceFor(role)).not.toBeNull());
    });

    it('leaves anyone with nothing to sell out of it', () => {
        /* Not the elder, who issues a Base Charter where nobody else does (the base Phase 1 playtest). */
        ['gaoler', 'watchman', 'crier', 'steward']
            .forEach(role => expect(serviceFor(role)).toBeNull());
    });

    it('has nothing to say about somebody with no trade', () => {
        expect(serviceFor(undefined)).toBeNull();
        expect(serviceFor('lamplighter')).toBeNull();
    });

    /** A service keyed to a role nobody in the catalogue has would never be reachable. */
    it('only names roles that towns actually contain', () => {
        const roles = new Set(TOWN_PARTS.map(part => part.role).filter(Boolean));
        SERVICE_ROLES.forEach(role => expect(roles.has(role)).toBe(true));
    });

    it('gives every service words for what it does', () => {
        Object.values(SERVICE_BY_ROLE).forEach(service => {
            expect(service.offer.length).toBeGreaterThan(4);
            expect(service.note.length).toBeGreaterThan(15);
        });
    });

    it('gives every shop something to deal in, or something it always stocks', () => {
        Object.values(SERVICE_BY_ROLE)
            .filter(service => service.kind === 'shop' || service.kind === 'commodities')
            .forEach(service =>
                expect(service.deals.length + (service.stocks?.length ?? 0)).toBeGreaterThan(0));
    });

    /**
     * The charter's hard line: gold is for luxury, never for the right to keep playing.
     *
     * The inn charges and the chapel does not. Both end with the party whole, so a run with
     * an empty purse is slower and never stuck — what coin buys here is time.
     */
    describe('recovery is never behind a price', () => {
        it('offers a free road to the same place as the paid one', () => {
            const inn = SERVICE_BY_ROLE.innkeeper;
            const chapel = SERVICE_BY_ROLE.cleric;

            expect(inn.copperEach).toBeGreaterThan(0);
            expect(chapel.copperEach).toBe(0);
        });

        it('charges the free one in days instead', () => {
            expect(SERVICE_BY_ROLE.cleric.days)
                .toBeGreaterThan(SERVICE_BY_ROLE.innkeeper.days);
        });

        it('prices a bed well below a piece of equipment', () => {
            // Six beds for a full party, against a five-silver sword.
            const night = SERVICE_BY_ROLE.innkeeper.copperEach * 6;
            expect(night).toBeLessThan(toCopper(coin(0, 15, 0)));
        });

        it('never lets a shop sell healing', () => {
            Object.values(SERVICE_BY_ROLE)
                .filter(service => service.kind === 'shop')
                .forEach(service => {
                    expect(service.deals).not.toContain('Currency');
                    expect(service.days).toBe(0);
                });
        });
    });
});

describe('shops', () => {
    const smith = SERVICE_BY_ROLE.smith;

    it('stocks only what the shopkeeper deals in', () => {
        const stock = shopStock({
            rng: createRng('forge'), catalog, service: smith, context: context(), difficulty: 6
        });

        expect(stock.length).toBeGreaterThan(0);
        stock.forEach(entry => expect(smith.deals).toContain(entry.item.category));
    });

    it('never puts more on a shelf than it has to sell', () => {
        const stock = shopStock({
            rng: createRng('forge'), catalog, service: smith, context: context(), difficulty: 20
        });
        expect(stock.length).toBeLessThanOrEqual(MAX_STOCK_LINES);
        expect(new Set(stock.map(entry => entry.item.id)).size).toBe(stock.length);
    });

    it('has nothing for a trade that sells nothing', () => {
        expect(shopStock({
            rng: createRng('x'),
            catalog,
            service: { ...smith, deals: [] },
            context: context()
        })).toEqual([]);
    });

    it('copes with a catalogue that holds nothing it deals in', () => {
        expect(shopStock({
            rng: createRng('x'),
            catalog: [item('bread', 'Food')],
            service: smith,
            context: context()
        })).toEqual([]);
    });

    /**
     * The shape the guild roster settled on, for the same reason.
     *
     * Re-rolled per visit it would be a slot machine; fixed forever it would make a shop
     * with nothing you want a shop with nothing you will ever want.
     */
    it('shows the same shelf all week', () => {
        const shelf = (week: number) => shopStock({
            rng: createRng('forge'), catalog, service: smith, context: context(), week
        }).map(entry => entry.item.id).join(',');

        expect(shelf(3)).toBe(shelf(3));
    });

    it('turns the shelf over between weeks', () => {
        const shelf = (week: number) => shopStock({
            rng: createRng('forge'), catalog, service: smith, context: context(), week, difficulty: 4
        }).map(entry => entry.item.id).join(',');

        const overTime = new Set(Array.from({ length: 12 }, (_, week) => shelf(week)));
        expect(overTime.size).toBeGreaterThan(1);
    });

    it('gives two shops in the same town different stock', () => {
        const shelf = (markerId: string) => shopStock({
            rng: createRng(markerId), catalog, service: smith, context: context(), difficulty: 4
        }).map(entry => entry.item.id).join(',');

        expect(shelf('r0:10,10')).not.toBe(shelf('r0:40,20'));
    });

    it('stocks more in an established town than in a hamlet', () => {
        const lines = (difficulty: number) => shopStock({
            rng: createRng('forge'), catalog, service: smith, context: context(), difficulty
        }).length;

        expect(lines(10)).toBeGreaterThan(lines(1));
    });

    describe('prices', () => {
        /** The ecology finally costs something: steel is cheap where the ore is. */
        it('are lower where the goods come from', () => {
            const sword = item('sword', 'Weapon');
            const mountains = toCopper(buyPriceFor(sword, context(Biome.Mountains)));
            const moor = toCopper(buyPriceFor(sword, context(Biome.Swamp)));

            expect(mountains).toBeLessThan(moor);
        });

        it('always leave a spread for the shopkeeper', () => {
            catalog.forEach(entry => {
                expect(toCopper(offerPriceFor(entry, context())))
                    .toBeLessThan(toCopper(buyPriceFor(entry, context())));
            });
        });

        it('are never zero, even for an item the catalogue never priced', () => {
            const unpriced: Item = { id: 'odd', name: 'Odd Thing', weight: 1, category: 'General Gear' };
            expect(toCopper(buyPriceFor(unpriced, context()))).toBeGreaterThan(0);
            expect(toCopper(offerPriceFor(unpriced, context()))).toBeGreaterThan(0);
        });

        it('treat a zero price the same as no price at all', () => {
            const free: Item = {
                id: 'free', name: 'Free Thing', weight: 1, category: 'General Gear',
                price: coin(0, 0, 0)
            };
            expect(toCopper(buyPriceFor(free, context()))).toBeGreaterThan(0);
        });

        it('give every category a commodity to ride on', () => {
            catalog.forEach(entry => expect(tradeTagFor(entry).length).toBeGreaterThan(0));
        });
    });

    describe('what a shopkeeper will take', () => {
        it('buys what it deals in', () => {
            expect(willBuy(item('sword', 'Weapon'), smith)).toBe(true);
        });

        /** "He has no use for that" is a fact; one copper looks like a bug. */
        it('refuses what it does not', () => {
            expect(willBuy(item('bread', 'Food'), smith)).toBe(false);
        });
    });

    describe('the purse', () => {
        it('pays when it can', () => {
            const result = pay(coin(1, 0, 0), coin(0, 3, 0));
            expect(result.ok).toBe(true);
            expect(result.purse).toEqual(coin(0, 7, 0));
        });

        it('refuses rather than going negative', () => {
            const result = pay(coin(0, 0, 5), coin(9, 0, 0));
            expect(result.ok).toBe(false);
            expect(result.purse).toEqual(coin(0, 0, 5));
        });

        it('compares across denominations', () => {
            expect(canPay(coin(1, 0, 0), coin(0, 9, 9))).toBe(true);
            expect(canPay(coin(0, 9, 9), coin(1, 0, 0))).toBe(false);
        });

        it('normalises what it takes in', () => {
            expect(receive(coin(0, 9, 5), coin(0, 1, 5))).toEqual(coin(1, 1, 0));
        });
    });
});

/**
 * Bulk goods — the answer to "the Market tab shows commodities; where can these be bought
 * and sold?". They could not be, anywhere, which is what made the question worth asking.
 */
describe('cargo', () => {
    const empty = {};

    it('covers every commodity the biomes have an opinion about', () => {
        ['grain', 'timber', 'ore', 'stone', 'salt', 'fish', 'livestock', 'game', 'herbs',
            'furs', 'gems', 'peat', 'water']
            .forEach(tag => expect(COMMODITY_BY_TAG.has(tag)).toBe(true));
    });

    it('describes each one and prices it above nothing', () => {
        COMMODITIES.forEach(commodity => {
            expect(commodity.base).toBeGreaterThan(0);
            expect(commodity.description.length).toBeGreaterThan(15);
        });
    });

    it('spreads the values widely, so what you carry matters', () => {
        const values = COMMODITIES.map(commodity => commodity.base);
        expect(Math.max(...values)).toBeGreaterThan(Math.min(...values) * 8);
    });

    it('starts empty and with room', () => {
        expect(cargoLoad(empty)).toBe(0);
        expect(cargoSpace(empty)).toBe(CARGO_CAPACITY);
        expect(loadsOf(empty, 'grain')).toBe(0);
        expect(cargoLoad(undefined)).toBe(0);
    });

    describe('buying', () => {
        const grain = COMMODITY_BY_TAG.get('grain')!;

        it('takes the coin and gives the goods', () => {
            const result = buyCargo({
                cargo: empty, purse: coin(50, 0, 0), commodity: grain, loads: 3, context: context()
            });

            expect(result.ok).toBe(true);
            expect(result.cargo.grain).toBe(3);
            expect(toCopper(result.purse)).toBeLessThan(toCopper(coin(50, 0, 0)));
        });

        it('refuses what the purse cannot cover', () => {
            const result = buyCargo({
                cargo: empty, purse: coin(0, 0, 1), commodity: grain, loads: 5, context: context()
            });
            expect(result.ok).toBe(false);
            expect(result.cargo).toEqual(empty);
            expect(result.purse).toEqual(coin(0, 0, 1));
        });

        /** Partly filling an order is the kind of quiet surprise the charter rules out. */
        it('refuses rather than buying what it can', () => {
            const result = buyCargo({
                cargo: { grain: CARGO_CAPACITY - 1 },
                purse: coin(99, 0, 0),
                commodity: grain,
                loads: 5,
                context: context()
            });

            expect(result.ok).toBe(false);
            expect(result.reason).toMatch(/carry/i);
            expect(result.cargo.grain).toBe(CARGO_CAPACITY - 1);
        });

        it('refuses nothing at all', () => {
            expect(buyCargo({
                cargo: empty, purse: coin(9, 0, 0), commodity: grain, loads: 0, context: context()
            }).ok).toBe(false);
        });
    });

    describe('selling', () => {
        const ore = COMMODITY_BY_TAG.get('ore')!;

        it('gives the coin and takes the goods', () => {
            const result = sellCargo({
                cargo: { ore: 4 }, purse: coin(0, 0, 0), commodity: ore, loads: 4, context: context()
            });

            expect(result.ok).toBe(true);
            expect(result.cargo.ore).toBeUndefined();
            expect(toCopper(result.purse)).toBeGreaterThan(0);
        });

        it('leaves the remainder behind', () => {
            const result = sellCargo({
                cargo: { ore: 4 }, purse: coin(), commodity: ore, loads: 1, context: context()
            });
            expect(result.cargo.ore).toBe(3);
        });

        it('refuses to sell what is not carried', () => {
            const result = sellCargo({
                cargo: { ore: 1 }, purse: coin(), commodity: ore, loads: 5, context: context()
            });
            expect(result.ok).toBe(false);
            expect(result.cargo.ore).toBe(1);
        });
    });

    /**
     * The trade has to be a trade: profitable enough to be worth the walk, bounded enough
     * that it does not replace playing the game.
     */
    describe('the spread', () => {
        const furs = COMMODITY_BY_TAG.get('furs')!;

        it('always buys dearer than it sells, in one place', () => {
            COMMODITIES.forEach(commodity => {
                expect(toCopper(salePrice(commodity, context())))
                    .toBeLessThan(toCopper(buyPrice(commodity, context())));
            });
        });

        it('pays for moving goods between regions that disagree', () => {
            // Furs are a tundra resource and nothing's scarcity; a Consortium market
            // undercuts, a Crown one adds its levy — so the two ends differ.
            const cheap = toCopper(buyPrice(furs, context(Biome.Tundra, FactionId.Consortium)));
            const dear = toCopper(salePrice(furs, context(Biome.Desert, FactionId.Crown)));

            expect(dear).toBeGreaterThan(cheap);
        });

        /** Bounded by `Pricing`'s clamp and the sell spread: 2.5 × 0.7 ÷ 0.4 at the very best. */
        it('never turns one load into a fortune', () => {
            COMMODITIES.forEach(commodity => {
                const best = toCopper(salePrice(commodity, context(Biome.Desert, FactionId.Crown)));
                const worst = toCopper(buyPrice(commodity, context(Biome.Tundra, FactionId.Consortium)));
                expect(best / Math.max(1, worst)).toBeLessThan(3);
            });
        });

        /**
         * Capacity is the real brake. A party cannot buy a whole region's surplus and walk
         * it to the next one, however much coin it has — so trade stays a thing you do
         * while travelling rather than instead of travelling.
         */
        it('bounds a run by what the party can haul', () => {
            const packed = { grain: CARGO_CAPACITY };
            expect(cargoSpace(packed)).toBe(0);

            const refused = buyCargo({
                cargo: packed,
                purse: coin(999, 0, 0),
                commodity: furs,
                loads: 1,
                context: context()
            });

            expect(refused.ok).toBe(false);
            expect(cargoLoad(refused.cargo)).toBe(CARGO_CAPACITY);
        });
    });

    describe('what the load is worth here', () => {
        it('is nothing when nothing is carried', () => {
            expect(toCopper(cargoValueHere(empty, context()))).toBe(0);
        });

        it('adds up what is', () => {
            const value = cargoValueHere({ gems: 2, peat: 1 }, context());
            expect(toCopper(value)).toBeGreaterThan(0);
        });

        it('ignores a tag that is not a commodity', () => {
            expect(toCopper(cargoValueHere({ moonlight: 9 }, context()))).toBe(0);
        });

        it('changes with where the party is standing', () => {
            const inTheHills = toCopper(cargoValueHere({ ore: 5 }, context(Biome.Mountains)));
            const onTheMoor = toCopper(cargoValueHere({ ore: 5 }, context(Biome.Swamp)));
            expect(onTheMoor).toBeGreaterThan(inTheHills);
        });
    });
});
