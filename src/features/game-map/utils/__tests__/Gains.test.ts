/**
 * What the party gains, as the lines that rise where it was gained (`utils/Gains.ts`): one line
 * for each kind of thing, coin in one, many kinds cut short, and one way for every action to say it.
 */

import { announceGains, gainLines, gainsOf, GainNews, listenForGains, MOST_LINES } from '../Gains';
import { spoilsOf } from '../Spoils';
import { rollMonsterDrops } from '../Loot';
import { createRng } from '../../../../shared/utils/Rng';
import { Item } from '../../../items/types/Item';
import { makeCharacter } from '../../../../test/characterFactory';

describe('the lines for what was gained', () => {
    it('has one line for each kind of thing, with how many', () => {
        expect(gainLines([{ name: 'Iron ore', count: 3 }, { name: 'Healing draught', count: 1 }])).toEqual([
            { text: '+3 Iron ore', tone: 'item' },
            { text: '+1 Healing draught', tone: 'item' }
        ]);
    });

    it('counts the same thing found several times as one line', () => {
        const lines = gainLines(gainsOf([{ name: 'Rope' }, { name: 'Bread' }, { name: 'Rope' }]));
        expect(lines.map(one => one.text)).toEqual(['+2 Rope', '+1 Bread']);
    });

    it('says all coin in one line, last, in gold, silver and copper', () => {
        expect(gainLines([{ copper: 1200 }]).map(one => one.text)).toEqual(['+12 gold']);
        const lines = gainLines([{ copper: 30 }, { name: 'Rope', count: 1 }, { copper: 112 }]);
        expect(lines).toEqual([
            { text: '+1 Rope', tone: 'item' },
            { text: '+1 gold 4 silver 2 copper', tone: 'coin' }
        ]);
    });

    it('leaves out what is nothing', () => {
        expect(gainLines([{ name: 'Rope', count: 0 }, { copper: 0 }])).toEqual([]);
    });

    it('cuts many kinds short, and says how many more there were', () => {
        const many = Array.from({ length: 8 }, (_, index) => ({ name: `Thing ${index}`, count: 1 }));
        const lines = gainLines([...many, { copper: 5 }]);
        expect(lines).toHaveLength(MOST_LINES);
        expect(lines.slice(0, 3).map(one => one.text)).toEqual(['+1 Thing 0', '+1 Thing 1', '+1 Thing 2']);
        expect(lines[3]).toEqual({ text: '+5 more', tone: 'more' });
        /* The coin is always said. */
        expect(lines[4]).toEqual({ text: '+5 copper', tone: 'coin' });
        expect(gainLines(many).map(one => one.text)).toEqual(['+1 Thing 0', '+1 Thing 1', '+1 Thing 2', '+1 Thing 3', '+4 more']);
    });

    it('keeps as many kinds as there is room for whole', () => {
        const five = Array.from({ length: MOST_LINES }, (_, index) => ({ name: `Thing ${index}`, count: 2 }));
        expect(gainLines(five).every(one => one.tone === 'item')).toBe(true);
    });
});

describe('saying it', () => {
    it('tells whoever listens what was gained and where, and nobody who has stopped', () => {
        const heard: GainNews[] = [];
        const stop = listenForGains(news => heard.push(news));
        announceGains([{ name: 'Coal', count: 2 }], { tile: { x: 4, y: -2 } });
        announceGains([{ copper: 50 }]);
        stop();
        announceGains([{ name: 'Coal', count: 1 }]);

        expect(heard).toHaveLength(2);
        expect(heard[0].lines).toEqual([{ text: '+2 Coal', tone: 'item' }]);
        expect(heard[0].where).toEqual({ tile: { x: 4, y: -2 } });
        expect(heard[1].where).toEqual({});
        expect(heard[1].key).not.toBe(heard[0].key);
    });

    it('says nothing when nothing was gained', () => {
        const heard: GainNews[] = [];
        const stop = listenForGains(news => heard.push(news));
        announceGains([]);
        announceGains([{ copper: 0 }], { cell: { x: 1, y: 1 } });
        stop();
        expect(heard).toEqual([]);
    });
});

describe('what a kill brings', () => {
    const CATALOG: Item[] = [
        { id: 'sabatons', name: 'Sabatons', weight: 4, category: 'Armor' },
        { id: 'rope', name: 'Rope', weight: 5, category: 'General Gear' },
        { id: 'bread', name: 'Bread', weight: 1, category: 'Food' }
    ];

    it('is said over the fallen: the things that went into the pack, and the coin', () => {
        const base = makeCharacter({ name: 'Goblin' });
        const fallen = { ...base, id: 'goblin', race: { ...base.race, category: 'Humanoids' } };
        const victor = { ...makeCharacter({ name: 'Wren' }), id: 'hero' };
        let checked = 0;
        for (let seed = 1; seed < 200 && checked < 5; seed++) {
            const drops = rollMonsterDrops({ rng: createRng(seed).derive('drops:goblin'), catalog: CATALOG, monsterLevel: fallen.level, category: 'Humanoids' });
            if (drops.length === 0) continue;
            checked++;
            const spoils = spoilsOf({ seed, key: 'goblin', fallen, victor, items: CATALOG });
            const said = gainLines(spoils.gains).map(one => one.text).join(' | ');
            drops.forEach(drop => expect(said).toContain(drop.name));
            expect(gainLines(spoils.gains).some(one => one.tone === 'coin')).toBe(spoils.copper > 0);
        }
        expect(checked).toBeGreaterThan(0);
    });
});
