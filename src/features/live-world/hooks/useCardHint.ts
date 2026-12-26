import { useCallback, useEffect, useRef, useState } from 'react';
import {
    CardFacts, CardKind, SlowMeter, cardHintDismissed, cardKind, dismissCardHint, wantsCardHint
} from '../utils/CardHint';

/** How long the hint stays if nobody sends it away. It comes again another day. */
const STAYS_MS = 60000;

type Gpu = { requestAdapter(options?: { powerPreference: string }): Promise<{ info?: CardFacts } | null> };

const windows = (): boolean => /Windows/i.test(navigator.userAgent);
const ownApp = (): boolean => /Electron/i.test(navigator.userAgent);

/** What the browser tells about the card it draws with. Null if it tells nothing. */
const askCard = async (): Promise<CardFacts | null> => {
    try {
        const gpu = (navigator as Navigator & { gpu?: Gpu }).gpu;
        const adapter = await gpu?.requestAdapter({ powerPreference: 'high-performance' });
        return adapter?.info ?? null;
    } catch {
        return null;
    }
};

/**
 * Watches how fast the world is drawn while it is played (`playing`), and says when the player
 * should hear about a faster graphics card: see `utils/CardHint.ts`. `kind` is null until then.
 */
export const useCardHint = (playing: boolean): { kind: CardKind | null; dismiss: () => void } => {
    const [kind, setKind] = useState<CardKind | null>(null);
    const counts = useRef(playing);
    counts.current = playing;

    useEffect(() => {
        if (typeof requestAnimationFrame !== 'function' || !windows() || ownApp() || cardHintDismissed()) return undefined;
        const meter = new SlowMeter();
        let frame = 0;
        let over = false;
        const tick = (now: number) => {
            if (over) return;
            const slowSeconds = meter.frame(now, counts.current && !document.hidden);
            if (wantsCardHint({ windows: true, ownApp: false, dismissed: false, kind: 'unknown', slowSeconds })) {
                over = true;
                void askCard().then(facts => {
                    const found = cardKind(facts);
                    if (wantsCardHint({ windows: true, ownApp: false, dismissed: cardHintDismissed(), kind: found, slowSeconds })) setKind(found);
                });
                return;
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => {
            over = true;
            cancelAnimationFrame(frame);
        };
    }, []);

    useEffect(() => {
        if (kind === null) return undefined;
        const timer = window.setTimeout(() => setKind(null), STAYS_MS);
        return () => window.clearTimeout(timer);
    }, [kind]);

    const dismiss = useCallback(() => {
        dismissCardHint();
        setKind(null);
    }, []);

    return { kind, dismiss };
};
