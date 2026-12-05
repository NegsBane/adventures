/**
 * The party, as a column of portraits down the left edge of the map.
 *
 * This replaced the left-hand sidebar. That column was 280 px of the window spent,
 * permanently, on something a player looks at now and then. What they need at a glance is
 * a face and how much health it has left, so that is all the strip draws. Everything else
 * on the old card is still there, one gesture away:
 *
 *   - **hover** (or keyboard focus) shows the full card beside the portrait, the same
 *     `MemberCard` the roster uses;
 *   - **click** opens the character's sheet.
 *
 * The hover card lives inside the same wrapper as the portrait, so moving the pointer
 * from one onto the other does not close it. That matters because the card carries the
 * marching-order arrows, and a card that vanished on the way to its own buttons would be
 * a card that could not be used.
 */

import React, { useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { MemberCard } from './MemberCard';
import { healthPercent, healthTone } from '../utils/Health';
import { levelUpWaiting } from '../../character-builder/utils/ExperienceSystem';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';

interface PartyStripProps {
    members: Character[];
    items: Item[];
    onOpenMember: (member: Character) => void;
    /** Move somebody up or down the marching order. `-1` is towards the front. */
    onMove?: (characterId: string, by: -1 | 1) => void;
}

export const PartyStrip: React.FC<PartyStripProps> = ({ members, items, onOpenMember, onMove }) => {
    /** Whose card is showing, by id. One at a time: two open cards would cover each other. */
    const [shownId, setShownId] = useState<string | null>(null);

    return (
        <ul className="party-strip" aria-label="Party">
            {members.map((member, place) => {
                const tone = healthTone(member.currentHealth, member.maxHealth);
                const shown = shownId === member.id;

                return (
                    <li
                        key={member.id}
                        className="party-strip-member"
                        onMouseEnter={() => setShownId(member.id)}
                        onMouseLeave={() => setShownId(current => current === member.id ? null : current)}
                        onFocus={() => setShownId(member.id)}
                        onBlur={event => {
                            /* Still open while focus moves onto the card's own arrows. */
                            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                                setShownId(current => current === member.id ? null : current);
                            }
                        }}
                    >
                        <button
                            type="button"
                            className={`party-portrait ${tone}`}
                            aria-label={`Open ${member.name}'s sheet`
                                + (levelUpWaiting(member) ? ' — a level to spend' : '')}
                            onClick={() => onOpenMember(member)}
                        >
                            <span className="party-portrait-image" aria-hidden="true">
                                <CharacterPortrait character={member} className="portrait-fill" />
                            </span>
                            {/*
                              * A level waiting — points to spend, or a spell to choose. The
                              * sheet has the Level Up bar; this is what says to open it.
                              */}
                            {levelUpWaiting(member) && (
                                <span
                                    className="party-portrait-levelup"
                                    title={`${member.name} has a level to spend`}
                                    aria-hidden="true"
                                />
                            )}
                            <span className={`party-portrait-health member-health ${tone}`} aria-hidden="true">
                                <span className="health-bar">
                                    <span
                                        className="health-fill"
                                        style={{ width: `${healthPercent(member)}%` }}
                                    />
                                </span>
                            </span>
                        </button>

                        {shown && (
                            <div className="party-hover-card party-member" role="tooltip">
                                {onMove && members.length > 1 && (
                                    <div className="member-order">
                                        <button
                                            type="button"
                                            className="order-move"
                                            aria-label={`Move ${member.name} forward`}
                                            title="Forward — the first in the file walks in front"
                                            disabled={place === 0}
                                            onClick={() => onMove(member.id, -1)}
                                        >
                                            ▲
                                        </button>

                                        <span className="order-place">{place + 1}</span>

                                        <button
                                            type="button"
                                            className="order-move"
                                            aria-label={`Move ${member.name} back`}
                                            title="Back"
                                            disabled={place === members.length - 1}
                                            onClick={() => onMove(member.id, 1)}
                                        >
                                            ▼
                                        </button>
                                    </div>
                                )}

                                <MemberCard member={member} items={items} />
                            </div>
                        )}
                    </li>
                );
            })}
        </ul>
    );
};
