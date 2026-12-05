/**
 * A resource the player has asked to see on the overworld minimap.
 *
 * Asked for: a way, on the overland, to pick a resource and have every one of them marked on
 * the minimap — and for a recipe's *Gathered* badge to do the picking. So there are two ways to
 * name one: a **kind of node** (*Timber Stand*), or a **thing a node gives** (*Timber*), which
 * marks every kind that gives it — a fruit tree and a deadfall as well as a timber stand.
 *
 * Kept as one string, `kind:<id>` or `item:<name>`, so it can be remembered as it is.
 */

import { NODE_KINDS, NodeKind } from '../data/Nodes';

export type Tracked = string;

export const trackKind = (id: string): Tracked => `kind:${id}`;
export const trackItem = (name: string): Tracked => `item:${name}`;

/** The kinds of node it marks. Empty for something nothing yields, or a kind that is gone. */
export const trackedKinds = (tracked: Tracked | null | undefined): NodeKind[] => {
    if (!tracked) return [];
    if (tracked.startsWith('kind:')) {
        const id = tracked.slice('kind:'.length);
        return NODE_KINDS.filter(kind => kind.id === id);
    }
    if (tracked.startsWith('item:')) {
        const name = tracked.slice('item:'.length);
        return NODE_KINDS.filter(kind => kind.yields.some(one => one.item === name));
    }
    return [];
};

/** What to call it: the kind's name, or the thing's. */
export const trackedLabel = (tracked: Tracked): string =>
    tracked.startsWith('kind:')
        ? trackedKinds(tracked)[0]?.name ?? tracked.slice('kind:'.length)
        : tracked.slice('item:'.length);

/** Everything a node can give, by name, A to Z — the second half of the picker. */
export const GATHERED_ITEMS: string[] = [...new Set(NODE_KINDS.flatMap(kind => kind.yields.map(one => one.item)))]
    .sort((a, b) => a.localeCompare(b));
