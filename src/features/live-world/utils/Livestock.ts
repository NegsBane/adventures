/**
 * What a base keeps, to be seen in it: hens around the coop, cattle, sheep and pigs in their pens,
 * and by the way in the party's horse and its cart.
 *
 * The record of a base counts its animals and the party its horse, and neither had ever been seen
 * there: two hens lived in a coop in an empty yard. For the eye alone. The rules know the ground
 * these stand on as free, nobody is stopped by a hen, and nothing of it is saved.
 */

import { Position } from '../../room-editor/types/Room';
import { ANIMALS, AnimalKind } from '../../bases/data/Animals';
import { builtOf, housed } from '../../bases/utils/Animals';
import { detectPens } from '../../bases/utils/Buildings';
import { Base } from '../../bases/types/Base';
import { bestOfKind } from '../../party/types/Conveyance';
import { FREE } from './Homes';
import type { Look } from '../types';
import { lookOfFarmAnimal } from './Looks';
import type { Layout } from './Places';

/** One of them, by its place on the map. */
export interface Kept { id: string; name: string; look: Look; at: Position }

export interface Stock {
    animals: Kept[];
    /** The animal the party rides, and the cart it owns: they wait by the way in (`parked`). */
    mount: { id: string; name: string } | null;
    cart: 'cart' | 'wagon' | null;
}

/** So many of a kind are shown: more would be a crowd to draw, and no more to look at. */
const SHOWN = 4;
const YARD: Array<[number, number]> = [[0, 1], [1, 1], [-1, 1], [1, 0]];

export const stockOf = (base: Base, conveyances: string[]): Stock => {
    const count = housed(base);
    const pens = detectPens(base, 0).flatMap(pen => pen.interior.filter((_, at) => at % 3 === 1));
    const coops = builtOf(base, 'coop');
    let next = 0;
    const animals = (Object.keys(count) as AnimalKind[]).flatMap((kind): Kept[] => {
        const home = kind === 'hens' ? coops : pens;
        if (home.length === 0) return [];
        return Array.from({ length: Math.min(count[kind], SHOWN) }, (_, at): Kept => ({
            id: `kept:${kind}:${at}`, name: ANIMALS[kind].one.replace(/^an? /, ''), look: lookOfFarmAnimal(kind, at),
            /* Around the coop, which is a thing one cannot stand in. */
            at: kind === 'hens'
                ? { x: home[at % home.length].x + YARD[at % YARD.length][0], y: home[at % home.length].y + YARD[at % YARD.length][1] }
                : home[next++ % home.length]
        }));
    });
    const mount = bestOfKind(conveyances, 'mount');
    return {
        animals,
        mount: mount ? { id: mount.id, name: mount.name } : null,
        cart: conveyances.includes('covered_wagon') ? 'wagon' : conveyances.includes('hand_cart') ? 'cart' : null
    };
};

const kindAt = (layout: Layout, x: number, y: number): string =>
    (x < 0 || y < 0 || x >= layout.width || y >= layout.height ? 'void' : layout.kinds[y * layout.width + x]);

/** Open ground near a cell, with `around` cells of it on every side: the nearest first. In cells of the stage. */
export const openNear = (layout: Layout, from: [number, number], around: number, least = 1, most = 7): [number, number] | null => {
    const open = (x: number, y: number): boolean => {
        for (let dy = -around; dy <= around; dy++) for (let dx = -around; dx <= around; dx++) if (!FREE.has(kindAt(layout, x + dx, y + dy))) return false;
        return true;
    };
    for (let far = least; far <= most; far++) {
        for (let dy = -far; dy <= far; dy++) {
            for (let dx = -far; dx <= far; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) === far && open(from[0] + dx, from[1] + dy)) return [from[0] + dx, from[1] + dy];
            }
        }
    }
    return null;
};

/** The layout with the party's cart beside the way in, where the ground there is open; and where its horse waits. */
export const parked = (layout: Layout, stock: Stock | undefined): { layout: Layout; mountAt: [number, number] | null } => {
    const exit = layout.kinds.indexOf('exit');
    if (!stock || exit < 0 || (!stock.cart && !stock.mount)) return { layout, mountAt: null };
    const gate: [number, number] = [exit % layout.width, Math.floor(exit / layout.width)];
    const cartAt = stock.cart ? openNear(layout, gate, 1, 3) : null;
    let shown = layout;
    if (cartAt) {
        const at = cartAt[1] * layout.width + cartAt[0];
        const kinds = [...layout.kinds];
        const unders = new Map(layout.unders ?? []);
        unders.set(at, kinds[at]);
        kinds[at] = stock.cart!;
        shown = { ...layout, kinds, unders };
    }
    return { layout: shown, mountAt: stock.mount ? openNear(shown, cartAt ?? gate, 0, 2) : null };
};

