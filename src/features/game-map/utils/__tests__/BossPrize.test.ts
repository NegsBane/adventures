/** What is found grows with the monsters, at half their pace; a dungeon's boss may leave something as good as itself. */

import { createRng } from '../../../../shared/utils/Rng';
import { ALL_ITEMS } from '../../../items/data';
import { toCopper } from '../../../trade/utils/Pricing';
import { bonusCeiling, rollBonus, tierRank, unlisted, withPlus, withTiers } from '../../../items/utils/Tiers';
import { monsterRoster } from '../../../character-builder/data/Roster';
import { buildMonster } from '../Spawning';
import { PRIZE_CHANCE, rollBossPrize } from '../Loot';
import { spoilsOf } from '../Spoils';

const catalog = withTiers(ALL_ITEMS);
const sword = catalog.find(item => item.id === ALL_ITEMS.find(one => one.name === 'Longsword')!.id)!;
const many = <T,>(count: number, draw: (seed: number) => T): T[] => Array.from({ length: count }, (_, seed) => draw(seed));

describe('the bonus of what is found', () => {
    it('is half the level at best, and at least one is possible at the start', () => {
        expect([1, 2, 3, 5, 9, 10, 14, 20].map(bonusCeiling)).toEqual([1, 1, 2, 3, 5, 5, 7, 10]);
        [1, 4, 9, 16].forEach(level => many(400, seed => rollBonus(createRng(`b${level}:${seed}`), level))
            .forEach(bonus => expect(bonus).toBeLessThanOrEqual(bonusCeiling(level))));
    });

    it('grows on the whole, and not only at its best', () => {
        const mean = (level: number) => many(1500, seed => rollBonus(createRng(`m${level}:${seed}`), level)).reduce((sum, one) => sum + one, 0) / 1500;
        const means = [1, 3, 6, 10, 16, 24].map(mean);
        means.slice(1).forEach((one, at) => expect(one).toBeGreaterThan(means[at]));
        expect(means[0]).toBeLessThan(0.5);
    });
});

describe('a bonus past the finest tier', () => {
    it('is in its name, its dice and its price, and is told to whoever keeps the catalogue', () => {
        const five = withPlus(catalog, sword, 5);
        const seven = withPlus(catalog, sword, 7);
        expect(five.name).toBe('Mythical Longsword');
        expect(seven.name).toBe('Mythical Longsword +7');
        expect(seven.damage).toBe(five.damage!.replace(/\d+$/, last => String(Number(last) + 2)));
        expect(toCopper(seven.price!)).toBeGreaterThan(toCopper(five.price!));
        expect(tierRank(seven.tier)).toBe(5);
        expect(unlisted(catalog, [five, seven, seven])).toEqual([seven]);
    });
});

describe('the boss of a dungeon', () => {
    const boss = (level: number, dungeonBoss: boolean) => {
        const made = buildMonster(createRng('boss'), level, monsterRoster()[0]);
        return { ...made, name: 'Orri, the Hollow King', dungeonBoss };
    };
    const hero = buildMonster(createRng('hero'), 3, monsterRoster()[0]);

    it('leaves something with a bonus of its own level now and then', () => {
        const prizes = many(900, seed => rollBossPrize({ rng: createRng(`p${seed}`), catalog, level: 7 })).filter(one => one !== null);
        expect(prizes.length / 900).toBeGreaterThan(PRIZE_CHANCE - 0.06);
        expect(prizes.length / 900).toBeLessThan(PRIZE_CHANCE + 0.06);
        prizes.forEach(prize => expect(prize!.name).toMatch(/\+7$/));
    });

    it('is the only one who does, and what no catalogue knows is handed on to be kept', () => {
        const spoils = (dungeonBoss: boolean) => many(60, seed => spoilsOf({ seed, key: 'end', fallen: boss(7, dungeonBoss), victor: { ...hero, inventory: { ...hero.inventory, items: [] } }, items: catalog }));
        const won = spoils(true).filter(one => one.made.length > 0);
        expect(won.length).toBeGreaterThan(8);
        won.forEach(one => {
            expect(one.victor.inventory.items.map(held => held.itemId)).toContain(one.made[0].id);
            expect(one.lines.join(' ')).toContain('+7');
        });
        expect(spoils(false).every(one => one.made.length === 0)).toBe(true);
    });
});
