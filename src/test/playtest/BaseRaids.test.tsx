/**
 * A raid, played through the whole game on screen.
 *
 * The party is Hostile with the faction that holds its base's region, and has been away long
 * enough for a raid to be rolled and to fall due:
 *
 * - **The warning** is said on loading, wherever the party is, and the overview shows the raid
 *   waiting for the party to come back.
 * - **Entering the base** brings it: the faction's soldiers come in at the edge of the cleared
 *   ground, well away from the party, and the overview says the base is under attack.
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
jest.mock('../../features/bases/utils/BaseStorage', () => ({
    BaseStorage: jest.requireActual('./Storage').baseShelf
}));

import { act, waitFor } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { raidRolled, announceRaid, RAID_GRACE_DAYS, RAID_WARNING_DAYS, RAID_ARRIVAL_DISTANCE, LONE_RAIDERS } from '../../features/bases/utils/Raids';
import { setTile, layerOf } from '../../features/bases/utils/BaseTiles';
import { Base } from '../../features/bases/types/Base';
import { baseFactionAt } from '../../features/factions/utils/Territory';
import { factionSoldiers } from '../../features/character-builder/data/Roster';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;

/** The first tile, walking out, where a base may be founded. */
const baseTileOf = (): Position => {
    const ground = createChunkManager(WORLD_SEED);
    for (let ring = 4; ring < 60; ring++) {
        for (let x = -ring; x <= ring; x++) {
            const at = { x, y: ring };
            if (foundingRefusal({ position: at, ground, worldSeed: WORLD_SEED, bases: [] }) === null) return at;
        }
    }
    throw new Error('nowhere to found a base');
};

const person = (id: string, name: string): Character => ({
    ...CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'), id
});
const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };

it('warns of a raid while the party is away, holds it for the party, and brings the holder\'s soldiers when it comes in', async () => {
    const made: { base?: Base; day?: number } = {};
    const baseTile = baseTileOf();
    const holder = baseFactionAt(WORLD_SEED, baseTile);
    const table = await sitDown({
        characters: [person('hero', 'Wren')],
        prepare: () => {
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            const base = createBase({
                partyId: party.id, position: baseTile, biome: createChunkManager(WORLD_SEED).biomeAt(baseTile), worldSeed: WORLD_SEED, day: 0, bases: []
            });
            /* The first day its raid roll comes up, and the party away from then until past due. */
            let day = RAID_GRACE_DAYS;
            while (!raidRolled(base, day)) day++;
            made.day = day;
            made.base = { ...base, workedDay: day };
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: baseTile });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, {
                ...start, prologueRead: true, currentLocationId: null, currentLocation: null,
                dayNumber: day + RAID_WARNING_DAYS + 1, standings: { [holder]: -40 }
            });
            shelf.bases.set(made.base.id, made.base);
        }
    });
    const base = made.base!;
    const now = () => shelf.bases.get(base.id)!;

    /* ---- Away: the warning, and the raid waiting for the party ---- */
    await waitFor(() => expect(now().raid?.status).toBe('announced'), { timeout: 10_000 });
    expect(now().raid?.force).toEqual({ kind: 'faction', faction: holder });
    expect(now().raid?.announcedDay).toBe(made.day);
    /* No Watch keeps a tower here, so the warning says only that raiders are coming (`Defenders.test.ts`). */
    expect(await table.settle(new RegExp(`Word comes to ${base.name}: raiders are gathering, due in 7 days`), 10_000)).toBe(true);

    expect(await table.press(/Show your bases/, 'open the overview')).toBe(true);
    expect(await table.settle(/Raid due: raiders, how many unknown, waiting for the party to come back/, 5_000)).toBe(true);
    expect(await table.press(/^Close$/, 'close the overview')).toBe(true);

    /* ---- In: the soldiers come ---- */
    await table.settle(new RegExp(`Enter ${base.name}`), 10_000);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter')).toBe(true);
    expect(await table.settle(new RegExp(`${base.name} is raided! .* soldiers come at the edge of the cleared ground`), 15_000)).toBe(true);
    await waitFor(() => expect(now().raid?.status).toBe('under_way'));

    /* The session is saved a moment after; the base at once. */
    const onMap = () => {
        const session = latestSession();
        return session.mapInstances.find(one => one.id === session.currentMapInstanceId)!;
    };
    await waitFor(() => expect(onMap().entities.filter(one => now().raid!.raiders.includes(one.characterId)).length).toBeGreaterThan(0), { timeout: 10_000 });
    const map = onMap();
    const hero = map.entities.find(one => one.characterId === 'hero')!;
    const raiders = map.entities.filter(one => now().raid!.raiders.includes(one.characterId));
    expect(raiders).toHaveLength(now().raid!.raiders.length);
    /* Announced as a band, but Wren is alone: only its leader comes on (`Raids.startRaid`, the Phase 3 gate playtest). */
    expect(now().raid!.size).toBeGreaterThanOrEqual(2);
    expect(raiders).toHaveLength(LONE_RAIDERS);
    /*
     * They come in at least `RAID_ARRIVAL_DISTANCE` away (pinned in `Raids.test.ts`), but in sight
     * of the party, so the fight starts and they may already have closed a step: not beside it.
     */
    raiders.forEach(one => {
        expect(one.faction).toBe('hostile');
        expect(Math.max(Math.abs(one.position.x - hero.position.x), Math.abs(one.position.y - hero.position.y)))
            .toBeGreaterThanOrEqual(RAID_ARRIVAL_DISTANCE - 3);
    });
    const soldierNames = new Set(factionSoldiers(holder).map(race => race.name));
    expect(raiders.every(one => [...soldierNames].some(name => (shelf.characters.get(one.characterId)?.name ?? '').startsWith(name)))).toBe(true);

    /* Once the raiders' opening turn has played out and the party's is up. */
    await waitFor(() => expect([...document.querySelectorAll('button')]
        .some(one => /^End turn$/.test(one.textContent ?? '') && !(one as HTMLButtonElement).disabled)).toBe(true), { timeout: 15_000 });
    /*
     * The HUD's own button, clicked: in a fight the harness's `press` finds another control
     * named for the bases first, and the overview never opened (the check was not asserted until
     * the Defenders work found it).
     */
    const bases = document.querySelector('[aria-label="Show your bases"]') as HTMLButtonElement;
    act(() => { bases.click(); });
    expect(await table.settle(/Under attack: .* soldiers, \d strong/, 5_000)).toBe(true);
});

/*
 * Raider objectives, on screen: the camp ringed with timber walls and the party inside. The raid's
 * fight begins as the raiders come; they march on the core in their turns and break the wall in
 * their way, and the base keeps the broken wall. (`bases/utils/RaiderObjectives.ts`, `Breaking.ts`.)
 */
it('brings a raid\'s fight with it, the stationed to arms, and its raiders march on the core and break the wall in their way', async () => {
    const made: { base?: Base } = {};
    const baseTile = baseTileOf();
    const table = await sitDown({
        characters: [person('hero', 'Wren'), person('bryn', 'Bryn')],
        prepare: () => {
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            let base = createBase({
                partyId: party.id, position: baseTile, biome: createChunkManager(WORLD_SEED).biomeAt(baseTile), worldSeed: WORLD_SEED, day: 0, bases: []
            });
            /* A ring of timber walls round the camp, no way in. */
            for (let x = 4; x <= 12; x++) for (let y = 4; y <= 12; y++) {
                if (x === 4 || x === 12 || y === 4 || y === 12) {
                    base = setTile(base, 0, { x, y }, { state: 'built', built: 'timber_wall', recipe: 'wall', variant: 'timber' });
                }
            }
            /* An alarm bell and a rally point inside the ring, and Bryn stationed beside the bell. */
            base = setTile(base, 0, { x: 10, y: 6 }, { state: 'built', built: 'alarm_bell', recipe: 'alarm_bell', variant: 'copper' });
            base = setTile(base, 0, { x: 9, y: 9 }, { state: 'built', built: 'rally_point', recipe: 'rally_point', variant: 'banner' });
            made.base = {
                ...base, workedDay: 20, raid: { ...announceRaid(base, 10, null), size: 2 },
                stationed: [{ characterId: 'bryn', since: 0, at: { x: 6, y: 6 }, role: null }]
            };
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: baseTile });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, prologueRead: true, currentLocationId: null, currentLocation: null, dayNumber: 20 });
            shelf.bases.set(made.base.id, made.base);
        }
    });
    const base = made.base!;
    const now = () => shelf.bases.get(base.id)!;
    const struck = () => Object.values(layerOf(now(), 0)!.chunks).flatMap(chunk => Object.values(chunk.tiles ?? {}))
        .filter(tile => tile.recipe === 'wall' && (tile.state === 'broken' || (tile.damage ?? 0) > 0));

    await table.settle(new RegExp(`Enter ${base.name}`), 10_000);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter')).toBe(true);
    expect(await table.settle(/is raided!/, 15_000)).toBe(true);
    expect(await table.settle(/The raiders come on! Combat begins\./, 15_000)).toBe(true);
    /* Bryn to arms: to the rally point, the bell having been rung, and on the map as a defender. */
    expect(await table.settle(/To arms! Bryn runs to the rally point\./, 10_000)).toBe(true);
    await waitFor(() => {
        const session = latestSession();
        const map = session.mapInstances.find(one => one.id === session.currentMapInstanceId)!;
        const bryn = map.entities.find(one => one.characterId === 'bryn');
        expect(bryn?.id).toBe('defender_bryn');
        expect(bryn?.faction).toBe('party');
        expect(Math.max(Math.abs(bryn!.position.x - 9), Math.abs(bryn!.position.y - 9))).toBeLessThanOrEqual(1);
    }, { timeout: 10_000 });

    /* End the party's turns, and let the raiders come. */
    /* Long enough for the defenders' turns too, played at the enemy's pace. */
    for (let round = 0; round < 80; round++) {
        if (struck().some(tile => tile.state === 'broken')) break;
        const ask = document.querySelector('[role="alertdialog"]');
        const button = ask
            ? [...ask.querySelectorAll('button')].find(one => /^End turn$/.test(one.textContent ?? ''))
            : [...document.querySelectorAll('button')].find(one => /^End turn$/.test(one.textContent ?? '') && !(one as HTMLButtonElement).disabled);
        if (button) act(() => { (button as HTMLButtonElement).click(); });
        await act(async () => { await new Promise(resolve => setTimeout(resolve, 300)); });
    }
    expect(struck().length).toBeGreaterThan(0);
    expect(struck().some(tile => tile.state === 'broken')).toBe(true);
    /* Said once the raiders' turn has played out on screen. */
    expect(await table.settle(/breaks the timber wall!/, 10_000)).toBe(true);
    expect(now().raid?.status).toBe('under_way');
});

/*
 * Found in play (the Phase 3 gate): a raid due as the party came in, with the base's news waiting
 * to be said, started twice. Saying the news saved the render's copy of the base, from before the
 * raid began, so the raid was announced again and a second band came. One band, said once.
 */
it('starts a raid once as the party comes in, though the base has news to tell', async () => {
    const made: { base?: Base } = {};
    const baseTile = baseTileOf();
    const table = await sitDown({
        characters: [person('hero', 'Wren'), person('bryn', 'Bryn')],
        prepare: () => {
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            const base = createBase({
                partyId: party.id, position: baseTile, biome: createChunkManager(WORLD_SEED).biomeAt(baseTile), worldSeed: WORLD_SEED, day: 0, bases: []
            });
            made.base = {
                ...base, workedDay: 20, raid: { ...announceRaid(base, 10, null), size: 2 },
                news: ['The workers at the camp bring in 6 Stone.'],
                stationed: [{ characterId: 'bryn', since: 0, at: { x: 6, y: 6 }, role: null }]
            };
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: baseTile });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, prologueRead: true, currentLocationId: null, currentLocation: null, dayNumber: 20 });
            shelf.bases.set(made.base.id, made.base);
        }
    });
    const base = made.base!;
    const now = () => shelf.bases.get(base.id)!;

    await table.settle(new RegExp(`Enter ${base.name}`), 10_000);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter')).toBe(true);
    expect(await table.settle(/is raided!/, 15_000)).toBe(true);
    expect(await table.settle(/bring in 6 Stone/, 10_000)).toBe(true);
    /* Long enough for anything that would start it again to have done so. */
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 2500)); });

    expect(table.log().filter(line => /is raided!/.test(line))).toHaveLength(1);
    expect(now().raid?.status).toBe('under_way');
    expect(now().raid?.raiders).toHaveLength(2);
    expect(now().news ?? []).toEqual([]);
    const session = latestSession();
    const map = session.mapInstances.find(one => one.id === session.currentMapInstanceId)!;
    const raiders = map.entities.filter(one => one.faction === 'hostile' && !one.incapacitated);
    expect(raiders.map(one => one.characterId).sort()).toEqual([...now().raid!.raiders].sort());
});
