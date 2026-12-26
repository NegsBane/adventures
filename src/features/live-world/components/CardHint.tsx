import React from 'react';
import { useCardHint } from '../hooks/useCardHint';
import { cardHintText } from '../utils/CardHint';

/**
 * A small note at the top of the world, when it has been slow for a while and a faster graphics
 * card may be standing idle: how to let the browser use it. It goes when it is sent away, and
 * stays away.
 */
export const CardHint: React.FC<{ playing: boolean }> = ({ playing }) => {
    const { kind, dismiss } = useCardHint(playing);
    if (kind === null) return null;
    return (
        <aside className="live-card-hint" role="status">
            <strong>The game is running slowly</strong>
            <p>{cardHintText(kind)}</p>
            <button type="button" onClick={dismiss}>Got it</button>
        </aside>
    );
};
