import React from 'react';
import { useRemembered } from '../../../shared';

interface GoalLineProps {
    text: string;
    /** How far it is, and which way: *"17 tiles north-east"*. */
    way: string | null;
    /** Opens the Work card, which has the whole of it. */
    onOpen: () => void;
}

/**
 * The next goal, in one quiet line over the map.
 *
 * It stood on the Work card only, behind a menu, where a new player did not find it. A press on it
 * opens that card; folded, it is one small word, and stays so.
 */
export const GoalLine: React.FC<GoalLineProps> = ({ text, way, onOpen }) => {
    const [folded, setFolded] = useRemembered<boolean>('adventures.goal.folded', false);
    return (
        <div className={`goal-line${folded ? ' folded' : ''}`} role="note" aria-label="Next goal">
            <button
                type="button"
                className="goal-line-fold"
                aria-expanded={!folded}
                aria-label={folded ? 'Show the next goal' : 'Fold the next goal away'}
                title={folded ? 'Show the next goal' : 'Fold it away'}
                onClick={() => setFolded(!folded)}
            >
                {folded ? '▸' : '▾'}
            </button>
            {folded ? <span className="goal-line-word">Next</span> : (
                <button type="button" className="goal-line-text" title="Open the work in hand" onClick={onOpen}>
                    {text}{way && <span className="goal-line-way"> {way}</span>}
                </button>
            )}
        </div>
    );
};
