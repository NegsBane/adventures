/**
 * Hostile decision-making.
 *
 * Deliberately simple and legible: close the distance, then attack the weakest thing in
 * reach. The charter asks for **in-game clarity** — "a creative player should be able to
 * figure it out just by paying attention" — which rules out opaque or randomised behaviour
 * a player cannot read and plan against.
 *
 * It also avoids the "spec-check wall": the AI never targets a specific damage type or
 * demands a particular counter. Positioning always matters, and always works.
 */

import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { MapEntity, MapInstance } from '../../world/types/World';
import { MapGrid } from './MapGrid';
import { findPath, isAdjacent, manhattanDistance, withinBudget } from './Movement';
import { Item } from '../../items/types/Item';
import { getEquippedWeapon, calculateArmorBonus } from './Combat';
import { reachOf, canStrike, stride, MELEE_REACH } from './Reach';
import { canAim, aimFor, isKindness } from '../../magic/types/Spell';
import { spellsFor } from '../../magic/data/Spellbook';
import { refusalFor } from '../../magic/utils/Casting';
import { traitsOf } from '../../character-builder/utils/Abilities';
import { isHazard } from './Hazards';
import { groundAt } from '../../magic/utils/Ground';
import { activeConditions } from '../../magic/utils/Conditions';
import { GARGANTUAN_REACH, nearestCellOf, spanOf } from './Footprint';

export type HostileAction =
    | { type: 'attack'; targetEntityId: string; targetPosition: Position; ranged?: boolean }
    /**
     * Cast a spell at a cell.
     *
     * `targetPosition` rather than an entity, because a shape covers **ground**: a healer
     * aims a burst at an ally, and a caster may legitimately aim a circle at an empty cell
     * to catch two people standing either side of it.
     */
    | { type: 'cast'; spellId: string; targetPosition: Position; targetEntityId?: string }
    | { type: 'move'; path: Position[]; destination: Position; withdrawing?: boolean }
    /**
     * Call something up.
     *
     * No target and no position: **where** they arrive is the map’s business, not the
     * mind’s — see `utils/Summoning.ts`, which searches outward from the summoner for
     * room. A decision that named cells would be a decision that had to know what was
     * standing on them, which is the one thing the grid is for.
     */
    | { type: 'summon' }
    | { type: 'wait'; reason: string };

/**
 * Pick a target: the closest living opponent, breaking ties toward the most wounded.
 *
 * Focusing the weakest is a real tactical pressure, but it is also *predictable* — a player
 * can protect a hurt companion by repositioning, which is the kind of readable counterplay
 * the charter asks for.
 *
 * ## And what the creature is, when it is something
 *
 * Two traits change the answer, and both are **preferences** rather than overrides: they
 * move a target up the order, they do not make the creature walk past somebody standing
 * in front of it. A monster that ignored an armed opponent to cross a room would read as
 * broken rather than as clever.
 *
 * - **Pack hunting** prefers somebody an ally is already on, because that is precisely
 *   when the trait pays: it is the difference between six goblins and one goblin six
 *   times. The counter is a player one — spread out, or hold a doorway.
 * - **Drain** prefers whoever it will take most out of, which is the least armoured
 *   rather than the most wounded: it heals from the damage it deals, and armour is what
 *   decides that. Putting the plate in front is the answer, which is a decision.
 */
export const selectTarget = (
    self: MapEntity,
    candidates: MapEntity[],
    charactersById: Map<string, Character>,
    /** Absent means the plain rule, which is what every existing caller wants. */
    options: { items?: Item[] } = {}
): MapEntity | null => {
    const living = candidates.filter(entity =>
        entity.faction !== self.faction &&
        !entity.incapacitated &&
        (charactersById.get(entity.characterId)?.currentHealth ?? 0) > 0
    );
    if (living.length === 0) return null;

    const mind = charactersById.get(self.characterId);
    const traits = mind ? traitsOf(mind) : null;
    const items = options.items ?? [];

    /** Whether one of this creature’s own kind is already engaged with `entity`. */
    const pinned = (entity: MapEntity): boolean => candidates.some(ally =>
        ally.faction === self.faction
        && ally.id !== self.id
        && !ally.incapacitated
        && isAdjacent(ally.position, entity.position));

    /** How much a blow would get through — what a drainer feeds on. */
    const soft = (entity: MapEntity): number => {
        const who = charactersById.get(entity.characterId);
        return who ? -calculateArmorBonus(who, items) : 0;
    };

    /** Whether this one is not already carrying what we hand out. */
    const untouched = (entity: MapEntity): boolean => {
        const who = charactersById.get(entity.characterId);
        if (!who || !traits?.afflicts) return true;
        return !activeConditions(who).some(one => one.id === traits.afflicts);
    };

    return living.reduce((best, candidate) => {
        const bestDistance = manhattanDistance(self.position, best.position);
        const candidateDistance = manhattanDistance(self.position, candidate.position);
        if (candidateDistance !== bestDistance) {
            return candidateDistance < bestDistance ? candidate : best;
        }

        /* Equally close: now what the creature is gets a say. */
        if (traits && traits.packHunting > 0 && pinned(candidate) !== pinned(best)) {
            return pinned(candidate) ? candidate : best;
        }

        if (traits && traits.drains > 0 && soft(candidate) !== soft(best)) {
            return soft(candidate) > soft(best) ? candidate : best;
        }

        /*
         * Something that poisons prefers somebody it has not poisoned yet.
         *
         * Spreading a condition beats deepening one, and the reason is arithmetic rather
         * than flavour: a second application of `venom` replaces the first (see
         * `applyCondition`), so biting the same target twice throws the second bite away.
         * A creature that understood its own venom would move on, and now it does.
         *
         * Readable from the outside, which is the bar this file sets: *it bites whoever
         * is not already green.*
         */
        if (traits?.afflicts && untouched(candidate) !== untouched(best)) {
            return untouched(candidate) ? candidate : best;
        }
        const bestHealth = charactersById.get(best.characterId)?.currentHealth ?? Infinity;
        const candidateHealth = charactersById.get(candidate.characterId)?.currentHealth ?? Infinity;
        if (candidateHealth !== bestHealth) {
            return candidateHealth < bestHealth ? candidate : best;
        }
        // Deterministic final tie-break, so identical situations play identically.
        return candidate.id < best.id ? candidate : best;
    });
};

/**
 * Decide this hostile's turn.
 *
 * @param movementBudget Cells available, already adjusted for encumbrance.
 * @param actionAvailable False once the entity has attacked this turn.
 */
/**
 * How hurt a summoner has to be before it calls.
 *
 * Four fifths, which is *the first time somebody landed a blow* rather than a last
 * resort. A creature that waited until it was nearly dead would usually die with the
 * ability unused, and one that called on the first round would make every encounter
 * holding one identical. This is the round the fight turns into a different fight.
 */
const SUMMON_BELOW = 0.8;

export const decideHostileAction = (options: {
    self: MapEntity;
    entities: MapEntity[];
    charactersById: Map<string, Character>;
    grid: MapGrid;
    movementBudget: number;
    actionAvailable: boolean;
    /** The catalogue, so a creature knows what it is holding. Absent means fists. */
    items?: Item[];
    /**
     * The map, for the sake of what is on the floor.
     *
     * Only `instance.ground` is read from it — the grid answers every other question —
     * and it is optional so that a caller with no burning ground, and every existing
     * test, is unaffected.
     */
    instance?: MapInstance;
    /** It withdrew on its last turn (`TurnState.faded`): not again this one. */
    fadedLastTurn?: boolean;
    /**
     * Whether this creature has already called something up this fight.
     *
     * Passed in rather than read off the character, because it is a fact about the
     * encounter — see `TurnState.summoned`. Absent means it has not, which is the right
     * default for every caller that has no fight running.
     */
    hasSummoned?: boolean;
}): HostileAction => {
    const {
        self, entities, charactersById, grid, movementBudget, actionAvailable, items = [],
        instance, hasSummoned = false
    } = options;

    const target = selectTarget(self, entities, charactersById, { items });
    if (!target) return { type: 'wait', reason: 'No target' };

    /*
     * What this creature would rather not walk on.
     *
     * Fire a spell left behind, and the spikes the floor has always had. Neither is
     * impassable — `avoid` makes a route go **round** rather than refusing it — so a
     * creature hemmed in still comes at you through the flames, which is the reading
     * that keeps a wall of flame a delay rather than a wall.
     *
     * A creature that `ignoresTerrain` — anything that flies, burrows, or is not quite
     * solid — has no opinion. That is the same trait that already spares it hazard
     * damage, read at the other end: it does not avoid what does not hurt it.
     *
     * Until now nothing consulted either. A goblin walked through a wall of flame as
     * though it were floor, and the party could see the tint while the monster could
     * not.
     */
    const mindNow = charactersById.get(self.characterId);
    const unbothered = mindNow ? traitsOf(mindNow).ignoresTerrain : false;

    const dangerous = unbothered
        ? undefined
        : (cell: Position): boolean =>
            isHazard(grid, cell)
            || (instance !== undefined && groundAt(instance, cell) !== undefined);

    /*
     * **Adjacent means swing, whatever is being carried.**
     *
     * Checked before reach is even looked up, which is the whole of the rule: an archer with
     * somebody in its face uses the bow as a club rather than shooting past them. It is what a
     * creature would do and it is what a player expects, and getting it the other way round
     * would make closing with an archer pointless — the one counter a melee party has.
     */
    /*
     * Unless it would rather step back and close up.
     *
     * A regenerating creature badly hurt has a move nothing else in the game has: leave,
     * heal, come back. Two points a round is nothing against a party standing on it and
     * a great deal against a party that let it go, which is exactly the decision worth
     * handing the player — **finish it now or chase it**.
     *
     * Guarded hard, because a creature that retreated often would be a creature the
     * player spends the fight walking after. Only when it regenerates at all, only below
     * a quarter health, and only while there is somewhere to go.
     */
    const hurtEnough = mindNow
        && traitsOf(mindNow).regenerates > 0
        && mindNow.maxHealth > 0
        && mindNow.currentHealth / mindNow.maxHealth <= WITHDRAW_BELOW;

    if (hurtEnough && movementBudget > 0) {
        const away = retreatCell(grid, self, target.position, dangerous);
        if (away) return { type: 'move', path: [away], destination: away };
    }

    /*
     * Call for help, before anything else it might do with the action.
     *
     * First because it is worth the most and it can only be done once: a creature that
     * swung this round and summoned next round has spent two turns on what should cost
     * one, and a creature that dies with the summon unused has wasted the whole ability.
     * Bringing it forward is also what reads as a *decision* from the other side of the
     * table — the thing sees the party and calls the rest of its kind.
     *
     * Not while alone with nobody to fight, and not at full strength either: something
     * that summoned the instant a fight began would make every encounter with one the
     * same encounter. It calls when it is being hurt, which is when a player would.
     */
    if (actionAvailable && !hasSummoned && mindNow) {
        const calls = traitsOf(mindNow).summons;
        const pressed = mindNow.maxHealth > 0
            && mindNow.currentHealth / mindNow.maxHealth <= SUMMON_BELOW;

        if (calls && pressed) return { type: 'summon' };
    }

    /* Four cells big, and it fights like it: see `gargantuanAction`. */
    if (spanOf(self) > 1) {
        return gargantuanAction({
            self, target, mind: mindNow, entities, charactersById, grid, movementBudget,
            actionAvailable, avoid: dangerous
        });
    }

    if (isAdjacent(self.position, target.position)) {
        if (actionAvailable) {
            return { type: 'attack', targetEntityId: target.id, targetPosition: target.position };
        }

        /*
         * Something hard to see hits and fades.
         *
         * `elusive` is a defence that only works at a distance — a blur standing still
         * in your face is a blur you can hit — so a creature carrying it has a reason
         * nothing else has to step back the moment it has swung. That turns `Nimble
         * Escape` and `Shadow Camouflage` from a number into a thing you can watch it do.
         *
         * Only after attacking, so it is a *withdrawal* rather than a refusal to fight,
         * and only one cell — see `retreatCell`. The counter is the obvious one: put a
         * second body on the other side of it.
         */
        /* Not twice running: the turn after a fade it stands, and a lone fighter can close. */
        const fading = mindNow && traitsOf(mindNow).elusive > 0 && !options.fadedLastTurn;
        if (fading && movementBudget > 0) {
            const away = retreatCell(grid, self, target.position, dangerous);
            if (away) return { type: 'move', path: [away], destination: away, withdrawing: true };
        }

        return { type: 'wait', reason: 'Already acted' };
    }

    /*
     * Otherwise, shoot if it can.
     *
     * `canStrike` wants the same unobstructed line that `hasLineOfSight` does, so a wall that
     * hides the party also stops the arrow. One rule for both.
     */
    // A creature with no character record fights with its hands, rather than throwing.
    const mind = charactersById.get(self.characterId);
    const reach = mind ? reachOf(getEquippedWeapon(mind, items)) : MELEE_REACH;

    /*
     * A spell, if it has one worth casting and the focus to cast it.
     *
     * **After** the adjacency check above, so a shaman with somebody in its face swings the
     * staff rather than casting past them — the same rule the bow follows, for the same
     * reason: closing with a caster has to be worth doing, or the melee party has no answer.
     *
     * Before the *shot*, because a creature that has both would rather cast: a spell is the
     * thing it is interesting for, and a monster that never used the one ability that makes
     * it distinct would be a goblin with extra words in its stat block.
     */
    if (mind && actionAvailable) {
        const cast = chooseCast(mind, self, entities, charactersById, grid);
        if (cast) return cast;
    }

    if (reach > MELEE_REACH && canStrike(grid, self.position, target.position, reach)) {
        if (actionAvailable) {
            return {
                type: 'attack',
                targetEntityId: target.id,
                targetPosition: target.position,
                ranged: true
            };
        }

        /*
         * Having shot, it holds its ground rather than closing.
         *
         * A creature that shoots and then walks into melee has spent its turn arriving
         * somewhere its weapon is worse. Standing still is also what makes an archer a
         * *position* the player has to do something about.
         */
        return { type: 'wait', reason: 'Holding its distance' };
    }

    if (movementBudget <= 0) return { type: 'wait', reason: 'No movement left' };

    // Step toward the target. The target's own cell is occupied, so aim for the best
    // adjacent cell instead and let the next turn's attack branch handle the rest.
    const approach = approachCell(grid, self, target.position, movementBudget, dangerous);
    if (!approach) return { type: 'wait', reason: 'No route to target' };

    /*
     * A shooter stops as soon as it has a shot, rather than walking all the way in.
     *
     * The path is truncated at the first cell that can see the target within reach. Without
     * this an archer closes to arm’s length like everything else and the bow may as well be a
     * stick — the difference between a ranged creature and a melee one is entirely in where it
     * chooses to stand.
     */
    if (reach > MELEE_REACH) {
        const shot = approach.findIndex(at =>
            stride(at, target.position) > MELEE_REACH
            && canStrike(grid, at, target.position, reach));

        if (shot >= 0) {
            const closing = approach.slice(0, shot + 1);
            return { type: 'move', path: closing, destination: closing[closing.length - 1] };
        }
    }

    return { type: 'move', path: approach, destination: approach[approach.length - 1] };
};

/**
 * The spell this creature would most like to cast right now, if any.
 *
 * Two questions, in order, and the order is the design.
 *
 * **Is one of us badly hurt?** If so, heal them. This is the first monster behaviour in the
 * game that is not *advance and hit*, and it is the one that makes a shaman worth killing
 * first — a decision the player gets to make, which is the whole point of putting it in.
 * The threshold is deliberately low: a creature that healed at the first scratch would undo
 * every blow and the fight would never end, which is the failure mode the charter names as
 * a wall rather than a challenge.
 *
 * **Otherwise, can I hurt somebody?** The most expensive spell that reaches, because focus
 * a creature never spends is focus it may as well not have had — a monster is not saving up
 * for a later fight.
 *
 * Returns null when neither applies, and the caller falls through to shooting or walking.
 * Nothing here spends a turn discovering it has nothing to do.
 */
const chooseCast = (
    mind: Character,
    self: MapEntity,
    entities: MapEntity[],
    charactersById: Map<string, Character>,
    grid: MapGrid
): Extract<HostileAction, { type: 'cast' }> | null => {
    const known = spellsFor(mind).filter(spell => refusalFor(mind, spell) === null);
    if (known.length === 0) return null;

    /* ---- Mending, first ---------------------------------------------------- */

    const mending = known.filter(spell =>
        spell.payloads.some(payload => payload.kind === 'healing'));

    if (mending.length > 0) {
        const hurt = entities
            .filter(entity => entity.faction === self.faction && !entity.incapacitated)
            .map(entity => ({ entity, who: charactersById.get(entity.characterId) }))
            .filter((pair): pair is { entity: MapEntity; who: Character } =>
                pair.who !== undefined
                && pair.who.maxHealth > 0
                && pair.who.currentHealth / pair.who.maxHealth <= HEAL_BELOW)
            .sort((a, b) =>
                a.who.currentHealth / a.who.maxHealth - b.who.currentHealth / b.who.maxHealth);

        for (const { entity } of hurt) {
            const spell = mending.find(candidate =>
                canAim(grid, self.position, entity.position, candidate));

            if (spell) {
                return {
                    type: 'cast',
                    spellId: spell.id,
                    targetPosition: aimFor(spell, self.position, entity.position),
                    targetEntityId: entity.id
                };
            }
        }
    }

    /* ---- Otherwise, harm ---------------------------------------------------- */

    const harmful = known
        .filter(spell => spell.payloads.some(payload => !isKindness(payload)))
        .sort((a, b) => b.focus - a.focus);

    const opponents = entities.filter(entity =>
        entity.faction !== self.faction && !entity.incapacitated);

    for (const spell of harmful) {
        for (const opponent of opponents) {
            if (!canAim(grid, self.position, opponent.position, spell)) continue;

            /*
             * A burst is centred on the caster, so it is only worth casting when somebody
             * is close enough to be inside it. Without this a shaman across the room would
             * keep setting off thunderclaps around itself, which looks like a bug and is
             * indistinguishable from one.
             */
            if (spell.shape.kind === 'burst'
                && stride(self.position, opponent.position) > spell.shape.radius) {
                continue;
            }

            return {
                type: 'cast',
                spellId: spell.id,
                targetPosition: aimFor(spell, self.position, opponent.position),
                targetEntityId: opponent.id
            };
        }
    }

    return null;
};

/**
 * How hurt an ally has to be before a healer spends its turn on them.
 *
 * Low on purpose. A creature that healed at the first scratch would undo every blow the
 * party landed and the fight would never end — which is not difficulty, it is a wall, and
 * the charter is explicit that an encounter has to be winnable several ways.
 */
const HEAL_BELOW = 0.5;

/**
 * Shortest route to any cell adjacent to `goal`, truncated to the movement budget so a
 * hostile still closes part of the distance when it cannot arrive this turn.
 */
/**
 * How hurt something that heals has to be before it breaks off.
 *
 * A quarter, which is lower than the `HEAL_BELOW` a shaman uses on an ally — healing
 * somebody else costs a turn you were going to spend anyway, and walking away costs the
 * creature the fight it was winning.
 */
const WITHDRAW_BELOW = 0.25;

/**
 * What a gargantuan creature does with its turn.
 *
 * Four cells big (`Footprint.ts`), which changes all three of the things a creature decides:
 *
 * - **Its epic attack first.** A spell that lands on several of the party at once — a colossus's
 *   boulder — is cast whenever `chooseCast` finds it worth casting, from as far off as it
 *   reaches. It is the thing the creature is for, and it is what reaches a party that has backed
 *   into a corridor the creature cannot follow.
 * - **A longer arm.** Its own blow lands `GARGANTUAN_REACH` cells from its nearest edge, so
 *   standing next to it is not the only place it can hit you.
 * - **Where it can stand.** It closes on a spot from which its edge is in reach, and only where
 *   all four of its cells fit — `MapGrid.isEnterable` refuses doors and one-wide passages — so
 *   when the party is out of its lair it holds its ground rather than squeezing after them.
 */
const gargantuanAction = (options: {
    self: MapEntity;
    target: MapEntity;
    mind: Character | undefined;
    entities: MapEntity[];
    charactersById: Map<string, Character>;
    grid: MapGrid;
    movementBudget: number;
    actionAvailable: boolean;
    avoid?: (cell: Position) => boolean;
}): HostileAction => {
    const { self, target, mind, entities, charactersById, grid, movementBudget, actionAvailable, avoid } = options;
    const span = spanOf(self);

    const edge = nearestCellOf(self, target.position);

    /* Thrown or breathed from its edge nearest the party, not from its far corner. */
    if (mind && actionAvailable) {
        const cast = chooseCast(mind, { ...self, position: edge }, entities, charactersById, grid);
        if (cast) return cast;
    }

    if (canStrike(grid, edge, target.position, GARGANTUAN_REACH)) {
        return actionAvailable
            ? { type: 'attack', targetEntityId: target.id, targetPosition: target.position }
            : { type: 'wait', reason: 'Already acted' };
    }

    if (movementBudget <= 0) return { type: 'wait', reason: 'No movement left' };

    /*
     * Every spot it could stand with the target in reach, nearest route first. A box round the
     * target wide enough for its reach and its own size; each spot asked of the grid on its
     * behalf, so only squares it fits are offered.
     */
    const around = GARGANTUAN_REACH + span;
    const spots: Position[] = [];
    for (let dy = -around; dy <= around; dy++) {
        for (let dx = -around; dx <= around; dx++) {
            const at = { x: target.position.x + dx, y: target.position.y + dy };
            const near = nearestCellOf({ position: at, span }, target.position);
            if (stride(near, target.position) > GARGANTUAN_REACH) continue;
            if (!grid.isEnterable(at, self.id)) continue;
            spots.push(at);
        }
    }

    const route = (dodging?: (cell: Position) => boolean): Position[] | null => {
        let best: Position[] | null = null;
        spots.forEach(spot => {
            const path = findPath(grid, self.position, spot, undefined, self.id, dodging);
            if (path && path.length > 0 && (best === null || path.length < best.length)) best = path;
        });
        return best;
    };

    const best = (avoid ? route(avoid) : null) ?? route();
    if (!best) return { type: 'wait', reason: 'Too big to follow' };

    /* As far as the budget goes, along a base's road further (`Movement.withinBudget`). */
    const walk = withinBudget(grid, best as Position[], movementBudget);
    if (walk.length === 0) return { type: 'wait', reason: 'No movement left' };
    return { type: 'move', path: walk, destination: walk[walk.length - 1] };
};

/**
 * One step directly away from `from`, if there is one worth taking.
 *
 * One step rather than a route: a creature that sprinted across the map would be a
 * creature the player cannot catch, and the point of a withdrawal is that it is a
 * decision about whether to follow — not a chase the party automatically loses.
 */
export const retreatCell = (
    grid: MapGrid,
    self: MapEntity,
    from: Position,
    avoid?: (cell: Position) => boolean
): Position | null => {
    const dx = Math.sign(self.position.x - from.x);
    const dy = Math.sign(self.position.y - from.y);
    if (dx === 0 && dy === 0) return null;

    /* Straight back first, then the two diagonals either side of it. */
    const tries: Position[] = [
        { x: self.position.x + dx, y: self.position.y + dy },
        { x: self.position.x + dx, y: self.position.y },
        { x: self.position.x, y: self.position.y + dy }
    ];

    return tries.find(cell =>
        grid.isEnterable(cell, self.id)
        && stride(cell, from) > stride(self.position, from)
        && !avoid?.(cell)) ?? null;
};

export const approachCell = (
    grid: MapGrid,
    self: MapEntity,
    goal: Position,
    budget: number,
    /** Cells to route around if there is any way to. See `dangerous` above. */
    avoid?: (cell: Position) => boolean
): Position[] | null => {
    /*
     * All eight, because a blow lands from any of them (`isAdjacent`). With only the four
     * straight ones, a hero in a nook whose only open neighbour was a diagonal could not be
     * reached at all, and the monster stood still while it was hit.
     */
    const neighbours: Position[] = [
        { x: goal.x, y: goal.y - 1 },
        { x: goal.x + 1, y: goal.y },
        { x: goal.x, y: goal.y + 1 },
        { x: goal.x - 1, y: goal.y },
        { x: goal.x + 1, y: goal.y - 1 },
        { x: goal.x + 1, y: goal.y + 1 },
        { x: goal.x - 1, y: goal.y + 1 },
        { x: goal.x - 1, y: goal.y - 1 }
    ].filter(cell => grid.isEnterable(cell, self.id));

    const shortest = (dodging?: (cell: Position) => boolean): Position[] | null => {
        let best: Position[] | null = null;
        for (const neighbour of neighbours) {
            // No budget cap here: a long route still tells us which way to walk.
            const path = findPath(grid, self.position, neighbour, undefined, self.id, dodging);
            if (path && path.length > 0 && (best === null || path.length < best.length)) {
                best = path;
            }
        }
        return best;
    };

    /*
     * Round it if you can, through it if you must.
     *
     * Two searches rather than a weighted one. A cost function would need a number for
     * *how much worse* a burning cell is than three extra steps, and that number would
     * be a guess nobody could check; this asks a question with an answer — **is there a
     * way round at all** — and falls back honestly when there is not.
     *
     * The cost is a second breadth-first search over a dungeon floor, which is nothing,
     * and only when something is actually burning.
     */
    const best = (avoid ? shortest(avoid) : null) ?? shortest();

    if (!best) return null;
    return withinBudget(grid, best, budget);
};
