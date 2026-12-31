/**
 * What the play session does otherwise in the live world: a stair is asked for and not fallen into, a
 * skill finds what it is meant for and says so when there is nothing, and raiders bring no packs.
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession } from '../../types/GameSession';
import { STARTER_ROOMS, buildStarterSession } from '../../data/StarterMaps';
import { buildMonster } from '../../utils/Spawning';
import { allMonsterRaces } from '../../../character-builder/data/Roster';
import { Character } from '../../../character-builder/types/Character';
import { MapEntity } from '../../../world/types/World';
import { spotsOf } from '../../../live-world/utils/Places';
import { Siege } from '../../../bases/utils/RaiderObjectives';
import { Room } from '../../../room-editor/types/Room';
import { createRng } from '../../../../shared/utils/Rng';
import { makeCharacter } from '../../../../test/characterFactory';

const templates = new Map<string, Room>(STARTER_ROOMS.map(room => [room.id, room]));
const STAIR = { x: 6, y: 5 };
const start = (memberIds = ['wren']): GameSession => buildStarterSession({ partyId: 'p', seed: 5, memberIds, worldId: 'w', worldPosition: { x: 0, y: 0 } });

const mount = (session: GameSession, people: Character[], more: { live?: boolean; siege?: Siege; rooms?: Map<string, Room> } = {}) => {
    let current = session;
    const known = new Map(people.map(one => [one.id, one]));
    const view = renderHook(() => usePlaySession({
        session: current, templates: more.rooms ?? templates, charactersById: known, items: [], live: more.live ?? true, siege: more.siege,
        onSessionChange: next => { current = next; }, onCharacterChange: who => { known.set(who.id, who); }
    }));
    const now = () => { view.rerender(); return current; };
    const said = () => view.result.current.log.map(line => line.text);
    const here = () => { const all = now(); return all.mapInstances.find(map => map.id === all.currentMapInstanceId)!; };
    return { view, now, here, said };
};
const wren = (): Character => ({ ...makeCharacter({ id: 'wren', name: 'Wren' }), currentHealth: 20, maxHealth: 20 });

describe('a stair', () => {
    it('is walked across, and taken when it is asked for', () => {
        const { view, here } = mount(start(), [wren()]);
        act(() => view.result.current.moveTo(STAIR));
        expect(here().name).toBe('Town Square');
        expect(here().entities[0].position).toEqual(STAIR);
        act(() => view.result.current.moveTo({ x: 6, y: 4 }));
        /* From beside it, as a gate is. */
        here();
        act(() => view.result.current.takeWay(STAIR));
        expect(here().name).toBe('Undercroft');
        expect(here().entities.find(one => one.characterId === 'wren')?.position).toEqual({ x: 6, y: 1 });
    });

    it('has a name over it on both floors, and takes whoever steps on it on the flat map', () => {
        const session = start();
        const [town, cellar] = session.mapInstances;
        expect(spotsOf(town, templates, true)).toContainEqual({ id: 'way:6,5', at: STAIR, label: 'Go down the stairs', reach: 3 });
        expect(spotsOf(cellar, templates, false)).toContainEqual({ id: 'way:6,1', at: { x: 6, y: 1 }, label: 'Go up the stairs', reach: 3 });
        const flat = mount(session, [wren()], { live: false });
        act(() => flat.view.result.current.moveTo({ x: 6, y: 4 }));
        flat.here();
        act(() => flat.view.result.current.moveTo(STAIR));
        expect(flat.here().name).toBe('Undercroft');
    });
});

describe('a skill', () => {
    it('tends oneself while one looks at a wall, and a companion who is not on the stage', () => {
        const hero = { ...wren(), currentHealth: 9 };
        const alone = mount(start(), [hero]);
        for (let tries = 0; tries < 80 && hero.currentHealth === 9; tries++) {
            act(() => alone.view.result.current.attemptSkill('tend', 'medicine', { x: 6, y: 2 }));
            alone.now();
        }
        expect(hero.currentHealth).toBeGreaterThan(9);

        /* The stage keeps whoever is not on it where the leader is: on one cell with them. */
        const session = start(['wren', 'aldis']);
        const map = session.mapInstances[0];
        map.entities = map.entities.map((one): MapEntity => ({ ...one, position: { x: 6, y: 3 }, incapacitated: one.characterId === 'aldis' }));
        const aldis = { ...makeCharacter({ id: 'aldis', name: 'Aldis' }), currentHealth: 0, maxHealth: 20 };
        const both = mount(session, [{ ...wren(), currentHealth: 19 }, aldis]);
        expect(both.view.result.current.skillOffersAt({ x: 6, y: 3 }).map(one => one.use.id)).toContain('tend');
        for (let tries = 0; tries < 80 && aldis.currentHealth === 0; tries++) {
            act(() => both.view.result.current.attemptSkill('tend', 'medicine', { x: 6, y: 2 }));
            both.now();
        }
        expect(aldis.currentHealth).toBeGreaterThan(0);
        expect(both.here().entities.find(one => one.characterId === 'aldis')?.incapacitated).toBe(false);
    });

    it('reads the ground underfoot where something stands ahead', () => {
        const { view, now, said } = mount(start(), [wren()]);
        const before = said().length;
        /* The woman with the basket stands there: that is no ground. */
        act(() => view.result.current.attemptSkill('read_ground', 'survival', { x: 5, y: 2 }));
        now();
        expect(said().length).toBeGreaterThan(before);
        expect(said().some(line => /tries/.test(line))).toBe(true);
    });

    it('always says something where there is nothing to try it on, on the flat map too', () => {
        [true, false].forEach(live => {
            const { view, now, said } = mount(start(), [wren()], { live });
            ['tend', 'cow', 'pick_lock', 'break_lock', 'disarm_trap', 'force_way', 'decipher', 'steady_nerves', 'free_them'].forEach(use => {
                const before = said().length;
                act(() => view.result.current.attemptSkill(use, 'athletics', { x: 6, y: 2 }));
                now();
                expect([live, use, said().length]).toEqual([live, use, before + 1]);
            });
        });
    });
});

describe('a trap', () => {
    const AT = { x: 6, y: 4 };
    const rooms = new Map([...templates].map(([id, room]): [string, Room] => [id, {
        ...room, cells: room.cells.map((row, y) => row.map((cell, x) => (x === AT.x && y === AT.y ? { ...cell, type: 'floor' as const, walkable: true, placementType: 'trap' as const, placementId: undefined } : cell)))
    }]));
    const sharp = (level: number): Character => {
        const who = wren();
        return { ...who, skills: { ...who.skills, perception: { ...who.skills?.perception, level, bonus: 0 } } as Character['skills'] };
    };
    const hurt = (view: ReturnType<typeof mount>) => view.said().filter(line => /steps onto it/.test(line)).length;

    it('that somebody cries a warning of holds until they step off it, and goes off when they come back', () => {
        const game = mount(start(), [sharp(500)], { rooms });
        const go = (at: { x: number; y: number }) => { act(() => game.view.result.current.moveTo(at)); game.now(); };
        go(AT);
        expect(game.said().some(line => /cries a warning/.test(line))).toBe(true);
        /* The stage says where they stand again and again. */
        go(AT);
        expect(hurt(game)).toBe(0);
        go({ x: 6, y: 3 });
        go(AT);
        expect(hurt(game)).toBe(1);
    });

    it('that nobody sees goes off at once', () => {
        const game = mount(start(), [sharp(-500)], { rooms });
        act(() => game.view.result.current.moveTo(AT));
        game.now();
        expect(hurt(game)).toBe(1);
    });
});

describe('raiders', () => {
    it('are as many as came, while whatever else lives there brings its kind', () => {
        const goblin = allMonsterRaces().find(one => one.id === 'goblin')!;
        const raider = buildMonster(createRng(1), 1, goblin), other = buildMonster(createRng(2), 1, goblin);
        const session = start();
        const map = session.mapInstances[0];
        map.entities = [...map.entities, ...[raider, other].map((one, at): MapEntity => ({
            id: `entity_${one.id}`, characterId: one.id, position: { x: 2 + at, y: 1 }, roomInstanceId: map.rooms[0].instanceId, faction: 'hostile'
        }))];
        const siege = { raiders: [raider.id], marching: true, armour: () => 0, trapAt: () => false, spring: () => null, core: { x: 6, y: 3 }, breakable: () => null, strike: () => null };
        const { view, here } = mount(session, [wren(), raider, other], { siege });
        act(() => view.result.current.reinforce());
        const hostile = here().entities.filter(one => one.faction === 'hostile');
        expect(hostile.filter(one => one.position.x === 2)).toHaveLength(1);
        expect(hostile.filter(one => one.position.x === 3).length).toBeGreaterThan(1);
    });
});
