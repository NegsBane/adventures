/**
 * Balance: the relationships the placeholder numbers have to keep, worked out from the real rules
 * rather than asserted number by number (the plan's *Balance*, as built). A change to any one
 * value that breaks a relationship fails here, and says which.
 *
 * - **The level ladder:** a first kitchen and two members in roles make an Outpost; a handful of
 *   buildings with purposes, a few members and a den make a Holdfast, not a Keep.
 * - **Prices:** what a trader pays is under what a contract pays, which is under what any trader
 *   asks, with or without a Trader and a Trading post: no buying to deliver at a profit, and
 *   delivering always beats selling. Worth follows a material's tier.
 * - **How often:** traders, wanderers, recruits, contracts and tavern evenings, per 100 days,
 *   averaged over 20 bases, inside sensible bounds; raids rarer than traders.
 */

import { arrivalsOver, traderPrice, buyingPrice } from '../utils/Visitors';
import { contractsPosted, holderOf, worth, CONTRACT_GOODS, CONTRACT_PREMIUM, MATERIAL_WORTH } from '../utils/Contracts';
import { eveningFor } from '../utils/Tavern';
import { prestigeOf, levelOf, OUTPOST, HOLDFAST } from '../utils/Prestige';
import { RAID_CHANCE_PER_DAY } from '../utils/Raids';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { detectBuildings, assignPurpose, PurposeId } from '../utils/Buildings';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const BASES = 20;
const DAYS = 400;
const at = (seed: number, prestige: number, more: Partial<Base> = {}): Base => ({
    ...createBase({ partyId: 'p', position: { x: 40 + seed * 97, y: -12 - seed * 31 }, biome: Biome.Grassland, worldSeed: 12345 + seed, day: 0, bases: [] }),
    prestige, ...more
});
const built = (recipe: string, variant?: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    const choice = variant ? materialChoice(def, variant)! : def.materials[0];
    return { state: 'built', built: choice.cell, recipe, variant: choice.id };
};
/** A 5-by-5 house, a door in its south wall, its furniture, a light, and a purpose. */
const house = (base: Base, x0: number, y0: number, walls: string, inside: Array<[string, number, number]>, purpose: PurposeId, n = 5): Base => {
    let out = base;
    for (let x = x0; x < x0 + n; x++) for (let y = y0; y < y0 + n; y++) {
        if (x !== x0 && x !== x0 + n - 1 && y !== y0 && y !== y0 + n - 1) continue;
        out = setTile(out, 0, { x, y }, x === x0 + 2 && y === y0 + n - 1 ? built('door') : built('wall', walls));
    }
    [...inside, ['wall_torch', 3, 1] as [string, number, number]].forEach(([recipe, dx, dy]) => { out = setTile(out, 0, { x: x0 + dx, y: y0 + dy }, built(recipe)); });
    const room = detectBuildings(out).find(one => one.interior.some(p => p.x === x0 + 2 && p.y === y0 + 2))!;
    return assignPurpose(out, room.id, purpose);
};
const inRoles = (count: number): BaseStation[] =>
    Array.from({ length: count }, (_, i) => ({ characterId: `m${i}`, since: 0, at: { x: 1, y: 1 }, role: 'builder' }) as BaseStation);

/** Visitors of each kind per 100 days, over `BASES` bases of this make. */
const visitorsPer100 = (make: (seed: number) => Base, standings: Record<string, number> = {}): Record<string, number> => {
    const kinds: Record<string, number> = {};
    for (let seed = 0; seed < BASES; seed++) {
        let base = make(seed);
        for (let day = 0; day < DAYS; day++) {
            const step = arrivalsOver({ base, from: day, to: day + 1, standings });
            step.came.forEach(one => { kinds[one.kind] = (kinds[one.kind] ?? 0) + 1; });
            /* Seen at once, so none is turned away for want of room. */
            base = { ...step.base, visitors: [] };
        }
    }
    return Object.fromEntries(Object.entries(kinds).map(([kind, count]) => [kind, count / BASES / (DAYS / 100)]));
};

describe('The level ladder', () => {
    it('makes an Outpost of a first kitchen and two members in roles', () => {
        const early = { ...house(at(0, 0), 1, 1, 'timber', [['hearth', 1, 1], ['table', 2, 2]], 'kitchen'), stationed: inRoles(2) };
        expect(levelOf(early).level).toBe(OUTPOST);
    });

    it('makes a Holdfast, not a Keep, of four stone buildings with purposes, four members in roles and a den', () => {
        let mid = house(at(0, 0), 1, 1, 'stone', [['hearth', 1, 1], ['table', 2, 2]], 'kitchen');
        mid = house(mid, 7, 1, 'stone', [['bed', 1, 1], ['bed', 2, 1]], 'barracks');
        mid = house(mid, 1, 9, 'stone', [['chest', 1, 1]], 'storehouse');
        mid = house(mid, 9, 9, 'stone', [['bed', 1, 1]], 'infirmary');
        mid = { ...mid, stationed: inRoles(4), dens: { den: { type: 'lair', state: 'cleared', monsters: [] } } as unknown as Base['dens'] };
        expect(levelOf(mid).level).toBe(HOLDFAST);
        expect(prestigeOf(mid)).toBeGreaterThan(50);
    });
});

describe('Prices', () => {
    const keeper = { ...makeCharacter({ id: 'k' }), skills: { persuasion: { level: 6, bonus: 0, experience: 0 } } } as Character;
    const plain = at(0, 60);
    const stall = setTile(plain, 0, { x: 3, y: 3 }, built('market_stall'));
    const kept: Base = { ...stall, specializations: ['trading'], stationed: [{ characterId: 'k', since: 0, at: { x: 3, y: 4 }, role: 'trader' } as BaseStation] };
    const settings: Array<[string, Base, Map<string, Character>]> = [
        ['a plain Holdfast', plain, new Map()],
        ['a Trading post with a Trader at the stall', kept, new Map([['k', keeper]])]
    ];

    it.each(settings)('keeps every contract good between what a trader pays and what one asks, at %s', (_, base, people) => {
        CONTRACT_GOODS.forEach(([name]) => {
            const item = ALL_ITEMS.find(one => one.name === name)!;
            const paid = worth(name, ALL_ITEMS) * CONTRACT_PREMIUM;
            expect(paid).toBeGreaterThan(buyingPrice(base, item, people));
            expect(paid).toBeLessThan(traderPrice(base, item, people));
        });
    });

    it('values a material by its tier: steel is worth more than stone', () => {
        expect(worth('Stone', ALL_ITEMS)).toBe(MATERIAL_WORTH[1]);
        expect(worth('Iron ingots / Bars', ALL_ITEMS)).toBe(MATERIAL_WORTH[3]);
        expect(worth('Steel Ingot', ALL_ITEMS)).toBeGreaterThan(worth('Iron ingots / Bars', ALL_ITEMS));
    });
});

describe('How often', () => {
    it('sends a Holdfast a trader every 8 to 30 days, more often than a raid, and wanderers to an Outpost', () => {
        const holdfast = visitorsPer100(seed => at(seed, 60));
        expect(holdfast.trader).toBeGreaterThan(100 / 30);
        expect(holdfast.trader).toBeLessThan(100 / 8);
        expect(holdfast.trader).toBeGreaterThan(100 * RAID_CHANCE_PER_DAY);
        const outpost = visitorsPer100(seed => at(seed, 15));
        expect(outpost.wanderer).toBeGreaterThan(1);
        expect(outpost.trader ?? 0).toBe(0);
    });

    it('sends a plain Keep a recruit every 25 to 100 days', () => {
        const keep = visitorsPer100(seed => at(seed, 120));
        expect(keep.recruit).toBeGreaterThan(1);
        expect(keep.recruit).toBeLessThan(4);
    });

    it('posts contracts oftener the better the party stands, one to five a 100 days at Neutral', () => {
        const per100 = (value: number) => {
            let posted = 0;
            for (let seed = 0; seed < BASES; seed++) {
                const base = at(seed, 20);
                for (let day = 0; day < DAYS; day++) {
                    posted += contractsPosted({ base, from: day, to: day + 1, standings: { [holderOf(base)!]: value }, quests: [], items: ALL_ITEMS }).length;
                }
            }
            return posted / BASES / (DAYS / 100);
        };
        const [trusted, warm, neutral, cold] = [30, 10, 0, -10].map(per100);
        expect(trusted).toBeGreaterThan(warm);
        expect(warm).toBeGreaterThan(neutral);
        expect(neutral).toBeGreaterThan(cold);
        expect(neutral).toBeGreaterThan(1);
        expect(neutral).toBeLessThan(5);
    });

    it('holds a tavern evening every 3 to 10 nights the party is there', () => {
        let tavern = house(at(0, 15), 1, 1, 'timber', [['bar_counter', 1, 1], ['table', 2, 2], ['hearth', 4, 1], ['keg', 1, 3]], 'tavern', 6);
        const party = [makeCharacter({ id: 'h' })];
        let held = 0;
        /* Spring, out of the festivals. */
        for (let day = 110; day < 170; day++) {
            const evening = eveningFor({ base: tavern, day, party, items: ALL_ITEMS, worldSeed: 1, discovered: [] });
            if (evening) { held += 1; tavern = evening.base; }
        }
        expect(held).toBeGreaterThanOrEqual(60 / 10);
        expect(held).toBeLessThanOrEqual(60 / 3);
    });
});
