/**
 * What can be asked of somebody, and what they said (`game-map/data/Answers.ts`).
 *
 * The last answer stands under the question it belongs to, and the questions stay where they are,
 * so that nobody has to go back through anything to ask the next. One that was asked is paler, and
 * can be asked again.
 */

import React, { useState } from 'react';
import { questionsFor, TalkContext } from '../../game-map/data/Answers';

export const TalkPanel: React.FC<{ talk: TalkContext }> = ({ talk }) => {
    const questions = questionsFor(talk);
    const [asked, setAsked] = useState<string[]>([]);
    const last = questions.find(one => one.id === asked[asked.length - 1]);

    return (
        <section className="npc-talk" aria-label="Ask them">
            {last && (
                <ul className="npc-asked" aria-live="polite">
                    <li>
                        <p className="npc-question">{last.ask}</p>
                        {last.answer(talk).map(line => <p key={line} className="npc-line">&ldquo;{line}&rdquo;</p>)}
                    </li>
                </ul>
            )}
            <div className="npc-questions">
                {questions.map(one => (
                    <button
                        key={one.id}
                        type="button"
                        className={`npc-ask${asked.includes(one.id) ? ' asked' : ''}`}
                        onClick={() => setAsked(before => [...before.filter(id => id !== one.id), one.id])}
                    >
                        {one.ask}
                    </button>
                ))}
            </div>
        </section>
    );
};
