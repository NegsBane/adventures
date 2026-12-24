/**
 * Where the nodes are, and how much is left in each.
 *
 * ## A function of the tile, never stored
 *
 * The world has no size (ADR-010), so nodes are placed the way dungeons are: as a pure
 * function of a tile's coordinates and the world seed. The same tile always has the same node,
 * whatever order the map was walked in, and nothing about placement has to be saved.
 *
 * What **is** saved is how much of each has been taken — `GameSession.harvests`, keyed by node
 * id. A node with nothing left is gone from the map for the rest of the run.
 *
 * ## How many
 *
 * About two in every hundred tiles of open ground, which was asked for. A tile already holding
 * a town or a dungeon has no node — the caller checks, because only it knows where those are.
 */

import { Position } from '../../room-editor/types/Room';
import { BIOMES } from '../../world/types/Biome';
import { tileAtWorld } from '../../world/utils/ChunkGeneration';
import { hashLattice } from '../../world/utils/WorldNoise';
import { deriveSeed } from '../../../shared/utils/Rng';
import { NODE_KINDS, NodeKind } from '../data/Nodes';
import { riverAt } from '../../world/utils/Rivers';

/** How often a river tile's node is a Fishing Spot, against its land's own kinds' commonness. */
export const RIVER_FISHING = 24;

/** The share of tiles with a node on them: two in a hundred. */
export const NODE_RATE = 0.02;

/** How many harvests a node gives. A failure uses one as surely as a success does. */
export const HARVESTS_PER_NODE = 3;

export interface ResourceNode {
    id: string;
    kind: NodeKind;
    position: Position;
}

export const nodeIdAt = (position: Position): string => `node_${position.x}_${position.y}`;

/**
 * The node on this tile, if there is one. Pure: the same tile and seed always answer the same.
 *
 * Only on ground the party can stand on, and only of a kind that belongs to the tile's biome;
 * among those, a kind's `commonness` sets how often it is the one chosen.
 */
export const nodeAt = (position: Position, worldSeed: number): ResourceNode | null => {
    const { x, y } = position;
    if (hashLattice(x, y, deriveSeed(worldSeed, 'node')) >= NODE_RATE) return null;

    const biome = tileAtWorld(x, y, worldSeed).biome;
    if (!BIOMES[biome].passable) return null;

    /*
     * On a river (`world/utils/Rivers.ts`) the fishing is good whatever the land: a Fishing
     * Spot is a kind there, and the likeliest (`RIVER_FISHING`).
     */
    const river = riverAt(position, worldSeed) !== 0;
    const kinds = NODE_KINDS.filter(kind => kind.biomes.includes(biome) || (river && kind.id === 'fishing_spot'))
        .map(kind => (river && kind.id === 'fishing_spot' ? { ...kind, commonness: RIVER_FISHING } : kind));
    const total = kinds.reduce((sum, kind) => sum + kind.commonness, 0);
    if (total === 0) return null;

    let pick = hashLattice(x, y, deriveSeed(worldSeed, 'node:kind')) * total;
    const kind = kinds.find(one => (pick -= one.commonness) < 0) ?? kinds[kinds.length - 1];

    /* Handed back as the catalogue's own kind, whatever weight it was drawn at. */
    return { id: nodeIdAt(position), kind: NODE_KINDS.find(one => one.id === kind.id) ?? kind, position: { x, y } };
};

/** How many harvests are left, given what the session says has been taken. */
export const harvestsLeft = (node: ResourceNode, used: Record<string, number> | undefined): number =>
    Math.max(0, HARVESTS_PER_NODE - (used?.[node.id] ?? 0));

/**
 * Harvests used, with every node the world has lost for good counted as used up: a wild animal
 * tamed, or run off from a taming (`World.removedNodes`, `bases/utils/Taming.ts`).
 */
export const withRemoved = (used: Record<string, number> | undefined, removed: string[] | undefined): Record<string, number> | undefined =>
    removed && removed.length > 0
        ? { ...(used ?? {}), ...Object.fromEntries(removed.map(id => [id, HARVESTS_PER_NODE])) }
        : used;

/** The node on this tile that still has something in it. */
export const liveNodeAt = (
    position: Position,
    worldSeed: number,
    used: Record<string, number> | undefined
): ResourceNode | null => {
    const node = nodeAt(position, worldSeed);
    return node && harvestsLeft(node, used) > 0 ? node : null;
};
