/**
 * When the game speaks of a faster graphics card (`utils/CardHint.ts`): only on Windows, in a
 * browser, after the picture has been slow for a while, on a card that may be the small one, and
 * never again once it was sent away.
 */

import {
    SLOW_FRAMES, SLOW_SECONDS, SlowMeter, cardHintDismissed, cardHintText, cardKind, dismissCardHint, wantsCardHint
} from '../utils/CardHint';

const slow = { windows: true, ownApp: false, dismissed: false, kind: 'unknown' as const, slowSeconds: SLOW_SECONDS };

/** Feeds a meter frames at a steady rate for some seconds, from `from` (ms) on. Returns where it ended. */
const run = (meter: SlowMeter, framesASecond: number, seconds: number, from: number, counts = true): { at: number; slow: number } => {
    let at = from;
    let last = 0;
    const step = 1000 / framesASecond;
    for (; at < from + seconds * 1000; at += step) last = meter.frame(at, counts);
    return { at, slow: last };
};

describe('which card the browser draws with', () => {
    it('is what the browser says outright', () => {
        expect(cardKind({ vendor: 'amd', type: 'integrated GPU' })).toBe('integrated');
        expect(cardKind({ vendor: 'amd', type: 'discrete GPU' })).toBe('discrete');
        expect(cardKind({ vendor: 'google', type: 'CPU' })).toBe('software');
        expect(cardKind({ vendor: 'microsoft', isFallbackAdapter: true })).toBe('software');
    });

    it('is not guessed from a name', () => {
        expect(cardKind({ vendor: 'amd', architecture: 'gcn-5', description: '' })).toBe('unknown');
        expect(cardKind({ vendor: 'intel', architecture: 'gen-12lp' })).toBe('unknown');
        expect(cardKind({})).toBe('unknown');
        expect(cardKind(null)).toBe('unknown');
    });

    it('is the fast one when its maker builds no others', () => {
        expect(cardKind({ vendor: 'nvidia', architecture: 'ampere' })).toBe('discrete');
    });
});

describe('whether to speak of a faster card', () => {
    it('does when the picture has been slow long enough on a card that may be the small one', () => {
        expect(wantsCardHint(slow)).toBe(true);
        expect(wantsCardHint({ ...slow, kind: 'integrated' })).toBe(true);
    });

    it('does not on the fast card, or without a card at all', () => {
        expect(wantsCardHint({ ...slow, kind: 'discrete' })).toBe(false);
        expect(wantsCardHint({ ...slow, kind: 'software' })).toBe(false);
    });

    it('does not before the picture has been slow for a while', () => {
        expect(wantsCardHint({ ...slow, slowSeconds: SLOW_SECONDS - 1 })).toBe(false);
        expect(wantsCardHint({ ...slow, slowSeconds: 0 })).toBe(false);
    });

    it('does not where the advice is of no use: other systems, and the desktop app', () => {
        expect(wantsCardHint({ ...slow, windows: false })).toBe(false);
        expect(wantsCardHint({ ...slow, ownApp: true })).toBe(false);
    });

    it('does not once it was sent away, and remembers that', () => {
        expect(wantsCardHint({ ...slow, dismissed: true })).toBe(false);
        /* The tests' storage is a stand-in that only notes what it is asked. */
        const read = window.localStorage.getItem as jest.Mock;
        read.mockReturnValueOnce(null);
        expect(cardHintDismissed()).toBe(false);
        dismissCardHint();
        expect(window.localStorage.setItem).toHaveBeenCalledWith('adventures_card_hint_dismissed', '1');
        read.mockReturnValueOnce('1');
        expect(cardHintDismissed()).toBe(true);
    });

    it('says how, in the words of Windows, whichever card it is', () => {
        (['integrated', 'unknown'] as const).forEach(kind => {
            const text = cardHintText(kind);
            expect(text).toContain('Settings of Windows');
            expect(text).toContain('High performance');
            expect(text).toContain('start the browser again');
        });
        expect(cardHintText('unknown')).toMatch(/^If this computer has a second/);
    });
});

describe('how long the picture has been slow', () => {
    it('counts the seconds with too few frames', () => {
        const meter = new SlowMeter();
        const { slow: seconds } = run(meter, SLOW_FRAMES - 8, SLOW_SECONDS + 3, 1000);
        expect(seconds).toBeGreaterThanOrEqual(SLOW_SECONDS);
        expect(seconds).toBeLessThanOrEqual(SLOW_SECONDS + 3);
    });

    it('counts nothing while the picture is fast', () => {
        expect(run(new SlowMeter(), 60, 30, 0).slow).toBe(0);
        expect(run(new SlowMeter(), SLOW_FRAMES + 5, 30, 0).slow).toBe(0);
    });

    it('begins anew after good seconds', () => {
        const meter = new SlowMeter();
        const first = run(meter, 20, 12, 0);
        expect(first.slow).toBeGreaterThan(8);
        const second = run(meter, 60, 6, first.at);
        expect(second.slow).toBe(0);
        expect(run(meter, 20, 6, second.at).slow).toBeLessThan(8);
    });

    it('leaves out the time the world was loading or the page was put away', () => {
        const meter = new SlowMeter();
        const loading = run(meter, 10, 30, 0, false);
        expect(loading.slow).toBe(0);
        /* A minute without a single frame, then play at full speed. */
        const back = run(meter, 60, 6, loading.at + 60000);
        expect(back.slow).toBe(0);
        /* Slow play before and after a pause adds up: the pause itself is not counted. */
        const before = run(meter, 20, 10, back.at);
        const after = run(meter, 20, 10, before.at + 120000);
        expect(after.slow).toBeGreaterThan(before.slow);
        expect(after.slow).toBeLessThan(before.slow + 12);
    });
});
