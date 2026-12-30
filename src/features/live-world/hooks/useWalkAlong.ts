import { useEffect, useRef } from 'react';
import { listenForJoining, WALK_ALONG } from '../../party/utils/Joining';
import { WalkAlongOrder } from '../types';
import { stage } from '../utils/Stage';

/**
 * Whoever has just joined walks beside the leader for a while (`party/utils/Joining.ts`).
 *
 * `players` are those the stage has been told of. Somebody new is among them only once the game has
 * put them on the map, a render or two after they said yes, so they wait here until then. Call it
 * after `useLiveCast`, whose effect tells the stage who is there.
 */
export const useWalkAlong = (standing: boolean, players: Array<{ id: string; side: string; character?: { id: string } }>): void => {
    const waiting = useRef(new Set<string>());
    const now = useRef<() => void>(() => undefined);

    now.current = () => {
        if (!standing || waiting.current.size === 0) return;
        const ids = players
            .filter(one => one.side === 'party' && one.character && waiting.current.has(one.character.id))
            .map(one => { waiting.current.delete(one.character!.id); return one.id; });
        if (ids.length === 0) return;
        const order: WalkAlongOrder = { do: 'walkalong', ids, seconds: WALK_ALONG };
        stage.tell(order);
    };

    useEffect(() => listenForJoining(({ character }) => { waiting.current.add(character.id); }), []);
    useEffect(() => now.current());
};
