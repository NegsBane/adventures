/**
 * Only the one who is led is on the stage while nothing threatens the party (`native/Source/Company.cpp`).
 * The others are still of the party: a friend's spell reaches them, and nothing that needs them to stand
 * somewhere does.
 */

import { act, renderHook } from '@testing-library/react';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { Character } from '../../character-builder/types/Character';
import { allMonsterRaces } from '../../character-builder/data/Roster';
import { buildMonster } from '../../game-map/utils/Spawning';
import { BUILT_IN_SPELLS } from '../../magic/data/BuiltInSpells';
import { createRng } from '../../../shared/utils/Rng';
import { Order, Report } from '../types';
import { Player, useLiveCast } from '../hooks/useLiveCast';
import { spellOutward } from '../utils/LiveCombat';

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
    who.maxHealth = 500;
    who.currentHealth = 500;
    return who;
};
const hear = (report: Report) => act(() => mockListener!(report));
const place = (id: string, x: number, y: number) => hear({ say: 'cell', id, x, y, led: false });
const healthTold = (id: string) => mockOrders.some(one => one.do === 'health' && one.id === id);

const setUp = (players: Player[]) => {
    mockOrders.length = 0;
    return renderHook(() => useLiveCast({
        standing: true, players, items: [], chosen: {}, paused: false,
        onChange: () => undefined, onSay: () => undefined, onDefeat: () => undefined
    }));
};

describe('somebody of the party who is not on the stage', () => {
    it('is told to the stage with the others: the stage decides who is seen', () => {
        const hook = setUp([
            { id: 'wren', side: 'party', name: 'Wren', character: person('Wren') },
            { id: 'aldis', side: 'party', name: 'Aldis', character: person('Aldis') }
        ]);
        const party = mockOrders.find(one => one.do === 'party')!;
        expect((party.members as Array<{ id: string }>).map(one => one.id)).toEqual(['wren', 'aldis']);
        hook.unmount();
    });

    it('is not reached by what a monster breathes, and is reached again when they have come back', () => {
        jest.useFakeTimers();
        jest.spyOn(Math, 'random').mockReturnValue(0.9);
        const race = allMonsterRaces().find(one => spellOutward(buildMonster(createRng(3), 8, one)) !== null)!;
        const beast = buildMonster(createRng(3), 8, race);
        const players: Player[] = [
            { id: 'wren', side: 'party', name: 'Wren', character: person('Wren') },
            { id: 'aldis', side: 'party', name: 'Aldis', character: person('Aldis') },
            { id: 'beast', side: 'foes', name: race.name, character: beast }
        ];
        const hook = setUp(players);
        place('wren', 5, 5), place('aldis', 5, 5), place('beast', 6, 5);
        hear({ say: 'away', id: 'aldis', on: true });
        expect(hook.result.current.where.current.has('aldis')).toBe(false);
        mockOrders.length = 0;
        act(() => { jest.advanceTimersByTime(3800); });
        expect(healthTold('wren')).toBe(true);
        expect(healthTold('aldis')).toBe(false);
        /* A fight: they come, the stage says where they stand, and the next breath is for them too. */
        hear({ say: 'away', id: 'aldis', on: false });
        place('aldis', 5, 5);
        mockOrders.length = 0;
        act(() => { jest.advanceTimersByTime(12000); });
        expect(healthTold('aldis')).toBe(true);
        hook.unmount();
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('is healed by a friend all the same, and the stage hears whom it was for', () => {
        const caster = person('Wren'), friend = person('Aldis');
        friend.currentHealth = 100;
        const hook = setUp([
            { id: 'wren', side: 'party', name: 'Wren', character: caster }, { id: 'aldis', side: 'party', name: 'Aldis', character: friend }
        ]);
        place('wren', 5, 5);
        hear({ say: 'away', id: 'aldis', on: true });
        mockOrders.length = 0;
        const mending = BUILT_IN_SPELLS.find(one => one.name === 'Mending Touch')!;
        act(() => { expect(hook.result.current.cast('wren', mending)).toBeNull(); });
        expect(friend.currentHealth).toBeGreaterThan(100);
        /* The health goes to the stage, which keeps it for when they come; the spell is seen over the caster there. */
        expect(healthTold('aldis')).toBe(true);
        expect(mockOrders.find(one => one.do === 'magic')!.to).toEqual(['aldis']);
        hook.unmount();
    });
});
