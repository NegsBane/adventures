/**
 * A camp on the road, made by the tent or the fire.
 *
 * Asked for: camping as an action at the foot of the map that opens an area like an ambush's,
 * with a tent and a flickering campfire near the middle. Camp is made by going to the tent or
 * the fire: a quiet night plays out and rests the party; otherwise it is a fight, and the
 * monsters come in from the edges.
 */

import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import type { CampTerms } from '../useGameSession';
import { GameSession, createGameSession } from '../../types/GameSession';
import {
    buildCamp, rebuildCampRoom, campAmbushSpots, CAMP_FIRE, CAMP_TENT, WILDERNESS_WIDTH, WILDERNESS_HEIGHT
} from '../../data/WildernessMaps';
import { TERRAIN_TILES, TERRAIN_MOTION } from '../../data/terrain';
import { Biome } from '../../../world/types/Biome';
import { Season } from '../../../world/types/Weather';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';
import { createRng } from '../../../../shared/utils/Rng';

const camp = (seed = 7) => buildCamp({ biome: Biome.Grassland, seed, memberIds: ['hero'], worldPosition: { x: 3, y: 4 } });

describe('the camp', () => {
    it('has a tent and a fire near the middle, with room round them', () => {
        const { room } = camp();
        expect(room.cells[CAMP_FIRE.y][CAMP_FIRE.x].type).toBe('campfire');
        expect(room.cells[CAMP_TENT.y][CAMP_TENT.x].type).toBe('tent');
        [[-1, 0], [1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) =>
            expect(room.cells[CAMP_FIRE.y + dy][CAMP_FIRE.x + dx].walkable).toBe(true));
    });

    it('draws the tent and the fire, and the fire flickers like a hearth', () => {
        expect(TERRAIN_TILES.tent).toBeDefined();
        expect(TERRAIN_TILES.campfire).toBeDefined();
        expect(TERRAIN_MOTION.campfire).toBe(TERRAIN_MOTION.hearth);
    });

    it('starts the party round the fire, on ground they can stand on, and nobody else', () => {
        const { room, instance } = camp();
        expect(instance.entities.map(one => one.faction)).toEqual(['party']);
        instance.entities.forEach(one => expect(room.cells[one.position.y][one.position.x].walkable).toBe(true));
    });

    /** Rebuilt from the saved instance alone, as an ambush's map is. */
    it('is the same camp after a reload', () => {
        const { room, instance } = camp(41);
        expect(rebuildCampRoom(instance)?.cells).toEqual(room.cells);
    });

    /* The 2026-11-13 playtest reloaded into a black camp: its seed was negative, and the id's pattern wanted digits only. */
    it('is the same camp after a reload when its seed is negative', () => {
        const { room, instance } = camp(-2099666005);
        expect(instance.rooms[0].roomTemplateId).toMatch(/_-2099666005$/);
        expect(rebuildCampRoom(instance)?.cells).toEqual(room.cells);
    });

    it('lets whatever finds it in from the edges, spread round it, and never on anybody', () => {
        const { room } = camp();
        const spots = campAmbushSpots(room, [{ x: 1, y: 1 }], 4, createRng(5));
        expect(spots).toHaveLength(4);
        spots.forEach(at => {
            const edge = at.x === 1 || at.y === 1 || at.x === WILDERNESS_WIDTH - 2 || at.y === WILDERNESS_HEIGHT - 2;
            expect(edge).toBe(true);
            expect(at).not.toEqual({ x: 1, y: 1 });
        });
        const sides = new Set(spots.map(at => (at.x === 1 ? 'w' : at.x === WILDERNESS_WIDTH - 2 ? 'e' : at.y === 1 ? 'n' : 's')));
        expect(sides.size).toBeGreaterThan(1);
    });
});

describe('making camp', () => {
    /** The camp's map, with the party one step south of the fire — beside it. */
    const play = (odds: number, by = true) => {
        const { room, instance } = camp();
        const hero: Character = makeCharacter({ id: 'hero', name: 'Wren' });
        const map = {
            ...instance,
            entities: instance.entities.map(one => ({
                ...one, position: by ? { x: CAMP_FIRE.x, y: CAMP_FIRE.y + 1 } : { x: CAMP_FIRE.x, y: CAMP_FIRE.y + 3 }
            }))
        };
        let current: GameSession = {
            ...createGameSession({ partyId: 'p', seed: 3, worldId: 'w', worldPosition: { x: 3, y: 4 } }),
            mapInstances: [map],
            currentMapInstanceId: map.id,
            currentLocationId: '__camp__'
        };
        const known = new Map<string, Character>([['hero', hero]]);
        const terms: CampTerms = { odds, biome: Biome.Grassland, difficulty: 2, season: Season.Summer };
        const view = renderHook(
            (props: { session: GameSession; characters: Map<string, Character> }) => usePlaySession({
                session: props.session,
                templates: new Map([[room.id, room]]),
                charactersById: props.characters,
                items: [],
                onSessionChange: next => { current = next; },
                onCharacterChange: one => { known.set(one.id, one); },
                camp: terms
            }),
            { initialProps: { session: current, characters: new Map(known) }, wrapper: React.StrictMode }
        );
        const settle = () => {
            for (let i = 0; i < 3; i++) act(() => view.rerender({ session: current, characters: new Map(known) }));
        };
        settle();
        return { view, settle, session: () => current };
    };

    it('is only offered by the tent or the fire', () => {
        expect(play(0, true).view.result.current.byCampfire).toBe(true);
        const away = play(0, false);
        expect(away.view.result.current.byCampfire).toBe(false);
        expect(away.view.result.current.makeCampHere()).toBeNull();
    });

    it('is a quiet night when nothing comes: nobody arrives, and no fight', () => {
        const { view, settle, session } = play(0);
        let outcome: string | null = null;
        act(() => { outcome = view.result.current.makeCampHere(); });
        settle();
        expect(outcome).toBe('rest');
        expect(session().mapInstances[0].entities.filter(one => one.faction === 'hostile')).toEqual([]);
        expect(view.result.current.inCombat).toBe(false);
    });

    it('is a fight when something comes: in from the edges, and the fight begins', () => {
        const { view, settle, session } = play(1);
        let outcome: string | null = null;
        act(() => { outcome = view.result.current.makeCampHere(); });
        expect(outcome).toBe('ambush');

        /* Where they arrive — before the fight begins and they start to close. */
        const hostiles = session().mapInstances[0].entities.filter(one => one.faction === 'hostile');
        expect(hostiles.length).toBeGreaterThan(0);
        hostiles.forEach(one => {
            const edge = one.position.x === 1 || one.position.y === 1
                || one.position.x === WILDERNESS_WIDTH - 2 || one.position.y === WILDERNESS_HEIGHT - 2;
            expect(edge).toBe(true);
        });
        settle();
        expect(view.result.current.log.some(line => line.text.startsWith('Something has seen the fire'))).toBe(true);
        expect(view.result.current.inCombat).toBe(true);
    });
});
