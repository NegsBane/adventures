/**
 * Spells that go out from whoever casts them: a breath, a gust, a shock all around. They reach those who stand
 * against the caster and never the caster's own, and monsters that have one use it.
 */

import { act, renderHook } from '@testing-library/react';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { Character } from '../../character-builder/types/Character';
import { allMonsterRaces } from '../../character-builder/data/Roster';
import { buildMonster } from '../../game-map/utils/Spawning';
import { BUILT_IN_SPELLS } from '../../magic/data/BuiltInSpells';
import { Spell } from '../../magic/types/Spell';
import * as Power from '../../magic/utils/Power';
import { createRng } from '../../../shared/utils/Rng';
import { Order, Report } from '../types';
import { Player, useLiveCast } from '../hooks/useLiveCast';
import { isOutward, isThrown, reachedBy, spellOutward, worthDear } from '../utils/LiveCombat';

const mockOrders: Order[] = [];
let mockListener: ((report: Report) => void) | null = null;
jest.mock('../utils/Stage', () => ({
    stage: {
        tell: (...orders: Order[]) => { mockOrders.push(...orders); },
        listen: (listener: (report: Report) => void) => { mockListener = listener; return () => { mockListener = null; }; }
    }
}));

const person = (name: string): Character => {
    const who = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    who.focus = 99;
    return who;
};
const spell = (name: string): Spell => BUILT_IN_SPELLS.find(one => one.name === name)!;
const cone = (length: number): Spell => ({ ...spell('Winter Gust'), shape: { kind: 'cone', length } });
const place = (id: string, x: number, y: number) => act(() => mockListener!({ say: 'cell', id, x, y, led: false } as Report));
const healthTold = (id: string) => mockOrders.some(one => one.do === 'health' && one.id === id);

describe('which spells go out from the caster', () => {
    it('is every spell that starts at the caster, has an area and is meant for foes', () => {
        const outward = BUILT_IN_SPELLS.filter(isOutward);
        expect(outward.map(one => one.name)).toEqual(expect.arrayContaining(['Winter Gust', 'Repulsion', 'Fire Breath', 'Storm Breath', 'Concussion']));
        outward.forEach(one => {
            expect(one.targets).not.toBe('allies');
            expect(isThrown(one)).toBe(false);
        });
        /* What is for one's own is neither thrown nor sent out. */
        BUILT_IN_SPELLS.filter(one => one.targets === 'allies').forEach(one => expect(isOutward(one) || isThrown(one)).toBe(false));
    });

    it('reaches ahead with a cone, along a lane with a line, and all around with a burst', () => {
        const others = [
            { id: 'near', at: [7, 5] as [number, number] }, { id: 'beside', at: [8, 6] as [number, number] },
            { id: 'wide', at: [6, 8] as [number, number] }, { id: 'behind', at: [3, 5] as [number, number] }, { id: 'far', at: [14, 5] as [number, number] }
        ];
        expect(reachedBy(cone(4), [5, 5], others).sort()).toEqual(['beside', 'near']);
        const line: Spell = { ...spell('Storm Breath'), shape: { kind: 'line', length: 4 } };
        expect(reachedBy(line, [5, 5], others)).toEqual(['near']);
        const burst: Spell = { ...spell('Concussion'), shape: { kind: 'burst', radius: 3 } };
        expect(reachedBy(burst, [5, 5], others).sort()).toEqual(['behind', 'beside', 'near', 'wide']);
        expect(reachedBy(cone(4), [5, 5], [])).toEqual([]);
    });

    it('finds what a monster breathes', () => {
        const breathers = allMonsterRaces().filter(race => spellOutward(buildMonster(createRng(3), 8, race)) !== null);
        expect(breathers.length).toBeGreaterThan(0);
    });
});

describe('casting in the live world', () => {
    const setUp = (players: Player[]) => {
        mockOrders.length = 0;
        const said: string[] = [];
        const hook = renderHook(() => useLiveCast({
            standing: true, players, items: [], chosen: {}, paused: false,
            onChange: () => undefined, onSay: text => { said.push(text); }, onDefeat: () => undefined
        }));
        return { hook, said };
    };

    it('sends a gust at the foes ahead and spares the caster and their friends', () => {
        const caster = person('Wren'), friend = person('Aldis');
        const goblin = allMonsterRaces().find(one => one.id === 'goblin')!;
        const ahead = buildMonster(createRng(1), 1, goblin), behind = buildMonster(createRng(2), 1, goblin);
        const players: Player[] = [
            { id: 'wren', side: 'party', name: 'Wren', character: caster }, { id: 'aldis', side: 'party', name: 'Aldis', character: friend },
            { id: 'ahead', side: 'foes', name: 'Goblin', character: ahead }, { id: 'behind', side: 'foes', name: 'Goblin', character: behind }
        ];
        const { hook } = setUp(players);
        place('wren', 5, 5), place('aldis', 5, 6), place('ahead', 6, 5), place('behind', 5, 9);
        const before = { caster: caster.currentHealth, friend: friend.currentHealth };
        mockOrders.length = 0;
        act(() => { expect(hook.result.current.cast('wren', cone(3))).toBeNull(); });
        expect(healthTold('ahead')).toBe(true);
        expect(healthTold('behind')).toBe(false);
        expect(healthTold('aldis')).toBe(false);
        expect(healthTold('wren')).toBe(false);
        expect(caster.currentHealth).toBe(before.caster);
        expect(friend.currentHealth).toBe(before.friend);
        /* It is seen as a breath ahead, over nobody. */
        const shown = mockOrders.find(one => one.do === 'magic')!;
        expect(shown.form).toBe('breath');
        expect(shown.to).toEqual([]);
        hook.unmount();
    });

    it('shows somebody of ours who lies wounded at the base, and no foe who is dead already', () => {
        const worker = person('Hob'), goblin = buildMonster(createRng(1), 1, allMonsterRaces().find(one => one.id === 'goblin')!);
        worker.currentHealth = 0, goblin.currentHealth = 0;
        const { hook } = setUp([
            { id: 'wren', side: 'party', name: 'Wren', character: person('Wren') },
            { id: 'folk:hob', side: 'others', name: 'Hob', character: worker, talks: true, at: [3, 3] },
            { id: 'dead', side: 'foes', name: 'Goblin', character: goblin, at: [4, 4] }
        ]);
        const spawned = mockOrders.filter(one => one.do === 'spawn');
        expect(spawned.map(one => one.id)).toContain('folk:hob');
        expect(spawned.find(one => one.id === 'folk:hob')!.health).toBe(0);
        expect(spawned.map(one => one.id)).not.toContain('dead');
        hook.unmount();
    });

    it('keeps a spell that goes out at foes, and its focus, while there are none', () => {
        const caster = person('Wren');
        const { hook } = setUp([{ id: 'wren', side: 'party', name: 'Wren', character: caster }]);
        place('wren', 5, 5);
        mockOrders.length = 0;
        act(() => { expect(hook.result.current.cast('wren', cone(3))).toBe('There is nobody here to cast Winter Gust at.'); });
        expect(caster.focus).toBe(99);
        expect(mockOrders.some(one => one.do === 'magic' || one.do === 'note')).toBe(false);
        hook.unmount();
    });

    it('heals on the road with nobody to fight: whoever needs it most, for its focus, and it is seen over them', () => {
        const caster = person('Wren'), friend = person('Aldis');
        friend.currentHealth = Math.max(1, Math.floor(friend.maxHealth / 3));
        const hurt = friend.currentHealth;
        const { hook } = setUp([
            { id: 'wren', side: 'party', name: 'Wren', character: caster }, { id: 'aldis', side: 'party', name: 'Aldis', character: friend }
        ]);
        mockOrders.length = 0;
        const mending = spell('Mending Touch');
        act(() => { expect(hook.result.current.cast('wren', mending)).toBeNull(); });
        expect(friend.currentHealth).toBeGreaterThan(hurt);
        expect(caster.focus).toBe(99 - mending.focus);
        const shown = mockOrders.find(one => one.do === 'magic')!;
        expect(shown.id).toBe('wren');
        expect(shown.to).toEqual(['aldis']);
        hook.unmount();
    });

    it('has a thrown spell fly at its number, and lets the focus go when it leaves the hand', () => {
        const caster = person('Wren');
        caster.knownSpells = ['fireball'];
        const { hook } = setUp([{ id: 'wren', side: 'party', name: 'Wren', character: caster }]);
        mockOrders.length = 0;
        act(() => { expect(hook.result.current.cast('wren', spell('Fireball'))).toBeNull(); });
        expect(mockOrders.map(one => one.do)).toEqual(['stats', 'throw']);
        expect((mockOrders[0].spell as { key: string }).key).toBe('fireball');
        expect(caster.focus).toBe(99);
        hook.unmount();
    });

    it('does the same when the engine says that somebody cast', () => {
        const caster = person('Wren'), friend = person('Aldis');
        const foe = buildMonster(createRng(1), 1, allMonsterRaces().find(one => one.id === 'goblin')!);
        const gust = spell('Winter Gust');
        const players: Player[] = [
            { id: 'wren', side: 'party', name: 'Wren', character: caster }, { id: 'aldis', side: 'party', name: 'Aldis', character: friend },
            { id: 'foe', side: 'foes', name: 'Goblin', character: foe }
        ];
        /* Whatever they know, this is what they cast. */
        jest.spyOn(Power, 'castableSpellsFor').mockReturnValue([gust]);
        const { hook } = setUp(players);
        place('wren', 5, 5), place('aldis', 4, 5), place('foe', 6, 5);
        mockOrders.length = 0;
        act(() => mockListener!({ say: 'cast', by: 'wren', to: '', spell: gust.id } as Report));
        expect(healthTold('foe')).toBe(true);
        expect(healthTold('aldis')).toBe(false);
        expect(mockOrders.some(one => one.do === 'magic' && one.form === 'breath')).toBe(true);
        hook.unmount();
        jest.restoreAllMocks();
    });

    it('lets a monster breathe at the party when it stands in the way, with a warning first, and not again at once', () => {
        jest.useFakeTimers();
        jest.spyOn(Math, 'random').mockReturnValue(0.9);
        const race = allMonsterRaces().find(one => spellOutward(buildMonster(createRng(3), 8, one)) !== null)!;
        const beast = buildMonster(createRng(3), 8, race);
        const breath = spellOutward(beast)!;
        const hero = person('Wren');
        hero.maxHealth = 500, hero.currentHealth = 500;
        const players: Player[] = [{ id: 'wren', side: 'party', name: 'Wren', character: hero }, { id: 'beast', side: 'foes', name: race.name, character: beast }];
        const { hook, said } = setUp(players);
        place('wren', 5, 5), place('beast', 6, 5);
        mockOrders.length = 0;
        act(() => { jest.advanceTimersByTime(3000); });
        const shown = mockOrders.filter(one => one.do === 'magic' && one.id === 'beast');
        expect(shown).toHaveLength(1);
        expect(said.some(line => line.includes(breath.name))).toBe(true);
        expect(healthTold('wren')).toBe(false); // not yet: there is a moment to get away
        act(() => { jest.advanceTimersByTime(800); });
        expect(healthTold('wren')).toBe(true);
        /* Two more rounds: it rests. Then again. */
        act(() => { jest.advanceTimersByTime(6000); });
        expect(mockOrders.filter(one => one.do === 'magic' && one.id === 'beast')).toHaveLength(1);
        act(() => { jest.advanceTimersByTime(3200); });
        expect(mockOrders.filter(one => one.do === 'magic' && one.id === 'beast')).toHaveLength(2);
        /* Out of its reach nothing comes. */
        place('wren', 40, 40);
        act(() => { jest.advanceTimersByTime(12000); });
        expect(mockOrders.filter(one => one.do === 'magic' && one.id === 'beast')).toHaveLength(2);
        hook.unmount();
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    /* A playtest threw a fireball at the floor: five focus gone, and not a word. */
    it('tells of a thrown spell once, however many it strikes, and says so when it strikes nobody', () => {
        jest.useFakeTimers();
        const caster = person('Wren');
        caster.knownSpells = ['fireball'];
        const goblin = allMonsterRaces().find(one => one.id === 'goblin')!;
        const { hook, said } = setUp([
            { id: 'wren', side: 'party', name: 'Wren', character: caster },
            ...['a', 'b'].map((id, i): Player => ({ id, side: 'foes', name: 'Goblin', character: buildMonster(createRng(i + 1), 9, goblin) }))
        ]);
        const report = (one: object) => act(() => mockListener!(one as Report));
        const casts = () => said.filter(line => /Wren casts Fireball/.test(line));
        report({ say: 'cast', by: 'wren', to: 'a', spell: 'fireball' });
        ['a', 'b'].forEach(to => report({ say: 'strike', by: 'wren', to, heavy: false, behind: false, worth: 1, shot: true, spell: 'fireball' }));
        act(() => { jest.advanceTimersByTime(2900); });
        expect(casts()).toEqual(['Wren casts Fireball.']);

        caster.focus = 99;
        report({ say: 'cast', by: 'wren', to: 'a', spell: 'fireball' });
        act(() => { jest.advanceTimersByTime(2900); });
        expect(casts()).toEqual(['Wren casts Fireball.', 'Wren casts Fireball, and it hits nobody.']);
        hook.unmount();
        jest.useRealTimers();
    });
});

describe('whether a companion spends focus', () => {
    it('is worth it for two who stand together, or for one who is strong', () => {
        const rat = (x: number, y: number, health = 6) => ({ at: [x, y] as [number, number], health });
        expect(worthDear([0, 0], [rat(3, 0)])).toBe(false);
        expect(worthDear([0, 0], [rat(3, 0), rat(4, 1)])).toBe(true);
        expect(worthDear([0, 0], [rat(3, 0), rat(8, 0)])).toBe(false);
        expect(worthDear([0, 0], [rat(3, 0, 60)])).toBe(true);
        expect(worthDear([0, 0], [{ ...rat(3, 0), boss: true }])).toBe(true);
    });

    it('is not, once they are down or far away', () => {
        expect(worthDear([0, 0], [{ at: [3, 0], health: 0 }, { at: [3, 1], health: 0 }])).toBe(false);
        expect(worthDear([0, 0], [{ at: [30, 0], health: 90 }])).toBe(false);
        expect(worthDear([0, 0], [])).toBe(false);
    });
});
