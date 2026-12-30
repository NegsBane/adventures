/**
 * What the party has gained, as words that rise in the live world: over the chest, the node, the
 * fallen, or over whoever is led (`float` in `native/README.md`).
 *
 * What was gained and where is `game-map/utils/Gains.ts`'s. This only puts it into orders for the
 * stage, which lets the lines stand above each other and come one after the other by itself.
 */

import { GainLine, GainNews } from '../../game-map/utils/Gains';
import { Order } from '../types';

/** Pale gold for things, gold for coin, grey for "and more": each with the stage's dark edge around it. */
export const FLOAT_COLORS: Record<GainLine['tone'], string> = { item: '#FFE9A8', coin: '#FFD23D', more: '#D9D4C7' };

/** Whether the player has asked for little motion: then the words fade where they are. */
export const wantsStill = (): boolean => typeof window !== 'undefined'
    && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The orders for one gain. `at`: the stage's own cell or tile for it, where the game knows one;
 * without it they rise over whoever the gain names, and over the leader if it names nobody.
 */
export const floatOrders = (news: GainNews, at?: [number, number], still = wantsStill()): Order[] =>
    news.lines.map(line => ({
        do: 'float',
        text: line.text,
        color: FLOAT_COLORS[line.tone],
        ...(at ? { at } : news.where.over ? { id: news.where.over } : {}),
        ...(still ? { still: true } : {})
    }));
