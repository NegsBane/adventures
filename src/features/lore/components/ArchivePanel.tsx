/**
 * The Lore Archive.
 *
 * Shows fragments grouped by chapter, with the chapter's revelation once it is whole. That
 * grouping is the feature: a fragment on its own is a curiosity, and three of them are an
 * argument. Seeing the gaps is also what tells a player there is more to find, without any
 * system having to say so.
 *
 * Nothing here is a puzzle. The charter's clarity rule is at its strictest for narrative —
 * a story you need a wiki to assemble is a story that failed.
 */

import React from 'react';
import { ArchiveRecord, chapterProgress, archiveProgress } from '../utils/Archive';

interface ArchivePanelProps {
    archive: ArchiveRecord;
    /**
     * Where the lamp is lit, and how far off it is from here.
     *
     * The fourth chapter's payout, and the whole reason it is passed in as a finished
     * sentence rather than as coordinates: the place exists in every world from the first
     * tick, so this is a **reveal** and not a spawn — the party is being told where to walk,
     * which is the vision's own word for it. Absent until the chapter is whole.
     */
    lamp?: { name: string; where: string } | null;
}

export const ArchivePanel: React.FC<ArchivePanelProps> = ({ archive, lamp }) => {
    const progress = archiveProgress(archive);
    const chapters = chapterProgress(archive);

    if (progress.held === 0) {
        return (
            <p className="panel-empty">
                Nothing yet. The old places keep their records badly, but they keep them —
                look for scraps of writing where nobody has been in a long while.
            </p>
        );
    }

    return (
        <section className="archive-panel" aria-label="Lore Archive">
            <p className="archive-progress">
                {progress.held} of {progress.total} fragments recovered.
            </p>

            {/*
              * The one thing in here that is an instruction rather than a record.
              *
              * At the top rather than buried under the chapter that earned it, because by
              * the time a party has all twelve fragments this panel is a long read and the
              * *one actionable sentence in the game's whole story* should not need
              * scrolling to.
              */}
            {lamp && (
                <p className="archive-lamp" role="note">
                    <strong>{lamp.name}</strong> — {lamp.where}.
                </p>
            )}

            {chapters.map(({ chapter, held, total, complete }) => (
                <div key={chapter.id} className={`archive-chapter ${complete ? 'complete' : ''}`}>
                    <div className="archive-head">
                        <strong>{chapter.title}</strong>
                        <span className="archive-count">{held.length}/{total}</span>
                    </div>

                    {held.length === 0 ? (
                        <p className="archive-blank">Nothing of this yet.</p>
                    ) : (
                        <ul className="archive-list">
                            {held.map(fragment => (
                                <li key={fragment.id} className="archive-fragment">
                                    <span className="fragment-title">{fragment.title}</span>
                                    <p className="fragment-text">{fragment.text}</p>
                                </li>
                            ))}
                        </ul>
                    )}

                    {complete && (
                        <div className="archive-revelation">
                            <p>{chapter.revelation}</p>
                            <p className="archive-reveals">{chapter.reveals}</p>
                            {/*
                              * And what it changed, said plainly.
                              *
                              * A payout the player has to *notice* is a payout that mostly
                              * does not happen. Three of these open something somewhere
                              * else in the game — a panel, a salvage, a marker on the
                              * overworld — and none of those places is this one, so this is
                              * where they get announced.
                              */}
                            <p className="archive-boon">{chapter.boon.summary}</p>
                        </div>
                    )}
                </div>
            ))}
        </section>
    );
};
