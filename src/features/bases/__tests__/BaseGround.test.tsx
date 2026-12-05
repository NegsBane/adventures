/**
 * A base's ground, its danger, and its clock.
 *
 * - **Biome generation:** each biome's table of uncleared tiles, and set pieces placed as chunks
 *   are generated.
 * - **Danger:** starting from the overland's, rising outward and downward.
 * - **The base clock and work:** every action at a base counts on the shared clock, a day and
 *   a night pass the calendar, and the dark falls on the surface with the campfire against it.
 */

import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { generateBaseChunk, buildBaseMap, generatedTileAt } from '../data/BaseMap';
import { TILE_KINDS, tileKind, SURFACE_TABLES, V1_SURFACE, UNDERGROUND_TABLE } from '../data/TileKinds';
import { setPieces, setPiecesFor, setPieceIn, SET_PIECE_FROM, SET_PIECE_ONE_IN } from '../data/SetPieces';
import { baseDangerAt, baseStartingDanger, CHUNKS_PER_DANGER_STEP, DANGER_PER_LAYER } from '../utils/BaseDanger';
import { WORK, WORK_PER_ACTION, putWork, actionsFor } from '../utils/Work';
import { BASE_CHUNK_SIZE, BASE_GENERATOR_VERSION, setTile, startingLayout } from '../utils/BaseTiles';
import { createBase } from '../utils/Founding';
import { baseLocation } from '../utils/BaseLocation';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { dangerAt, MAX_DANGER } from '../../world/utils/Danger';
import { themeFor } from '../../game-map/data/TownThemes';
import { TERRAIN_TILES } from '../../game-map/data/terrain';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import {
    TOWN_WATCH, TOWN_DAY, isNightInTown, morningsBetween, lampsOn, isDark, LAMP_REACH
} from '../../game-map/utils/Light';
import { usePlaySession } from '../../game-map/hooks/usePlaySession';
import { GameSession, createGameSession } from '../../game-map/types/GameSession';
import { Character } from '../../character-builder/types/Character';
import { makeCharacter } from '../../../test/characterFactory';

const LAND = Object.values(Biome).filter(biome => biome !== Biome.Ocean);

const founded = (biome = Biome.Forest, position = { x: 40, y: -12 }): Base =>
    createBase({ partyId: 'p', position, biome, worldSeed: 12345, day: 3, bases: [] });

/** The fingerprint the version-1 generator's output had before version 2 was written. */
const fingerprint = (value: unknown): string => {
    const text = JSON.stringify(value);
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
    return (hash >>> 0).toString(36);
};

describe('biome tile tables', () => {
    it('gives every land biome a table of kinds the game knows', () => {
        LAND.forEach(biome => {
            const table = SURFACE_TABLES[biome];
            expect(table.length).toBeGreaterThanOrEqual(5);
            table.forEach(([id]) => expect(tileKind(id)).toBeDefined());
        });
    });

    it('lists what the plan names for each biome, common and rare', () => {
        const names = (biome: Biome) => SURFACE_TABLES[biome].map(([id]) => tileKind(id)!.name);
        expect(names(Biome.Coast)).toEqual(['Shingle', 'Salt marsh', 'Driftwood', 'Clay bank', 'Wreck', 'Tide cave']);
        expect(names(Biome.Grassland)).toEqual(['Tall grass', 'Shrubs', 'Small rocks', 'Burial mound', 'Old well']);
        expect(names(Biome.Forest)).toEqual(['Tree', 'Brush', 'Boulder', 'Ancient tree', 'Fairy ring', 'Ruins']);
        expect(names(Biome.Hills)).toEqual(['Boulder', 'Rock outcrop', 'Scrub', 'Exposed ore', 'Burial mound']);
        expect(names(Biome.Mountains)).toEqual(['Boulder', 'Rock outcrop', 'Ore vein', 'Scrub', 'Exposed ore', 'Cave mouth']);
        expect(names(Biome.Swamp)).toEqual(['Reeds', 'Bog', 'Rotting log', 'Murky water', 'Witch shrine', 'Tar seep']);
        expect(names(Biome.Desert)).toEqual(['Sand dune', 'Cactus', 'Sandstone', 'Oasis', 'Buried tomb']);
        expect(names(Biome.Tundra)).toEqual(['Snowdrift', 'Pine', 'Ice', 'Frozen corpse cache', 'Ice cave']);
    });

    it('keeps the rare tiles rare: about one in a hundred each', () => {
        LAND.forEach(biome => {
            const table = SURFACE_TABLES[biome];
            const total = table.reduce((sum, [, weight]) => sum + weight, 0);
            table.filter(([, weight]) => weight === 1).forEach(() => expect(1 / total).toBeLessThan(0.02));
            expect(table.filter(([, weight]) => weight === 1).length).toBeGreaterThanOrEqual(2);
        });
    });

    it('never draws uncleared ground as the biome\'s own open ground, and has a picture for each', () => {
        LAND.forEach(biome => SURFACE_TABLES[biome].forEach(([id]) => {
            const cell = tileKind(id)!.cell;
            expect(cell).not.toBe(themeFor(biome).verge);
            expect(TERRAIN_TILES[cell]).toBeDefined();
        }));
    });

    it('fills a version-2 chunk from its biome\'s table, rare tiles turning up across many chunks', () => {
        const seen = new Set<string>();
        for (let cx = 2; cx < 14; cx++) {
            generateBaseChunk({ seed: 3, biome: Biome.Forest, depth: 0, cx, cy: 5 })
                .flat().forEach(tile => seen.add(tile.kind));
        }
        ['tree', 'brush', 'boulder'].forEach(id => expect(seen.has(id)).toBe(true));
        expect(['ancient_tree', 'fairy_ring', 'ruins'].some(id => seen.has(id))).toBe(true);
        expect(BASE_GENERATOR_VERSION).toBeGreaterThanOrEqual(2);
    });

    it('keeps version 1 drawing exactly the ground it always drew', () => {
        const before: Record<string, string> = {
            'ocean/0': '1ljysjh', 'coast/0': '7paeht', 'grassland/0': '12a2wks', 'forest/0': 'i8ki23',
            'hills/0': 'pknln8', 'mountains/0': 'oeydyl', 'desert/0': '1u8hou3', 'swamp/0': '1gs5s3b',
            'tundra/0': 'fa8t60', 'forest/1': 'e6ds4e'
        };
        Object.entries(before).forEach(([key, expected]) => {
            const [biome, depth] = key.split('/');
            const cells = generateBaseChunk({
                seed: 7, biome: biome as Biome, depth: Number(depth), cx: 1, cy: -2, generatorVersion: 1
            }).map(row => row.map(tile => tile.cell));
            expect(`${key}:${fingerprint(cells)}`).toBe(`${key}:${expected}`);
        });
        expect(Object.keys(V1_SURFACE)).toHaveLength(Object.values(Biome).length);
        expect(UNDERGROUND_TABLE.map(([id]) => tileKind(id)!.cell)).toEqual(['rock', 'crystal']);
    });
});

describe('set pieces', () => {
    const pieces = setPieces();

    it('are rooms in the catalogue the editor writes, tagged for the biomes they belong in', () => {
        expect(pieces.map(room => room.name).sort()).toEqual(['Cave entrance', 'Ruined tower', 'Spring']);
        pieces.forEach(room => {
            expect(room.tags?.some(tag => tag.startsWith('biome:'))).toBe(true);
            expect(room.dimensions.width).toBeLessThanOrEqual(BASE_CHUNK_SIZE);
            expect(room.dimensions.height).toBeLessThanOrEqual(BASE_CHUNK_SIZE);
            expect(room.element).toBeUndefined();
        });
        LAND.forEach(biome => expect(setPiecesFor(biome).length).toBeGreaterThan(0));
    });

    it('stay out of the origin chunk and the chunks round it', () => {
        for (let cx = -1; cx <= 1; cx++) {
            for (let cy = -1; cy <= 1; cy++) {
                expect(setPieceIn({ seed: 5, biome: Biome.Hills, depth: 0, cx, cy, chunkSize: BASE_CHUNK_SIZE })).toBeNull();
            }
        }
    });

    it('turn up in about one chunk in ten further out, the same piece in the same place every time', () => {
        let found = 0;
        let first: ReturnType<typeof setPieceIn> = null;
        let firstAt = { cx: 0, cy: 0 };
        for (let cx = SET_PIECE_FROM; cx < SET_PIECE_FROM + 20; cx++) {
            for (let cy = 0; cy < 20; cy++) {
                const piece = setPieceIn({ seed: 5, biome: Biome.Hills, depth: 0, cx, cy, chunkSize: BASE_CHUNK_SIZE });
                if (!piece) continue;
                found++;
                if (!first) { first = piece; firstAt = { cx, cy }; }
                expect(piece.at.x + piece.room.dimensions.width).toBeLessThanOrEqual(BASE_CHUNK_SIZE);
                expect(piece.at.y + piece.room.dimensions.height).toBeLessThanOrEqual(BASE_CHUNK_SIZE);
            }
        }
        expect(found / 400).toBeGreaterThan(0.5 / SET_PIECE_ONE_IN);
        expect(found / 400).toBeLessThan(2 / SET_PIECE_ONE_IN);
        expect(setPieceIn({ seed: 5, biome: Biome.Hills, depth: 0, ...firstAt, chunkSize: BASE_CHUNK_SIZE })).toEqual(first);
    });

    it('are stamped into the chunk as ground to clear, and their floor stays theirs once cleared', () => {
        let at: { cx: number; cy: number } | null = null;
        for (let cx = 2; cx < 30 && !at; cx++) {
            if (setPieceIn({ seed: 9, biome: Biome.Forest, depth: 0, cx, cy: 0, chunkSize: BASE_CHUNK_SIZE })?.room.name === 'Ruined tower') {
                at = { cx, cy: 0 };
            }
        }
        expect(at).not.toBeNull();
        const piece = setPieceIn({ seed: 9, biome: Biome.Forest, depth: 0, ...at!, chunkSize: BASE_CHUNK_SIZE })!;
        const tiles = generateBaseChunk({ seed: 9, biome: Biome.Forest, depth: 0, ...at! });
        const floor = { x: piece.at.x + 2, y: piece.at.y + 1 };
        expect(tiles[floor.y][floor.x]).toMatchObject({ kind: 'set_piece_floor', cell: 'floor' });
        expect(tiles[piece.at.y][piece.at.x + 1]).toMatchObject({ kind: 'set_piece_wall', cell: 'masonry' });

        /* Cleared, the tower's floor is still a floor. */
        const base = { ...founded(), seed: 9 };
        const position = { x: at!.cx * BASE_CHUNK_SIZE + floor.x, y: floor.y };
        expect(generatedTileAt(base, 0, position).kind).toBe('set_piece_floor');
        const cleared = setTile(base, 0, position, { state: 'cleared' });
        const built = buildBaseMap(cleared);
        const grid = buildMapGrid(built.instance, new Map(built.rooms.map(room => [room.id, room])));
        expect(grid.cellAt(position)).toEqual({ type: 'floor', walkable: true });
    });
});

describe('danger', () => {
    it('starts at the overland\'s danger on the founding tile', () => {
        const heartland = founded(Biome.Forest, { x: 3, y: 4 });
        const frontier = founded(Biome.Forest, { x: 900, y: 0 });
        expect(baseStartingDanger(heartland)).toBe(dangerAt({ x: 3, y: 4 }));
        expect(baseStartingDanger(frontier)).toBe(dangerAt({ x: 900, y: 0 }));
        expect(baseStartingDanger(frontier)).toBeGreaterThan(baseStartingDanger(heartland));
        expect(baseLocation(frontier).difficulty).toBe(baseStartingDanger(frontier));
    });

    it('rises with distance from the origin chunk', () => {
        const base = founded(Biome.Forest, { x: 3, y: 4 });
        const start = baseStartingDanger(base);
        expect(baseDangerAt(base, 0, { x: 8, y: 8 })).toBe(start);
        expect(baseDangerAt(base, 0, { x: -BASE_CHUNK_SIZE, y: 0 })).toBe(start);
        expect(baseDangerAt(base, 0, { x: CHUNKS_PER_DANGER_STEP * BASE_CHUNK_SIZE, y: 0 })).toBe(start + 1);
        expect(baseDangerAt(base, 0, { x: 0, y: -4 * CHUNKS_PER_DANGER_STEP * BASE_CHUNK_SIZE })).toBe(start + 4);
    });

    it('rises with layer depth', () => {
        const base = founded(Biome.Forest, { x: 3, y: 4 });
        const start = baseStartingDanger(base);
        expect(baseDangerAt(base, 1, { x: 8, y: 8 })).toBe(start + DANGER_PER_LAYER);
        expect(baseDangerAt(base, 2, { x: 8, y: 8 })).toBe(start + 2 * DANGER_PER_LAYER);
    });

    it('never passes the overland\'s ceiling', () => {
        expect(baseDangerAt(founded(Biome.Forest, { x: 3, y: 4 }), 9, { x: 9_000, y: 0 })).toBe(MAX_DANGER);
    });
});

describe('work', () => {
    it('is one work for each action the party takes', () => {
        expect(WORK_PER_ACTION).toBe(1);
        expect(actionsFor(WORK.medium)).toBe(WORK.medium);
    });

    it('measures every tile kind in short, medium or long work, longest last', () => {
        TILE_KINDS.forEach(one => expect(WORK[one.work]).toBeGreaterThan(0));
        expect(WORK.short).toBeLessThan(WORK.medium);
        expect(WORK.medium).toBeLessThan(WORK.long);
        expect(tileKind('brush')?.work).toBe('short');
        expect(tileKind('tree')?.work).toBe('medium');
        expect(tileKind('ancient_tree')?.work).toBe('long');
        expect(tileKind('ore_vein')?.work).toBe('long');
    });

    it('builds up progress until a job is done, never past it', () => {
        let job = putWork(undefined, WORK_PER_ACTION, 3);
        expect(job).toEqual({ progress: 1, done: false });
        job = putWork(job.progress, 5, 3);
        expect(job).toEqual({ progress: 3, done: true });
        expect(putWork(2, -4, 3).progress).toBe(2);
    });
});

describe('the base clock', () => {
    it('turns day and night every 120 actions, so a day and a night are 240', () => {
        expect(TOWN_WATCH).toBe(120);
        expect(TOWN_DAY).toBe(240);
        expect(isNightInTown(119)).toBe(false);
        expect(isNightInTown(120)).toBe(true);
        expect(isNightInTown(240)).toBe(false);
    });

    it('counts a morning each time the clock reaches a new day', () => {
        expect(morningsBetween(0, 239)).toBe(0);
        expect(morningsBetween(239, 240)).toBe(1);
        expect(morningsBetween(100, 1_000)).toBe(4);
        expect(morningsBetween(undefined, 240)).toBe(1);
    });

    it('counts a base\'s campfire as a fixed light, and nothing at a road camp changes', () => {
        const built = buildBaseMap(founded());
        const fires = lampsOn(built.instance, new Map(built.rooms.map(room => [room.id, room])));
        expect(fires).toEqual([{ at: startingLayout().campfire, radius: LAMP_REACH.campfire, kind: 'campfire' }]);
    });

    describe('at a base', () => {
        const base = founded();
        const { rooms, instance } = buildBaseMap(base);
        const exit = startingLayout().exit;

        const play = (clock: number, day = 10) => {
            const hero: Character = makeCharacter({ id: 'hero', name: 'Wren' });
            let latest: GameSession = {
                ...createGameSession({ partyId: 'p', seed: 3, worldId: 'w', worldPosition: base.position }),
                mapInstances: [{
                    ...instance,
                    entities: [{
                        id: 'entity_hero', characterId: 'hero', position: exit,
                        roomInstanceId: instance.rooms[0].instanceId, faction: 'party' as const
                    }]
                }],
                currentMapInstanceId: instance.id,
                currentLocationId: base.id,
                currentLocation: { ...baseLocation(base) },
                townClock: clock,
                dayNumber: day
            };
            const view = renderHook(
                (props: { session: GameSession }) => usePlaySession({
                    session: props.session,
                    templates: new Map(rooms.map(room => [room.id, room])),
                    charactersById: new Map([['hero', hero]]),
                    items: [],
                    onSessionChange: next => { latest = next; },
                    onCharacterChange: () => undefined
                }),
                { initialProps: { session: latest }, wrapper: React.StrictMode }
            );
            const step = () => {
                act(() => view.result.current.stepToward({ x: exit.x, y: exit.y - 1 }));
                act(() => view.rerender({ session: latest }));
            };
            return { view, step, session: () => latest };
        };

        it('counts a step on the shared clock', () => {
            const run = play(5);
            run.step();
            expect(run.session().townClock).toBe(6);
            expect(run.session().dayNumber).toBe(10);
        });

        it('passes a calendar day when the clock reaches a morning', () => {
            const run = play(TOWN_DAY - 1);
            run.step();
            expect(run.session().townClock).toBe(TOWN_DAY);
            expect(run.session().dayNumber).toBe(11);
        });

        it('is night on the surface on the second watch, with the dark beyond the firelight', () => {
            const night = play(TOWN_WATCH + 3).view.result.current;
            expect(night.night).toBe(true);
            const map = { ...instance };
            expect(isDark(map, night.lights, startingLayout().campfire, true)).toBe(false);
            expect(isDark(map, night.lights, { x: 1, y: 1 }, true)).toBe(true);

            const day = play(3).view.result.current;
            expect(day.night).toBe(false);
            expect(isDark(map, day.lights, { x: 1, y: 1 }, false)).toBe(false);
        });
    });
});
