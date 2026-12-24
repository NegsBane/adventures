/**
 * Named creatures are placed once.
 *
 * Reported twice, the second time after a fix: a floor's boss — and a quarter's captain — were
 * back every time the party left a floor and returned, stacked on the ones already there, so a
 * boss had to be killed twice. This plays it through the real game: the whole `GameMap`, its
 * real saving, a generated dungeon, walking down the stairs, back up, and down again.
 */

import { shelf } from './Storage';

jest.mock('../../features/character-builder/utils/CharacterStorage', () => {
    const actual = jest.requireActual('../../features/character-builder/utils/CharacterStorage');
    const mem = jest.requireActual('./Storage');
    return {
        CharacterStorage: {
            ...mem.characterShelf,
            createBaseCharacter: actual.CharacterStorage.createBaseCharacter.bind(actual.CharacterStorage)
        }
    };
});
jest.mock('../../features/party/utils/PartyStorage', () => ({
    PartyStorage: jest.requireActual('./Storage').partyShelf
}));
jest.mock('../../features/game-map/utils/SessionStorage', () => ({
    SessionStorage: jest.requireActual('./Storage').sessionShelf
}));
jest.mock('../../features/world/utils/WorldStorage', () => ({
    WorldStorage: jest.requireActual('./Storage').worldShelf
}));
jest.mock('../../features/items/utils/EnhancedItemStorage', () => ({
    EnhancedItemStorage: jest.requireActual('./Storage').itemShelf
}));

import { act } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { createSoloParty } from '../../features/party/types/Party';
import { createWorld, generateChunk } from '../../features/world/utils/ChunkGeneration';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { buildDungeonInstance } from '../../features/game-map/data/DungeonGeneration';
import { buildElementLibrary } from '../../features/room-editor/utils/Elements';
import { SHIPPED_ROOMS } from '../../features/game-map/data/rooms';
import { goalFor } from '../../features/world/utils/DungeonGoals';
import { monsterRoster } from '../../features/character-builder/data/Roster';
import { createRng } from '../../shared/utils/Rng';
import { MOVEMENT_KEYS } from '../../features/game-map/hooks/useDirectionalInput';
import { GameSession } from '../../features/game-map/types/GameSession';
import { MapInstance, WorldLocation } from '../../features/world/types/World';
import { Position, Room } from '../../features/room-editor/types/Room';
import { buildMapGrid } from '../../features/game-map/utils/MapGrid';

jest.setTimeout(120_000);

const WORLD_SEED = 20260930;

interface Built { instances: MapInstance[]; rooms: Room[] }

/** The floors exactly as `enterLocation` builds them. */
const build = (location: WorldLocation): Built => {
    const built = buildDungeonInstance({
        rng: createRng(location.seed).derive(location.kind),
        locationId: location.id,
        name: location.name.replace(/^the /i, 'The '),
        difficulty: location.difficulty,
        biome: location.biome,
        library: buildElementLibrary(SHIPPED_ROOMS, 'dungeon')
    } as never);
    return { instances: built?.instances ?? [], rooms: built?.rooms ?? [] };
};

/** A dungeon of two floors or more, with a boss. */
const findDungeon = (): { location: WorldLocation; built: Built } => {
    for (let cx = -4; cx <= 4; cx++) {
        for (let cy = -4; cy <= 4; cy++) {
            for (const location of generateChunk(WORLD_SEED, cx, cy).locations) {
                if (location.kind !== 'dungeon' || !goalFor(location, monsterRoster())?.boss) continue;
                const built = build(location);
                if (built.instances.length >= 2) return { location, built };
            }
        }
    }
    throw new Error('no two-floor dungeon with a boss near the origin');
};

const keyFor = (from: Position, to: Position): string => {
    const dx = Math.sign(to.x - from.x);
    const dy = Math.sign(to.y - from.y);
    const found = Object.entries(MOVEMENT_KEYS)
        .find(([key, step]) => key.length === 1 && step.x === dx && step.y === dy);
    if (!found) throw new Error(`no key from ${from.x},${from.y} to ${to.x},${to.y}`);
    return found[0];
};

const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };

/** Named creatures on a floor — a boss is "Name, Epithet", a captain "Name, Rank". */
const namedOn = (floorId: string): string[] => {
    const floor = latestSession().mapInstances.find(map => map.id === floorId)!;
    return floor.entities
        .filter(entity => entity.faction === 'hostile')
        .map(entity => shelf.characters.get(entity.characterId)?.name ?? '')
        .filter(name => name.includes(', '))
        .sort();
};

it('places each boss and captain once, however often the party comes back', async () => {
    const { location, built } = findDungeon();
    const [top, below] = built.instances;
    const templates = new Map(built.rooms.map(room => [room.id, room]));

    const stairs = top.connections.find(one => one.kind === 'level')!;
    const hero = {
        ...CharacterStorage.createBaseCharacter(
            'Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'),
        id: 'hero',
        /* Too tough for the floor to matter: this is about who is there, not who wins. */
        maxHealth: 9999,
        currentHealth: 9999
    };

    /** A walkable neighbour of `at` on `floor`. */
    const beside = (floor: MapInstance, at: Position): Position => {
        const grid = buildMapGrid({ ...floor, entities: [] }, templates);
        for (const dx of [-1, 0, 1]) {
            for (const dy of [-1, 0, 1]) {
                const next = { x: at.x + dx, y: at.y + dy };
                if ((dx || dy) && grid.isEnterable(next)) return next;
            }
        }
        throw new Error(`nowhere to stand beside ${at.x},${at.y}`);
    };

    const table = await sitDown({
        characters: [hero],
        prepare: () => {
            const party = createSoloParty(hero.id, "Wren's Journey");
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({
                partyId: party.id, seed: 11, memberIds: party.memberIds,
                worldId: world.id, worldPosition: location.position
            });

            const session: GameSession = {
                ...start,
                encountersOff: true,
                mapInstances: [...start.mapInstances, ...built.instances.map(floor => floor.id === top.id
                    ? {
                        ...floor,
                        entities: [...floor.entities, {
                            id: 'entity_hero', characterId: hero.id,
                            position: beside(floor, stairs.fromCell),
                            roomInstanceId: floor.rooms[0].instanceId, faction: 'party' as const
                        }]
                    }
                    : floor)],
                currentMapInstanceId: top.id,
                currentLocationId: location.id,
                currentLocation: {
                    id: location.id, name: location.name, kind: location.kind,
                    seed: location.seed, difficulty: location.difficulty,
                    position: location.position, biome: location.biome
                } as GameSession['currentLocation']
            };

            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(session.id, session);
        }
    });

    await table.settle(/Walking|turn/, 10_000);
    /* A game new to this browser opens on the prologue, which holds the keyboard. */
    await table.press(/^Skip$/, 'skip the prologue', 1_500);

    const where = (): { floor: MapInstance; at: Position } => {
        const session = latestSession();
        const floor = session.mapInstances.find(map => map.id === session.currentMapInstanceId)!;
        const me = floor.entities.find(entity => entity.characterId === hero.id)!;
        return { floor, at: me.position };
    };

    const step = async (to: Position) => {
        /*
         * Not while the enemy's turn is playing out. Five trips in, something on the lower floor
         * has come close enough to the stairs to start a fight as the party steps off them; the
         * enemy's side then plays back, and a key pressed during it skips the playback instead
         * of stepping (`PlayView`) — so the step back onto the stairs was spent, and the party
         * was left a floor too deep. A player waits for their turn, and so does this; the stairs
         * can be taken in a fight.
         */
        for (let waited = 0; waited < 10_000 && document.querySelector('.enemy-turn-note'); waited += 250) {
            await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)); });
        }
        const before = where();
        await act(async () => { await table.key(keyFor(before.at, to)); });
        /* Saves are batched (400 ms quiet); wait for this one to land before reading it. */
        await act(async () => { await new Promise(resolve => setTimeout(resolve, 600)); });
    };

    /** Off the stairs just arrived on, and back onto them. */
    const backAgain = async () => {
        const stood = where();
        await step(beside(stood.floor, stood.at));
        await step(stood.at);
    };

    /*
     * Down, and back up — now both floors have been arrived on, and have whoever they were
     * going to have. (The party starts on the top floor without arriving, so the top floor's
     * captains are placed on the first return; that is a first visit, not a second.)
     */
    await step(stairs.fromCell);
    const firstFloor = where().floor.id;
    await backAgain();
    const first = { top: namedOn(top.id), below: namedOn(below.id) };

    /* And round again, twice. Nobody named should be added. */
    await backAgain();          // down
    await backAgain();          // up
    await backAgain();          // down
    await backAgain();          // up
    const second = { top: namedOn(top.id), below: namedOn(below.id) };


    expect(firstFloor).toBe(below.id);
    expect(where().floor.id).toBe(top.id);
    expect([...first.top, ...first.below].length).toBeGreaterThan(0);
    expect(second).toEqual(first);
});
