import React from 'react';
import { Try } from '../hooks/useTryList';
import '../styles/TryList.css';

/** The skills that can be tried here, over the live world, each with its number: see `hooks/useTryList.ts`. */
export const TryList: React.FC<{ tries: Try[] }> = ({ tries }) => (
    <aside className="try-list" aria-live="polite" aria-label="Skills to try">
        <ol>
            {tries.map((one, at) => (
                <li key={one.useId}>
                    <kbd>{at + 1}</kbd>
                    {one.icon.image && <img src={one.icon.image} alt="" />}
                    <span>{one.name}</span>
                    <em>{one.skill}</em>
                </li>
            ))}
        </ol>
        {tries.length === 0 && <p>There is nothing here to try a skill on.</p>}
        <p><kbd>T</kbd> puts this away</p>
    </aside>
);
