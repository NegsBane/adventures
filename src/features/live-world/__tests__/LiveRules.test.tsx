/**
 * The rules of a live fight that the player feels: foes pay for their spells, what is left of a fight
 * puts nobody down, whoever is helped up stays up, and a base's defenders hold their posts.
 */

import { act, renderHook } from '@testing-library/react';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { Character } from '../../character-builder/types/Character';
import { allMonsterRaces } from '../../character-builder/data/Roster';
import { buildMonster } from '../../game-map/utils/Spawning';
import { mendWith } from '../../game-map/utils/Attempts';
import { BUILT_IN_SPELLS } from '../../magic/data/BuiltInSpells';
import { Spell } from '../../magic/types/Spell';
import { focusOf, maxFocusOf } from '../../magic/utils/Casting';
import { createRng } from '../../../shared/utils/Rng';
import { Order, Report } from '../types';
import { Player, useLiveCast } from '../hooks/useLiveCast';
import { castingRest, spellBlow, spellToThrow } from '../utils/LiveCombat';

const mockOrders: Order[] = [];
let mockListener: ((report: Report) => void) | null = null;
jest.mock('../utils/Stage', () => ({
    stage: {
        tell: (...orders: Order[]) => { mockOrders.push(...orders); },
        listen: (listener: (report: Report) => void) => { mockListener = listener; return () => { mockListener = null; }; }
    }
}));

const person = (name = 'Wren'): Character => {
    const who = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    who.maxHealth = 18, who.currentHealth = 18;
    return who;
};
const dear = (): Spell => BUILT_IN_SPELLS.find(one => one.name === 'Searing Word')!;
/** The one of the playtest: a jackalope that had learned a paladin's prayers. */
const jackalope = (): Character => {
    const foe = buildMonster(createRng(1), 1, allMonsterRaces().find(one => one.id === 'jackalope')!);
    foe.knownSpells = [dear().id];
    return foe;
};
const say = (report: Record<string, unknown>) => act(() => mockListener!(report as unknown as Report));
const told = (what: string, id: string) => mockOrders.filter(one => one.do === what && one.id === id);
const poisoned = [{ id: 'poisoned', name: 'Poisoned', rounds: 6 }];

const setUp = (players: Player[], onDown?: (down: Set<string>) => void) => {
    mockOrders.length = 0;
    const said: string[] = [];
    const hook = renderHook(() => useLiveCast({
        standing: true, players, items: [], chosen: {}, paused: false,
        onChange: () => undefined, onSay: text => { said.push(text); }, onDefeat: () => undefined, onDown
    }));
    return { hook, said };
};

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

describe('a foe that casts', () => {
    it('pays for it, and has no other dear spell ready until its rest is over', () => {
        const foe = jackalope();
        const spell = dear();
        foe.focus = 99;
        const { hook } = setUp([{ id: 'wren', side: 'party', name: 'Wren', character: person() }, { id: 'foe', side: 'foes', name: 'Jackalope', character: foe }]);
        expect((told('spawn', 'foe')[0].spell as { key: string }).key).toBe(spell.id);
        say({ say: 'cast', by: 'foe', to: 'wren', spell: spell.id });
        expect(foe.focus).toBe(99 - spell.focus);
        /* At once, not with the next change in the game: the stage would let it throw again. */
        expect((told('stats', 'foe')[0].spell as { key: string }).key).not.toBe(spell.id);
        mockOrders.length = 0;
        act(() => { jest.advanceTimersByTime(castingRest(foe, spell) - 1500); });
        expect(told('stats', 'foe')).toEqual([]);
        act(() => { jest.advanceTimersByTime(4500); });
        expect((told('stats', 'foe')[0].spell as { key: string }).key).toBe(spell.id);
        hook.unmount();
    });

    it('gets its focus back as the party does, a point a round, and never more than it had', () => {
        const foe = jackalope();
        foe.focus = 0;
        const { hook } = setUp([{ id: 'wren', side: 'party', name: 'Wren', character: person() }, { id: 'foe', side: 'foes', name: 'Jackalope', character: foe }]);
        act(() => { jest.advanceTimersByTime(6000); });
        expect(foe.focus).toBe(2);
        act(() => { jest.advanceTimersByTime(120000); });
        expect(focusOf(foe)).toBe(maxFocusOf(foe));
        hook.unmount();
    });

    it('waits long when it is weak and briefly when it is a terror, and keeps what costs nothing', () => {
        const spell = dear();
        const lich = buildMonster(createRng(1), 9, allMonsterRaces().find(one => one.id === 'lich')!);
        expect(castingRest(jackalope(), spell)).toBeGreaterThanOrEqual(10000);
        expect(castingRest(lich, spell)).toBeLessThan(castingRest(jackalope(), spell) / 2);
        const free = BUILT_IN_SPELLS.find(one => one.focus === 0 && one.payloads.some(two => two.kind === 'damage') && one.targets !== 'allies')!;
        expect(castingRest(jackalope(), free)).toBe(0);
        const two = { ...jackalope(), focus: 99, knownSpells: [spell.id, free.id] };
        expect(spellToThrow(two)?.id).toBe(spell.id);
        expect(spellToThrow(two, true)?.id).toBe(free.id);
    });

    it('takes at most half of somebody with one bolt, and the log says what it took', () => {
        const spell = dear();
        for (let i = 0; i < 200; i++) {
            const hero = person();
            const result = spellBlow(jackalope(), spell, hero, false, [], false, true);
            const lost = 18 - hero.currentHealth;
            expect(lost).toBeLessThanOrEqual(9);
            if (lost > 0) expect(result.entries.join(' ')).toContain(`for ${lost}`);
        }
    });
});

describe('what is left of a fight', () => {
    const poisonedHero = (): Character => ({ ...person(), currentHealth: 4, conditions: [...poisoned] });

    it('leaves them at 1 health once nobody is after the party', () => {
        const hero = poisonedHero();
        const { hook, said } = setUp([{ id: 'wren', side: 'party', name: 'Wren', character: hero }]);
        say({ say: 'pose', x: 1, y: 1, yaw: 0, wind: 100, fight: false, rides: false, wet: 0 });
        act(() => { jest.advanceTimersByTime(30000); });
        expect(hero.currentHealth).toBe(1);
        expect(said.some(line => line.includes('is down'))).toBe(false);
        hook.unmount();
    });

    it('can still put them down while the fight is on', () => {
        const hero = poisonedHero();
        hero.currentHealth = 1;
        const { hook, said } = setUp([{ id: 'wren', side: 'party', name: 'Wren', character: hero }]);
        say({ say: 'pose', x: 1, y: 1, yaw: 0, wind: 100, fight: true, rides: false, wet: 0 });
        act(() => { jest.advanceTimersByTime(3000); });
        expect(hero.currentHealth).toBe(0);
        expect(said.filter(line => line.includes('is down'))).toHaveLength(1);
        hook.unmount();
    });
});

describe('getting up again', () => {
    const lying = (): Character => ({ ...person(), currentHealth: 0, conditions: [...poisoned, { id: 'burning', name: 'Burning', rounds: 2 }, { id: 'bleeding', name: 'Bleeding', rounds: 5 }] });

    it('leaves behind what put them there, by a hand, a skill or a spell', () => {
        const hero = lying();
        const { hook } = setUp([{ id: 'wren', side: 'party', name: 'Wren', character: hero }]);
        act(() => hook.result.current.helpUp('wren'));
        const up = hero.currentHealth;
        expect(up).toBeGreaterThan(0);
        expect(hero.conditions).toBeUndefined();
        say({ say: 'pose', x: 1, y: 1, yaw: 0, wind: 100, fight: true, rides: false, wet: 0 });
        act(() => { jest.advanceTimersByTime(15000); });
        expect(hero.currentHealth).toBe(up);
        hook.unmount();

        const tended = lying();
        mendWith(tended, { dice: '1d8', eases: ['poisoned', 'bleeding'] });
        expect(tended.conditions).toBeUndefined();

        const healed = lying();
        const healer = person('Aldis');
        healer.focus = 99;
        spellBlow(healer, BUILT_IN_SPELLS.find(one => one.id === 'mending_touch')!, healed, true, []);
        expect(healed.currentHealth).toBeGreaterThan(0);
        expect(healed.conditions).toBeUndefined();
    });

    it('is told to the game however it came about, and so is the next fall', () => {
        const hero = person();
        const downs: string[][] = [];
        const { hook, said } = setUp([{ id: 'wren', side: 'party', name: 'Wren', character: hero }], down => { downs.push([...down]); });
        hero.currentHealth = 0; // a trap of the map's, not a blow of the stage's
        hook.rerender();
        hero.currentHealth = 5; // a draught
        hook.rerender();
        hero.currentHealth = 0;
        hook.rerender();
        expect(downs).toEqual([['wren'], [], ['wren']]);
        expect(said.filter(line => line === 'Wren is down.')).toHaveLength(2);
        hook.unmount();
    });
});

describe('who stands where', () => {
    it('brings a defender on at their post, beside the party and not in it, and lets raiders hunt', () => {
        const { hook } = setUp([
            { id: 'wren', side: 'party', name: 'Wren', character: person() },
            { id: 'defender_a', side: 'party', posted: true, name: 'Aldis', character: person('Aldis'), at: [9, 9] },
            { id: 'raider', side: 'foes', name: 'Goblin', character: jackalope(), at: [30, 2], hunts: true },
            { id: 'idler', side: 'foes', name: 'Goblin', character: jackalope(), at: [30, 2], hunts: false }
        ]);
        const party = mockOrders.find(one => one.do === 'party')!;
        expect((party.members as Array<{ id: string }>).map(one => one.id)).toEqual(['wren']);
        expect(told('spawn', 'defender_a')[0]).toMatchObject({ side: 2, defends: true, at: [9, 9] });
        expect(told('spawn', 'raider')[0]).toMatchObject({ side: 1, hunts: true });
        expect(told('spawn', 'idler')[0]).toMatchObject({ side: 1, hunts: false });
        hook.unmount();
    });

    it('does not heal a guard at the far end of the base from here', () => {
        const healer = person(), near = person('Near'), far = person('Far');
        healer.focus = 99, near.currentHealth = 9, far.currentHealth = 2;
        const { hook } = setUp([
            { id: 'wren', side: 'party', name: 'Wren', character: healer },
            { id: 'defender_n', side: 'party', posted: true, name: 'Near', character: near, at: [6, 5] },
            { id: 'defender_f', side: 'party', posted: true, name: 'Far', character: far, at: [40, 5] }
        ]);
        say({ say: 'cell', id: 'wren', x: 5, y: 5, led: true });
        say({ say: 'cell', id: 'defender_n', x: 6, y: 5, led: false });
        say({ say: 'cell', id: 'defender_f', x: 40, y: 5, led: false });
        act(() => { hook.result.current.cast('wren', BUILT_IN_SPELLS.find(one => one.id === 'mending_touch')!); });
        expect(near.currentHealth).toBeGreaterThan(9);
        expect(far.currentHealth).toBe(2);
        hook.unmount();
    });
});
