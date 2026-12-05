/**
 * The Gargantuan size: a creature four cells big, met only in a lair.
 *
 * Asked for: gargantuan monsters occupy four tiles, appear only in Lair rooms, cannot go through
 * narrow hallways and doors, have greater melee reach, and have epic attacks that affect several
 * characters at once. Eighteen of them, the Colossus first, whose boulder lands on a three-by-three square.
 */

import {
    GARGANTUAN_SPAN, GARGANTUAN_REACH, occupies, footprintOf, nearestCellOf, gapBetween, distinctEntities
} from '../Footprint';
import { buildMapGrid } from '../MapGrid';
import { findPath } from '../Movement';
import { decideHostileAction } from '../HostileAi';
import { reactionsToStep } from '../Reactions';
import { buildMonster, createMonster, spawnHostiles, findPlacements } from '../Spawning';
import { placeCaptains } from '../Bosses';
import { kinFor } from '../Summoning';
import { buildDungeonInstance } from '../../data/DungeonGeneration';
import { monsterRoster, gargantuanRoster, isGargantuan } from '../../../character-builder/data/Roster';
import { pickByThreat, racesUpTo } from '../../../world/utils/Threat';
import { racesForBiome } from '../../../world/utils/EncounterTables';
import { Biome } from '../../../world/types/Biome';
import { spellById } from '../../../magic/data/Spellbook';
import { monsterFigure } from '../../../sprites/data/Monsters';
import { FigureLayer } from '../../../sprites/components/FigureLayer';
import { render } from '@testing-library/react';
import React from 'react';
import { makeCharacter } from '../../../../test/characterFactory';
import { createRng } from '../../../../shared/utils/Rng';
import { Character } from '../../../character-builder/types/Character';
import { MapEntity, MapInstance } from '../../../world/types/World';
import { CellType, Room, RoomCell } from '../../../room-editor/types/Room';

const COLOSSUS = monsterRoster().find(race => race.id === 'colossus')!;

/* ---- A small map to stand things on ---- */

/**
 * An open hall with a one-wide passage leaving it through a door, and a second hall beyond:
 * enough to ask whether something four cells big can follow anybody out.
 */
const SKETCH = [
    '##############',
    '#............#',
    '#............#',
    '#............#',
    '#............#',
    '#............#',
    '######+#######',
    '######.#######',
    '######.#######',
    '####.....#####',
    '####.....#####',
    '##############'
];

const room: Room = {
    id: 'hall', name: 'hall', description: '',
    dimensions: { width: SKETCH[0].length, height: SKETCH.length },
    cells: SKETCH.map(row => [...row].map((glyph): RoomCell => {
        const type: CellType = glyph === '#' ? 'wall' : glyph === '+' ? 'door' : 'floor';
        return { type, walkable: glyph !== '#' };
    })),
    createdAt: new Date(), updatedAt: new Date()
};
const templates = new Map([[room.id, room]]);

const entity = (id: string, x: number, y: number, faction: MapEntity['faction'], span?: number): MapEntity => ({
    id, characterId: id, position: { x, y }, roomInstanceId: 'r', faction, ...(span ? { span } : {})
});

const mapOf = (entities: MapEntity[]): MapInstance => ({
    id: 'm', locationId: 'l', name: 'hall', level: 1, seed: 1,
    rooms: [{ instanceId: 'r', roomTemplateId: room.id, origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
    connections: [], entities
});

/** A colossus, with or without its boulder. */
const colossus = (spells = true): Character => {
    const made = buildMonster(createRng('colossus'), 6, COLOSSUS);
    return spells ? { ...made, id: 'giant' }
        : { ...made, id: 'giant', knownSpells: [], race: { ...made.race, knownSpells: [] } };
};
const hero = (id: string): Character => ({ ...makeCharacter({ id }), id });

describe('the Colossus', () => {
    it('is gargantuan', () => {
        expect(COLOSSUS.size).toBe('gargantuan');
        expect(isGargantuan(COLOSSUS)).toBe(true);
    });

    /** The epic attack: a boulder from across the hall, landing on a three-by-three square. */
    it('throws a boulder that lands on several at once', () => {
        expect(COLOSSUS.knownSpells).toContain('boulder_throw');
        const boulder = spellById('boulder_throw')!;
        expect(boulder.delivery).toEqual({ kind: 'ranged', reach: 8 });
        expect(boulder.shape).toEqual({ kind: 'circle', radius: 1 });
    });

    it('is drawn across four cells, as tall in them as something huge is in one', () => {
        const figure = monsterFigure('colossus', 'Colossus')!;
        expect(figure.race.build).toEqual(monsterFigure('giant', 'Giant')!.race.build);
        const { container } = render(React.createElement(FigureLayer, {
            tile: 40,
            figures: [{ id: 'c', figure, at: { x: 0, y: 0 }, animation: 'idle', facing: 'front', glideMs: 0, span: 2 }]
        }));
        const slot = container.querySelector('.figure-slot') as HTMLElement;
        expect(slot.style.width).toBe('80px');
        expect(slot.style.height).toBe('80px');
    });
});

/** Asked for: eighteen of them, each with an epic attack that lands on several of the party. */
describe('the gargantuan roster', () => {
    const all = gargantuanRoster();

    it('has eighteen, each its own creature', () => {
        expect(all).toHaveLength(18);
        expect(new Set(all.map(race => race.name)).size).toBe(18);
        all.forEach(race => expect(race.threat).toBe(5));
    });

    it('draws every one of them', () => {
        all.forEach(race => expect(monsterFigure(race.id, race.name)).not.toBeNull());
    });

    it('gives every one an epic attack: a spell over an area, at the party', () => {
        all.forEach(race => {
            const epic = (race.knownSpells ?? [])
                .map(id => spellById(id))
                .filter(spell => spell !== undefined && spell.targets === 'enemies' && spell.shape.kind !== 'single'
                    && spell.payloads.some(payload => payload.kind === 'damage'));
            expect(epic.length).toBeGreaterThan(0);
        });
    });

    /** Tiamat's five heads, past the hydra's three. */
    it('gives Tiamat five heads', () => {
        const heads = (id: string) => (monsterFigure(id, id)!.look.parts.front.head!.match(/<g transform=/g) ?? []).length;
        expect(heads('tiamat')).toBe(5);
        expect(heads('hydra')).toBe(3);
    });
});

describe('only in a lair', () => {
    it('is never drawn by threat, however dangerous the place', () => {
        [1, 5, 10, 15, 30].forEach(difficulty => {
            expect(racesUpTo(5).some(isGargantuan)).toBe(false);
            for (let draw = 0; draw < 200; draw++) {
                expect(isGargantuan(pickByThreat(createRng(`t${difficulty}:${draw}`), difficulty))).toBe(false);
            }
        });
        /* Not even when a roster names one: there is nothing else to fall back to but ordinary things. */
        expect(isGargantuan(createMonster(createRng(1), 15, [COLOSSUS]).race)).toBe(false);
    });

    it('is never met on the road, nor called up by another creature', () => {
        Object.values(Biome).forEach(biome => {
            expect(racesForBiome(biome as Biome, ['giant', 'beast', 'undead']).some(isGargantuan)).toBe(false);
        });
        expect(kinFor({ count: 1, kin: 'giant|colossus', below: 2 }).some(isGargantuan)).toBe(false);
    });

    it('holds the heart of a lair, four cells big, and nobody else on the floor is', () => {
        let seen = 0;
        Array.from({ length: 10 }, (_, at) => `garg-${at}`).forEach(seed => {
            const built = buildDungeonInstance({
                rng: createRng(seed), locationId: `loc_${seed}`, name: 'A ruin', difficulty: 6, lairAtBottom: true
            });
            const all = new Map(built.rooms.map(one => [one.id, one]));
            built.instances.forEach(instance => {
                const heart = findPlacements(instance, all).find(marker => marker.properties?.lair === true);
                const spawn = spawnHostiles({ instance, templates: all, rng: createRng(seed), difficulty: 6 });
                spawn.entities.forEach(one => {
                    const race = spawn.monsters.find(monster => monster.id === one.characterId)?.race;
                    const atHeart = heart !== undefined
                        && one.position.x === heart.position.x && one.position.y === heart.position.y;
                    expect(isGargantuan(race)).toBe(atHeart);
                    expect(one.span ?? 1).toBe(atHeart ? GARGANTUAN_SPAN : 1);
                    if (atHeart) seen++;
                });
            });
        });
        expect(seen).toBeGreaterThan(5);
    });

    it('is never a quarter captain', () => {
        const built = buildDungeonInstance({
            rng: createRng('captains'), locationId: 'loc_c', name: 'A ruin', difficulty: 8, lairAtBottom: true
        });
        const all = new Map(built.rooms.map(one => [one.id, one]));
        built.instances.forEach(instance => {
            const hearts = findPlacements(instance, all).filter(marker => marker.properties?.lair === true);
            placeCaptains({ instance, templates: all, rng: createRng(1), difficulty: 8, siblings: built.instances })
                .forEach(captain => expect(hearts.map(one => one.id)).not.toContain(captain.markerId));
        });
    });
});

describe('four cells on the map', () => {
    const giant = entity('giant', 2, 2, 'hostile', GARGANTUAN_SPAN);

    it('covers its square, and is near you if any of it is', () => {
        expect(footprintOf(giant)).toHaveLength(4);
        expect(occupies(giant, { x: 3, y: 3 })).toBe(true);
        expect(occupies(giant, { x: 4, y: 2 })).toBe(false);
        expect(nearestCellOf(giant, { x: 9, y: 1 })).toEqual({ x: 3, y: 2 });
        expect(gapBetween(giant, entity('a', 5, 3, 'party'))).toBe(2);
        expect(gapBetween(giant, entity('a', 4, 4, 'party'))).toBe(1);
        expect(distinctEntities([giant, giant, entity('a', 1, 1, 'party')])).toHaveLength(2);
    });

    it('blocks all four cells, and is found by any of them', () => {
        const grid = buildMapGrid(mapOf([giant]), templates);
        [{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 3 }].forEach(at => {
            expect(grid.entityAt(at)?.id).toBe('giant');
            expect(grid.isEnterable(at, 'someone')).toBe(false);
        });
        expect(grid.entityAt({ x: 4, y: 3 })).toBeNull();
    });

    it('needs its whole square to stand, and cannot pass a door or a narrow passage', () => {
        const grid = buildMapGrid(mapOf([giant]), templates);
        expect(grid.isEnterable({ x: 8, y: 3 }, 'giant')).toBe(true);
        /* Its square would run into the wall below the hall. */
        expect(grid.isEnterable({ x: 6, y: 5 }, 'giant')).toBe(false);
        /* Nowhere in the passage, the door, or the hall past them can it get to. */
        expect(findPath(grid, giant.position, { x: 5, y: 9 }, undefined, 'giant')).toBeNull();
        expect(findPath(grid, giant.position, { x: 10, y: 4 }, undefined, 'giant')).not.toBeNull();
        /* Somebody one cell big walks it easily. */
        const small = buildMapGrid(mapOf([entity('rat', 2, 2, 'hostile')]), templates);
        expect(findPath(small, { x: 2, y: 2 }, { x: 5, y: 9 }, undefined, 'rat')).not.toBeNull();
    });
});

describe('how it fights', () => {
    const decide = (who: Character, party: MapEntity[], movementBudget = 3) => {
        const self = entity('giant', 2, 2, 'hostile', GARGANTUAN_SPAN);
        const entities = [self, ...party];
        const charactersById = new Map<string, Character>([
            ['giant', who], ...party.map(one => [one.id, hero(one.id)] as [string, Character])
        ]);
        return decideHostileAction({
            self, entities, charactersById, grid: buildMapGrid(mapOf(entities), templates),
            movementBudget, actionAvailable: true
        });
    };

    it('reaches further than an arm: two cells from its edge', () => {
        expect(GARGANTUAN_REACH).toBe(2);
        /* Its right edge is x 3; somebody at x 5 is two away and in reach. */
        const action = decide(colossus(false), [entity('a', 5, 3, 'party')]);
        expect(action.type).toBe('attack');
    });

    it('throws the boulder at a party it can see from across the hall', () => {
        const action = decide(colossus(true), [entity('a', 10, 2, 'party'), entity('b', 10, 3, 'party'), entity('c', 11, 3, 'party')]);
        expect(action.type).toBe('cast');
        expect(action.type === 'cast' && action.spellId).toBe('boulder_throw');
    });

    it('walks into reach where its square fits', () => {
        const action = decide(colossus(false), [entity('a', 11, 4, 'party')]);
        expect(action.type).toBe('move');
        if (action.type !== 'move') return;
        const grid = buildMapGrid(mapOf([entity('giant', 2, 2, 'hostile', GARGANTUAN_SPAN)]), templates);
        action.path.forEach(step => expect(grid.isEnterable(step, 'giant')).toBe(true));
    });

    /** Its reach is two, so walking out of it is walking out of two — from whichever side. */
    it('takes a swing at somebody leaving its reach, measured from its edge', () => {
        const self = entity('giant', 2, 2, 'hostile', GARGANTUAN_SPAN);
        const mover = entity('a', 5, 3, 'party');
        const step = (to: { x: number; y: number }) => reactionsToStep({
            mover, from: mover.position, to, entities: [self, mover],
            charactersById: new Map<string, Character>([['giant', colossus(false)], ['a', hero('a')]]),
            items: [], grid: buildMapGrid(mapOf([self, mover]), templates)
        });
        expect(step({ x: 6, y: 3 }).map(one => one.entity.id)).toEqual(['giant']);
        expect(step({ x: 5, y: 4 })).toEqual([]);
    });

    it('cannot follow somebody who has gone down the passage, and says so', () => {
        const action = decide(colossus(false), [entity('a', 6, 8, 'party')]);
        expect(action).toEqual({ type: 'wait', reason: 'Too big to follow' });
    });
});
