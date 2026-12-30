/**
 * Who has just joined: their face, what they are, what they said and what they brought. It stands
 * over the picture for a while and asks nothing, so nobody has to press anything to play on.
 */

import React, { useEffect, useState } from 'react';
import { formatPrice } from '../../items/types/Item';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';
import { fromCopper } from '../../trade/utils/Pricing';
import { Joined, listenForJoining } from '../utils/Joining';
import './JoinBanner.css';

/** Long enough to read twice. */
const SHOWN_MS = 11_000;

export const JoinBanner: React.FC = () => {
    const [waiting, setWaiting] = useState<Joined[]>([]);
    const news = waiting[0];

    useEffect(() => listenForJoining(joined => setWaiting(before => [...before, joined])), []);

    /* One after the other: a base can send two at once. */
    useEffect(() => {
        if (!news) return undefined;
        const timer = setTimeout(() => setWaiting(before => before.slice(1)), SHOWN_MS);
        return () => clearTimeout(timer);
    }, [news]);

    if (!news) return null;
    const { character, says, copper } = news;
    return (
        <button
            type="button"
            className="join-banner"
            aria-live="polite"
            title="Click to put it away"
            onClick={() => setWaiting(before => before.slice(1))}
        >
            <CharacterPortrait character={character} className="join-banner-face" />
            <span className="join-banner-words">
                <strong>{character.name} joins you</strong>
                <span className="join-banner-kind">
                    Level {character.level} {character.race.name} {character.characterClass.name}
                    {copper > 0 && ` · brings ${formatPrice(fromCopper(copper))}`}
                </span>
                <q>{says}</q>
            </span>
        </button>
    );
};
