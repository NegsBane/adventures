/**
 * Recruits and the tavern: who comes to join and their answer, fixed by the seed and the day;
 * what draws them, and what does not change their answer; who they are, leaning toward the base;
 * the tavern, its Innkeeper and its evenings; and brewing at the kegs.
 */

import {
    recruitFor, recruitsCome, recruitDraw, leaningOf, tavernOf, tavernComfort, hasInnkeeper, RECRUIT_LIFT, INNKEEPER_DRAW
} from '../utils/Recruits';
import { arrivalsOver, chanceOf, CHANCE } from '../utils/Visitors';
import {
    eveningFor, markDrawn, festivalDue, withCheer, TAVERN_COOLDOWN, CONTEST_ALE, FESTIVAL_DAYS, Evening
} from '../utils/Tavern';
import { moraleOf, MORALE_START } from '../utils/Morale';
import { purposeRefusal, assignPurpose, detectBuildings } from '../utils/Buildings';
import { produce } from '../utils/Production';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { storeItems } from '../utils/Goods';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { PRODUCERS, BREWING } from '../data/Producers';
import { ROLES } from '../data/Roles';
import { Base, BaseStation, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Season, DAYS_PER_SEASON, SEASON_ORDER } from '../../world/types/Weather';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const KEEP_AT = 110;
const founded = (prestige = KEEP_AT, biome = Biome.Grassland): Base =>
    ({ ...createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome, worldSeed: 12345, day: 0, bases: [] }), prestige });
const built = (recipe: string, variant?: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    const choice = variant ? materialChoice(def, variant)! : def.materials[0];
    return { state: 'built', built: choice.cell, recipe, variant: choice.id };
};
const put = (base: Base, ...tiles: Array<[string, Position, string?]>): Base =>
    tiles.reduce((out, [recipe, at, variant]) => setTile(out, 0, at, built(recipe, variant)), base);
const house = (base: Base, from: Position, to: Position): Base => {
    let out = base;
    const gap = { x: Math.floor((from.x + to.x) / 2), y: to.y };
    for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) {
        if (x !== from.x && x !== to.x && y !== from.y && y !== to.y) continue;
        out = setTile(out, 0, { x, y }, x === gap.x && y === gap.y ? built('door') : built('wall', 'timber'));
    }
    return out;
};
const person = (id: string, more: Partial<Character> = {}): Character => ({ ...makeCharacter({ id, name: id[0].toUpperCase() + id.slice(1) }), currentHealth: 20, maxHealth: 20, ...more });

/** A tavern at 1,1 to 6,6: a bar counter, a table, a hearth and kegs, lit, given its purpose. */
const withTavern = (base: Base, fine = false): Base => {
    let out = put(house(base, { x: 1, y: 1 }, { x: 6, y: 6 }),
        ['bar_counter', { x: 2, y: 2 }], ['table', { x: 3, y: 3 }], ['hearth', { x: 5, y: 2 }], ['keg', { x: 2, y: 4 }], ['wall_torch', { x: 4, y: 2 }]);
    if (fine) out = put(out, ['rug', { x: 4, y: 4 }], ['tapestry', { x: 5, y: 4 }], ['candelabrum', { x: 3, y: 5 }], ['floor', { x: 4, y: 3 }, 'mosaic']);
    const room = detectBuildings(out).find(one => one.interior.some(at => at.x === 3 && at.y === 3))!;
    expect(purposeRefusal(out, 0, room, 'tavern')).toBeNull();
    return assignPurpose(out, room.id, 'tavern');
};
const innkeeper = (base: Base): Base =>
    ({ ...base, stationed: [...(base.stationed ?? []), { characterId: 'inna', since: 0, at: { x: 4, y: 4 }, role: 'innkeeper' } as BaseStation] });

describe('Recruits', () => {
    it('come to a Keep and nowhere less, oftener with an Innkeeper and a comfortable tavern', () => {
        expect(recruitsCome(founded(50))).toBe(false);
        expect(recruitsCome(founded())).toBe(true);
        const plain = founded();
        expect(chanceOf(plain, 'recruit')).toBe(CHANCE.recruit);
        const tavern = withTavern(plain, true);
        expect(tavernOf(tavern)).not.toBeNull();
        expect(chanceOf(tavern, 'recruit')).toBeGreaterThan(CHANCE.recruit);
        const kept = innkeeper(tavern);
        expect(hasInnkeeper(kept)).toBe(true);
        expect(recruitDraw(kept)).toBeCloseTo(recruitDraw(tavern) * INNKEEPER_DRAW);
    });

    it('are fixed by the seed and the day: the same people with the same answer, and what draws them never changes an answer', () => {
        const plain = founded();
        const drawn = innkeeper(withTavern(plain, true));
        const once = arrivalsOver({ base: plain, from: 0, to: 1500 }).base.visitors!.filter(one => one.kind === 'recruit');
        const again = arrivalsOver({ base: plain, from: 0, to: 1500 }).base.visitors!.filter(one => one.kind === 'recruit');
        expect(once).toEqual(again);
        const more = arrivalsOver({ base: drawn, from: 0, to: 1500 }).base.visitors!.filter(one => one.kind === 'recruit');
        /* Whoever comes on the same day to both gives the same answer at both. */
        once.forEach(one => {
            const twin = more.find(other => other.id === one.id);
            if (twin) expect(twin.joins).toBe(one.joins);
        });
        expect(once.every(one => typeof one.joins === 'boolean')).toBe(true);
        /* The same person, made twice: everything but when the record was written. */
        const made = () => { const { createdAt: _c, updatedAt: _u, ...rest } = recruitFor(plain, 'visitor_9_recruit'); return rest; };
        expect(made()).toEqual(made());
    });

    it('lean toward the base: the people of its land, and the trade and skill of its specialization', () => {
        const mining: Base = { ...founded(KEEP_AT, Biome.Mountains), specializations: ['mining'] };
        expect(leaningOf(mining)).toMatchObject({ people: ['dwarf'], skill: 'mining' });
        const recruits = Array.from({ length: 60 }, (_, i) => recruitFor(mining, `visitor_${i}_recruit`));
        const dwarves = recruits.filter(one => one.race.id === 'dwarf').length;
        expect(dwarves).toBeGreaterThan(recruits.length / 8 * 1.5);
        recruits.forEach(one => {
            expect(['artisan', 'blacksmith']).toContain(one.profession?.id ?? (one as unknown as { professionId: string }).professionId);
            expect(one.skills.mining.level).toBeGreaterThanOrEqual(RECRUIT_LIFT);
        });
        /* With no specialization, the land's skill. */
        expect(leaningOf(founded(KEEP_AT, Biome.Forest)).skill).toBe('woodcutting');
    });
});

describe('The tavern', () => {
    const party = [person('wren', { attributes: { ...makeCharacter({ id: 'x' }).attributes, strength: 18, constitution: 18 } })];
    const evening = (base: Base, day: number): Evening | null => eveningFor({ base, day, party, items: ALL_ITEMS, worldSeed: 12345, discovered: [] });
    /* A day in spring, out of the festivals. */
    const SPRING = SEASON_ORDER.indexOf(Season.Spring) * DAYS_PER_SEASON + FESTIVAL_DAYS + 5;

    it('is a building with a bar counter, a table, a hearth and kegs, kept by an Innkeeper', () => {
        const room = detectBuildings(house(founded(), { x: 1, y: 1 }, { x: 6, y: 6 }))[0];
        expect(purposeRefusal(house(founded(), { x: 1, y: 1 }, { x: 6, y: 6 }), 0, room, 'tavern')).toMatch(/bar counter/);
        expect(ROLES.innkeeper.building).toBe('tavern');
        expect(tavernComfort(withTavern(founded(), true))).toBeGreaterThan(tavernComfort(withTavern(founded())));
    });

    it('has evenings drawn from the seed and the day, at most one a day, with a cooldown, and none without a tavern', () => {
        expect(evening(founded(), SPRING)).toBeNull();
        const base = innkeeper(withTavern(founded(), true));
        let day = SPRING;
        let found: Evening | null = null;
        for (; day < SPRING + 60 && !found; day++) found = evening(base, day);
        expect(found).not.toBeNull();
        const at = day - 1;
        expect(evening(base, at)).toEqual(found);
        /* Drawn: not again that day; held: not again till the cooldown is out. */
        expect(evening(found!.base, at)).toBeNull();
        expect(evening(markDrawn(base, at), at)).toBeNull();
        for (let d = at + 1; d < at + TAVERN_COOLDOWN; d++) expect(evening(found!.base, d)).toBeNull();
    });

    it('makes good evenings likelier with comfort and an Innkeeper, and brawls likelier at low spirits', () => {
        const count = (base: Base) => {
            const kinds: Record<string, number> = {};
            for (let day = SPRING; day < SPRING + 400; day++) {
                const one = evening(base, day);
                if (one) kinds[one.event] = (kinds[one.event] ?? 0) + 1;
            }
            return kinds;
        };
        const plain = count(withTavern(founded(15)));
        const fine = count(innkeeper(withTavern(founded(15), true)));
        const total = (k: Record<string, number>) => Object.values(k).reduce((a, b) => a + b, 0);
        expect(total(fine)).toBeGreaterThan(total(plain));
        expect((fine.brawl ?? 0) / total(fine)).toBeLessThan((plain.brawl ?? 0) / total(plain) + 0.01);
        const sullen = { ...withTavern(founded(15)), stationed: [{ characterId: 's', since: 0, at: { x: 3, y: 3 }, role: null, morale: 1 } as BaseStation] };
        expect((count(sullen).brawl ?? 0) / total(count(sullen))).toBeGreaterThan((plain.brawl ?? 0) / total(plain));
    });

    it('skips an evening that cannot be supplied, losing nothing: no Ale, no drinking contest; no food, no feast', () => {
        const base = innkeeper(withTavern(founded(15), true));
        for (let day = SPRING; day < SPRING + 600; day++) {
            const one = evening(base, day);
            expect(one?.event).not.toBe('drinking_contest');
            expect(one?.event).not.toBe('feast');
        }
        /* With Ale in the store, a contest drinks it. */
        const ale = ALL_ITEMS.find(item => item.name === 'Ale')!;
        const stocked = storeItems(base, ale.id, 10);
        let contest: Evening | null = null;
        for (let day = SPRING; day < SPRING + 900 && !contest; day++) {
            const one = evening(stocked, day);
            if (one?.event === 'drinking_contest') contest = one;
        }
        expect(contest).not.toBeNull();
        expect(contest!.base.goods?.items[ale.id]).toBe(10 - CONTEST_ALE);
    });

    it('holds a feast for a homecoming after a raid won, from the store, with cheer for the stationed and the party rested', () => {
        const bread = ALL_ITEMS.find(item => item.name === 'Hardtack') ?? ALL_ITEMS.find(item => item.category === 'Food')!;
        const base = { ...storeItems(innkeeper(withTavern(founded(15), true)), bread.id, 20), raidsWon: 1 };
        let feast: Evening | null = null;
        for (let day = SPRING; day < SPRING + 400 && !feast; day++) {
            const one = evening(base, day);
            if (one?.event === 'feast') feast = one;
        }
        expect(feast).not.toBeNull();
        expect(feast!.base.goods!.items[bread.id]).toBeLessThan(20);
        expect(feast!.party.rested?.bonuses.constitution).toBe(1);
        expect(feast!.base.cheer?.points).toBeGreaterThan(0);
        expect(feast!.base.stationed![0].morale).toBeGreaterThan(MORALE_START);
    });

    it('keeps the harvest and midwinter festivals once a year, every year, with a trader', () => {
        const base = withTavern(founded(15));
        const autumn = SEASON_ORDER.indexOf(Season.Autumn) * DAYS_PER_SEASON + 1;
        expect(festivalDue(base, autumn)?.name).toBe('harvest festival');
        const held = evening(base, autumn)!;
        expect(held.event).toBe('festival');
        expect(held.base.visitors?.some(one => one.kind === 'trader')).toBe(true);
        expect(festivalDue(held.base, autumn + TAVERN_COOLDOWN + 1)).toBeNull();
        const nextYear = autumn + DAYS_PER_SEASON * SEASON_ORDER.length;
        expect(festivalDue(held.base, nextYear)?.name).toBe('harvest festival');
        expect(festivalDue(base, SPRING)).toBeNull();
    });

    it('gives the stationed good cheer that lasts its days in their morale', () => {
        const base = withCheer({ ...founded(), stationed: [{ characterId: 'a', since: 0, at: { x: 3, y: 3 }, role: null } as BaseStation] }, 2, 3, 'a feast', 10);
        const station = base.stationed![0];
        const during = moraleOf({ base, station, who: undefined, people: new Map(), items: ALL_ITEMS, season: Season.Spring, day: 12 });
        const after = moraleOf({ base, station, who: undefined, people: new Map(), items: ALL_ITEMS, season: Season.Spring, day: 14 });
        expect(during.morale - after.morale).toBe(2);
        expect(during.notes.some(note => note.startsWith('a feast'))).toBe(true);
    });
});

describe('Brewing', () => {
    it('turns crops into Ale at the kegs, worked by Farmhands', () => {
        expect(PRODUCERS.keg.role).toBe('farmhand');
        expect(ROLES.farmhand.producers).toContain('keg');
        BREWING.forEach(brew => {
            expect(ALL_ITEMS.some(item => item.name === brew.name)).toBe(true);
            brew.consumes.forEach(one => expect(ALL_ITEMS.some(item => item.name === one.item)).toBe(true));
        });
        const name = (n: string) => ALL_ITEMS.find(item => item.name === n)!.id;
        let base = put(founded(15), ['keg', { x: 3, y: 3 }]);
        base = storeItems(storeItems(base, name('Pearl Barley'), 10), name('Fresh Water'), 10);
        base = { ...base, stationed: [{ characterId: 'fen', since: 0, at: { x: 3, y: 4 }, role: 'farmhand' } as BaseStation] };
        const people = new Map([['fen', person('fen')]]);
        const made = produce({ base, from: 0, to: 4, people, items: ALL_ITEMS });
        expect(made.made.get('Ale') ?? 0).toBeGreaterThan(0);
        expect(made.base.goods!.items[name('Pearl Barley')] ?? 0).toBeLessThan(10);
    });
});
