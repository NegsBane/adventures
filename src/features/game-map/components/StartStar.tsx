/**
 * Where the party's story began, on every map of the land: a gold star of eight points, as on an old chart.
 *
 * How strong monsters are goes by how far from here it is (`world/utils/MonsterLevels.ts`), so it is worth
 * knowing which way home lies. Drawn, not a character: a font's star is another one on every machine.
 */

import React from 'react';

/** The words for it, wherever it stands. */
export const START_LABEL = 'Where your journey began. Monsters are weakest here, and one level stronger for every four chunks (64 tiles) from it.';

/** A star with long points up, down and to the sides, and short ones between. */
const POINTS = Array.from({ length: 16 }, (_, at) => {
    const reach = at % 4 === 0 ? 11.2 : at % 2 === 0 ? 7.6 : 5;
    const turn = (at * Math.PI) / 8;
    return `${(12 + reach * Math.sin(turn)).toFixed(2)},${(12 - reach * Math.cos(turn)).toFixed(2)}`;
}).join(' ');

export const StartStar: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <polygon points={POINTS} fill="#ffd24a" stroke="#3a2606" strokeWidth="1.1" strokeLinejoin="round" />
        <circle cx="12" cy="12" r="2.1" fill="#fffbe9" />
    </svg>
);
