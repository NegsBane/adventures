/**
 * What somebody is seen doing at a base in the live world: with an axe at a tree, on their knees at
 * a clay bank, with a hammer at a wall. The rules of the work are elsewhere (`Clearing.ts`,
 * `Construction.ts`); this only chooses the motion, and with it the tool in hand. Before it, a tree
 * was felled with whatever the leader fights with: a bow, once.
 *
 * Pure. The words are the stage's (`WorkKind`).
 */

import type { WorkKind } from '../../live-world/types';
import { Position } from '../../room-editor/types/Room';
import { Base } from '../types/Base';
import { TileKind, tileKind } from '../data/TileKinds';
import { TileRecipe, tileRecipe } from '../data/TileRecipes';
import { generatedTileAt } from '../data/BaseMap';
import { isCleared, layerOf, storedTile } from './BaseTiles';

/** Kinds whose work is not the usual one of their tool. */
const BY_KIND: Record<string, WorkKind> = {
    /* Loose ground is dug away, and what grows in rings and patches is gathered on one knee. */
    sand_dune: 'dig', snowdrift: 'dig', flat_sand: 'dig', snowfield: 'dig', mudflat: 'dig', beach: 'dig',
    fairy_ring: 'pick', cave_fungus: 'pick', driftwood: 'chop',
    /* What somebody left is broken open, but a wreck's boards are chopped. */
    wreck: 'chop', frozen_cache: 'take', burial_mound: 'dig'
};
const BY_TOOL: Record<string, WorkKind> = { axe: 'chop', pickaxe: 'mine', shovel: 'dig', hoe: 'dig', crowbar: 'mine', sickle: 'cut' };

/** Clearing a kind of tile. Without a tool: stones are broken up, and what grows is cut. */
export const clearingMotion = (kind: TileKind): WorkKind =>
    BY_KIND[kind.id] ?? (kind.tool ? BY_TOOL[kind.tool] : kind.skill === 'mining' ? 'mine' : 'cut');

/** Building a tile: with a hammer, but what is dug is dug. */
export const buildingMotion = (recipe: TileRecipe | undefined): WorkKind =>
    (recipe && (recipe.tool || recipe.digs || ['quarry', 'clay_pit', 'garden_plot', 'spike_pit', 'flower_bed', 'ornamental_tree'].includes(recipe.id)
        || recipe.id.startsWith('field_')) ? 'dig' : 'build');

/**
 * What working on a tile looks like now: clearing it, building what is planned there or, with
 * nothing planned yet, `placing`. Asked before the stroke, while what it goes into still stands.
 */
export const motionAt = (base: Base, depth: number, at: Position, placing?: string): WorkKind => {
    const layer = layerOf(base, depth);
    if (!layer) return 'build';
    const stored = storedTile(layer, at);
    if (!isCleared(layer, at)) {
        const kind = tileKind(stored?.refill?.kind ?? generatedTileAt(base, depth, at).kind);
        /* A bridge goes out over water that is never cleared. */
        if (kind && !kind.closed) return clearingMotion(kind);
    }
    return buildingMotion(tileRecipe(stored?.plan?.recipe ?? placing ?? ''));
};
