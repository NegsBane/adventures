/**
 * The bottom of a dungeon can always finish it.
 *
 * Reported: a dungeon cleared, nothing left to kill and no chest left to open, and the job never
 * updated. Goals were settled only by walking down a stair onto the bottom floor, so a one-floor
 * dungeon (entered, never descended to) could not be finished, a relic dungeon with no chest at
 * the bottom could not be finished, and a save that had lost its boss had nothing left to do.
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance, MapEntity } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';
import {
    goalFor, bossTitle, guardianTitle, relicItemFor, GoalKind, relicBroughtOut, startingWith
} from '../../../world/utils/DungeonGoals';
import { monsterRoster } from '../../../character-builder/data/Roster';
import { bossKey } from '../../utils/Bosses';
import { Quest } from '../../../quests/types/Quest';

const ROOM_ID = 'room_crypt';
const MAP_ID = 'map_bottom';
const SIZE = 12;

const room = (chestAt?: { x: number; y: number }): Room => ({
    id: ROOM_ID,
    name: 'Crypt',
    description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x): RoomCell => {
            if (x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1) return { type: 'wall', walkable: false };
            if (chestAt && chestAt.x === x && chestAt.y === y) {
                return { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            }
            return { type: 'floor', walkable: true };
        })),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 2
});

/** A dungeon whose goal is the kind asked for — goals are drawn from the seed. */
const dungeonWith = (kind: GoalKind) => {
    for (let seed = 1; seed < 5_000; seed++) {
        const location = {
            id: `loc_dungeon_${seed}_0`, name: 'the Hungering Crypt', kind: 'dungeon' as const,
            seed, difficulty: 2, position: { x: seed, y: 0 }, biome: 'grassland'
        };
        const goal = goalFor(location, monsterRoster());
        if (goal?.kind === kind) return { location, goal };
    }
    throw new Error(`no ${kind} dungeon`);
};

const HERO: MapEntity = {
    id: 'entity_hero', characterId: 'hero', position: { x: 2, y: 2 },
    roomInstanceId: 'inst_r0', faction: 'party'
};

const session = (
    location: ReturnType<typeof dungeonWith>['location'],
    entities: MapEntity[] = [HERO],
    extra: Partial<GameSession> = {},
    consumed: string[] = []
): GameSession => {
    const map: MapInstance = {
        id: MAP_ID, locationId: location.id, name: 'Crypt', level: 1, seed: 1,
        rooms: [{
            instanceId: 'inst_r0', roomTemplateId: ROOM_ID, origin: { x: 0, y: 0 },
            exploredCells: [], consumedPlacements: consumed
        }],
        connections: [],
        entities
    };
    return {
        ...createGameSession({ partyId: 'party', seed: 5, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
        mapInstances: [map],
        currentMapInstanceId: MAP_ID,
        currentLocationId: location.id,
        currentLocation: location as GameSession['currentLocation'],
        ...extra
    };
};

const mount = (start: GameSession, characters: Character[], template = room()) => {
    const calls = {
        cleared: jest.fn(),
        bossPlaced: jest.fn(),
        minted: jest.fn(),
        changed: jest.fn(),
        sessions: [] as GameSession[]
    };
    renderHook(() => usePlaySession({
        session: start,
        templates: new Map([[ROOM_ID, template]]),
        charactersById: new Map(characters.map(one => [one.id, one])),
        items: [],
        onSessionChange: next => { calls.sessions.push(next); },
        onCharacterChange: calls.changed,
        onLocationCleared: calls.cleared,
        onBossPlaced: calls.bossPlaced,
        onItemMinted: calls.minted
    }));
    return calls;
};

const hero = () => makeCharacter({ id: 'hero', name: 'Wren' });

it('closes a one-floor seal dungeon the party walked into', () => {
    const { location } = dungeonWith('seal');
    const calls = mount(session(location), [hero()]);

    expect(calls.cleared).toHaveBeenCalledWith(location.id);
});

it('puts the boss of a one-floor dungeon on the floor, off everybody', () => {
    const { location, goal } = dungeonWith('slay');
    const calls = mount(session(location), [hero()]);

    expect(calls.bossPlaced).toHaveBeenCalledWith(bossKey(location.id, 1));
    expect(calls.cleared).not.toHaveBeenCalled();

    const placed = calls.sessions[calls.sessions.length - 1].mapInstances[0].entities;
    const boss = placed.find(one => one.faction === 'hostile')!;
    expect(boss).toBeDefined();
    expect(boss.position).not.toEqual(HERO.position);

    const monster = calls.changed.mock.calls.map(([who]) => who as Character)
        .find(who => who.id === boss.characterId);
    expect(monster?.name).toBe(bossTitle(goal));
});

it('finishes a dungeon whose boss lies dead here', () => {
    const { location, goal } = dungeonWith('cleanse');
    const corpse = { ...makeCharacter({ id: 'boss', name: bossTitle(goal)! }), currentHealth: 0 };
    const entities = [HERO, {
        id: 'entity_boss', characterId: 'boss', position: { x: 8, y: 8 },
        roomInstanceId: 'inst_r0', faction: 'hostile' as const, incapacitated: true
    }];

    const calls = mount(session(location, entities), [hero(), corpse]);

    expect(calls.cleared).toHaveBeenCalledWith(location.id);
    expect(calls.bossPlaced).not.toHaveBeenCalled();
});

it('finishes a dungeon whose boss was placed and is gone, rather than placing it again', () => {
    const { location } = dungeonWith('slay');
    const calls = mount(
        session(location, [HERO], { bossesPlaced: [bossKey(location.id, 1)] }), [hero()]);

    expect(calls.cleared).toHaveBeenCalledWith(location.id);
    expect(calls.bossPlaced).not.toHaveBeenCalled();
});

it('waits, rather than finishing, while somebody on the floor has no record yet', () => {
    const { location } = dungeonWith('slay');
    const stranger: MapEntity = {
        id: 'entity_new', characterId: 'not_loaded', position: { x: 9, y: 9 },
        roomInstanceId: 'inst_r0', faction: 'hostile'
    };
    const calls = mount(
        session(location, [HERO, stranger], { bossesPlaced: [bossKey(location.id, 1)] }), [hero()]);

    expect(calls.cleared).not.toHaveBeenCalled();
});

it('has somebody guard the relic when the bottom has no chest, and gives it to nobody at the door', () => {
    const { location, goal } = dungeonWith('relic');
    const calls = mount(session(location), [hero()]);

    expect(calls.minted).not.toHaveBeenCalled();
    expect(calls.bossPlaced).toHaveBeenCalledWith(bossKey(location.id, 1));
    const made = calls.changed.mock.calls.map(([who]) => who as Character).find(who => who.name === guardianTitle(goal));
    expect(made).toBeDefined();
    expect(calls.sessions[calls.sessions.length - 1].mapInstances[0].entities.some(one => one.characterId === made!.id)).toBe(true);
});

it('hands over the relic when its guardian is no more and there is no chest left to open', () => {
    const { location, goal } = dungeonWith('relic');
    const relic = relicItemFor(location, goal)!;
    const calls = mount(session(location, [HERO], { bossesPlaced: [bossKey(location.id, 1)] }), [hero()]);

    expect(calls.minted).toHaveBeenCalledWith(relic);
    const holder = calls.changed.mock.calls.map(([who]) => who as Character)
        .find(who => who.id === 'hero');
    expect(holder?.inventory.items.some(held => held.itemId === relic.id)).toBe(true);
    /* Found is not finished: the place is finished on the way out with it (`leaveLocation`). */
    expect(calls.cleared).not.toHaveBeenCalled();
});

it('gives the relic to the party that puts its guardian down, and the spoils of that blow do not take it back', () => {
    const { location, goal } = dungeonWith('relic');
    const relic = relicItemFor(location, goal)!;
    const guardian = { ...makeCharacter({ id: 'boss', name: guardianTitle(goal)! }), currentHealth: 0 };
    const entities = [HERO, {
        id: 'entity_boss', characterId: 'boss', position: { x: 3, y: 2 }, roomInstanceId: 'inst_r0', faction: 'hostile' as const
    }];
    const known = new Map([hero(), guardian].map(one => [one.id, one]));
    const cleared = jest.fn();
    const view = renderHook(() => usePlaySession({
        session: session(location, entities, { bossesPlaced: [bossKey(location.id, 1)] }),
        templates: new Map([[ROOM_ID, room()]]), charactersById: known, items: [], live: true,
        onSessionChange: jest.fn(), onCharacterChange: who => { known.set(who.id, who); }, onLocationCleared: cleared
    }));
    known.set('hero', { ...hero() });
    act(() => view.result.current.defeat('entity_boss', 'entity_hero'));
    expect(known.get('hero')!.inventory.items.filter(held => held.itemId === relic.id)).toHaveLength(1);
    /* It is finished on the way out with it. */
    expect(cleared).not.toHaveBeenCalled();
});

it('leaves the relic in a chest still waiting to be opened', () => {
    const { location } = dungeonWith('relic');
    const calls = mount(session(location), [hero()], room({ x: 9, y: 9 }));

    expect(calls.minted).not.toHaveBeenCalled();
    expect(calls.cleared).not.toHaveBeenCalled();
});

/**
 * A boss put down by something other than a blow finishes the place there and then. A shove onto
 * spikes, a combined move and a spell all credited the kill and stopped, so the floor stayed
 * unfinished until the party next arrived on it (`Bugs.md`, 2026-10-12).
 */
it('finishes a dungeon whose boss is shoved onto the spikes', () => {
    const { location, goal } = dungeonWith('cleanse');
    const spiked: Room = {
        ...room(),
        cells: room().cells.map((row, y) => row.map((cell, x) =>
            (x === 4 && y === 2 ? { type: 'floor', walkable: true, placementType: 'trap' } : cell)))
    };
    const boss = { ...makeCharacter({ id: 'boss', name: bossTitle(goal)! }), currentHealth: 1 };
    const entities = [HERO, {
        id: 'entity_boss', characterId: 'boss', position: { x: 3, y: 2 },
        roomInstanceId: 'inst_r0', faction: 'hostile' as const
    }];
    const cleared = jest.fn();
    const view = renderHook(() => usePlaySession({
        session: session(location, entities),
        templates: new Map([[ROOM_ID, spiked]]),
        charactersById: new Map([hero(), boss].map(one => [one.id, one])),
        items: [],
        onSessionChange: jest.fn(),
        onCharacterChange: jest.fn(),
        onLocationCleared: cleared
    }));
    expect(cleared).not.toHaveBeenCalled();

    act(() => view.result.current.shoveAt({ x: 3, y: 2 }));

    expect(boss.currentHealth).toBe(0);
    expect(cleared).toHaveBeenCalledWith(location.id);
});

it('does nothing for a place already finished', () => {
    const { location } = dungeonWith('seal');
    const calls = mount(session(location, [HERO], { clearedLocationIds: [location.id] }), [hero()]);

    expect(calls.cleared).not.toHaveBeenCalled();
});

/* ---- what a job sent the party for ------------------------------------------------------ */

const huntAt = (locationId: string, progress = 0): Quest => ({
    id: 'quest_hunt',
    title: 'Where they come from',
    giver: { id: 'giver', name: 'Hereward', locationId: 'loc_city_1_1', locationName: 'Hartwell' },
    motivator: { id: 'm', summary: '', successOutcome: '', failureOutcome: '' },
    steps: [{
        kind: 'defeat', description: 'Put down 2 Goblin around the Hungering Crypt',
        required: 2, progress, targetRaceId: 'goblin', targetRaceName: 'Goblin', locationId
    }],
    at: 0,
    status: 'active',
    turnInAt: 'giver',
    experienceReward: 1,
    goldReward: 1
} as unknown as Quest);

/** Whoever guards the relic has been put there already: these are about the others. */
const guardStands = (location: { id: string }): string[] => [bossKey(location.id, 1)];

it('has the relic guarded in its chest, too', () => {
    const { location } = dungeonWith('relic');
    const calls = mount(session(location, [HERO], {}), [hero()], room({ x: 9, y: 9 }));
    expect(calls.sessions[calls.sessions.length - 1].mapInstances[0].entities.filter(one => one.faction === 'hostile')).toHaveLength(1);
    expect(calls.bossPlaced).toHaveBeenCalledWith(bossKey(location.id, 1));
});

it('puts down the quarry a job wants where it sends the party, and once', () => {
    const { location } = dungeonWith('relic');
    const start = session(location, [HERO], { quests: [huntAt(location.id)], bossesPlaced: guardStands(location) });
    const calls = mount(start, [hero()], room({ x: 9, y: 9 }));

    const placed = calls.sessions[calls.sessions.length - 1].mapInstances[0].entities
        .filter(one => one.faction === 'hostile');
    const made = calls.changed.mock.calls.map(([who]) => who as Character);
    expect(placed).toHaveLength(2);
    expect(placed.every(one => made.find(who => who.id === one.characterId)?.race.id === 'goblin')).toBe(true);
    expect(placed.every(one => one.position.x !== HERO.position.x || one.position.y !== HERO.position.y)).toBe(true);
    expect(calls.bossPlaced).toHaveBeenCalledWith(`quarry:quest_hunt:${MAP_ID}`);

    const again = mount(
        session(location, [HERO], { quests: [huntAt(location.id)], bossesPlaced: [`quarry:quest_hunt:${MAP_ID}`, ...guardStands(location)] }),
        [hero()], room({ x: 9, y: 9 }));
    expect(again.sessions).toHaveLength(0);
});

it('puts down only what the job still wants, counting what is already there', () => {
    const { location } = dungeonWith('relic');
    const goblin = { ...makeCharacter({ id: 'gob', name: 'Goblin' }), race: monsterRoster().find(r => r.id === 'goblin')! };
    const standing: MapEntity = {
        id: 'entity_gob', characterId: 'gob', position: { x: 7, y: 7 }, roomInstanceId: 'inst_r0', faction: 'hostile'
    };
    const calls = mount(
        session(location, [HERO, standing], { quests: [huntAt(location.id, 0)], bossesPlaced: guardStands(location) }),
        [hero(), goblin], room({ x: 9, y: 9 }));

    const hostiles = calls.sessions[calls.sessions.length - 1].mapInstances[0].entities
        .filter(one => one.faction === 'hostile');
    expect(hostiles).toHaveLength(2);
});

it('leaves a place alone that the job does not name', () => {
    const { location } = dungeonWith('relic');
    const calls = mount(
        session(location, [HERO], { quests: [huntAt('loc_dungeon_elsewhere')], bossesPlaced: guardStands(location) }),
        [hero()], room({ x: 9, y: 9 }));

    expect(calls.sessions).toHaveLength(0);
});

/** *"Find it and come back up"*: the place is finished on the way out with it. */
describe('bringing the relic out', () => {
    const carrying = (itemId: string) => ({ inventory: { items: [{ itemId }] } });

    it('finishes the place when somebody walks out carrying it', () => {
        const { location, goal } = dungeonWith('relic');
        const relic = relicItemFor(location, goal)!;
        expect(relicBroughtOut(location, [], [carrying('rope'), carrying(relic.id)], monsterRoster()))
            .toEqual(relic);
    });

    it('does not without it, or for a place already finished, or for one with another goal', () => {
        const { location, goal } = dungeonWith('relic');
        const relic = relicItemFor(location, goal)!;
        expect(relicBroughtOut(location, [], [carrying('rope')], monsterRoster())).toBeNull();
        expect(relicBroughtOut(location, [location.id], [carrying(relic.id)], monsterRoster())).toBeNull();
        expect(relicBroughtOut(dungeonWith('seal').location, [], [carrying(relic.id)], monsterRoster()))
            .toBeNull();
    });

    it('starts a sentence with a place name in capitals', () => {
        expect(startingWith('the Black Bastion')).toBe('The Black Bastion');
    });
});
