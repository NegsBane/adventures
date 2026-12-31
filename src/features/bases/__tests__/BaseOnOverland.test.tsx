/**
 * A base on the overland, going in, and coming out.
 *
 * The overland shows a base as a location of kind `base`, so these check the pieces that make
 * that work: the location itself, its marker, the minimap, fast travel, arriving on the way out
 * and leaving by it. The map inside is `BaseMaps.test.ts`.
 */

import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { baseLocation, baseLocationAt, baseLocationsIn, isBaseLocation } from '../utils/BaseLocation';
import { buildBaseMap } from '../data/BaseMap';
import { startingLayout, createBase } from '../utils/Founding';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { dangerAt } from '../../world/utils/Danger';
import { World } from '../../world/types/World';
import { colourAt, BASE_COLOUR, MiniMapSource } from '../../game-map/utils/MiniMap';
import { fastTravelDestinations } from '../../game-map/utils/FastTravel';
import { placePartyOnMap } from '../../game-map/utils/MapEntry';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { locationPicture } from '../../game-map/utils/LocationPictures';
import { usePlaySession } from '../../game-map/hooks/usePlaySession';
import { GameSession, createGameSession } from '../../game-map/types/GameSession';
import { Character } from '../../character-builder/types/Character';
import { makeCharacter } from '../../../test/characterFactory';

const SEED = 12345;

const forest = (x = 40, y = -12, bases: Base[] = []): Base =>
    createBase({ partyId: 'p', position: { x, y }, biome: Biome.Forest, worldSeed: SEED, day: 3, bases });

describe('a base as a place on the overland', () => {
    const base = forest();

    it('is a location of its own kind, always known, as dangerous as the ground it stands on', () => {
        const location = baseLocation(base);
        expect(location).toMatchObject({
            id: base.id, name: 'Forest Camp', kind: 'base', position: base.position,
            seed: base.seed, discovered: true, biome: Biome.Forest
        });
        expect(location.difficulty).toBe(Math.max(1, dangerAt(base.position)));
        expect(isBaseLocation(location)).toBe(true);
    });

    it('is found on its own tile and in bounds round it, and nowhere else', () => {
        expect(baseLocationAt([base], base.position)?.id).toBe(base.id);
        expect(baseLocationAt([base], { x: base.position.x + 1, y: base.position.y })).toBeNull();
        expect(baseLocationsIn([base], { minX: 30, minY: -20, maxX: 50, maxY: 0 })).toHaveLength(1);
        expect(baseLocationsIn([base], { minX: 0, minY: 0, maxX: 10, maxY: 10 })).toHaveLength(0);
    });

    it('has a marker of its own', () => {
        expect(locationPicture(baseLocation(base))).toMatch(/^<svg/);
    });

    it('stands out on the minimap once its country has been seen', () => {
        const source: MiniMapSource = {
            explored: () => true,
            biomeAt: () => Biome.Forest,
            locations: [baseLocation(base)]
        };
        const byTile = new Map([[`${base.position.x},${base.position.y}`, baseLocation(base)]]);
        expect(colourAt(base.position, source, { x: 0, y: 0 }, byTile)).toBe(BASE_COLOUR);
    });

    it('is on the fast travel list without ever being discovered, at the usual cost in days', () => {
        const world = { seed: SEED, discoveredLocationIds: [] } as unknown as World;
        const list = fastTravelDestinations(world, { x: 0, y: -12 }, [baseLocation(base)]);
        expect(list.map(one => one.location.id)).toEqual([base.id]);
        expect(list[0].days).toBe(4);
    });
});


describe('arriving at a base', () => {
    it('puts the party on the way out, on ground they can stand on', () => {
        const { instance, rooms } = buildBaseMap(forest());
        const templates = new Map(rooms.map(room => [room.id, room]));
        const placed = placePartyOnMap(instance, templates, ['a', 'b', 'c']);
        const grid = buildMapGrid(placed, templates);

        expect(placed.entities).toHaveLength(3);
        expect(placed.entities[0].position).toEqual(startingLayout().exit);
        placed.entities.forEach(one => expect(grid.isWalkable(one.position)).toBe(true));
    });
});

describe('leaving a base', () => {
    const base = forest();
    const { rooms, instance } = buildBaseMap(base);

    const play = (standing: { x: number; y: number }) => {
        const hero: Character = makeCharacter({ id: 'hero', name: 'Wren' });
        const map = {
            ...instance,
            entities: [{
                id: 'entity_hero', characterId: 'hero', position: standing,
                roomInstanceId: instance.rooms[0].instanceId, faction: 'party' as const
            }]
        };
        const session: GameSession = {
            ...createGameSession({ partyId: 'p', seed: 3, worldId: 'w', worldPosition: base.position }),
            mapInstances: [map],
            currentMapInstanceId: map.id,
            currentLocationId: base.id,
            currentLocation: { ...baseLocation(base) }
        };
        const view = renderHook(() => usePlaySession({
            session,
            templates: new Map(rooms.map(room => [room.id, room])),
            charactersById: new Map([['hero', hero]]),
            items: [],
            onSessionChange: () => undefined,
            onCharacterChange: () => undefined
        }), { wrapper: React.StrictMode });
        act(() => view.rerender());
        return view.result.current;
    };

    it('is done from the way out, and only from there', () => {
        expect(play(startingLayout().exit).canLeaveHere).toBe(true);
        expect(play({ x: 3, y: 3 }).canLeaveHere).toBe(false);
    });

    it('or from anywhere on land beyond the first tile', () => {
        expect(play({ x: 200, y: 3 }).canLeaveHere).toBe(true);
    });
});
