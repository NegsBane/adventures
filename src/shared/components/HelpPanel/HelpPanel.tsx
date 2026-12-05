/**
 * Help, opened with F1.
 *
 * A list of topics on the left and one topic on the right, which is the shape every help
 * system converges on and is not worth being clever about. What is worth being careful about
 * is the two things a help panel usually gets wrong:
 *
 *   1. **It opens where you are.** F1 from the Room Editor opens at the Room Editor, not at
 *      a welcome page. Everything else stays listed, because *help* sometimes means *help
 *      with the thing I read about yesterday*.
 *   2. **It does not trap you.** Escape closes it, clicking outside closes it, and the key
 *      that opened it closes it again.
 *
 * The content is a table (`shared/data/Help.ts`), not markup, so this file is a renderer.
 */

import React, { useEffect, useRef, useState } from 'react';
import { HelpScope, HelpTopic, topicsFor } from '../../data/Help';
import './HelpPanel.css';

interface HelpPanelProps {
    /** Where the player asked from, which decides what opens. */
    scope: HelpScope;
    onClose: () => void;
}

/**
 * The one piece of formatting the body gets: `**bold**`.
 *
 * Deliberately the only one. A full markdown renderer in a help panel is a dependency and a
 * licence to write help that needs a renderer; one emphasis is enough to make a promise
 * stand out from the sentence explaining it.
 */
const emphasise = (line: string): React.ReactNode[] =>
    line.split(/(\*\*[^*]+\*\*)/).map((part, at) =>
        (part.startsWith('**') && part.endsWith('**')
            ? <strong key={at}>{part.slice(2, -2)}</strong>
            : <React.Fragment key={at}>{part}</React.Fragment>));

export const HelpPanel: React.FC<HelpPanelProps> = ({ scope, onClose }) => {
    const topics = topicsFor(scope);
    const [openId, setOpenId] = useState(topics[0]?.id ?? '');
    const panelRef = useRef<HTMLDivElement | null>(null);

    /* Asked from somewhere else: open there, rather than wherever it was left. */
    useEffect(() => { setOpenId(topicsFor(scope)[0]?.id ?? ''); }, [scope]);

    useEffect(() => {
        panelRef.current?.focus();

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' || event.key === 'F1') {
                event.preventDefault();
                onClose();
            }
        };

        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    const open: HelpTopic | undefined = topics.find(topic => topic.id === openId) ?? topics[0];

    return (
        <div
            className="help-overlay"
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}
        >
            <div
                className="help-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Help"
                tabIndex={-1}
                ref={panelRef}
            >
                <header className="help-header">
                    <h2>Help</h2>
                    <span className="help-hint">F1 or Escape to close</span>
                    <button
                        type="button"
                        className="help-close"
                        aria-label="Close help"
                        onClick={onClose}
                    >
                        ✕
                    </button>
                </header>

                <div className="help-body">
                    <nav className="help-contents" aria-label="Help topics">
                        {topics.map(topic => (
                            <button
                                key={topic.id}
                                type="button"
                                className={`help-topic ${topic.id === open?.id ? 'current' : ''}`}
                                aria-current={topic.id === open?.id ? 'true' : undefined}
                                onClick={() => setOpenId(topic.id)}
                            >
                                <span className="help-topic-title">{topic.title}</span>
                                <span className="help-topic-summary">{topic.summary}</span>
                            </button>
                        ))}
                    </nav>

                    <article className="help-article" aria-live="polite">
                        {open && (
                            <>
                                <h3>{open.title}</h3>
                                {open.body.map((line, at) => (
                                    <p key={at}>{emphasise(line)}</p>
                                ))}

                                {open.keys && (
                                    <dl className="help-keys">
                                        {open.keys.map(([key, does]) => (
                                            <div key={key} className="help-key">
                                                <dt><kbd>{key}</kbd></dt>
                                                <dd>{does}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                )}
                            </>
                        )}
                    </article>
                </div>
            </div>
        </div>
    );
};
