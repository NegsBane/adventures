import { selectTarget, decideHostileAction } from '../HostileAi';
import { buildMapGrid } from '../MapGrid';
import { MapEntity, MapInstance } from '../../../world/types/World';
import { Room, RoomCell, CellType } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';

const roomFromSketch = (id: string, sketch: string[]): Room => ({
    id,
    name: id,
    description: '',
    dimensions: { width: sketch[0].length, height: sketch.length },
    cells: sketch.map(row =>
        [...row].map(char => {
            const type: CellType = char === '#' ? 'wall' : 'floor';
            return { type, walkable: char !== '#' } as RoomCell;
        })
    ),
    createdAt: new Date(),
    updatedAt: new Date()
});

const OPEN = roomFromSketch('open', [
    '#########',
    '#.......#',
    '#.......#',
    '#.......#',
    '#.......#',
    '#########'
]);

const SPLIT = roomFromSketch('split', [
    '#########',
    '#...#...#',
    '#...#...#',
    '#...#...#',
    '#########'
]);

const entity = (id: string, characterId: string, faction: MapEntity['faction'], x: number, y: number): MapEntity =>
    ({ id, characterId, position: { x, y }, roomInstanceId: 'ri_1', faction });

const gridFor = (room: Room, entities: MapEntity[]) => {
    const instance: MapInstance = {
        id: 'm', locationId: 'l', name: 'm', level: 0, seed: 1,
        rooms: [{ instanceId: 'ri_1', roomTemplateId: room.id, origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [],
        entities
    };
    return buildMapGrid(instance, new Map([[room.id, room]]));
};

describe('HostileAi', () => {
    describe('selectTarget', () => {
        const goblin = entity('e_gob', 'gob', 'hostile', 1, 1);

        it('picks the closest opponent', () => {
            const near = entity('e_near', 'near', 'party', 2, 1);
            const far = entity('e_far', 'far', 'party', 6, 3);
            const characters = new Map<string, Character>([
                ['near', makeCharacter()], ['far', makeCharacter()]
            ]);

            expect(selectTarget(goblin, [near, far], characters)?.id).toBe('e_near');
        });

        it('breaks ties toward the more wounded', () => {
            const healthy = entity('e_a', 'a', 'party', 2, 1);
            const hurt = entity('e_b', 'b', 'party', 1, 2);
            const hurtCharacter = makeCharacter();
            hurtCharacter.currentHealth = 1;
            const characters = new Map<string, Character>([
                ['a', makeCharacter()], ['b', hurtCharacter]
            ]);

            expect(selectTarget(goblin, [healthy, hurt], characters)?.id).toBe('e_b');
        });

        it('ignores its own faction', () => {
            const ally = entity('e_ally', 'ally', 'hostile', 2, 1);
            const characters = new Map<string, Character>([['ally', makeCharacter()]]);

            expect(selectTarget(goblin, [ally], characters)).toBeNull();
        });

        it('ignores downed opponents', () => {
            const downedEntity = entity('e_down', 'down', 'party', 2, 1);
            const downed = makeCharacter();
            downed.currentHealth = 0;

            expect(selectTarget(goblin, [downedEntity], new Map([['down', downed]]))).toBeNull();
            expect(selectTarget(goblin, [{ ...downedEntity, incapacitated: true }],
                new Map([['down', makeCharacter()]]))).toBeNull();
        });

        it('returns null with no opponents', () => {
            expect(selectTarget(goblin, [], new Map())).toBeNull();
        });

        it('is deterministic for identical situations', () => {
            const a = entity('e_a', 'a', 'party', 2, 1);
            const b = entity('e_b', 'b', 'party', 1, 2);
            const characters = new Map<string, Character>([
                ['a', makeCharacter()], ['b', makeCharacter()]
            ]);

            const first = selectTarget(goblin, [a, b], characters)?.id;
            const second = selectTarget(goblin, [b, a], characters)?.id;
            expect(first).toBe(second);
        });
    });

    describe('decideHostileAction', () => {
        const decide = (
            room: Room,
            entities: MapEntity[],
            characters: Map<string, Character>,
            budget = 3,
            actionAvailable = true
        ) => decideHostileAction({
            self: entities[0],
            entities,
            charactersById: characters,
            grid: gridFor(room, entities),
            movementBudget: budget,
            actionAvailable
        });

        it('attacks an adjacent opponent', () => {
            const entities = [
                entity('e_gob', 'gob', 'hostile', 1, 1),
                entity('e_hero', 'hero', 'party', 2, 1)
            ];
            const characters = new Map<string, Character>([
                ['gob', makeCharacter()], ['hero', makeCharacter()]
            ]);

            const action = decide(OPEN, entities, characters);
            expect(action).toEqual({
                type: 'attack',
                targetEntityId: 'e_hero',
                targetPosition: { x: 2, y: 1 }
            });
        });

        it('closes distance when out of reach', () => {
            const entities = [
                entity('e_gob', 'gob', 'hostile', 1, 1),
                entity('e_hero', 'hero', 'party', 6, 1)
            ];
            const characters = new Map<string, Character>([
                ['gob', makeCharacter()], ['hero', makeCharacter()]
            ]);

            const action = decide(OPEN, entities, characters, 3);

            expect(action.type).toBe('move');
            if (action.type === 'move') {
                expect(action.path.length).toBeLessThanOrEqual(3);
                // Should end up nearer than it started.
                expect(action.destination.x).toBeGreaterThan(1);
            }
        });

        it('does not move onto the target itself', () => {
            const entities = [
                entity('e_gob', 'gob', 'hostile', 1, 1),
                entity('e_hero', 'hero', 'party', 4, 1)
            ];
            const characters = new Map<string, Character>([
                ['gob', makeCharacter()], ['hero', makeCharacter()]
            ]);

            const action = decide(OPEN, entities, characters, 10);
            if (action.type === 'move') {
                expect(action.destination).not.toEqual({ x: 4, y: 1 });
            }
        });

        it('waits when it has already acted and is in reach', () => {
            const entities = [
                entity('e_gob', 'gob', 'hostile', 1, 1),
                entity('e_hero', 'hero', 'party', 2, 1)
            ];
            const characters = new Map<string, Character>([
                ['gob', makeCharacter()], ['hero', makeCharacter()]
            ]);

            expect(decide(OPEN, entities, characters, 3, false))
                .toEqual({ type: 'wait', reason: 'Already acted' });
        });

        it('waits with no movement left and nothing in reach', () => {
            const entities = [
                entity('e_gob', 'gob', 'hostile', 1, 1),
                entity('e_hero', 'hero', 'party', 6, 1)
            ];
            const characters = new Map<string, Character>([
                ['gob', makeCharacter()], ['hero', makeCharacter()]
            ]);

            expect(decide(OPEN, entities, characters, 0))
                .toEqual({ type: 'wait', reason: 'No movement left' });
        });

        it('waits when no target exists', () => {
            const entities = [entity('e_gob', 'gob', 'hostile', 1, 1)];
            const characters = new Map<string, Character>([['gob', makeCharacter()]]);

            expect(decide(OPEN, entities, characters)).toEqual({ type: 'wait', reason: 'No target' });
        });

        it('waits when a wall makes the target unreachable', () => {
            const entities = [
                entity('e_gob', 'gob', 'hostile', 1, 1),
                entity('e_hero', 'hero', 'party', 6, 1)
            ];
            const characters = new Map<string, Character>([
                ['gob', makeCharacter()], ['hero', makeCharacter()]
            ]);

            expect(decide(SPLIT, entities, characters, 10))
                .toEqual({ type: 'wait', reason: 'No route to target' });
        });

        /* A hero in a nook with an ally in its mouth is still reachable, from the diagonal. */
        it('closes on a hero whose only free neighbour is a diagonal', () => {
            const NOOK = roomFromSketch('nook', [
                '#######',
                '#.....#',
                '#..####',
                '#.#####',
                '#######'
            ]);
            const entities = [
                entity('e_gob', 'gob', 'hostile', 5, 1),
                entity('e_hero', 'hero', 'party', 1, 3),
                entity('e_ally', 'ally', 'party', 1, 2)
            ];
            const characters = new Map<string, Character>([
                ['gob', makeCharacter()], ['hero', makeCharacter()], ['ally', makeCharacter()]
            ]);
            /* The ally is nearer, so aim at the hero by taking the ally out of the picture. */
            const onlyHero = new Map(characters);
            onlyHero.get('ally')!.currentHealth = 0;

            const action = decide(NOOK, entities, onlyHero, 10);
            expect(action.type).toBe('move');
            expect(action.type === 'move' && action.destination).toEqual({ x: 2, y: 2 });
        });

        it('produces the same decision for the same situation', () => {
            const entities = [
                entity('e_gob', 'gob', 'hostile', 1, 1),
                entity('e_hero', 'hero', 'party', 6, 3)
            ];
            const characters = new Map<string, Character>([
                ['gob', makeCharacter()], ['hero', makeCharacter()]
            ]);

            expect(decide(OPEN, entities, characters, 3))
                .toEqual(decide(OPEN, entities, characters, 3));
        });
    });
});

describe('an elusive creature', () => {
    /* A goblin that hit and stepped back every turn kited a lone fighter down a corridor (the base Phase 2 playtest). */
    const goblin = entity('e_gob', 'gob', 'hostile', 3, 2);
    const fighter = entity('e_f', 'f', 'party', 4, 2);
    const base = makeCharacter({ id: 'gob', name: 'Goblin' });
    const characters = new Map<string, Character>([
        ['gob', { ...base, race: { ...base.race, specialAbilities: ['Nimble Escape'] } } as Character],
        ['f', makeCharacter({ id: 'f', name: 'Fighter' })]
    ]);
    const after = (fadedLastTurn: boolean) => decideHostileAction({
        self: goblin, entities: [goblin, fighter], charactersById: characters,
        grid: gridFor(OPEN, [goblin, fighter]), movementBudget: 6, actionAvailable: false, fadedLastTurn
    });

    it('steps back after it has struck, once', () => {
        const action = after(false);
        expect(action.type).toBe('move');
        if (action.type === 'move') expect(action.withdrawing).toBe(true);
    });

    it('stands its ground the turn after, so a lone fighter can close', () => {
        expect(after(true).type).toBe('wait');
    });
});
