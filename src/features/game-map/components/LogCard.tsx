/**
 * The event log, in the lower-left corner of the map, under the party's portraits.
 *
 * It was one of the cards behind the panel menu, and the one card that is relevant everywhere —
 * something always just happened — so it was the one most often opened and pinned. Asked to
 * move here, out of the menu, with a way to make it small.
 *
 * ## Minimised, not closed
 *
 * Minimised it is its header and the newest line, which is usually the only one wanted: *what
 * did that just do*. The rest of the lines are still in the page, only not drawn, because the
 * playtest readers read the log from the page (`.log-list li`) and a log that emptied itself
 * when made small would be a log they could not read. Remembered across reloads, as the minimap
 * switch is.
 */

import React from 'react';
import { useRemembered } from '../../../shared';
import { PlayLogEntry } from '../hooks/usePlaySession';

interface LogCardProps {
    /** Oldest first, as the session keeps them. Drawn newest first. */
    lines: PlayLogEntry[];
}

export const LogCard: React.FC<LogCardProps> = ({ lines }) => {
    const [minimised, setMinimised] = useRemembered<boolean>('adventures.log.minimised', false);

    if (lines.length === 0) return null;

    return (
        <section className={`log-card${minimised ? ' minimised' : ''}`} aria-label="Log">
            <header className="log-card-header">
                <h3>Log</h3>
                <button
                    type="button"
                    className="panel-flyout-control"
                    aria-expanded={!minimised}
                    aria-label={minimised ? 'Show the whole log' : 'Minimise the log'}
                    title={minimised ? 'Show the whole log' : 'Minimise: the newest line only'}
                    onClick={() => setMinimised(!minimised)}
                >
                    {minimised ? '▴' : '▾'}
                </button>
            </header>

            <ul className="log-list" aria-label="Event log">
                {/* Newest first: no scrolling to reach the line that just arrived. */}
                {[...lines].reverse().map(line => (
                    <li key={line.id} className={`log-${line.tone}`}>{line.text}</li>
                ))}
            </ul>
        </section>
    );
};
