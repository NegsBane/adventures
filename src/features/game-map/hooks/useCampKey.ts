/** N makes camp on the road, as the button does: with the mouse held by the world it could not be reached without Escape. */

import { MutableRefObject, useEffect } from 'react';
import { dialogIsOpen } from '../../live-world/hooks/useStageUp';
import { isClaimedElsewhere } from '../../../shared/utils/KeyTargets';

/** For the night. Free on the road, on both kinds of map (`native/README.md`). */
export const CAMP_KEY = 'n';

/** `camp`: what to do; null where no camp can be made. A ref, for it is known further down than a hook may stand. */
export const useCampKey = (camp: MutableRefObject<(() => void) | null>): void => {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() !== CAMP_KEY || event.repeat || event.shiftKey || !camp.current) return;
            if (isClaimedElsewhere(event) || dialogIsOpen()) return;
            event.preventDefault();
            camp.current();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [camp]);
};
