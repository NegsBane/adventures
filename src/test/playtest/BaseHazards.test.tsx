/**
 * A hazard, played through the real game session: two layers down, the party sees the hint on a
 * hollow floor, clears into it anyway, and falls to the layer below — hurt, never past 1 health,
 * beside a rope back up, which it climbs.
 */

import { shelf, resetShelf } from './Storage';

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

import { act, renderHook, waitFor } from '@testing-library/react';
import { wholeCatalogue } from './Harness';
import { useGameSession } from '../../features/game-map/hooks/useGameSession';
import { baseLocation } from '../../features/bases/utils/BaseLocation';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { Character } from '../../features/character-builder/types/Character';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession, getCurrentMap } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { setTile, layerOf } from '../../features/bases/utils/BaseTiles';
import { openLayerBelow } from '../../features/bases/utils/Layers';
import { hazardHints, FALL_DAMAGE } from '../../features/bases/utils/Hazards';
import { hazardsIn, HazardSite } from '../../features/bases/data/Hazards';
import { baseMapId } from '../../features/bases/data/BaseMap';
import { Base } from '../../features/bases/types/Base';
import { ALL_ITEMS } from '../../features/items/data';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;

const foundingTiles = function* (): Generator<Position> {
    const ground = createChunkManager(WORLD_SEED);
    for (let ring = 4; ring < 80; ring++) {
        for (let x = -ring; x <= ring; x++) {
            const at = { x, y: ring };
            if (foundingRefusal({ position: at, ground, worldSeed: WORLD_SEED, bases: [] }) === null) yield at;
        }
    }
};

const person = (id: string, name: string, tools: string[] = []): Character => {
    const made = CharacterStorage.createBaseCharacter(name, 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior');
    return {
        ...made,
        id,
        inventory: { ...made.inventory, items: tools.map(tool => ({ itemId: ALL_ITEMS.find(item => item.name === tool)!.id, quantity: 1 })) }
    };
};

/**
 * A base whose origin chunk has an unstable floor two layers down, far enough in to reach: a
 * stairway at P on the surface, and one at Q on the first layer, coming out beside the hazard.
 */
const withHazard = (partyId: string): { base: Base; site: HazardSite; P: Position; Q: Position } => {
    for (const tile of foundingTiles()) {
        const base = createBase({ partyId, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: 0, bases: [] });
        const site = hazardsIn(base, 2, 0, 0).find(one => one.type === 'unstable' && one.at.x >= 4 && one.at.y <= 12);
        if (!site) continue;
        const P = { x: site.at.x - 2, y: site.at.y };
        const Q = { x: site.at.x - 2, y: site.at.y + 1 };
        let dug = openLayerBelow(setTile(base, 0, P, { state: 'built', built: 'stairs_down', recipe: 'stairway', variant: 'stone' }), 0, P, 'stairs');
        dug = openLayerBelow(setTile(dug, 1, Q, { state: 'built', built: 'stairs_down', recipe: 'stairway', variant: 'stone' }), 1, Q, 'stairs');
        return { base: dug, site, P, Q };
    }
    throw new Error('no unstable floor in reach');
};

it('falls through a hollow floor two layers down, hurt but standing, and climbs the rope back up', async () => {
    resetShelf(wholeCatalogue());
    const tools = ['Dwarven Drill', 'Shovel (folding or full-sized)', 'Hatchet', 'Crowbar'];
    [person('hero', 'Wren', tools), person('bryn', 'Bryn')].forEach(one => shelf.characters.set(one.id, one));
    const party = createParty({ name: "Wren's Journey", memberIds: ['hero', 'bryn'] });
    const { base, site, P, Q } = withHazard(party.id);
    const world = createWorld({ seed: WORLD_SEED });
    const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: base.position });
    shelf.parties.set(party.id, party);
    shelf.worlds.set(world.id, world);
    shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null });
    shelf.bases.set(base.id, base);

    const view = renderHook(() => useGameSession());
    await waitFor(() => expect(view.result.current.loading).toBe(false), { timeout: 10_000 });
    await waitFor(() => expect(view.result.current.bases).toHaveLength(1));
    act(() => view.result.current.enterLocation(baseLocation(base)));
    await waitFor(() => expect(view.result.current.session?.currentLocationId).toBe(base.id));

    /* Down two layers, and stand beside the hollow floor. */
    act(() => { view.result.current.takeBaseStairs(P); });
    await waitFor(() => expect(view.result.current.session?.currentMapInstanceId).toBe(baseMapId(base.id, 1)));
    act(() => { view.result.current.takeBaseStairs(Q); });
    await waitFor(() => expect(view.result.current.session?.currentMapInstanceId).toBe(baseMapId(base.id, 2)));
    const beside = { x: site.at.x - 1, y: site.at.y };
    await act(async () => {
        const session = view.result.current.session!;
        const map = getCurrentMap(session)!;
        await view.result.current.saveSession({
            ...session,
            mapInstances: session.mapInstances.map(one => one.id !== map.id ? one : {
                ...one,
                entities: one.entities.map(entity => (entity.characterId === 'hero' ? { ...entity, position: beside } : entity))
            })
        } as GameSession);
    });

    /* The hint is there before anything happens. */
    expect(hazardHints(view.result.current.bases[0], 2).get(`${site.at.x},${site.at.y}`)).toMatch(/hollow/);

    /* Cleared anyway: the floor goes, and the party with it. */
    for (let actions = 0; actions < 200 && view.result.current.session?.currentMapInstanceId !== baseMapId(base.id, 3); actions++) {
        let status = '';
        act(() => { status = view.result.current.workBaseTile(site.at).status; });
        if (status === 'refused') throw new Error(view.result.current.awards.map(one => one.text ?? one).slice(-1).join(''));
        await act(async () => { await Promise.resolve(); });
    }
    await waitFor(() => expect(view.result.current.session?.currentMapInstanceId).toBe(baseMapId(base.id, 3)));
    const log = view.result.current.awards.map(one => one.text ?? one).join(' ');
    expect(log).toMatch(/The ground here sounds hollow/);
    expect(log).toMatch(/The floor gives way! The party falls to the third layer down/);
    const fallen = shelf.bases.get(base.id)!;
    expect(layerOf(fallen, 3)?.underground).toBe(true);
    expect(fallen.hazards?.[site.id]).toBe('sprung');
    await waitFor(() => view.result.current.members.forEach(member =>
        expect(member.currentHealth).toBe(Math.max(1, member.maxHealth - FALL_DAMAGE))));

    /* And back up the rope. */
    expect(view.result.current.stairsLabelAt(site.at)).toBe('Up to the second layer down');
    act(() => { view.result.current.takeBaseStairs(site.at); });
    await waitFor(() => expect(view.result.current.session?.currentMapInstanceId).toBe(baseMapId(base.id, 2)));
    view.unmount();
});
