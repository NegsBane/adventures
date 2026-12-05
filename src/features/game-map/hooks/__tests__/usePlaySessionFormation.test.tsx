/**
 * Walking the party around a town or a cleared dungeon.
 *
 * Outside combat the player steers one character and the rest follow in single file. Inside
 * combat nothing is dragged: a turn moves exactly one combatant, because positioning is the
 * whole point of the tactical map.
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance, MapEntity } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';

const SIZE = 12;
const ROOM_ID = 'room_open';
const MAP_ID = 'map_1';

/** An open floor with a wall ring, so movement is never blocked by terrain. */
const openRoom = (): Room => ({
    id: ROOM_ID,
    name: 'Open Ground',
    description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x): RoomCell => {
            const onWall = x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1;
            return onWall
                ? { type: 'wall', walkable: false }
                : { type: 'floor', walkable: true };
        })
    ),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 1
});

/**
 * The same room with a wall down the middle and a gap at the top.
 *
 * Needed because a fight now starts on **line of sight to the party leader**, not on
 * adjacency — see `Awareness.isEngaged`. In an open room a monster across it is plainly
 * visible, so "across the room" stopped meaning *unseen* and started meaning *in plain
 * view*, which is a fight and should be.
 *
 * The property worth protecting has not changed: **a monster the party cannot see does not
 * start a fight.** It just needs a wall to be true about.
 */
const dividedRoom = (): Room => {
    const room = openRoom();

    for (let y = 2; y < SIZE - 1; y++) {
        // A gap along the top row, so the halves stay connected and the party can walk
        // round — a sealed room would test nothing about sight.
        room.cells[y][6] = { type: 'wall', walkable: false };
    }

    return room;
};

const members: Character[] = [
    { ...makeCharacter({ name: 'Aldric' }), id: 'c_lead' },
    { ...makeCharacter({ name: 'Bryn' }), id: 'c_two' },
    { ...makeCharacter({ name: 'Cass' }), id: 'c_three' }
];

const partyEntity = (characterId: string, x: number, y: number): MapEntity => ({
    id: `entity_${characterId}`,
    characterId,
    position: { x, y },
    roomInstanceId: 'inst_r0',
    faction: 'party'
});

const instance = (entities: MapEntity[]): MapInstance => ({
    id: MAP_ID,
    locationId: 'loc',
    name: 'Open Ground',
    level: 0,
    seed: 1,
    rooms: [{
        instanceId: 'inst_r0',
        roomTemplateId: ROOM_ID,
        origin: { x: 0, y: 0 },
        exploredCells: [],
        consumedPlacements: []
    }],
    connections: [],
    entities
});

/** The party in a line along y=5, leader at (5,5). */
const lineFormation = (): MapEntity[] => [
    partyEntity('c_lead', 5, 5),
    partyEntity('c_two', 4, 5),
    partyEntity('c_three', 3, 5)
];

const sessionWith = (entities: MapEntity[]): GameSession => ({
    ...createGameSession({
        partyId: 'party', seed: 7, worldId: 'w', worldPosition: { x: 0, y: 0 }
    }),
    mapInstances: [instance(entities)],
    currentMapInstanceId: MAP_ID,
    currentLocationId: 'loc'
});

const setup = (entities: MapEntity[] = lineFormation()) => {
    let session = sessionWith(entities);
    const onSessionChange = jest.fn((next: GameSession) => { session = next; });

    const view = renderHook(
        (props: { session: GameSession }) => usePlaySession({
            session: props.session,
            templates: new Map([[ROOM_ID, openRoom()]]),
            charactersById: new Map(members.map(member => [member.id, member])),
            items: [],
            onSessionChange,
            onCharacterChange: jest.fn()
        }),
        { initialProps: { session } }
    );

    /** Positions after the latest committed session, keyed by character. */
    const positions = () => {
        const map = session.mapInstances.find(candidate => candidate.id === MAP_ID)!;
        return new Map(map.entities.map(e => [e.characterId, e.position]));
    };

    const step = (to: { x: number; y: number }) => {
        act(() => view.result.current.moveTo(to));
        view.rerender({ session });
    };

    return { view, step, positions, getSession: () => session };
};

describe('party movement outside combat', () => {
    it('moves the leader', () => {
        const { step, positions } = setup();
        step({ x: 6, y: 5 });
        expect(positions().get('c_lead')).toEqual({ x: 6, y: 5 });
    });

    it('pulls each follower onto the tile ahead of it', () => {
        const { step, positions } = setup();
        step({ x: 6, y: 5 });

        expect(positions().get('c_two')).toEqual({ x: 5, y: 5 });
        expect(positions().get('c_three')).toEqual({ x: 4, y: 5 });
    });

    it('keeps the line together around a corner', () => {
        const { step, positions } = setup();
        step({ x: 6, y: 5 });
        step({ x: 6, y: 6 });

        expect(positions().get('c_lead')).toEqual({ x: 6, y: 6 });
        expect(positions().get('c_two')).toEqual({ x: 6, y: 5 });
        expect(positions().get('c_three')).toEqual({ x: 5, y: 5 });
    });

    /** The behaviour asked for by name: companions are not obstacles. */
    it('walks into a follower rather than being blocked by them', () => {
        const { step, positions } = setup();

        // (4,5) is where the second member is standing.
        step({ x: 4, y: 5 });

        expect(positions().get('c_lead')).toEqual({ x: 4, y: 5 });
        // …and they swap: the follower takes the tile the leader just left.
        expect(positions().get('c_two')).toEqual({ x: 5, y: 5 });

        // The rest of the line holds. This is the half the original test missed: shifting
        // everyone up *as well* as swapping put two characters on the leader's cell.
        expect(positions().get('c_three')).toEqual({ x: 3, y: 5 });

        const occupied = [...positions().values()].map(p => `${p.x},${p.y}`);
        expect(new Set(occupied).size).toBe(occupied.length);
    });

    it('never leaves two party members on one tile', () => {
        const { step, positions } = setup();
        [{ x: 6, y: 5 }, { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 5, y: 5 }].forEach(step);

        const occupied = [...positions().values()].map(p => `${p.x},${p.y}`);
        expect(new Set(occupied).size).toBe(occupied.length);
    });

    /**
     * After a fight the party is scattered. The first step afterwards should rebuild the
     * queue from wherever everyone ended up, with no separate regroup.
     */
    it('re-forms a scattered party as it walks', () => {
        const scattered = [
            partyEntity('c_lead', 5, 5),
            partyEntity('c_two', 2, 2),
            partyEntity('c_three', 8, 8)
        ];
        const { step, positions } = setup(scattered);

        step({ x: 6, y: 5 });

        expect(positions().get('c_two')).toEqual({ x: 5, y: 5 });
        expect(positions().get('c_three')).toEqual({ x: 2, y: 2 });

        step({ x: 7, y: 5 });
        expect(positions().get('c_two')).toEqual({ x: 6, y: 5 });
        expect(positions().get('c_three')).toEqual({ x: 5, y: 5 });
    });

    it('leaves a downed member where they fell', () => {
        const withDowned = [
            partyEntity('c_lead', 5, 5),
            { ...partyEntity('c_two', 4, 5), incapacitated: true },
            partyEntity('c_three', 3, 5)
        ];
        const { step, positions } = setup(withDowned);

        step({ x: 6, y: 5 });

        expect(positions().get('c_two')).toEqual({ x: 4, y: 5 });
        // The one still standing closes up instead.
        expect(positions().get('c_three')).toEqual({ x: 5, y: 5 });
    });

    it('still refuses to walk through a wall', () => {
        const { step, positions } = setup([partyEntity('c_lead', 1, 1)]);
        step({ x: 0, y: 1 });
        expect(positions().get('c_lead')).toEqual({ x: 1, y: 1 });
    });

    it('moves nobody when the party is one character', () => {
        const { step, positions } = setup([partyEntity('c_lead', 5, 5)]);
        step({ x: 6, y: 5 });
        expect(positions().get('c_lead')).toEqual({ x: 6, y: 5 });
        expect(positions().size).toBe(1);
    });
});

describe('party movement inside combat', () => {
    /**
     * A hostile the party walks into. Combat now begins on contact rather than on mere
     * presence, so this stands where the leader's first step puts them next to it.
     */
    const hostile = (): MapEntity => ({
        id: 'entity_monster',
        characterId: 'c_monster',
        position: { x: 7, y: 5 },
        roomInstanceId: 'inst_r0',
        faction: 'hostile'
    });

    const setupCombat = () => {
        const monster = { ...makeCharacter({ name: 'Goblin' }), id: 'c_monster' };
        let session = sessionWith([...lineFormation(), hostile()]);
        const onSessionChange = jest.fn((next: GameSession) => { session = next; });

        const view = renderHook(
            (props: { session: GameSession }) => usePlaySession({
                session: props.session,
                templates: new Map([[ROOM_ID, openRoom()]]),
                charactersById: new Map(
                    [...members, monster].map(character => [character.id, character])
                ),
                items: [],
                onSessionChange,
                onCharacterChange: jest.fn()
            }),
            { initialProps: { session } }
        );

        const step = (to: { x: number; y: number }) => {
            act(() => view.result.current.moveTo(to));
            view.rerender({ session });
        };

        const currentMap = () => session.mapInstances.find(candidate => candidate.id === MAP_ID)!;

        const positions = () =>
            new Map(currentMap().entities.map(e => [e.id, e.position]));

        /** The entity holding initiative, looked up by id rather than reconstructed. */
        const acting = () =>
            currentMap().entities.find(e => e.id === view.result.current.activeEntityId) ?? null;

        /**
         * Initiative is rolled, so the hostile may well go first. Pass turns until the
         * party is up — otherwise the test is at the mercy of a die roll.
         */
        const waitForPartyTurn = () => {
            for (let i = 0; i < 12 && acting()?.faction !== 'party'; i++) {
                act(() => view.result.current.finishTurn());
                view.rerender({ session });
            }
            return acting();
        };

        return { view, step, positions, waitForPartyTurn };
    };

    it('begins the turn loop when a hostile is present', () => {
        const { view, step } = setupCombat();
        step({ x: 6, y: 5 });
        expect(view.result.current.inCombat).toBe(true);
    });

    /**
     * A turn moves exactly one combatant. Dragging the party along would undo the
     * positioning the tactical map exists for.
     *
     * Asserted by counting movers rather than by naming the leader: once combat starts,
     * initiative decides who acts, and it may well not be the character in front.
     */
    it('does not drag followers once combat has started', () => {
        const { view, step, positions, waitForPartyTurn } = setupCombat();

        // The first step begins combat; the line still closes up on that step.
        step({ x: 6, y: 5 });
        expect(view.result.current.inCombat).toBe(true);

        const mover = waitForPartyTurn();
        expect(mover?.faction).toBe('party');

        // Snapshot after passing turns, so any hostile movement is already accounted for.
        const before = positions();
        step({ x: mover!.position.x, y: mover!.position.y - 1 });

        const moved = [...positions().entries()].filter(([id, position]) => {
            const previous = before.get(id)!;
            return previous.x !== position.x || previous.y !== position.y;
        });

        expect(moved).toHaveLength(1);
        expect(moved[0][0]).toBe(mover!.id);
    });
});

/**
 * Leaving is a place, not a button.
 *
 * "Leave for the overworld" used to work from any cell, which made the marked red exit
 * decorative. The party now has to walk back to it.
 */
describe('leaving a location', () => {
    const withExitAt = (exit: { x: number; y: number }): Room => {
        const room = openRoom();
        room.cells[exit.y][exit.x] = { type: 'exit', walkable: true };
        return room;
    };

    const setupWithExit = (partyAt: { x: number; y: number }, exit = { x: 1, y: 1 }) => {
        const session = sessionWith([partyEntity('c_lead', partyAt.x, partyAt.y)]);
        return renderHook(() => usePlaySession({
            session,
            templates: new Map([[ROOM_ID, withExitAt(exit)]]),
            charactersById: new Map(members.map(member => [member.id, member])),
            items: [],
            onSessionChange: jest.fn(),
            onCharacterChange: jest.fn()
        }));
    };

    it('counts the marked ways out', () => {
        const { result } = setupWithExit({ x: 5, y: 5 });
        expect(result.current.exitCount).toBe(1);
    });

    it('refuses to leave from the middle of the map', () => {
        const { result } = setupWithExit({ x: 5, y: 5 });
        expect(result.current.canLeaveHere).toBe(false);
    });

    it('allows leaving from the exit tile', () => {
        const { result } = setupWithExit({ x: 1, y: 1 }, { x: 1, y: 1 });
        expect(result.current.canLeaveHere).toBe(true);
    });

    /**
     * The charter forbids a hard-fail state. A hand-authored room or an older save may have
     * no marked exit at all, and the party must not be sealed in.
     */
    it('lets the party leave from anywhere when no exit is marked', () => {
        const session = sessionWith([partyEntity('c_lead', 5, 5)]);
        const { result } = renderHook(() => usePlaySession({
            session,
            templates: new Map([[ROOM_ID, openRoom()]]),
            charactersById: new Map(members.map(member => [member.id, member])),
            items: [],
            onSessionChange: jest.fn(),
            onCharacterChange: jest.fn()
        }));

        expect(result.current.exitCount).toBe(0);
        expect(result.current.canLeaveHere).toBe(true);
    });
});

/**
 * Fights start on contact, and monsters run themselves.
 */
describe('engagement', () => {
    const hostileAt = (x: number, y: number): MapEntity => ({
        id: 'entity_monster',
        characterId: 'c_monster',
        position: { x, y },
        roomInstanceId: 'inst_r0',
        faction: 'hostile'
    });

    const withMonster = (monsterAt: MapEntity, room: Room = openRoom(), lit = true) => {
        const monster = { ...makeCharacter({ name: 'Goblin' }), id: 'c_monster' };
        let session = sessionWith([partyEntity('c_lead', 5, 5), monsterAt]);
        /*
         * A light to see by. Without one the party sees only an arm's length into the dark,
         * and something that can see them from across the room follows rather than fights
         * (`docs/Combat-Experience.md`, 1c) — which is the test below.
         */
        if (lit) {
            session = {
                ...session,
                mapInstances: session.mapInstances.map(one => ({
                    ...one, glows: [{ entityId: 'entity_c_lead', radius: 8, rounds: 99 }]
                }))
            };
        }
        const onSessionChange = jest.fn((next: GameSession) => { session = next; });

        const view = renderHook(
            (props: { session: GameSession }) => usePlaySession({
                session: props.session,
                templates: new Map([[ROOM_ID, room]]),
                charactersById: new Map([...members, monster].map(c => [c.id, c])),
                items: [],
                onSessionChange,
                onCharacterChange: jest.fn()
            }),
            { initialProps: { session } }
        );

        const step = (to: { x: number; y: number }) => {
            act(() => view.result.current.moveTo(to));
            view.rerender({ session });
        };

        return { view, step };
    };

    /**
     * Regression: combat began the moment any hostile stood on the level, so walking into a
     * dungeon put the party in a turn loop against something they had not seen.
     *
     * Rewritten once. It was written against *adjacency starts a fight*, and that was
     * replaced by **sight of the party leader** when ranged attacks arrived — an archer
     * could otherwise put arrows into the party while the game insisted nothing was
     * happening, because it never closed. So the monster is behind a wall now rather than
     * merely far away: what is being asserted is *unseen*, which is what it always meant.
     */
    it('does not start a fight with a monster it cannot see', () => {
        const { view, step } = withMonster(hostileAt(9, 8), dividedRoom());
        step({ x: 4, y: 8 });
        expect(view.result.current.inCombat).toBe(false);
    });

    /**
     * The other half of the same rule, and the reason it changed: something in plain view
     * **does** start a fight, without having to reach anybody first.
     */
    it('starts a fight with something in plain view across the room', () => {
        const { view, step } = withMonster(hostileAt(10, 10));
        step({ x: 6, y: 5 });
        expect(view.result.current.inCombat).toBe(true);
    });

    /**
     * Something that can see the party when the party cannot see it does not start a fight it
     * would have to be waited for: it closes in, and the party is told something knows they are
     * there. `docs/Combat-Experience.md`, 1c.
     */
    it('follows, out of sight, rather than starting a fight in the dark', () => {
        const { view, step } = withMonster(hostileAt(10, 10), openRoom(), false);
        step({ x: 6, y: 5 });
        expect(view.result.current.inCombat).toBe(false);
        expect(view.result.current.noticed).toMatchObject({ seen: false });
    });

    it('starts a fight once something is adjacent', () => {
        const { view, step } = withMonster(hostileAt(7, 5));
        step({ x: 6, y: 5 });
        expect(view.result.current.inCombat).toBe(true);
    });

    it('lets the party keep walking in single file until then', () => {
        const { view, step } = withMonster(hostileAt(9, 8), dividedRoom());
        step({ x: 4, y: 8 });
        step({ x: 3, y: 8 });
        expect(view.result.current.inCombat).toBe(false);
    });

    /**
     * Regression: a monster that won initiative simply sat there, and the player had to
     * press "End turn" on its behalf.
     */
    it('never leaves a monster holding the turn', () => {
        const { view, step } = withMonster(hostileAt(7, 5));
        step({ x: 6, y: 5 });

        const acting = view.result.current.turnState
            ? view.result.current.turnState.order[view.result.current.turnState.activeIndex]
            : null;

        // Either the party is up, or the fight is already over — never a waiting monster.
        expect(acting === null || acting.faction === 'party').toBe(true);
    });
});

describe('allies in combat', () => {
    it('swaps places rather than blocking a companion', () => {
        /*
         * The dice fixed, so the party has the first turn every run: left to `Math.random`, the
         * goblin now and then won initiative, the step was refused, and the test failed (once in
         * a full run on 2026-11-13). Every roll alike, the party wins the tie (`TurnManager.bySide`).
         */
        jest.spyOn(Math, 'random').mockReturnValue(0.5);
        const hostile: MapEntity = {
            id: 'entity_monster',
            characterId: 'c_monster',
            position: { x: 6, y: 5 },
            roomInstanceId: 'inst_r0',
            faction: 'hostile'
        };
        const monster = { ...makeCharacter({ name: 'Goblin' }), id: 'c_monster' };

        let session = sessionWith([...lineFormation(), hostile]);
        const onSessionChange = jest.fn((next: GameSession) => { session = next; });

        const view = renderHook(
            (props: { session: GameSession }) => usePlaySession({
                session: props.session,
                templates: new Map([[ROOM_ID, openRoom()]]),
                charactersById: new Map([...members, monster].map(c => [c.id, c])),
                items: [],
                onSessionChange,
                onCharacterChange: jest.fn()
            }),
            { initialProps: { session } }
        );

        const positions = () => {
            const map = session.mapInstances.find(c => c.id === MAP_ID)!;
            return new Map(map.entities.map(e => [e.characterId, e.position]));
        };

        // The monster is already adjacent, so the fight is on from the first action.
        expect(view.result.current.inCombat).toBe(false);

        // The leader steps back into the companion behind them at (4,5).
        act(() => view.result.current.moveTo({ x: 4, y: 5 }));
        view.rerender({ session });

        const after = positions();
        const occupied = [...after.values()].map(p => `${p.x},${p.y}`);

        // Whatever mode we are in, nobody ever shares a cell.
        expect(new Set(occupied).size).toBe(occupied.length);
        expect(after.get('c_lead')).toEqual({ x: 4, y: 5 });
    });
});

/**
 * Regression: killing the last monster left the party in combat.
 *
 * Only `finishTurn` tested for an outcome, so the turn state stood until the player passed
 * a turn they had no reason to pass — and everything keyed off being in combat stayed on,
 * the tactical zoom included.
 */
describe('the end of a fight', () => {
    const setupDuel = () => {
        /*
         * A frail monster and a hero who cannot lose.
         *
         * Attacks are rolled, and the monster swings back between attempts — with an
         * ordinary hero the fight could end with the *party* falling, which is a different
         * log line and made this test flaky. The outcome under test is "combat ended", so
         * the loser is pinned rather than left to chance.
         */
        const hero = {
            ...makeCharacter({ name: 'Aldric' }),
            id: 'c_lead',
            currentHealth: 9999,
            maxHealth: 9999
        };
        const monster = {
            ...makeCharacter({ name: 'Goblin' }),
            id: 'c_monster',
            currentHealth: 1,
            maxHealth: 1
        };
        const hostile: MapEntity = {
            id: 'entity_monster',
            characterId: 'c_monster',
            position: { x: 6, y: 5 },
            roomInstanceId: 'inst_r0',
            faction: 'hostile'
        };

        let session = sessionWith([partyEntity('c_lead', 5, 5), hostile]);
        const onSessionChange = jest.fn((next: GameSession) => { session = next; });

        const view = renderHook(
            (props: { session: GameSession }) => usePlaySession({
                session: props.session,
                templates: new Map([[ROOM_ID, openRoom()]]),
                charactersById: new Map([hero, monster].map(c => [c.id, c])),
                items: [],
                onSessionChange,
                onCharacterChange: jest.fn()
            }),
            { initialProps: { session } }
        );

        return { view, monster, rerender: () => view.rerender({ session }) };
    };

    it('leaves combat as soon as the last monster falls', () => {
        const { view, monster, rerender } = setupDuel();

        // Start the fight by stepping into contact.
        act(() => view.result.current.moveTo({ x: 5, y: 4 }));
        rerender();

        // Put the monster down directly, then swing at it.
        monster.currentHealth = 1;
        for (let attempt = 0; attempt < 12 && view.result.current.inCombat; attempt++) {
            act(() => view.result.current.attackAt({ x: 6, y: 5 }));
            rerender();
            if (monster.currentHealth <= 0) break;
            // A miss costs the action; pass the turn and try again.
            act(() => view.result.current.finishTurn());
            rerender();
        }

        expect(monster.currentHealth).toBeLessThanOrEqual(0);
        expect(view.result.current.inCombat).toBe(false);
    });

    it('says so in the log', () => {
        const { view, monster, rerender } = setupDuel();

        act(() => view.result.current.moveTo({ x: 5, y: 4 }));
        rerender();

        for (let attempt = 0; attempt < 12 && view.result.current.inCombat; attempt++) {
            act(() => view.result.current.attackAt({ x: 6, y: 5 }));
            rerender();
            if (monster.currentHealth <= 0) break;
            act(() => view.result.current.finishTurn());
            rerender();
        }

        expect(view.result.current.log.some(line => /the way is clear/i.test(line.text))).toBe(true);
    });
});
