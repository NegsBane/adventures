/**
 * A word to the player when the world runs slowly on the weaker of two graphics cards.
 *
 * Many laptops have two: a small one built into the processor, and a fast one. On Windows the
 * browser decides which of them draws a page, and it mostly picks the small one, whatever the
 * page asks for. The page cannot change that. The player can, in the settings of Windows, so the
 * game says how — once, and only when it has reason to: the picture has been slow for a while,
 * and what the browser tells about its card does not rule the small one out.
 *
 * Nothing here guesses a card from its name. `integrated` and `discrete` are only what the
 * browser says outright, or what follows from the maker; everything else is `unknown`, and the
 * hint then speaks of a second card as a possibility.
 */

/** What a browser tells about the card it draws with (WebGPU's `GPUAdapterInfo`). */
export interface CardFacts {
    vendor?: string;
    architecture?: string;
    description?: string;
    /** Only some browsers say this: "integrated GPU", "discrete GPU" or "CPU". */
    type?: string;
    isFallbackAdapter?: boolean;
}

export type CardKind = 'integrated' | 'discrete' | 'software' | 'unknown';

/** Fewer frames a second than this is slow. */
export const SLOW_FRAMES = 30;
/** For this long without a break, before anything is said. */
export const SLOW_SECONDS = 20;

export const cardKind = (facts: CardFacts | null | undefined): CardKind => {
    if (!facts) return 'unknown';
    if (facts.isFallbackAdapter) return 'software';
    const type = (facts.type ?? '').toLowerCase();
    if (type.includes('integrated')) return 'integrated';
    if (type.includes('discrete')) return 'discrete';
    if (type.includes('cpu')) return 'software';
    /* This maker builds no small cards into processors of Windows computers: its card is the fast one. */
    if ((facts.vendor ?? '').toLowerCase() === 'nvidia') return 'discrete';
    return 'unknown';
};

export interface HintFacts {
    /** The advice is about the settings of Windows. */
    windows: boolean;
    /** The desktop app takes the fast card by itself. */
    ownApp: boolean;
    kind: CardKind;
    /** How long the picture has been slow without a break. */
    slowSeconds: number;
    /** The player has read it and sent it away, now or on another day. */
    dismissed: boolean;
}

export const wantsCardHint = (facts: HintFacts): boolean =>
    facts.windows && !facts.ownApp && !facts.dismissed
    && (facts.kind === 'integrated' || facts.kind === 'unknown')
    && facts.slowSeconds >= SLOW_SECONDS;

/** What the hint says. Plain words: the player need not know what a graphics card is called. */
export const cardHintText = (kind: CardKind): string =>
    (kind === 'integrated'
        ? 'Your browser is drawing the game with the small graphics chip built into this computer. If it also has a faster graphics card, let the browser use it: open '
        : 'If this computer has a second, faster graphics card, your browser may not be using it. To let it use that card, open ')
    + 'the Settings of Windows, then System, Display, Graphics. Add your browser to the list, choose High performance, and start the browser again. '
    + 'A lower Quality in the game\u2019s Settings also helps.';

/**
 * Tells how long the picture has been slow. It is given the time of each frame that is drawn, and
 * judges two seconds at a time. Seconds that do not count (loading, a hidden page) are left out;
 * good ones begin the count anew.
 */
export class SlowMeter {
    private from: number | null = null;
    private last = 0;
    private frames = 0;
    private counted = true;
    private slow = 0;

    /** `now` in milliseconds. Returns the seconds the picture has been slow so far. */
    frame(now: number, counts: boolean): number {
        /* A second without a frame is a page that was put away, not a slow card: what was seen before it says nothing. */
        if (this.from === null || now - this.last > 1000) {
            this.from = now;
            this.last = now;
            this.frames = 0;
            this.counted = counts;
            return this.slow;
        }
        this.last = now;
        this.frames++;
        this.counted = this.counted && counts;
        const seconds = (now - this.from) / 1000;
        if (seconds < 2) return this.slow;
        if (this.counted) this.slow = this.frames / seconds < SLOW_FRAMES ? this.slow + seconds : 0;
        this.from = now;
        this.frames = 0;
        this.counted = counts;
        return this.slow;
    }
}

const KEY = 'adventures_card_hint_dismissed';

export const cardHintDismissed = (): boolean => {
    try {
        return window.localStorage.getItem(KEY) === '1';
    } catch {
        return false;
    }
};

export const dismissCardHint = (): void => {
    try {
        window.localStorage.setItem(KEY, '1');
    } catch {
        /* Storage is closed to the page: the hint may come again another day. */
    }
};
