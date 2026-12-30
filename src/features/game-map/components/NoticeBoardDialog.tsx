/**
 * A town's notice board, read up close: the work that is posted, who asks for it and where it
 * leads, and the trades of the town with the way to each (`utils/NoticeBoard.ts`).
 *
 * Work is still taken from the person who wants it done, so a job here leads to them, and does not
 * offer to take it on. A click on anybody leads the way.
 */

import React, { useMemo } from 'react';
import { Position, Room } from '../../room-editor/types/Room';
import { useEscape } from '../../../shared';
import { GameSession } from '../types/GameSession';
import { BoardPerson, readNoticeBoard } from '../utils/NoticeBoard';
import { TownGoal } from '../hooks/useTownWay';

interface NoticeBoardDialogProps {
    board: Position;
    session: GameSession;
    templates: Map<string, Room>;
    onLead: (goal: TownGoal) => void;
    /** Which way a place in the world is, in words. */
    wayTo?: (locationId: string) => string | null;
    onClose: () => void;
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export const NoticeBoardDialog: React.FC<NoticeBoardDialogProps> = ({ board, session, templates, onLead, wayTo, onClose }) => {
    useEscape(onClose);
    const townName = session.currentLocation?.name ?? 'the town';
    const { jobs, people } = useMemo(() => readNoticeBoard({
        board,
        mapId: session.currentMapInstanceId ?? '',
        maps: session.mapInstances.filter(map => map.locationId === session.currentLocationId),
        templates,
        seed: session.seed,
        townName,
        locationId: session.currentLocationId ?? '',
        offers: session.quests ?? []
    }), [board, session, templates, townName]);

    const leadTo = (person: BoardPerson) => {
        onLead({ id: person.id, mapId: person.mapId, at: person.at, label: person.name });
        onClose();
    };

    return (
        <div className="town-map-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
            <section className="notice-board" role="dialog" aria-modal="true" aria-label={`The notice board of ${townName}`}>
                <header className="town-map-header">
                    <h3>The notice board of {townName}</h3>
                    <button type="button" className="panel-flyout-control" aria-label="Close the notice board" title="Close (Esc)" onClick={onClose}>×</button>
                </header>
                <div className="notice-board-body">
                    <h4>Work</h4>
                    {jobs.length === 0 && <p>Nothing posted but a notice for a fair that has been and gone.</p>}
                    <ul className="notice-board-jobs">
                        {jobs.map(({ quest, giver, first, place }) => {
                            const far = place && wayTo?.(place.id);
                            return (
                                <li key={quest.id}>
                                    <div className="notice-board-head">
                                        <strong>{quest.title}</strong>
                                        <span>{quest.experienceReward} XP · {quest.goldReward}g</span>
                                    </div>
                                    <p>{quest.motivator.summary}</p>
                                    <p>
                                        {first}
                                        {quest.steps.length > 1 && `, and ${quest.steps.length - 1} more ${quest.steps.length === 2 ? 'step' : 'steps'}`}
                                        {place && far && `. ${capital(place.name)}: ${far}`}.
                                    </p>
                                    {giver && (
                                        <button type="button" className="notice-board-lead" onClick={() => leadTo(giver)}>
                                            <span>Ask {giver.name}, {giver.title}</span>
                                            <span>{giver.way} ›</span>
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>

                    <h4>Who is in town</h4>
                    {people.length === 0 && <p>Nobody with a trade.</p>}
                    <ul className="notice-board-people">
                        {people.map(person => (
                            <li key={person.id}>
                                <button type="button" className="notice-board-lead" title={`${person.name}. Click to be led there.`} onClick={() => leadTo(person)}>
                                    <span>{capital(person.title.replace(/^(the|a|an) /, ''))}</span>
                                    <span>{person.way} ›</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </div>
    );
};
