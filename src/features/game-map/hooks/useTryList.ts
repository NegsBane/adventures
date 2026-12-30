/**
 * Skills without the mouse, in the live world: one key opens a short list, and a number picks from it.
 *
 * The world holds the mouse, so the buttons of the Try row could only be pressed after Escape, and
 * the letters in their corners looked like keys and were none. Now they have some: T, and then the
 * number that the button shows as well. While the list is open the numbers are its own; else they
 * cast the spells of the bar, as ever.
 */

import { useEffect, useRef, useState } from 'react';
import { dialogIsOpen } from '../../live-world/hooks/useStageUp';
import { isClaimedElsewhere } from '../../../shared/utils/KeyTargets';
import { ActionIcon } from '../utils/ActionIcons';

/** The key that opens the list. Free in the world (`native/README.md`) and at a base (`useBaseWork.ts`). */
export const TRY_KEY = 't';

/** Something of the list: a use, with the skill that whoever tries it is best at. */
export interface Try {
    useId: string;
    skillId: string;
    name: string;
    skill: string;
    icon: ActionIcon;
}

/** What the list offers of all that could be tried: each use once, with the best skill for it, as many as there are numbers. */
export const triesOf = (
    offers: Array<{ use: { id: string; name: string }; skills: Array<{ id: string; name: string; level: number }> }>,
    iconFor: (use: { id: string }) => ActionIcon
): Try[] => offers.flatMap(({ use, skills }) => {
    const best = [...skills].sort((a, b) => b.level - a.level)[0];
    return best ? [{ useId: use.id, skillId: best.id, name: use.name, skill: best.name, icon: iconFor(use) }] : [];
}).slice(0, 9);

/** The keys, and whether the list is open. */
export const useTryList = (options: { enabled: boolean; tries: Try[]; onPick: (one: Try) => void }): boolean => {
    const [open, setOpen] = useState(false);
    const latest = useRef({ ...options, open });
    latest.current = { ...options, open };
    const { enabled } = options;

    useEffect(() => {
        if (!enabled) return undefined;
        const onKey = (event: KeyboardEvent) => {
            const { tries, onPick, open: shown } = latest.current;
            const key = event.key.toLowerCase();
            if (event.repeat || isClaimedElsewhere(event) || dialogIsOpen()) return;
            if (key === TRY_KEY) {
                event.preventDefault();
                setOpen(!shown);
            } else if (shown && key === 'escape') setOpen(false);
            else if (shown && /^[1-9]$/.test(key)) {
                /* Before the bar hears of it: there the same number is a spell. */
                event.preventDefault();
                event.stopImmediatePropagation();
                const one = tries[Number(key) - 1];
                if (!one) return;
                setOpen(false);
                onPick(one);
            }
        };
        window.addEventListener('keydown', onKey, { capture: true });
        return () => {
            window.removeEventListener('keydown', onKey, { capture: true });
            setOpen(false);
        };
    }, [enabled]);

    return enabled && open;
};
