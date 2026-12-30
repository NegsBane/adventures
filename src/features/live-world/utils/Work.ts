/**
 * What the leader is seen doing when the party works a resource on the overland.
 *
 * The rules of a harvest are in `gathering/utils/Harvest.ts` and take no time. This only chooses the motion
 * the stage shows for it (`work` in `native/README.md`): the engine has recorded motion for each of these.
 */

import { Position } from '../../room-editor/types/Room';
import { NodeKind } from '../../gathering/data/Nodes';
import { Order } from '../types';
import { stage } from './Stage';

/** The kinds of work the stage can show. */
export type WorkKind = 'chop' | 'mine' | 'dig' | 'reap' | 'pick' | 'pluck' | 'fish' | 'kneel' | 'take';

/** Kinds of node whose work is not the usual one of their skill. */
const BY_NODE: Record<string, WorkKind> = {
    clay_bank: 'dig',
    garden: 'dig',
    salt_pan: 'dig',
    grain_field: 'reap',
    cattle: 'kneel',
    sheep: 'kneel',
    hens: 'kneel',
    pigs: 'kneel',
    game_trail: 'kneel',
    deadfall: 'chop',
    fruit_tree: 'pluck',
    nut_tree: 'pluck',
    berry_thicket: 'pluck',
    wild_vines: 'pluck',
    beehive: 'pluck',
    herb_patch: 'pick',
    mushroom_ring: 'pick',
    fishing_spot: 'fish'
};

const BY_SKILL: Record<NodeKind['skill'], WorkKind> = {
    mining: 'mine',
    woodcutting: 'chop',
    farming: 'reap',
    gathering: 'take'
};

/** Felling for timber, a swing for ore and stone, a knee to the ground for herbs: what fits the node. */
export const workOf = (kind: Pick<NodeKind, 'id' | 'skill'>): WorkKind => BY_NODE[kind.id] ?? BY_SKILL[kind.skill];

/** The order that lets the leader do it, turned to the tile the node is on. */
export const workOrder = (node: { kind: Pick<NodeKind, 'id' | 'skill'>; position: Position }): Order =>
    ({ do: 'work', kind: workOf(node.kind), at: [node.position.x, node.position.y] });

/** Lets the leader be seen doing it. The harvest itself is the game's, and has happened by then or happens right after. */
export const showWork = (node: { kind: Pick<NodeKind, 'id' | 'skill'>; position: Position }): void => stage.tell(workOrder(node));
