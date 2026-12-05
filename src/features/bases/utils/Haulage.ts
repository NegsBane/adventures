/**
 * Roads and rails — the plan's *Transport: roads, rails & ships*, inside a base.
 *
 * ## Steps
 *
 * A road is the first ground on a local map with a cost of its own: a step onto one costs less
 * than a cell, on the base clock and from a character's movement budget in a fight
 * (`ROAD_STEP`, read through `MapInstance.stepCosts` by `MapGrid.stepCost`). Better roads cost
 * less. Every other cell still costs 1, and towns and dungeons are as they were.
 *
 * ## Haulage
 *
 * A production tile joined to a store by road or rail gets its goods there faster, and makes
 * more for it (`haulOf`, applied by `Production.dailyRate`):
 *
 * | Way | Haul |
 * | --- | --- |
 * | A store right beside it | As the best road |
 * | Dirt, gravel, cobblestone road | ×1.1, ×1.15, ×1.2 |
 * | Cart track | ×1.5 with a cart hauling at the base (`Vehicles.ts`); as a gravel road without |
 * | Minecart rail | ×2 with a minecart on it; ×1.05 without |
 *
 * A way is as good as its worst stretch: the best haul for which there is a way of that or
 * better all the way from beside the tile to beside a store. Roads and rails join one another,
 * on the diagonal too. A **winch** beside a mine shaft is a lift: it joins what reaches the
 * shaft on both layers, so ore comes up from the mine face. A horse hauling at the base makes a
 * road's haul go further (`Vehicles.haulPace`); minecarts are pushed, so not on rails.
 *
 * Values are placeholders for balancing. Pure.
 */

import { Position, CellType } from '../../room-editor/types/Room';
import { Base, BaseTile } from '../types/Base';
import { BASE_CHUNK_SIZE, layersOf, parseKey, startingLayout } from './BaseTiles';
import { STORAGE_TILES } from './Goods';
import { servingBuildings } from './Buildings';
import { DOWN_CELLS } from './Layers';
import type { Producer } from './Production';
import { haulCart, haulPace } from './Vehicles';

/** What a step onto a road costs, by its material; a cart track's is its own. */
export const ROAD_STEP: Record<string, number> = { dirt: 0.8, gravel: 0.7, cobblestone: 0.6 };
export const CART_TRACK_STEP = 0.7;

/** Hauls, by way. */
export const ROAD_HAUL: Record<string, number> = { dirt: 1.1, gravel: 1.15, cobblestone: 1.2 };
export const CART_TRACK_HAUL = 1.5;
export const RAIL_HAUL = 2;
export const BARE_RAIL_HAUL = 1.05;
/** A store right beside the tile: nothing to cross. */
export const BESIDE_HAUL = ROAD_HAUL.cobblestone;

/** What a step onto a whole tile costs, if it is not 1. */
export const stepCostOf = (tile: BaseTile | undefined): number | null => {
    if (tile?.state !== 'built') return null;
    if (tile.recipe === 'road') return ROAD_STEP[tile.variant ?? ''] ?? null;
    if (tile.recipe === 'cart_track') return CART_TRACK_STEP;
    return null;
};

/** Every whole tile of one layer, with where it is. */
const tilesOfLayer = (base: Base, depth: number): Array<{ at: Position; tile: BaseTile }> => {
    const layer = layersOf(base).find(one => one.depth === depth);
    if (!layer) return [];
    return Object.entries(layer.chunks).flatMap(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        return Object.entries(chunk.tiles ?? {}).map(([at, tile]) => {
            const local = parseKey(at);
            return { at: { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y }, tile };
        });
    });
};

/** The step costs of a layer's roads, as `"x,y"`: what `MapInstance.stepCosts` holds. */
export const stepCostsOf = (base: Base, depth: number): Record<string, number> => {
    const costs: Record<string, number> = {};
    tilesOfLayer(base, depth).forEach(({ at, tile }) => {
        const cost = stepCostOf(tile);
        if (cost !== null) costs[`${at.x},${at.y}`] = cost;
    });
    return costs;
};

/* ---- The haul network ---- */

type WayKind = 'road' | 'track' | 'rail' | 'lift';
interface WayNode { key: string; depth: number; at: Position; kind: WayKind; haul: number; label: string; cart?: boolean }

const nodeKey = (depth: number, at: Position) => `${depth}:${at.x},${at.y}`;
const around = (at: Position): Position[] =>
    [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => ({ x: at.x + dx, y: at.y + dy })))
        .filter(one => one.x !== at.x || one.y !== at.y);
/* Read when asked, not when loaded: the base's modules import one another. */
const storeCells = (): Set<string> => new Set(STORAGE_TILES.filter(one => one.cell).map(one => one.cell as string));

export interface HaulNetwork {
    nodes: Map<string, WayNode>;
    /** Node keys joined to each node. */
    links: Map<string, string[]>;
    /** Every tile beside which a store stands, or inside a storehouse, as node keys. */
    atStore: Set<string>;
    /** Tiles that are a store, or inside a storehouse. */
    stores: Set<string>;
}

/** The base's roads, tracks, rails and lifts, joined up, with where its stores are. */
export const haulNetwork = (base: Base): HaulNetwork => {
    const nodes = new Map<string, WayNode>();
    const stores = new Set<string>();
    const shafts: Array<{ depth: number; at: Position }> = [];
    const winches: Array<{ depth: number; at: Position }> = [];
    const carted = haulCart(base) !== null;
    const STORE_CELLS = storeCells();

    layersOf(base).forEach(layer => {
        const depth = layer.depth;
        if (depth === 0) stores.add(nodeKey(0, startingLayout().chest));
        tilesOfLayer(base, depth).forEach(({ at, tile }) => {
            if (tile.state !== 'built') return;
            const key = nodeKey(depth, at);
            if (tile.built && STORE_CELLS.has(tile.built)) stores.add(key);
            /* A mine shaft's way down: a stairway carries no lift. */
            if (tile.built === 'hatch_down' && DOWN_CELLS.includes(tile.built as CellType)) shafts.push({ depth, at });
            if (tile.recipe === 'winch') winches.push({ depth, at });
            if (tile.recipe === 'road') {
                const haul = ROAD_HAUL[tile.variant ?? ''];
                if (haul) nodes.set(key, { key, depth, at, kind: 'road', haul, label: `${tile.variant === 'cobblestone' ? 'cobblestone' : tile.variant} road` });
            } else if (tile.recipe === 'cart_track') {
                nodes.set(key, carted
                    ? { key, depth, at, kind: 'track', haul: CART_TRACK_HAUL, label: 'cart track, with a cart', cart: true }
                    : { key, depth, at, kind: 'track', haul: ROAD_HAUL.gravel, label: 'cart track with no cart hauling' });
            } else if (tile.recipe === 'rail' || tile.recipe === 'minecart') {
                nodes.set(key, { key, depth, at, kind: 'rail', haul: BARE_RAIL_HAUL, label: 'rail with no minecart', cart: tile.recipe === 'minecart' });
            }
        });
        servingBuildings(base, depth).filter(one => one.purpose === 'storehouse')
            .forEach(one => [...one.building.interior, ...one.building.doors].forEach(at => stores.add(nodeKey(depth, at))));
    });

    /* A winch beside a mine shaft is a lift between the two layers. */
    shafts.filter(shaft => winches.some(one => one.depth === shaft.depth && around(shaft.at).some(at => at.x === one.at.x && at.y === one.at.y)))
        .forEach(shaft => {
            const key = `lift:${nodeKey(shaft.depth, shaft.at)}`;
            nodes.set(key, { key, depth: shaft.depth, at: shaft.at, kind: 'lift', haul: Infinity, label: 'lift' });
        });

    /* Joined: next to one another on a layer, and a lift to what reaches its shaft on both. */
    const links = new Map<string, string[]>();
    const link = (a: string, b: string) => {
        links.set(a, [...(links.get(a) ?? []), b]);
        links.set(b, [...(links.get(b) ?? []), a]);
    };
    nodes.forEach(node => {
        if (node.kind === 'lift') {
            [node.depth, node.depth + 1].forEach(depth => around(node.at).forEach(at => {
                const other = nodes.get(nodeKey(depth, at));
                if (other && other.kind !== 'lift') link(node.key, other.key);
            }));
            return;
        }
        around(node.at).forEach(at => {
            const other = nodes.get(nodeKey(node.depth, at));
            if (other && other.kind !== 'lift' && other.key > node.key) link(node.key, other.key);
        });
    });

    /* A rail is a minecart rail when a minecart stands somewhere it joins. */
    const seen = new Set<string>();
    nodes.forEach(start => {
        if (start.kind !== 'rail' || seen.has(start.key)) return;
        const group: WayNode[] = [];
        const queue = [start.key];
        seen.add(start.key);
        while (queue.length > 0) {
            const node = nodes.get(queue.shift()!)!;
            group.push(node);
            (links.get(node.key) ?? []).forEach(next => {
                const other = nodes.get(next)!;
                if (seen.has(next) || (other.kind !== 'rail' && other.kind !== 'lift')) return;
                seen.add(next);
                queue.push(next);
            });
        }
        if (group.some(one => one.cart)) {
            group.filter(one => one.kind === 'rail').forEach(one => nodes.set(one.key, { ...one, haul: RAIL_HAUL, label: 'minecart rail' }));
        }
    });

    const atStore = new Set<string>();
    nodes.forEach(node => {
        if (node.kind === 'lift') return;
        if (stores.has(node.key) || around(node.at).some(at => stores.has(nodeKey(node.depth, at)))) atStore.add(node.key);
    });
    return { nodes, links, atStore, stores };
};

export interface Haul {
    /** What output is multiplied by: 1 with no way to a store. */
    rate: number;
    /** What carries it, at its worst stretch: *cobblestone road*, or `null` for nothing. */
    by: string | null;
}

/** How a production tile's goods get to a store (see the header). */
export const haulOf = (base: Base, producer: Pick<Producer, 'depth' | 'position'>, network = haulNetwork(base)): Haul => {
    const pace = haulPace(base);
    const hastened = (rate: number, rail: boolean) => (rail || pace >= 1 ? rate : 1 + (rate - 1) / pace);
    const beside = around(producer.position).some(at => network.stores.has(nodeKey(producer.depth, at)));
    const starts = around(producer.position).map(at => nodeKey(producer.depth, at)).filter(key => network.nodes.has(key));

    const hauls = [...new Set([...network.nodes.values()].filter(one => one.kind !== 'lift').map(one => one.haul))].sort((a, b) => b - a);
    for (const floor of hauls) {
        if (beside && floor <= BESIDE_HAUL) break;
        const seen = new Set<string>(starts.filter(key => network.nodes.get(key)!.haul >= floor));
        const queue = [...seen];
        while (queue.length > 0) {
            const key = queue.shift()!;
            if (network.atStore.has(key)) {
                const worst = [...seen].map(one => network.nodes.get(one)!).filter(one => one.haul === floor)[0];
                const rail = worst?.kind === 'rail';
                return { rate: hastened(floor, rail), by: worst?.label ?? null };
            }
            (network.links.get(key) ?? []).forEach(next => {
                if (seen.has(next) || network.nodes.get(next)!.haul < floor) return;
                seen.add(next);
                queue.push(next);
            });
        }
    }
    return beside ? { rate: hastened(BESIDE_HAUL, false), by: 'a store beside it' } : { rate: 1, by: null };
};
