import React from 'react';
import { WorkCardView } from '../utils/WorkCard';
import '../styles/WorkCard.css';

/**
 * What the party looks at in the live world at a base, and which keys do what with it
 * (`utils/WorkCard.ts`). Over the picture, in the corner nothing else uses; it takes no clicks,
 * because the mouse is the world's while the party walks.
 */
export const WorkCard: React.FC<{ card: WorkCardView }> = ({ card }) => (
    <aside className={`work-card${card.title ? '' : ' work-card--keys'}`} aria-live="polite" aria-label="Work at the base">
        {card.title && <h4 className="work-card-title">{card.title}</h4>}
        {card.done !== undefined && (
            <div className="work-card-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(card.done * 100)}>
                <span style={{ width: `${Math.round(card.done * 100)}%` }} />
            </div>
        )}
        {card.lines.length > 0 && (
            <ul className="work-card-lines">
                {card.lines.map(line => <li key={line.text} className={line.tone ? `work-card-${line.tone}` : undefined}>{line.text}</li>)}
            </ul>
        )}
        {card.keys.length > 0 && (
            <ul className="work-card-keys">
                {card.keys.map(one => <li key={one.key}><kbd>{one.key}</kbd>{one.does}</li>)}
            </ul>
        )}
    </aside>
);
