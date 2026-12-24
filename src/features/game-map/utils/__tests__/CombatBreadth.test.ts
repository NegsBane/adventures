/**
 * §7.1 Dual Techs and §7.2 environmental combat.
 *
 * Both are *additive* options, and several of these tests exist to pin that: the charter's
 * "weak link" rule forbids a mechanic whose absence punishes the party, and its "multiple
 * solutions" rule requires that position be a genuine alternative to damage.
 */

import {
    DUAL_TECHS,
    availableTechs,
    techDamage,
    describeTech
} from '../DualTechs';
import {
    HAZARD_DAMAGE,
    isHazard,
    hazardsOn,
    resolveShove,
    hazardDamageAt
} from '../Hazards';
import { buildMapGrid } from '../MapGrid';
import { spendPartnerAction, beginEncounter, endTurn, activeCombatant } from '../TurnManager';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { MapInstance, MapEntity } from '../../../world/types/World';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';

const SIZE = 10;

/** Open floor inside a wall ring, with a hazard at (5,5). */
const room = (): Room => ({
    id: 'room',
    name: 'Hall',
    description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x): RoomCell => {
            const onWall = x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1;
            if (onWall) return { type: 'wall', walkable: false };
            if (x === 5 && y === 5) return { type: 'floor', walkable: true, placementType: 'trap' };
            return { type: 'floor', walkable: true };
        })
    ),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 1
});

const entity = (
    id: string,
    characterId: string,
    faction: MapEntity['faction'],
    x: number,
    y: number,
    incapacitated = false
): MapEntity => ({ id, characterId, position: { x, y }, roomInstanceId: 'ri', faction, incapacitated });

const instanceWith = (entities: MapEntity[]): MapInstance => ({
    id: 'm', locationId: 'loc', name: 'Hall', level: 1, seed: 1,
    rooms: [{
        instanceId: 'ri', roomTemplateId: 'room',
        origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: []
    }],
    connections: [],
    entities
});

const gridWith = (entities: MapEntity[]) =>
    buildMapGrid(instanceWith(entities), new Map([['room', room()]]));

/** A character of a given class, for pairing tests. */
const classed = (id: string, classId: string): Character => {
    const character = makeCharacter({ name: id });
    character.id = id;
    character.characterClass = { ...character.characterClass, id: classId };
    return character;
};

describe('the Dual Tech table', () => {
    it('pairs two different classes in every entry', () => {
        DUAL_TECHS.forEach(tech => {
            expect(tech.classes[0]).not.toBe(tech.classes[1]);
        });
    });

    it('never lists the same combination twice', () => {
        const keys = DUAL_TECHS.map(tech => [...tech.classes].sort().join('+'));
        expect(new Set(keys).size).toBe(keys.length);
    });

    /** A combo that made an ordinary attack worse would never be used. */
    it('always improves on a plain strike', () => {
        DUAL_TECHS.forEach(tech => expect(tech.multiplier).toBeGreaterThan(1));
    });

    /** Nor should it dwarf everything else and become the only move worth making. */
    it('is a good turn, not the only turn', () => {
        DUAL_TECHS.forEach(tech => expect(tech.multiplier).toBeLessThan(2.5));
    });
});

describe('availableTechs', () => {
    const fighter = classed('c_fighter', 'fighter');
    const wizard = classed('c_wizard', 'wizard');
    const rogue = classed('c_rogue', 'rogue');

    const cast = new Map<string, Character>([
        [fighter.id, fighter], [wizard.id, wizard], [rogue.id, rogue]
    ]);

    it('offers a tech when both classes are present', () => {
        const entities = [
            entity('e1', 'c_fighter', 'party', 2, 2),
            entity('e2', 'c_wizard', 'party', 3, 2)
        ];
        const found = availableTechs({ entities, charactersById: cast });

        expect(found.map(a => a.tech.id)).toContain('flaming_sword');
    });

    it('offers nothing when only one half is present', () => {
        const entities = [entity('e1', 'c_fighter', 'party', 2, 2)];
        expect(availableTechs({ entities, charactersById: cast })).toEqual([]);
    });

    /**
     * The charter's "weak link" rule: a partner falling removes an option and does nothing
     * else. It must not be offered with a downed member, or using it would fail silently.
     */
    it('withdraws a tech when a partner is down', () => {
        const entities = [
            entity('e1', 'c_fighter', 'party', 2, 2),
            entity('e2', 'c_wizard', 'party', 3, 2, true)
        ];
        expect(availableTechs({ entities, charactersById: cast })).toEqual([]);
    });

    it('withdraws a tech when a partner is at zero health', () => {
        const hurt = classed('c_wizard', 'wizard');
        hurt.currentHealth = 0;

        const entities = [
            entity('e1', 'c_fighter', 'party', 2, 2),
            entity('e2', 'c_wizard', 'party', 3, 2)
        ];
        const found = availableTechs({
            entities,
            charactersById: new Map([[fighter.id, fighter], [hurt.id, hurt]])
        });

        expect(found).toEqual([]);
    });

    /** A combo must not hand one character two turns' worth of output. */
    it('withdraws a tech when a partner has already acted', () => {
        const entities = [
            entity('e1', 'c_fighter', 'party', 2, 2),
            entity('e2', 'c_wizard', 'party', 3, 2)
        ];
        const found = availableTechs({
            entities, charactersById: cast, spentActions: ['e2']
        });

        expect(found).toEqual([]);
    });

    it('ignores hostiles, whatever class they are', () => {
        const entities = [
            entity('e1', 'c_fighter', 'party', 2, 2),
            entity('e2', 'c_wizard', 'hostile', 3, 2)
        ];
        expect(availableTechs({ entities, charactersById: cast })).toEqual([]);
    });

    it('names both partners for the UI', () => {
        const entities = [
            entity('e1', 'c_fighter', 'party', 2, 2),
            entity('e2', 'c_wizard', 'party', 3, 2)
        ];
        const [found] = availableTechs({ entities, charactersById: cast });

        expect(describeTech(found)).toContain(fighter.name);
        expect(describeTech(found)).toContain(wizard.name);
    });
});

describe('techDamage', () => {
    it('improves on the base strike', () => {
        const tech = DUAL_TECHS[0];
        expect(techDamage(tech, 10)).toBeGreaterThan(10);
    });

    it('scales with the strike it is built on', () => {
        const tech = DUAL_TECHS[0];
        expect(techDamage(tech, 20)).toBeGreaterThan(techDamage(tech, 10));
    });

    it('always lands for something', () => {
        expect(techDamage(DUAL_TECHS[0], 0)).toBeGreaterThanOrEqual(1);
    });
});

describe('spendPartnerAction', () => {
    const cast = new Map<string, Character>([
        ['c_a', classed('c_a', 'fighter')],
        ['c_b', classed('c_b', 'wizard')]
    ]);
    const entities = [
        entity('e_a', 'c_a', 'party', 2, 2),
        entity('e_b', 'c_b', 'party', 3, 2)
    ];

    it('records the partner as having acted', () => {
        const state = spendPartnerAction(beginEncounter(entities, cast, [], () => 0.5), 'e_b');
        expect(state.spentActions).toContain('e_b');
    });

    it('does not record the same partner twice', () => {
        let state = beginEncounter(entities, cast, [], () => 0.5);
        state = spendPartnerAction(state, 'e_b');
        const again = spendPartnerAction(state, 'e_b');

        expect(again).toBe(state);
    });

    /** The partner still gets their turn — they just have no attack left in it. */
    it('leaves the partner without an action when their turn comes up', () => {
        let state = beginEncounter(entities, cast, [], () => 0.5);
        const partner = state.order.find(c => c.entityId !== activeCombatant(state)?.entityId)!;

        state = spendPartnerAction(state, partner.entityId);
        state = endTurn(state, cast, []);

        expect(activeCombatant(state)?.entityId).toBe(partner.entityId);
        expect(state.actionAvailable).toBe(false);
        expect(state.movementRemaining).toBeGreaterThan(0);
    });

    it('restores everyone when the round wraps', () => {
        let state = beginEncounter(entities, cast, [], () => 0.5);
        state = spendPartnerAction(state, state.order[1].entityId);

        // Pass through the whole order.
        state = endTurn(state, cast, []);
        state = endTurn(state, cast, []);

        expect(state.round).toBe(2);
        expect(state.spentActions).toEqual([]);
        expect(state.actionAvailable).toBe(true);
    });
});

describe('hazards', () => {
    it('recognises a trap cell', () => {
        expect(isHazard(gridWith([]), { x: 5, y: 5 })).toBe(true);
        expect(isHazard(gridWith([]), { x: 4, y: 4 })).toBe(false);
    });

    it('lists them for the UI to mark', () => {
        const found = hazardsOn(instanceWith([]), new Map([['room', room()]]));
        expect(found).toEqual([{ x: 5, y: 5 }]);
    });

    it('hurts whatever ends its move on one', () => {
        expect(hazardDamageAt(gridWith([]), { x: 5, y: 5 })).toBe(HAZARD_DAMAGE);
        expect(hazardDamageAt(gridWith([]), { x: 4, y: 4 })).toBe(0);
    });
});

describe('resolveShove', () => {
    /** The vision's own example: kick an enemy into a spike trap. */
    it('pushes a target onto a hazard behind them', () => {
        const victim = entity('e_v', 'c_v', 'hostile', 4, 5);
        const outcome = resolveShove({
            grid: gridWith([victim]),
            from: { x: 3, y: 5 },
            target: victim,
            targetName: 'Goblin'
        });

        expect(outcome.moved).toBe(true);
        expect(outcome.destination).toEqual({ x: 5, y: 5 });
        expect(outcome.ontoHazard).toBe(true);
        expect(outcome.damage).toBe(HAZARD_DAMAGE);
    });

    it('pushes them into open ground for nothing when there is no hazard', () => {
        const victim = entity('e_v', 'c_v', 'hostile', 3, 3);
        const outcome = resolveShove({
            grid: gridWith([victim]),
            from: { x: 2, y: 3 },
            target: victim,
            targetName: 'Goblin'
        });

        expect(outcome.moved).toBe(true);
        expect(outcome.damage).toBe(0);
    });

    /** A shove with nowhere to go must not silently eat a turn. */
    it('refuses when a wall is behind them, and says so', () => {
        const victim = entity('e_v', 'c_v', 'hostile', 1, 3);
        const outcome = resolveShove({
            grid: gridWith([victim]),
            from: { x: 2, y: 3 },
            target: victim,
            targetName: 'Goblin'
        });

        expect(outcome.moved).toBe(false);
        expect(outcome.damage).toBe(0);
        expect(outcome.description).toMatch(/nowhere/);
    });

    it('refuses when another body is behind them', () => {
        const victim = entity('e_v', 'c_v', 'hostile', 3, 3);
        const blocker = entity('e_b', 'c_b', 'hostile', 4, 3);
        const outcome = resolveShove({
            grid: gridWith([victim, blocker]),
            from: { x: 2, y: 3 },
            target: victim,
            targetName: 'Goblin'
        });

        expect(outcome.moved).toBe(false);
    });

    it('pushes diagonally when the shove comes from a diagonal', () => {
        const victim = entity('e_v', 'c_v', 'hostile', 4, 4);
        const outcome = resolveShove({
            grid: gridWith([victim]),
            from: { x: 3, y: 3 },
            target: victim,
            targetName: 'Goblin'
        });

        expect(outcome.destination).toEqual({ x: 5, y: 5 });
        expect(outcome.ontoHazard).toBe(true);
    });

    /** Symmetry: the party stands on the same traps. */
    it('works on a party member just as well', () => {
        const victim = entity('e_v', 'c_v', 'party', 4, 5);
        const outcome = resolveShove({
            grid: gridWith([victim]),
            from: { x: 3, y: 5 },
            target: victim,
            targetName: 'Aldric'
        });

        expect(outcome.ontoHazard).toBe(true);
    });

    it('does nothing when shover and target share a cell', () => {
        const victim = entity('e_v', 'c_v', 'hostile', 3, 3);
        const outcome = resolveShove({
            grid: gridWith([victim]),
            from: { x: 3, y: 3 },
            target: victim,
            targetName: 'Goblin'
        });

        expect(outcome.moved).toBe(false);
    });
});
