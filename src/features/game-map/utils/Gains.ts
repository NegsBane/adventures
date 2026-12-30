/**
 * What the party gains by doing something in the world, said for a moment where it happened:
 * "+3 Iron ore" over the vein, "+1 Healing draught" over the chest, "+12 gold" over the fallen.
 *
 * One path for all of it. Whatever gives the party items, coin or materials through play calls
 * `announceGains` with what it gave and where: opening or breaking a chest, picking something up,
 * searching, looting the fallen, working a node on the overland, gathering or clearing at a base,
 * handing in a quest. A new action that gives something calls it too, and has the words for free.
 * Buying in a shop and crafting in a menu say nothing here: nothing happened in the world.
 *
 * Whoever shows the world listens (`listenForGains`): the live world lets the words rise at their
 * place in three dimensions (`live-world/utils/Floats.ts`), the flat maps over the tile or the
 * party (`components/GainFloats.tsx`). The log says it all as before; this is only for the eye.
 */

import { Position } from '../../room-editor/types/Room';
import { fromCopper } from '../../trade/utils/Pricing';

/** Something gained: so many of a thing by its name, or coin, counted in copper. */
export type Gain = { name: string; count: number } | { copper: number };

/** Where it was gained. Nothing: over whoever is led. */
export interface GainPlace {
    /** A cell of the map the party is in: the chest, the tile that was cleared. */
    cell?: Position;
    /** A tile of the overland: the node that was worked. */
    tile?: Position;
    /** Somebody on the map, by the id they have there: the one who fell. */
    over?: string;
}

/** One line of it, as it is shown. */
export interface GainLine {
    text: string;
    /** `more`: the line that stands for the kinds that had no room. */
    tone: 'item' | 'coin' | 'more';
}

/** What is said at once of one gain, and where. */
export interface GainNews {
    /** Another for each time something is gained. */
    key: number;
    lines: GainLine[];
    where: GainPlace;
}

/** Lines shown of one gain: a chest with more kinds in it than this says how many more. */
export const MOST_LINES = 5;

/** How long a line is seen, and how long after the one before it the next appears. */
export const GAIN_MS = 2200;
export const GAIN_STAGGER_MS = 250;

/** Coin as it is said over the world: "+1 gold 4 silver". */
const coinLine = (copper: number): string => {
    const price = fromCopper(copper);
    const parts = [
        price.gold > 0 ? `${price.gold} gold` : '',
        price.silver > 0 ? `${price.silver} silver` : '',
        price.copper > 0 ? `${price.copper} copper` : ''
    ].filter(Boolean);
    return `+${parts.join(' ')}`;
};

/**
 * The lines for what was gained: one for each kind of thing, with how many, in the order they
 * were found; all coin in one line, last. More kinds of thing than there is room for end in
 * "+N more"; the coin is always said.
 */
export const gainLines = (gains: Gain[], most = MOST_LINES): GainLine[] => {
    const counts = new Map<string, number>();
    let copper = 0;
    gains.forEach(gain => {
        if ('copper' in gain) copper += Math.max(0, Math.round(gain.copper));
        else if (gain.count > 0 && gain.name) counts.set(gain.name, (counts.get(gain.name) ?? 0) + gain.count);
    });
    const things: GainLine[] = [...counts].map(([name, count]) => ({ text: `+${count} ${name}`, tone: 'item' }));
    const coin: GainLine[] = copper > 0 ? [{ text: coinLine(copper), tone: 'coin' }] : [];
    if (things.length + coin.length <= most) return [...things, ...coin];
    const kept = things.slice(0, Math.max(0, most - 1 - coin.length));
    return [...kept, { text: `+${things.length - kept.length} more`, tone: 'more' }, ...coin];
};

/** Things by their names, one of each for every time it is in the list, and coin beside them. */
export const gainsOf = (things: Array<{ name: string }>, copper = 0): Gain[] => [
    ...things.map(one => ({ name: one.name, count: 1 })),
    ...(copper > 0 ? [{ copper }] : [])
];

type Listener = (news: GainNews) => void;
const listeners = new Set<Listener>();
let told = 0;

/** Says what was gained to whoever shows the world. Nothing gained, nothing said. */
export const announceGains = (gains: Gain[], where: GainPlace = {}): void => {
    const lines = gainLines(gains);
    if (lines.length === 0) return;
    const news: GainNews = { key: ++told, lines, where };
    [...listeners].forEach(listener => listener(news));
};

/** Hears of every gain from now on. Call the result to stop listening. */
export const listenForGains = (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};
