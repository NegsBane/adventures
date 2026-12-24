/**
 * Traps at a base — the plan's *Defensive tiles and buildings*: spike pits and snares.
 *
 * Built like any tile (`data/TileRecipes.ts`), and walked over by the party and its defenders
 * without harm: they know where their own traps are. A raider marching on the core
 * (`RaiderObjectives.ts`) that steps on an armed one springs it:
 *
 * - **A spike pit** hurts it: 1d6 of wooden stakes, 2d6 of iron (`TRAP_DAMAGE`).
 * - **A snare** catches it: its move ends where it stands.
 *
 * A sprung trap does nothing more this raid (`BaseTile.sprung`), and every trap at the base
 * re-arms itself once the raid is over (`rearmTraps`).
 *
 * Pure apart from the dice.
 */

import { Position } from '../../room-editor/types/Room';
import { Base } from '../types/Base';
import { layerOf, layersOf, setTile, storedTile } from './BaseTiles';
import { parseDiceNotation, rollDice } from '../../game-map/utils/Dice';
import { materialChoice, tileRecipe } from '../data/TileRecipes';

/** What a spike pit's stakes do, by its material. */
export const TRAP_DAMAGE: Record<string, string> = { wood: '1d6', iron: '2d6' };

export interface Trap {
    kind: 'spike_pit' | 'snare';
    name: string;
    armed: boolean;
}

/** A trap built here, armed or sprung; `null` if there is none. */
export const trapAt = (base: Base, depth: number, at: Position): Trap | null => {
    const layer = layerOf(base, depth);
    const tile = layer ? storedTile(layer, at) : undefined;
    if (tile?.state !== 'built' || (tile.recipe !== 'spike_pit' && tile.recipe !== 'snare')) return null;
    const recipe = tileRecipe(tile.recipe);
    const choice = recipe && tile.variant ? materialChoice(recipe, tile.variant) : undefined;
    return { kind: tile.recipe, name: choice?.name ?? recipe?.name ?? tile.recipe, armed: !tile.sprung };
};

/**
 * A raider steps on an armed trap: it springs. Hands back the base with the trap sprung, the
 * harm it does, and whether it holds the raider where it is. `null` if nothing armed is here.
 */
export const springTrap = (
    base: Base,
    depth: number,
    at: Position,
    rollFn: () => number = Math.random
): { base: Base; damage: number; holds: boolean; name: string } | null => {
    const trap = trapAt(base, depth, at);
    if (!trap?.armed) return null;
    const tile = storedTile(layerOf(base, depth)!, at)!;
    const damage = trap.kind === 'spike_pit' ? rollDice(parseDiceNotation(TRAP_DAMAGE[tile.variant ?? 'wood'] ?? TRAP_DAMAGE.wood)!, rollFn) : 0;
    return { base: setTile(base, depth, at, { ...tile, sprung: true }), damage, holds: trap.kind === 'snare', name: trap.name };
};

/** Every sprung trap at the base set again: when a raid is over. Unchanged if none was sprung. */
export const rearmTraps = (base: Base): Base => {
    let out = base;
    layersOf(base).forEach(layer => Object.entries(layer.chunks).forEach(([key, chunk]) => {
        const [cx, cy] = key.split(',').map(Number);
        Object.entries(chunk.tiles ?? {}).forEach(([local, tile]) => {
            if (!tile.sprung) return;
            const [x, y] = local.split(',').map(Number);
            const { sprung: _was, ...rest } = tile;
            void _was;
            out = setTile(out, layer.depth, { x: cx * 16 + x, y: cy * 16 + y }, rest);
        });
    }));
    return out;
};
