/**
 * End-to-end exercise of the Slice 1 loop, without React:
 * stand in a map → move → descend a connection → fight → be downed.
 *
 * This is the "done when" for Slice 1, expressed as a test.
 */

import { STARTER_ROOMS, STARTER_SPAWN, buildStarterSession, STARTER_TOWN_ID, STARTER_DUNGEON_ID } from '../data/StarterMaps';
import { getCurrentMap, updateMapInstance } from '../types/GameSession';
import { buildMapGrid } from '../utils/MapGrid';
import { findPath, getReachableCells, getMovementBudget, isAdjacent } from '../utils/Movement';
import { resolveAttack, isDowned } from '../utils/Combat';
import { beginEncounter, endTurn, getEncounterOutcome, activeCombatant } from '../utils/TurnManager';
import { findConnectionAt, traverseConnection, MapEntity } from '../../world/types/World';
import { makeCharacter } from '../../../test/characterFactory';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';

const templates = new Map(STARTER_ROOMS.map(room => [room.id, room]));
const sword: Item = { id: 'sword', name: 'Longsword', weight: 8, category: 'Weapon', damage: '1d8' };
const items: Item[] = [sword];

const buildRun = () => {
    const hero = makeCharacter({ name: 'Aldric', equipment: { main_hand: 'sword' } });
    hero.id = 'hero';
    const session = buildStarterSession({ partyId: 'party_1', seed: 42, memberIds: ['hero'], worldId: 'world_test', worldPosition: { x: 0, y: 0 } });
    const charactersById = new Map<string, Character>([['hero', hero]]);
    return { hero, session, charactersById };
};

describe('Slice 1 — walk and fight', () => {
    it('starts a solo party standing in the town square', () => {
        const { session } = buildRun();
        const town = getCurrentMap(session)!;

        expect(town.name).toBe('Town Square');
        expect(town.entities).toHaveLength(1);
        expect(town.entities[0].position).toEqual(STARTER_SPAWN);
        expect(town.entities[0].faction).toBe('party');
    });

    it('spawns the party on a walkable cell', () => {
        const { session } = buildRun();
        const grid = buildMapGrid(getCurrentMap(session)!, templates);
        expect(grid.isWalkable(STARTER_SPAWN)).toBe(true);
    });

    it('offers movement limited by race.speed', () => {
        const { hero, session } = buildRun();
        const grid = buildMapGrid(getCurrentMap(session)!, templates);
        const budget = getMovementBudget(hero, items);

        const reachable = getReachableCells(grid, STARTER_SPAWN, budget);

        expect(budget).toBe(hero.race.speed);
        expect(reachable.length).toBeGreaterThan(0);
        expect(reachable.every(cell => cell.cost <= budget)).toBe(true);
    });

    it('walks the party to the stairs', () => {
        const { session } = buildRun();
        const town = getCurrentMap(session)!;
        const grid = buildMapGrid(town, templates);

        const stairs = { x: 6, y: 5 };
        const path = findPath(grid, STARTER_SPAWN, stairs);

        expect(path).not.toBeNull();
        expect(path![path!.length - 1]).toEqual(stairs);
    });

    it('descends the connection into the undercroft', () => {
        const { session } = buildRun();
        const town = getCurrentMap(session)!;
        const stairs = { x: 6, y: 5 };

        const connection = findConnectionAt(town.connections, STARTER_TOWN_ID, stairs);
        expect(connection).toBeDefined();

        const exit = traverseConnection(connection!, STARTER_TOWN_ID, stairs);
        expect(exit.roomId).toBe(STARTER_DUNGEON_ID);

        const undercroft = session.mapInstances.find(m => m.rooms[0].roomTemplateId === exit.roomId)!;
        const grid = buildMapGrid(undercroft, templates);
        expect(grid.isWalkable(exit.cell)).toBe(true);
    });

    it('fights a hostile to a conclusion and awards a party victory', () => {
        const { hero, session, charactersById } = buildRun();

        const goblin = makeCharacter({ name: 'Goblin', attributes: { dexterity: 4 } });
        goblin.id = 'goblin';
        goblin.currentHealth = 4;
        charactersById.set('goblin', goblin);

        const undercroft = session.mapInstances.find(m => m.level === 1)!;
        const entities: MapEntity[] = [
            { id: 'e_hero', characterId: 'hero', position: { x: 6, y: 2 }, roomInstanceId: undercroft.rooms[0].instanceId, faction: 'party' },
            { id: 'e_goblin', characterId: 'goblin', position: { x: 6, y: 3 }, roomInstanceId: undercroft.rooms[0].instanceId, faction: 'hostile' }
        ];
        const withEntities = { ...undercroft, entities };

        expect(isAdjacent(entities[0].position, entities[1].position)).toBe(true);

        let turn = beginEncounter(entities, charactersById, items, () => 0.5);
        expect(turn.order).toHaveLength(2);
        // Hero has the higher dexterity, so acts first.
        expect(activeCombatant(turn)?.characterId).toBe('hero');

        // Swing until the goblin drops, with a hard cap so a bug cannot hang the suite.
        for (let round = 0; round < 100 && !isDowned(goblin); round++) {
            resolveAttack({ attacker: hero, defender: goblin, items, rollFn: () => 0.99 });
        }

        expect(isDowned(goblin)).toBe(true);
        expect(goblin.currentHealth).toBe(0);

        turn = endTurn(turn, charactersById, items);
        expect(getEncounterOutcome(turn, charactersById)).toEqual({ over: true, victor: 'party' });

        // Soft setback: the defeated character still exists.
        expect(charactersById.get('goblin')).toBeDefined();
        expect(goblin.name).toBe('Goblin');
        expect(withEntities.entities).toHaveLength(2);
    });

    it('treats a solo party defeat as a hostile victory, not a deletion (ADR-009)', () => {
        const { hero, charactersById } = buildRun();
        const goblin = makeCharacter({ name: 'Goblin' });
        goblin.id = 'goblin';
        charactersById.set('goblin', goblin);

        const entities: MapEntity[] = [
            { id: 'e_hero', characterId: 'hero', position: { x: 1, y: 1 }, roomInstanceId: 'ri', faction: 'party' },
            { id: 'e_goblin', characterId: 'goblin', position: { x: 1, y: 2 }, roomInstanceId: 'ri', faction: 'hostile' }
        ];
        const turn = beginEncounter(entities, charactersById, items, () => 0.5);

        hero.currentHealth = 0;

        expect(getEncounterOutcome(turn, charactersById)).toEqual({ over: true, victor: 'hostile' });
        // The hero is down, but still exists with their gear — never a corpse run.
        expect(charactersById.get('hero')).toBe(hero);
        expect(hero.equipment.main_hand).toBe('sword');
        expect(hero.maxHealth).toBeGreaterThan(0);
    });

    it('persists map changes back onto the session immutably', () => {
        const { session } = buildRun();
        const town = getCurrentMap(session)!;
        const moved = {
            ...town,
            entities: town.entities.map(e => ({ ...e, position: { x: 2, y: 2 } }))
        };

        const updated = updateMapInstance(session, moved);

        expect(getCurrentMap(updated)!.entities[0].position).toEqual({ x: 2, y: 2 });
        // Original session untouched.
        expect(getCurrentMap(session)!.entities[0].position).toEqual(STARTER_SPAWN);
        expect(updated.mapInstances).toHaveLength(session.mapInstances.length);
    });

    // ADR-004: authored templates are read-only during play.
    it('never mutates the authored room templates', () => {
        const before = JSON.stringify(STARTER_ROOMS);
        const { session, charactersById } = buildRun();
        const town = getCurrentMap(session)!;
        const grid = buildMapGrid(town, templates);

        grid.cellAt({ x: 1, y: 1 });
        getReachableCells(grid, STARTER_SPAWN, 6);
        findPath(grid, STARTER_SPAWN, { x: 6, y: 5 });
        beginEncounter(town.entities, charactersById, items, () => 0.5);

        expect(JSON.stringify(STARTER_ROOMS)).toBe(before);
    });
});
