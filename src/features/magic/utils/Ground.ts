/**
 * Ground a spell left burning.
 *
 * The plan asked for the literal *ignite a puddle of oil*: terrain that a spell creates, that
 * persists after the cast, and that costs something to stand in. Two things had to be true for
 * that and neither was — the map had no runtime state to hold it (ADR-004 makes every authored
 * room read-only), and nothing in the game ticked except on somebody's turn.
 *
 * ## Its own clock
 *
 * A fire does not wait to be somebody's problem. `burnDown` is called once per **round** in a
 * fight and once per **party step** outside one, so the same patch lasts roughly the same
 * length of time whether or not anybody is taking turns near it. That is the whole difference
 * between terrain and a condition: a condition belongs to a creature and advances when that
 * creature acts, and this belongs to the floor.
 *
 * Nothing ticks while nobody is playing, which is the property the walking clock was built to
 * preserve when conditions got one: a party left standing in a town overnight must not come
 * back to a burnt-out map.
 *
 * ## What it does to you
 *
 * It burns whatever is standing in it when it burns — not on entering. One rule rather than
 * two, and the better one: damage on entry makes a patch something to be dashed across, which
 * is exactly the wrong reading. This makes it ground you do not want to be on *when the round
 * ends*, so the decision is whether to spend your movement getting out.
 *
 * No save. You do not dodge a fire that is still there; you walk around it. Elemental
 * resistance still applies, because a salamander standing in flames is a different question
 * from a man standing in them.
 */

import { Character } from '../../character-builder/types/Character';
import { Position } from '../../room-editor/types/Room';
import { MapInstance, GroundPatch } from '../../world/types/World';
import { Element } from '../types/Spell';
import { Item } from '../../items/types/Item';
import { rollDamage } from '../../game-map/utils/Dice';
import { elementMultiplier } from './Casting';

export const cellKey = (position: Position): string => `${position.x},${position.y}`;

/** The patch covering a cell, if any. */
export const groundAt = (
    instance: MapInstance,
    position: Position
): GroundPatch | undefined =>
    instance.ground?.find(patch => patch.cell === cellKey(position));

/**
 * Lay a patch over every cell a spell covered.
 *
 * Replaces rather than stacks. Two fires on one tile is bookkeeping nobody can see and a
 * doubling nobody expects; the fresher one wins, so re-casting a wall of flame renews it,
 * which is what a player who just spent the focus would assume happened.
 */
export const layGround = (
    instance: MapInstance,
    cells: Position[],
    patches: Array<{
        element: Element;
        dice: string;
        rounds: number;
        name: string;
        fuel?: boolean;
        blocks?: boolean;
    }>
): MapInstance => {
    if (patches.length === 0 || cells.length === 0) return instance;

    const covered = new Set(cells.map(cellKey));
    const kept = (instance.ground ?? []).filter(patch => !covered.has(patch.cell));

    const laid: GroundPatch[] = [];
    cells.forEach(cell => patches.forEach(patch => laid.push({
        cell: cellKey(cell),
        element: patch.element,
        dice: patch.dice,
        rounds: patch.rounds,
        name: patch.name,
        ...(patch.fuel ? { fuel: true } : {}),
        ...(patch.blocks ? { blocks: true } : {})
    })));

    /*
     * And anything laid alight next to oil sets it going immediately.
     *
     * Here rather than only on the next tick, because a fireball thrown into a puddle
     * should go up **now** — waiting a round for it would read as the game not having
     * noticed. `spread` is the same function the clock calls, so a fire that catches
     * this way and one that catches later behave identically.
     */
    return spread({ ...instance, ground: [...kept, ...laid] });
};

/** The eight cells around one, as keys. */
const around = (cell: string): string[] => {
    const [x, y] = cell.split(',').map(Number);
    const out: string[] = [];
    for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
            if (dx !== 0 || dy !== 0) out.push(`${x + dx},${y + dy}`);
        }
    }
    return out;
};

/**
 * Oil next to fire is fire.
 *
 * One step per call, deliberately — a puddle four cells long takes four ticks to run its
 * length rather than igniting end to end in a frame. That is slower than physics and
 * better than physics: the player can see it coming and move, which is the whole reason
 * to lay oil in front of somebody rather than on them.
 *
 * Only **fire** lights it. Frost, acid and the rest pass over a puddle without comment,
 * which is worth being strict about: the tactic is *oil, then a torch*, and a version
 * where any spell at all sets it off is not a plan, it is a coincidence.
 */
export const spread = (instance: MapInstance): MapInstance => {
    const patches = instance.ground ?? [];
    if (!patches.some(patch => patch.fuel)) return instance;

    const alight = new Set(patches
        .filter(patch => !patch.fuel && patch.element === 'fire')
        .map(patch => patch.cell));

    if (alight.size === 0) return instance;

    let caught = false;

    const next = patches.map(patch => {
        if (!patch.fuel) return patch;
        if (!around(patch.cell).some(neighbour => alight.has(neighbour))) return patch;

        caught = true;
        /*
         * It burns harder than what lit it and for less long, which is what oil does.
         * The `fuel` flag goes, so it cannot be re-lit and cannot light itself.
         */
        return {
            ...patch,
            fuel: undefined,
            element: 'fire',
            name: 'burning oil',
            dice: '1d8',
            rounds: Math.max(2, patch.rounds)
        };
    });

    return caught ? { ...instance, ground: next } : instance;
};

export interface BurnReport {
    instance: MapInstance;
    /** Lines for the play log. */
    entries: string[];
    /** Entity ids that took damage, for the impact flash. */
    struck: string[];
}

/**
 * One turn of the fire's own clock: burn what is standing in it, then burn down.
 *
 * **Mutates the characters it hurts**, exactly as `resolveAttack` and `castSpell` do, and
 * leaves persisting them to the caller — which is the convention everywhere on this path.
 */
export const burnDown = (
    instance: MapInstance,
    charactersById: Map<string, Character>,
    items: Item[] = [],
    rollFn: () => number = Math.random
): BurnReport => {
    /*
     * Fire travels first, then everything burns.
     *
     * This order is what makes standing on oil that has just caught cost you the round
     * it catches. The other way round, a player could stand in a lit puddle for a free
     * turn, which is the sort of quiet exception that teaches people to ignore terrain.
     */
    const carried = spread(instance);
    const patches = carried.ground ?? [];
    if (patches.length === 0) return { instance: carried, entries: [], struck: [] };

    const entries: string[] = [];
    const struck: string[] = [];

    /* Who is standing where, once, rather than once per patch. */
    const standing = new Map<string, typeof carried.entities>();
    carried.entities.forEach(entity => {
        if (entity.incapacitated) return;
        const key = cellKey(entity.position);
        standing.set(key, [...(standing.get(key) ?? []), entity]);
    });

    patches.forEach(patch => {
        /* A puddle is only a puddle until something lights it. */
        if (patch.fuel) return;

        (standing.get(patch.cell) ?? []).forEach(entity => {
            const character = charactersById.get(entity.characterId);
            if (!character || character.currentHealth <= 0) return;

            const rolled = rollDamage(patch.dice, rollFn, 1);
            const multiplier = elementMultiplier(character, patch.element as Element, items);
            const damage = Math.max(1, Math.round(rolled * multiplier));

            character.currentHealth = Math.max(0, character.currentHealth - damage);
            struck.push(entity.id);
            entries.push(`${character.name} is standing in ${patch.name} — ${damage} damage.`);

            if (character.currentHealth <= 0) {
                entries.push(`${character.name} is down.`);
            }
        });
    });

    /*
     * And it burns down.
     *
     * After the damage, so a one-round patch burns once. Counting down first would make the
     * last round of every fire a round in which nothing happens, which is the same off-by-one
     * that made a two-round burn burn once before conditions were fixed.
     */
    const left = patches
        .map(patch => ({ ...patch, rounds: patch.rounds - 1 }))
        .filter(patch => patch.rounds > 0);

    const goneOut = patches.length > 0 && left.length === 0;
    if (goneOut) entries.push('The flames die down.');

    return {
        instance: { ...carried, ground: left.length > 0 ? left : undefined },
        entries,
        struck
    };
};

/** Whether anyone would be well advised not to stand here. */
export const isBurning = (instance: MapInstance, position: Position): boolean =>
    groundAt(instance, position) !== undefined;

/**
 * Whether a patch of ground is shut rather than merely unpleasant.
 *
 * Keyed rather than positional, because `MapGrid` asks this for every cell it draws and
 * building a `Position` object per cell per frame is work for nothing.
 */
export const blockedCells = (instance: MapInstance): Set<string> =>
    new Set((instance.ground ?? [])
        .filter(patch => patch.blocks)
        .map(patch => patch.cell));
