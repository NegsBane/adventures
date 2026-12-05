import {
    rollInitiative,
    beginEncounter,
    activeCombatant,
    endTurn,
    spendMovement,
    spendAction,
    activeFactions,
    getEncounterOutcome,
    TurnState,
    engaged,
    lostInterest,
    LOSE_INTEREST_ROUNDS,
    endSide,
    selectCombatant,
    stillToAct
} from '../TurnManager';
import { MapEntity } from '../../../world/types/World';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';

const entity = (id: string, characterId: string, faction: MapEntity['faction']): MapEntity => ({
    id,
    characterId,
    position: { x: 0, y: 0 },
    roomInstanceId: 'ri_1',
    faction
});

const buildCast = () => {
    const hero = makeCharacter({ name: 'Aldric', attributes: { dexterity: 16 } });
    hero.id = 'hero';
    const goblin = makeCharacter({ name: 'Goblin', attributes: { dexterity: 8 } });
    goblin.id = 'goblin';
    const wolf = makeCharacter({ name: 'Wolf', attributes: { dexterity: 12 } });
    wolf.id = 'wolf';

    const charactersById = new Map<string, Character>([
        ['hero', hero], ['goblin', goblin], ['wolf', wolf]
    ]);
    const entities = [
        entity('e_hero', 'hero', 'party'),
        entity('e_goblin', 'goblin', 'hostile'),
        entity('e_wolf', 'wolf', 'hostile')
    ];
    return { hero, goblin, wolf, charactersById, entities };
};

describe('TurnManager', () => {
    describe('rollInitiative', () => {
        it('orders highest initiative first', () => {
            const { entities, charactersById } = buildCast();
            // Equal die rolls, so dexterity decides: hero 16, wolf 12, goblin 8.
            const order = rollInitiative(entities, charactersById, () => 0.5);
            expect(order.map(c => c.characterId)).toEqual(['hero', 'wolf', 'goblin']);
        });

        it('includes every combatant exactly once', () => {
            const { entities, charactersById } = buildCast();
            const order = rollInitiative(entities, charactersById, () => 0.5);
            expect(order).toHaveLength(3);
            expect(new Set(order.map(c => c.entityId)).size).toBe(3);
        });

        it('is deterministic for the same rolls', () => {
            const { entities, charactersById } = buildCast();
            const first = rollInitiative(entities, charactersById, () => 0.5);
            const second = rollInitiative(entities, charactersById, () => 0.5);
            expect(first).toEqual(second);
        });

        it('carries faction through', () => {
            const { entities, charactersById } = buildCast();
            const order = rollInitiative(entities, charactersById, () => 0.5);
            expect(order.find(c => c.characterId === 'hero')?.faction).toBe('party');
            expect(order.find(c => c.characterId === 'goblin')?.faction).toBe('hostile');
        });

        it('handles an entity with no matching character', () => {
            const order = rollInitiative([entity('e_x', 'missing', 'hostile')], new Map(), () => 0.5);
            expect(order).toHaveLength(1);
            expect(order[0].initiative).toBeGreaterThan(0);
        });
    });

    describe('beginEncounter', () => {
        it('starts on round 1 with the first combatant active', () => {
            const { entities, charactersById } = buildCast();
            const state = beginEncounter(entities, charactersById, [], () => 0.5);

            expect(state.round).toBe(1);
            expect(state.activeIndex).toBe(0);
            expect(activeCombatant(state)?.characterId).toBe('hero');
            expect(state.actionAvailable).toBe(true);
        });

        it('seeds the movement budget from race.speed', () => {
            const { entities, charactersById } = buildCast();
            const state = beginEncounter(entities, charactersById, [], () => 0.5);
            expect(state.movementRemaining).toBe(6);
        });

        // ADR-009: a run begins with one character.
        it('supports a solo party', () => {
            const hero = makeCharacter({ name: 'Aldric' });
            hero.id = 'hero';
            const state = beginEncounter(
                [entity('e_hero', 'hero', 'party')],
                new Map([['hero', hero]]),
                [],
                () => 0.5
            );

            expect(state.order).toHaveLength(1);
            expect(activeCombatant(state)?.characterId).toBe('hero');
        });

        it('handles an empty encounter without crashing', () => {
            const state = beginEncounter([], new Map(), [], () => 0.5);
            expect(state.order).toEqual([]);
            expect(activeCombatant(state)).toBeNull();
        });
    });

    describe('endTurn', () => {
        const setup = () => {
            const cast = buildCast();
            return { ...cast, state: beginEncounter(cast.entities, cast.charactersById, [], () => 0.5) };
        };

        it('advances to the next combatant', () => {
            const { state, charactersById } = setup();
            const next = endTurn(state, charactersById, []);
            expect(activeCombatant(next)?.characterId).toBe('wolf');
            expect(next.round).toBe(1);
        });

        it('increments the round when the order wraps', () => {
            const { state, charactersById } = setup();
            let current = state;
            for (let i = 0; i < 3; i++) current = endTurn(current, charactersById, []);

            expect(activeCombatant(current)?.characterId).toBe('hero');
            expect(current.round).toBe(2);
        });

        it('refreshes movement and action for the new combatant', () => {
            const { state, charactersById } = setup();
            const spent = spendAction(spendMovement(state, 6));
            expect(spent.movementRemaining).toBe(0);
            expect(spent.actionAvailable).toBe(false);

            const next = endTurn(spent, charactersById, []);
            expect(next.movementRemaining).toBeGreaterThan(0);
            expect(next.actionAvailable).toBe(true);
        });

        // Charter: a fallen member is a tactical hurdle, not a removal.
        it('skips a downed combatant but keeps their slot', () => {
            const { state, charactersById, wolf } = setup();
            wolf.currentHealth = 0;

            const next = endTurn(state, charactersById, []);

            expect(activeCombatant(next)?.characterId).toBe('goblin');
            expect(next.order).toHaveLength(3);
            expect(next.order.some(c => c.characterId === 'wolf')).toBe(true);
        });

        it('returns the state unchanged when nobody can act', () => {
            const { state, charactersById } = setup();
            charactersById.forEach(character => { character.currentHealth = 0; });

            expect(endTurn(state, charactersById, [])).toBe(state);
        });

        it('is a no-op on an empty order', () => {
            const empty: TurnState = {
                order: [], activeIndex: 0, round: 1, movementRemaining: 0, actionAvailable: true
            };
            expect(endTurn(empty, new Map(), [])).toBe(empty);
        });
    });

    describe('resource spending', () => {
        it('deducts movement without going negative', () => {
            const base = { order: [], activeIndex: 0, round: 1, movementRemaining: 3, actionAvailable: true };
            expect(spendMovement(base, 2).movementRemaining).toBe(1);
            expect(spendMovement(base, 99).movementRemaining).toBe(0);
        });

        it('consumes the action', () => {
            const base = { order: [], activeIndex: 0, round: 1, movementRemaining: 3, actionAvailable: true };
            expect(spendAction(base).actionAvailable).toBe(false);
        });
    });

    describe('encounter outcome', () => {
        const setup = () => {
            const cast = buildCast();
            return { ...cast, state: beginEncounter(cast.entities, cast.charactersById, [], () => 0.5) };
        };

        it('is unresolved while both sides stand', () => {
            const { state, charactersById } = setup();
            expect(getEncounterOutcome(state, charactersById)).toEqual({ over: false, victor: null });
        });

        it('reports a party victory when all hostiles are down', () => {
            const { state, charactersById, goblin, wolf } = setup();
            goblin.currentHealth = 0;
            wolf.currentHealth = 0;

            expect(getEncounterOutcome(state, charactersById)).toEqual({ over: true, victor: 'party' });
        });

        // A party defeat is a setback, not a game over — it routes to capture (Slice 5).
        it('reports a hostile victory when the party is down', () => {
            const { state, charactersById, hero } = setup();
            hero.currentHealth = 0;

            expect(getEncounterOutcome(state, charactersById)).toEqual({ over: true, victor: 'hostile' });
        });

        it('reports a mutual wipe', () => {
            const { state, charactersById } = setup();
            charactersById.forEach(character => { character.currentHealth = 0; });

            expect(getEncounterOutcome(state, charactersById)).toEqual({ over: true, victor: 'none' });
        });

        it('lists the factions still standing', () => {
            const { state, charactersById, hero } = setup();
            hero.currentHealth = 0;

            expect([...activeFactions(state, charactersById)]).toEqual(['hostile']);
        });
    });
});

/**
 * Regression: a party member who fell in an earlier fight was handed the opening turn of
 * the next one.
 *
 * `endTurn` has always skipped the downed, but `beginEncounter` simply took `order[0]`.
 * Downed members keep their slot by design — they can be revived — so anyone still at 0 HP
 * with high initiative got a turn, complete with movement they could not spend.
 */
describe('beginEncounter and the downed', () => {
    it('does not open on a combatant who is down', () => {
        const { hero, entities, charactersById } = buildCast();
        // The hero has the highest dexterity, so would otherwise lead the order.
        hero.currentHealth = 0;

        const state = beginEncounter(entities, charactersById, [], () => 0.5);

        expect(activeCombatant(state)?.characterId).not.toBe('hero');
    });

    it('opens on the highest-initiative combatant still standing', () => {
        const { hero, entities, charactersById } = buildCast();
        hero.currentHealth = 0;

        const state = beginEncounter(entities, charactersById, [], () => 0.5);

        // Order would be hero, wolf, goblin; with the hero down the wolf leads.
        expect(activeCombatant(state)?.characterId).toBe('wolf');
    });

    it('keeps the downed member in the order so they can be revived into it', () => {
        const { hero, entities, charactersById } = buildCast();
        hero.currentHealth = 0;

        const state = beginEncounter(entities, charactersById, [], () => 0.5);

        expect(state.order.map(c => c.characterId)).toContain('hero');
    });

    it('gives no movement or action when nobody can act', () => {
        const { hero, goblin, wolf, entities, charactersById } = buildCast();
        [hero, goblin, wolf].forEach(character => { character.currentHealth = 0; });

        const state = beginEncounter(entities, charactersById, [], () => 0.5);

        expect(state.movementRemaining).toBe(0);
        expect(state.actionAvailable).toBe(false);
    });

    it('still opens normally when everyone is upright', () => {
        const { entities, charactersById } = buildCast();
        const state = beginEncounter(entities, charactersById, [], () => 0.5);

        expect(activeCombatant(state)?.characterId).toBe('hero');
        expect(state.actionAvailable).toBe(true);
    });
});

/**
 * A fight that has gone quiet ends.
 *
 * The 2026-10-10 playtest passed *End turn* for forty rounds of *no foe seen*, four times in one
 * dungeon, because a fight could only end with one side down.
 */
describe('a fight with nobody in sight', () => {
    const begun = () => {
        const { entities, charactersById } = buildCast();
        return { state: beginEncounter(entities, charactersById, [], () => 0.5), charactersById };
    };

    /** Every turn in a round, so the order wraps once. */
    const round = (state: TurnState, charactersById: Map<string, Character>, sawSomebody = false) => {
        let next = sawSomebody ? engaged(state) : state;
        for (let turn = 0; turn < next.order.length; turn++) next = endTurn(next, charactersById, []);
        return next;
    };

    it('counts whole rounds in which nobody saw anybody', () => {
        const { state, charactersById } = begun();
        const once = round(state, charactersById);
        expect(once.quietRounds).toBe(1);
        expect(lostInterest(once)).toBe(false);
    });

    it('ends after enough of them', () => {
        const { state, charactersById } = begun();
        let next = state;
        for (let at = 0; at < LOSE_INTEREST_ROUNDS; at++) next = round(next, charactersById);
        expect(lostInterest(next)).toBe(true);
    });

    it('starts counting again whenever somebody sees somebody', () => {
        const { state, charactersById } = begun();
        let next = round(round(state, charactersById), charactersById);
        next = round(next, charactersById, true);
        expect(next.quietRounds).toBe(0);
        expect(lostInterest(next)).toBe(false);
    });
});

/**
 * The sides take their turns whole, and the party chooses who acts.
 */
describe('side by side', () => {
    const cast = () => {
        const { hero, goblin, wolf, charactersById, entities } = buildCast();
        const mage = makeCharacter({ name: 'Mira', attributes: { dexterity: 4 } });
        mage.id = 'mage';
        charactersById.set('mage', mage);
        return {
            hero, goblin, wolf, mage, charactersById,
            entities: [...entities, entity('e_mage', 'mage', 'party')]
        };
    };

    it('lays the order out as two blocks, each side together', () => {
        const { entities, charactersById } = cast();
        const state = beginEncounter(entities, charactersById, [], () => 0.5);
        const factions = state.order.map(one => one.faction);
        expect(factions).toEqual(['party', 'party', 'hostile', 'hostile']);
    });

    it('lets whoever had the jump go first', () => {
        const { entities, charactersById } = cast();
        const state = beginEncounter(entities, charactersById, [], () => 0.5, 'hostile');
        expect(state.order[0].faction).toBe('hostile');
        expect(activeCombatant(state)?.faction).toBe('hostile');
    });

    it('ends the whole side at once', () => {
        const { entities, charactersById } = cast();
        const state = beginEncounter(entities, charactersById, [], () => 0.5, 'party');
        const next = endSide(state, charactersById, []);
        expect(activeCombatant(next)?.faction).toBe('hostile');
    });

    it('hands the turn to another party member, keeping what the first had left', () => {
        const { entities, charactersById } = cast();
        const opening = beginEncounter(entities, charactersById, [], () => 0.5, 'party');
        const first = activeCombatant(opening)!.entityId;
        const moved = spendAction(spendMovement(opening, 2));
        const other = moved.order.find(one => one.faction === 'party' && one.entityId !== first)!.entityId;

        const switched = selectCombatant(moved, other, charactersById, []);
        expect(activeCombatant(switched)?.entityId).toBe(other);
        expect(switched.actionAvailable).toBe(true);

        const back = selectCombatant(switched, first, charactersById, []);
        expect(activeCombatant(back)?.entityId).toBe(first);
        expect(back.actionAvailable).toBe(false);
        expect(back.movementRemaining).toBe(moved.movementRemaining);
    });

    it('will not hand the party a monster', () => {
        const { entities, charactersById } = cast();
        const opening = beginEncounter(entities, charactersById, [], () => 0.5, 'party');
        const monster = opening.order.find(one => one.faction === 'hostile')!.entityId;
        expect(selectCombatant(opening, monster, charactersById, [])).toBe(opening);
    });

    it('says who on the side has not acted yet', () => {
        const { entities, charactersById } = cast();
        const opening = beginEncounter(entities, charactersById, [], () => 0.5, 'party');
        expect(stillToAct(opening, charactersById, [])).toHaveLength(2);
        expect(stillToAct(spendAction(opening), charactersById, [])).toHaveLength(1);
    });

    it('gives everybody their blow out of turn back when the round comes round', () => {
        const { entities, charactersById } = cast();
        const state = { ...beginEncounter(entities, charactersById, [], () => 0.5, 'party'), reacted: ['e_goblin'] };
        const sameRound = endTurn(state, charactersById, []);
        expect(sameRound.reacted).toEqual(['e_goblin']);
        const wrapped = endSide(endSide(state, charactersById, []), charactersById, []);
        expect(wrapped.round).toBe(state.round + 1);
        expect(wrapped.reacted).toEqual([]);
    });
});
