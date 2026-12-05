/**
 * Turn order and round tracking.
 *
 * Built for a party plus enemies from the outset (ADR-002), not a duel — even though a run
 * begins with a single character (ADR-009). Order is computed once per encounter and held
 * stable across rounds; downed combatants are skipped but keep their slot, so reviving
 * someone does not reshuffle initiative.
 *
 * ## Side by side
 *
 * Since 2026-10-12 the two sides take their turns whole: the party acts, in whatever order the
 * player likes, and then every monster does (`docs/Combat-Experience.md`, 2c). The order is
 * still one list, laid out as two blocks — one side, then the other — so everything that walks
 * it a combatant at a time (the monsters' turns, conditions, summons) works as it did. Which
 * side goes first is the better initiative, or whoever had the jump (`beginEncounter`'s
 * `first`). Within the party's block the player picks who acts (`selectCombatant`), and
 * anybody they step away from keeps what they had left (`held`).
 *
 * Individual initiative interleaved the two, and two party members strung out in a corridor
 * could shuffle one another back and forth for ever; acting as a side makes moving together a
 * decision rather than an accident of dice.
 */

import { Character } from '../../character-builder/types/Character';
import { MapEntity } from '../../world/types/World';
import { Item } from '../../items/types/Item';
import { getMovementBudget } from './Movement';
import { Position } from '../../room-editor/types/Room';

export interface Combatant {
    entityId: string;
    characterId: string;
    faction: MapEntity['faction'];
    initiative: number;
}

export interface TurnState {
    /** Fixed order for the encounter, highest initiative first. */
    order: Combatant[];
    /** Index into `order`. */
    activeIndex: number;
    /** 1-based; increments when the order wraps. */
    round: number;
    /** Cells of movement left for the active combatant this turn. */
    movementRemaining: number;
    /**
     * Cells the active combatant has already covered this turn.
     *
     * The counterpart of `movementRemaining`, and not derivable from it: the budget
     * differs per creature, so *four left* says nothing about whether they have moved.
     * Six abilities in the roster — `Charge Attack`, `Pounce`, `Rampage`, `Diving
     * Attack` — mean *hits harder for having run at you*, and none of them could be
     * written while the swing knew nothing about the movement before it.
     *
     * Optional, so a `TurnState` persisted before it existed loads as nobody having
     * moved, which is the safe reading: no free charge on the first turn after a load.
     */
    movedThisTurn?: number;
    /** False once the active combatant has attacked. */
    actionAvailable: boolean;
    /**
     * Entities that have already spent their action this round.
     *
     * Needed because a Dual Tech consumes *two* characters' actions at once — the one whose
     * turn it is, and their partner's. Without this the partner would come up later in the
     * order with a full turn, so a combo would be a free extra action rather than two
     * people committing to one.
     *
     * Cleared when the order wraps, since a new round restores everyone.
     */
    spentActions?: string[];
    /**
     * Entities that have already called something up this fight.
     *
     * On the encounter rather than on the character, because that is what it is a fact
     * about: a wight that raised somebody on floor three would otherwise never be able to do
     * it again on floor nine. See `utils/Summoning.ts`.
     *
     * Optional, so a `TurnState` persisted before summoning existed loads as nobody having
     * called — which is the safe reading, since the alternative is a summon nobody can see
     * coming on the first round after a load.
     */
    summoned?: string[];
    /**
     * Hostiles that withdrew a step on their last turn (`HostileAi`, an elusive fade): they stand
     * and fight on the next. Fading every turn kited a lone fighter down a corridor (the base
     * Phase 2 playtest).
     */
    faded?: string[];
    /**
     * Where each hostile last saw somebody from the party, by entity id.
     *
     * A monster that cannot see anyone holds its ground — but one that *had* seen the party and
     * lost them goes to where they were. Without this a hostile that noticed the party and then
     * lost sight of it round a corner stood there for the rest of the fight, and the fight
     * could not end (the 2026-10-10 playtest, four times in one dungeon).
     */
    lastSeen?: Record<string, Position>;
    /** Somebody on either side has had sight of the other this round. Cleared when it wraps. */
    engagedThisRound?: boolean;
    /** Whole rounds in a row with nobody seeing anybody — see `lostInterest`. */
    quietRounds?: number;
    /**
     * Who has used their one blow out of turn this round — for walking away from them, or for
     * coming within reach of a readied one (`utils/Reactions.ts`). Cleared when the round wraps.
     */
    reacted?: string[];
    /** Party members holding a blow for the first enemy to come within reach (7b). */
    readied?: string[];
    /** Party members braced behind their guard until their side comes round again (7c). */
    braced?: string[];
    /** Hostiles whose nerve has gone, and who are running (7e). */
    fleeing?: string[];
    /**
     * What each party member stepped away from had left, by entity id.
     *
     * Choosing somebody else mid-turn (`selectCombatant`) parks the one being left here, and
     * choosing them again picks it back up — so a half-spent move is not lost by checking on a
     * companion. Cleared when the party's side ends.
     */
    held?: Record<string, HeldTurn>;
}

/** A party member's turn, set aside while somebody else acts. */
export interface HeldTurn {
    movementRemaining: number;
    actionAvailable: boolean;
    movedThisTurn: number;
}

/** Which side acts first in a fight. */
export type Side = 'party' | 'hostile';

/**
 * How many whole rounds in which nobody on either side can see the other end a fight.
 *
 * A fight ends when one side is down, and a hostile out of everybody's sight was never going to
 * be: the party passed *End turn* for forty rounds of *no foe seen* with no way of knowing which
 * way to look. Three rounds is long enough for anything that is coming to arrive.
 */
export const LOSE_INTEREST_ROUNDS = 3;

/** Whether the fight has gone quiet enough to be over. */
export const lostInterest = (state: TurnState): boolean =>
    (state.quietRounds ?? 0) >= LOSE_INTEREST_ROUNDS;

/** Note that somebody saw somebody this round. */
export const engaged = (state: TurnState): TurnState =>
    state.engagedThisRound ? state : { ...state, engagedThisRound: true };

/**
 * Initiative = dexterity + a d20. Ties break by dexterity, then entity id, so the order is
 * deterministic given the same rolls rather than dependent on array order.
 */
export const rollInitiative = (
    entities: MapEntity[],
    charactersById: Map<string, Character>,
    rollFn: () => number = Math.random
): Combatant[] =>
    entities
        .map(entity => {
            const character = charactersById.get(entity.characterId);
            const dexterity = character?.attributes.dexterity ?? 0;
            return {
                entityId: entity.id,
                characterId: entity.characterId,
                faction: entity.faction,
                initiative: dexterity + Math.floor(rollFn() * 20) + 1,
                dexterity
            };
        })
        .sort((a, b) =>
            b.initiative - a.initiative ||
            b.dexterity - a.dexterity ||
            a.entityId.localeCompare(b.entityId)
        )
        .map(({ entityId, characterId, faction, initiative }) => ({
            entityId,
            characterId,
            faction,
            initiative
        }));

/**
 * The order laid out side by side: one side's block, then the other's, each in its own
 * initiative order.
 *
 * @param first who goes first. Absent, the side whose best initiative is higher, with the party
 *   winning a tie — the player should not lose a coin toss they cannot see.
 */
export const bySide = (order: Combatant[], first?: Side): Combatant[] => {
    const party = order.filter(one => one.faction === 'party');
    const rest = order.filter(one => one.faction !== 'party');
    const best = (side: Combatant[]) => side.reduce((top, one) => Math.max(top, one.initiative), -Infinity);
    const leads: Side = first ?? (best(rest) > best(party) ? 'hostile' : 'party');
    return leads === 'party' ? [...party, ...rest] : [...rest, ...party];
};

export const beginEncounter = (
    entities: MapEntity[],
    charactersById: Map<string, Character>,
    items: Item[],
    rollFn: () => number = Math.random,
    /** Who acts first — see `bySide`. The side that noticed the other has the jump. */
    leads?: Side
): TurnState => {
    const order = bySide(rollInitiative(entities, charactersById, rollFn), leads);

    /*
     * Open on the first combatant who can actually act.
     *
     * `endTurn` has always skipped the downed, but the *opening* turn did not — it simply
     * took `order[0]`. Downed members keep their slot in the order by design (they can be
     * revived), so anyone who fell in an earlier fight and rolled well was handed the first
     * turn of the next one, with a movement budget and an action they could not use.
     *
     * Falls back to index 0 when nobody can act, so callers still get a well-formed state
     * to detect an already-over encounter from.
     */
    const canAct = (combatant: Combatant): boolean =>
        (charactersById.get(combatant.characterId)?.currentHealth ?? 0) > 0;

    const firstUpright = order.findIndex(canAct);
    const activeIndex = firstUpright === -1 ? 0 : firstUpright;

    const first = order[activeIndex];
    const firstCharacter = first ? charactersById.get(first.characterId) : undefined;

    return {
        order,
        activeIndex,
        round: 1,
        movementRemaining: firstCharacter && canAct(first)
            ? getMovementBudget(firstCharacter, items)
            : 0,
        actionAvailable: firstUpright !== -1
    };
};

export const activeCombatant = (state: TurnState): Combatant | null =>
    state.order[state.activeIndex] ?? null;

/**
 * Advance to the next combatant who can still act.
 *
 * Downed combatants are skipped, not removed — the charter treats a fallen member as a
 * tactical hurdle, and they must keep their slot for when they are revived. If nobody can
 * act, the state is returned unchanged so callers can detect encounter end.
 */
export const endTurn = (
    state: TurnState,
    charactersById: Map<string, Character>,
    items: Item[]
): TurnState => {
    const total = state.order.length;
    if (total === 0) return state;

    const canAct = (combatant: Combatant): boolean => {
        const character = charactersById.get(combatant.characterId);
        return character !== undefined && character.currentHealth > 0;
    };

    for (let step = 1; step <= total; step++) {
        const nextIndex = (state.activeIndex + step) % total;
        const candidate = state.order[nextIndex];
        if (!canAct(candidate)) continue;

        const wrapped = state.activeIndex + step >= total;
        const character = charactersById.get(candidate.characterId)!;

        const spent = state.spentActions ?? [];

        return {
            ...state,
            activeIndex: nextIndex,
            round: wrapped ? state.round + 1 : state.round,
            movementRemaining: getMovementBudget(character, items),
            /* A new turn, and nobody has gone anywhere yet. */
            movedThisTurn: 0,
            // A partner pulled into a Dual Tech has already acted; they still get their
            // movement, but not a second swing. A new round wipes the slate.
            actionAvailable: wrapped ? true : !spent.includes(candidate.entityId),
            spentActions: wrapped ? [] : spent,
            /* A round with nobody in sight of anybody counts toward the fight going quiet. */
            ...(wrapped ? {
                quietRounds: state.engagedThisRound ? 0 : (state.quietRounds ?? 0) + 1,
                engagedThisRound: false,
                reacted: []
            } : {})
        };
    }

    return state;
};

/**
 * End the whole side's turn: past everybody on it to the first of the other side who can act.
 *
 * What *End turn* does in a fight now. Anybody on the side who had not acted forfeits it, the
 * way a squad's undone moves are lost in XCOM — the player is asked first (`PlayView`).
 */
export const endSide = (
    state: TurnState,
    charactersById: Map<string, Character>,
    items: Item[]
): TurnState => {
    const side = activeCombatant(state)?.faction;
    let next: TurnState = { ...state, held: undefined };
    for (let step = 0; step < state.order.length; step++) {
        const advanced = endTurn(next, charactersById, items);
        if (advanced === next) return next;
        next = advanced;
        if (activeCombatant(next)?.faction !== side) return next;
    }
    return next;
};

/**
 * Hand the party's turn to another member of it, keeping what the one being left had.
 *
 * Only within the side whose turn it is, and only to somebody standing: a monster's turn is not
 * the player's to give away. Returns the state unchanged when the choice is not allowed.
 */
export const selectCombatant = (
    state: TurnState,
    entityId: string,
    charactersById: Map<string, Character>,
    items: Item[]
): TurnState => {
    const current = activeCombatant(state);
    if (!current || current.faction !== 'party' || current.entityId === entityId) return state;

    const index = state.order.findIndex(one => one.entityId === entityId);
    const chosen = state.order[index];
    if (!chosen || chosen.faction !== current.faction) return state;

    const character = charactersById.get(chosen.characterId);
    if (!character || character.currentHealth <= 0) return state;

    const held: Record<string, HeldTurn> = {
        ...(state.held ?? {}),
        [current.entityId]: {
            movementRemaining: state.movementRemaining,
            actionAvailable: state.actionAvailable,
            movedThisTurn: state.movedThisTurn ?? 0
        }
    };

    const resumed = held[chosen.entityId] ?? {
        movementRemaining: getMovementBudget(character, items),
        actionAvailable: !(state.spentActions ?? []).includes(chosen.entityId),
        movedThisTurn: 0
    };

    return {
        ...state,
        activeIndex: index,
        movementRemaining: resumed.movementRemaining,
        actionAvailable: resumed.actionAvailable,
        movedThisTurn: resumed.movedThisTurn,
        held
    };
};

/** Who on the active side still has something to do this turn, by entity id. */
export const stillToAct = (
    state: TurnState,
    charactersById: Map<string, Character>,
    items: Item[]
): string[] => {
    const current = activeCombatant(state);
    if (!current) return [];
    return state.order
        .filter(one => one.faction === current.faction)
        .filter(one => (charactersById.get(one.characterId)?.currentHealth ?? 0) > 0)
        .filter(one => {
            if (one.entityId === current.entityId) return state.actionAvailable;
            const held = state.held?.[one.entityId];
            if (held) return held.actionAvailable;
            const who = charactersById.get(one.characterId);
            return who !== undefined
                && !(state.spentActions ?? []).includes(one.entityId)
                && getMovementBudget(who, items) >= 0;
        })
        .map(one => one.entityId);
};

/**
 * Record that an entity has spent its action.
 *
 * Used for the *partner* in a Dual Tech. The combatant whose turn it is has
 * `actionAvailable` for that; this is for someone whose turn has not come up yet.
 */
export const spendPartnerAction = (state: TurnState, entityId: string): TurnState =>
    (state.spentActions ?? []).includes(entityId)
        ? state
        : { ...state, spentActions: [...(state.spentActions ?? []), entityId] };

export const spendMovement = (state: TurnState, cells: number): TurnState => ({
    ...state,
    movementRemaining: Math.max(0, state.movementRemaining - cells),
    movedThisTurn: (state.movedThisTurn ?? 0) + Math.max(0, cells)
});

export const spendAction = (state: TurnState): TurnState => ({
    ...state,
    actionAvailable: false
});

/** Factions with at least one combatant still standing. */
export const activeFactions = (
    state: TurnState,
    charactersById: Map<string, Character>
): Set<MapEntity['faction']> => {
    const factions = new Set<MapEntity['faction']>();
    state.order.forEach(combatant => {
        const character = charactersById.get(combatant.characterId);
        if (character && character.currentHealth > 0) factions.add(combatant.faction);
    });
    return factions;
};

export interface EncounterOutcome {
    over: boolean;
    /** 'party' | 'hostile' when one side remains; 'none' if everyone is down. */
    victor: MapEntity['faction'] | 'none' | null;
}

/**
 * Is the fight resolved?
 *
 * A party defeat is NOT a game over — it routes to the capture outcome (charter: soft
 * setbacks). This reports the result; the caller decides what happens next.
 */
export const getEncounterOutcome = (
    state: TurnState,
    charactersById: Map<string, Character>
): EncounterOutcome => {
    const standing = activeFactions(state, charactersById);
    const combatants = new Set(
        [...standing].filter(faction => faction === 'party' || faction === 'hostile')
    );

    if (combatants.size === 0) return { over: true, victor: 'none' };
    if (combatants.size === 1) return { over: true, victor: [...combatants][0] };
    return { over: false, victor: null };
};
