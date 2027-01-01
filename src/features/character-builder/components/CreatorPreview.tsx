/**
 * Who is being made, beside every step of the creator: their figure, and what they would set out
 * with if they were made this moment.
 *
 * Where the live world can be shown, the figure is the one that will walk about in it, in their
 * gear, turning slowly (`live-world/components/LiveFigure`). Elsewhere — version 1, a browser
 * without the means, the live world switched off — it is their figure from the flat map.
 *
 * While their looks are chosen the picture has half of the dialog, and looks at what is being changed.
 */

import React from 'react';
import { Character } from '../types/Character';
import { FigureCut, Summary } from '../utils/Creation';
import type { Sight } from './looks/Sight';
import { LooksPreview } from './looks/LooksPreview';

interface CreatorPreviewProps {
    /** The character without their name: the same until something about their body or gear changes. */
    body: Character;
    name: string;
    summary: Summary;
    sex: FigureCut;
    /** Whether the live world can be shown here. */
    live: boolean;
    onSex: (sex: FigureCut) => void;
    /** While their looks are chosen: what of them is looked at, and whether in their clothes. */
    looks?: { sight: Sight; undressed: boolean | null; onUndressed: (undressed: boolean) => void };
}

export const CreatorPreview: React.FC<CreatorPreviewProps> = ({ body, name, summary, sex, live, onSex, looks }) => (
    <aside className="creator-preview" aria-label="Your character so far">
        <div className="creator-preview-figure">
            <LooksPreview character={body} live={live} {...looks} />
        </div>

        <div className="creator-preview-words">
            <p className="creator-preview-name">{name.trim() || <span className="creator-quiet">No name yet</span>}</p>
            <p className="creator-preview-kind">{summary.kind}</p>

            <div className="creator-cut" role="radiogroup" aria-label="Figure">
                {(['female', 'male'] as const).map(cut => (
                    <label key={cut} className={`creator-pill${sex === cut ? ' selected' : ''}`}>
                        <input type="radio" name="creator-cut" className="creator-hidden" checked={sex === cut} onChange={() => onSex(cut)} />
                        {cut === 'female' ? 'Female' : 'Male'}
                    </label>
                ))}
            </div>

            {!looks && <ul className="creator-preview-facts">
                <li><span>Health</span> <strong>{summary.health}</strong></li>
                <li><span>Focus</span> <strong>{summary.focus}</strong></li>
                <li><span>Gold</span> <strong>{summary.gold}</strong></li>
            </ul>}

            {!looks && <ul className="creator-preview-attributes">
                {summary.attributes.map(line => (
                    <li key={line.key} title={`${line.name}: ${line.use} (${line.from.join(', ')})`}>
                        <abbr title={line.name}>{line.name.slice(0, 3)}</abbr> <strong>{line.value}</strong>
                    </li>
                ))}
            </ul>}
        </div>
    </aside>
);
